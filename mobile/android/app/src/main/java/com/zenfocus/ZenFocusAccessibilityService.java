package com.zenfocus;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.AccessibilityServiceInfo;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.SystemClock;
import android.provider.Settings;
import android.view.accessibility.AccessibilityEvent;

import java.text.SimpleDateFormat;
import java.util.Arrays;
import java.util.Date;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Monitors foreground app changes system-wide.
 *
 * Two responsibilities:
 *  1. Count every time a social media app comes to foreground (distraction tracking).
 *     This works even without an active lock.
 *  2. When a Focus Lock is active, show the MonkGate overlay for any locked app.
 */
public class ZenFocusAccessibilityService extends AccessibilityService {

    /** Package names that count as social media distractions. */
    private static final Set<String> SOCIAL_PACKAGES = new HashSet<>(Arrays.asList(
            "com.instagram.android",
            "com.google.android.youtube",
            "com.zhiliaoapp.musically",    // TikTok (global)
            "com.ss.android.ugc.trill",    // TikTok (some regions)
            "com.twitter.android",
            "com.reddit.frontpage",
            "com.facebook.katana",
            "com.snapchat.android",
            "com.linkedin.android"
    ));

    /** Maps app-id strings (from RN) → Android package names. */
    private static final Map<String, String> APP_ID_TO_PACKAGE = new HashMap<>();
    static {
        APP_ID_TO_PACKAGE.put("instagram", "com.instagram.android");
        APP_ID_TO_PACKAGE.put("youtube",   "com.google.android.youtube");
        APP_ID_TO_PACKAGE.put("tiktok",    "com.zhiliaoapp.musically");
        APP_ID_TO_PACKAGE.put("twitter",   "com.twitter.android");
        APP_ID_TO_PACKAGE.put("reddit",    "com.reddit.frontpage");
        APP_ID_TO_PACKAGE.put("facebook",  "com.facebook.katana");
        APP_ID_TO_PACKAGE.put("snapchat",  "com.snapchat.android");
        APP_ID_TO_PACKAGE.put("linkedin",  "com.linkedin.android");
    }

    /** How long an app that was just left can keep sending events. */
    private static final long SETTLE_MS = 700;

    private String lastPackage = "";
    private String previousPackage = "";
    private long lastSwitchAt = 0;
    private MonkGateOverlay gate;

    @Override
    protected void onServiceConnected() {
        AccessibilityServiceInfo info = new AccessibilityServiceInfo();
        info.eventTypes = AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED;
        info.feedbackType = AccessibilityServiceInfo.FEEDBACK_GENERIC;
        info.notificationTimeout = 0; // any wait here leaves a locked app on screen
        setServiceInfo(info);
        if (gate == null) gate = new MonkGateOverlay(this);
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        if (event.getEventType() != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return;

        CharSequence pkgSeq = event.getPackageName();
        if (pkgSeq == null) return;
        String pkg = pkgSeq.toString();

        SharedPreferences prefs = getSharedPreferences(
                AccessibilityServiceModule.PREFS_NAME, Context.MODE_PRIVATE);

        // Repeated events for the same app only matter if it's locked and somehow uncovered
        if (pkg.equals(lastPackage)) {
            if (gate != null && !gate.isShowing() && lockedPackages(prefs).contains(pkg)) {
                gate.show(prefs.getLong("lock_ends_at_ms", 0));
            }
            return;
        }
        // The keyboard, notification shade and pop-ups sit on top of an app without replacing it
        if (!isAppScreen(pkg, event.getClassName())) return;

        Set<String> locked = lockedPackages(prefs);
        // The app left behind, usually the home screen, can still send an event after the next
        // one opens. That isn't a switch back, unless Go Back was tapped.
        long now = SystemClock.uptimeMillis();
        boolean late = pkg.equals(previousPackage) && now - lastSwitchAt < SETTLE_MS;
        if (late && !locked.contains(pkg) && (gate == null || !gate.isGoingBack())) return;
        previousPackage = lastPackage;
        lastPackage = pkg;
        lastSwitchAt = now;

        // ── 1. Distraction counting (no lock required) ────────────────────────
        if (SOCIAL_PACKAGES.contains(pkg)) {
            String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
            String storedDate = prefs.getString("distraction_date", "");
            int count = today.equals(storedDate) ? prefs.getInt("distraction_count", 0) : 0;
            prefs.edit()
                    .putString("distraction_date", today)
                    .putInt("distraction_count", count + 1)
                    .apply();
        }

        // ── 2. Focus Lock enforcement ─────────────────────────────────────────
        if (gate == null) return;
        if (locked.contains(pkg)) gate.show(prefs.getLong("lock_ends_at_ms", 0));
        else gate.hideSoon();
    }

    /** Packages blocked right now. Empty without a lock, or once its time has passed. */
    private Set<String> lockedPackages(SharedPreferences prefs) {
        Set<String> packages = new HashSet<>();
        if (!prefs.getBoolean("lock_active", false)) return packages;

        long endsAtMs = prefs.getLong("lock_ends_at_ms", 0);
        if (endsAtMs > 0 && System.currentTimeMillis() > endsAtMs) {
            prefs.edit().putBoolean("lock_active", false).apply();
            return packages;
        }
        for (String id : prefs.getStringSet("locked_apps", new HashSet<>())) {
            String mapped = APP_ID_TO_PACKAGE.get(id);
            if (mapped != null) packages.add(mapped);
            // Also handle TikTok alternate package
            if ("tiktok".equals(id)) packages.add("com.ss.android.ugc.trill");
        }
        return packages;
    }

    /** Whether the event is an app's own screen, not something drawn over the current app. */
    private boolean isAppScreen(String pkg, CharSequence className) {
        if (pkg.equals("android") || pkg.equals("com.android.systemui")
                || pkg.endsWith(".permissioncontroller")) return false;
        String keyboard = Settings.Secure.getString(
                getContentResolver(), Settings.Secure.DEFAULT_INPUT_METHOD);
        if (keyboard != null && keyboard.startsWith(pkg + "/")) return false;

        PackageManager pm = getPackageManager();
        try {
            pm.getPackageInfo(pkg, 0);
        } catch (PackageManager.NameNotFoundException e) {
            return true; // hidden from us, such as a call screen: never keep that covered
        }
        if (className == null) return false;
        try {
            pm.getActivityInfo(new ComponentName(pkg, className.toString()), 0);
            return true;
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
    }

    @Override
    public void onDestroy() {
        if (gate != null) gate.hideNow();
        super.onDestroy();
    }

    @Override
    public void onInterrupt() {}
}
