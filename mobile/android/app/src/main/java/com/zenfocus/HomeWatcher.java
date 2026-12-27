package com.zenfocus;

import android.app.AppOpsManager;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.Looper;
import android.os.PowerManager;
import android.os.Process;
import android.util.Log;

import java.util.Set;

/**
 * Asks Android which app is opening from the home screen. An app only reports that itself
 * once it has started, seconds later the first time, and some home screens (ColorOS) never
 * report taps. Needs Usage access; without it this does nothing.
 */
class HomeWatcher {

    interface Listener {
        /** Main thread. A locked app is opening. */
        void onLockedAppOpening(String pkg);
        /** Main thread. The home screen is in front again. */
        void onHome();
    }

    private static final long EVERY_MS = 100;
    private static final long SCREEN_OFF_EVERY_MS = 1_000;
    /** The home screen reports in a little late too, so look back past that. */
    private static final long LOOK_BACK_MS = 2_000;

    private final Context context;
    private final UsageStatsManager usage;
    private final PowerManager power;
    private final Listener listener;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final HandlerThread thread = new HandlerThread("HomeWatcher");
    private final Handler background;
    private final Runnable look = this::look;

    private volatile boolean watching = false;
    private volatile Set<String> locked;
    private volatile String home;
    private volatile long since;

    HomeWatcher(Context context, Listener listener) {
        this.context = context;
        this.listener = listener;
        usage = (UsageStatsManager) context.getSystemService(Context.USAGE_STATS_SERVICE);
        power = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
        thread.start();
        background = new Handler(thread.getLooper());
    }

    static boolean isAllowed(Context context) {
        AppOpsManager ops = (AppOpsManager) context.getSystemService(Context.APP_OPS_SERVICE);
        int uid = Process.myUid();
        String pkg = context.getPackageName();
        int mode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                ? ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, uid, pkg)
                : ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, uid, pkg);
        return mode == AppOpsManager.MODE_ALLOWED;
    }

    void start(String homePackage, Set<String> lockedPackages) {
        home = homePackage;
        locked = lockedPackages;
        if (watching || !isAllowed(context)) return;
        since = System.currentTimeMillis() - LOOK_BACK_MS;
        watching = true;
        background.post(look);
    }

    void stop() {
        watching = false;
        background.removeCallbacks(look);
    }

    void destroy() {
        stop();
        thread.quitSafely();
    }

    private void look() {
        if (!watching) return;
        boolean screenOn = power.isInteractive();
        if (screenOn) {
            try {
                readEvents();
            } catch (RuntimeException e) {
                Log.w("MonkGate", "could not read which app is open", e);
            }
        }
        if (watching) background.postDelayed(look, screenOn ? EVERY_MS : SCREEN_OFF_EVERY_MS);
    }

    @SuppressWarnings("deprecation") // MOVE_TO_FOREGROUND is ACTIVITY_RESUMED before Android 10
    private void readEvents() {
        UsageEvents events = usage.queryEvents(since, System.currentTimeMillis() + 1);
        if (events == null) return;
        String front = null;
        UsageEvents.Event event = new UsageEvents.Event();
        while (events.getNextEvent(event)) {
            since = Math.max(since, event.getTimeStamp() + 1);
            if (event.getEventType() != UsageEvents.Event.MOVE_TO_FOREGROUND) continue;
            // Other apps are left out: a locked app can open a permission prompt over itself
            String pkg = event.getPackageName();
            if (pkg.equals(home) || locked.contains(pkg)) front = pkg;
        }
        if (front == null) return;
        String opened = front;
        main.post(() -> {
            if (!watching) return;
            if (opened.equals(home)) listener.onHome();
            else listener.onLockedAppOpening(opened);
        });
    }
}
