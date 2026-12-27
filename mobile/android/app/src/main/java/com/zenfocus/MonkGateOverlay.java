package com.zenfocus;

import android.accessibilityservice.AccessibilityService;
import android.content.pm.PackageManager;
import android.graphics.PixelFormat;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.Gravity;
import android.view.WindowManager;

/**
 * The full-screen gate over a locked app. The accessibility service draws it itself:
 * starting a separate service first left the locked app visible for longer.
 * Main thread only.
 */
class MonkGateOverlay {

    /** Long enough for the next screen's opening animation to cover the locked app. */
    private static final long HIDE_DELAY_MS = 400;
    /** Takes the gate down after Leave even if the home screen sends no event. */
    private static final long GO_BACK_TIMEOUT_MS = 1200;

    private final AccessibilityService service;
    private final WindowManager windowManager;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable hideNow = this::hideNow;
    private final MonkGateView view; // built once, so showing it is quick
    private boolean showing = false;
    private boolean goingBack = false;

    MonkGateOverlay(AccessibilityService service) {
        this.service = service;
        this.windowManager = (WindowManager) service.getSystemService(AccessibilityService.WINDOW_SERVICE);
        this.view = new MonkGateView(service, this::leave);
    }

    /** Covers the screen until {@link #hideSoon()}, or until the lock ends. */
    void show(String pkg, long lockEndsAtMs) {
        handler.removeCallbacks(hideNow);
        goingBack = false;
        view.setLock(appLabel(pkg), lockEndsAtMs, GateColors.of(pkg));
        if (!showing) {
            WindowManager.LayoutParams params = new WindowManager.LayoutParams(
                    WindowManager.LayoutParams.MATCH_PARENT,
                    WindowManager.LayoutParams.MATCH_PARENT,
                    WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
                    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                            | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
                            | WindowManager.LayoutParams.FLAG_FULLSCREEN
                            | WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED,
                    PixelFormat.OPAQUE
            );
            params.gravity = Gravity.TOP | Gravity.START;
            params.windowAnimations = 0; // no fade-in over the locked app
            // Reaches under the system bars and the camera, so no strip of the locked app shows
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                params.setFitInsetsTypes(0);
                params.layoutInDisplayCutoutMode =
                        WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
            }
            view.playEntrance();
            try {
                windowManager.addView(view, params);
                showing = true;
            } catch (RuntimeException e) {
                Log.e("MonkGate", "could not show the gate", e);
                return;
            }
        }
        if (lockEndsAtMs > 0) {
            handler.postDelayed(hideNow, Math.max(0, lockEndsAtMs - System.currentTimeMillis()));
        }
    }

    boolean isShowing() {
        return showing;
    }

    /** True once Leave is tapped, until the gate is gone. */
    boolean isGoingBack() {
        return showing && goingBack;
    }

    /** Uncovers the screen once whatever replaced the locked app has finished opening. */
    void hideSoon() {
        if (!showing) return;
        handler.removeCallbacks(hideNow);
        handler.postDelayed(hideNow, HIDE_DELAY_MS);
    }

    void hideNow() {
        handler.removeCallbacks(hideNow);
        if (!showing) return;
        showing = false;
        windowManager.removeViewImmediate(view);
    }

    /** The gate stays up until the home screen reports in, so the locked app isn't seen again. */
    private void leave() {
        if (!service.performGlobalAction(AccessibilityService.GLOBAL_ACTION_HOME)) return;
        goingBack = true;
        handler.removeCallbacks(hideNow);
        handler.postDelayed(hideNow, GO_BACK_TIMEOUT_MS);
    }

    private String appLabel(String pkg) {
        PackageManager pm = service.getPackageManager();
        try {
            return pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString();
        } catch (PackageManager.NameNotFoundException e) {
            return "This app";
        }
    }
}
