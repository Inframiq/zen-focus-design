package com.zenfocus;

import android.accessibilityservice.AccessibilityService;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * The full-screen gate over a locked app. The accessibility service draws it itself:
 * starting a separate service first left the locked app visible for longer.
 * Main thread only.
 */
class MonkGateOverlay {

    /** Long enough for the next screen's opening animation to cover the locked app. */
    private static final long HIDE_DELAY_MS = 400;
    /** Takes the gate down after Go Back even if the home screen sends no event. */
    private static final long GO_BACK_TIMEOUT_MS = 1200;

    private final AccessibilityService service;
    private final WindowManager windowManager;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable hideNow = this::hideNow;
    private final View view; // built once, so showing it is quick
    private boolean showing = false;
    private boolean goingBack = false;

    MonkGateOverlay(AccessibilityService service) {
        this.service = service;
        this.windowManager = (WindowManager) service.getSystemService(AccessibilityService.WINDOW_SERVICE);
        this.view = buildView();
    }

    /** Covers the screen until {@link #hideSoon()}, or until the lock ends. */
    void show(long lockEndsAtMs) {
        handler.removeCallbacks(hideNow);
        goingBack = false;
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

    /** True once Go Back is tapped, until the gate is gone. */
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

    private View buildView() {
        // ── Layout ────────────────────────────────────────────────────────────
        LinearLayout root = new LinearLayout(service);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER);
        root.setBackgroundColor(Color.parseColor("#F8F6F3"));
        int pad = dpToPx(32);
        root.setPadding(pad, pad, pad, pad);

        TextView emoji = new TextView(service);
        emoji.setText("🧘");
        emoji.setTextSize(56);
        emoji.setGravity(Gravity.CENTER);

        TextView title = new TextView(service);
        title.setText("Focus Lock Active");
        title.setTextSize(22);
        title.setTypeface(null, Typeface.BOLD);
        title.setTextColor(Color.parseColor("#171534"));
        title.setGravity(Gravity.CENTER);
        title.setPadding(0, dpToPx(20), 0, dpToPx(10));

        TextView body = new TextView(service);
        body.setText("This app is locked during your focus session.\nStay the course — the discomfort is temporary.");
        body.setTextSize(15);
        body.setTextColor(Color.parseColor("#6D6B80"));
        body.setGravity(Gravity.CENTER);
        body.setLineSpacing(dpToPx(4), 1f);
        body.setPadding(0, 0, 0, dpToPx(36));

        Button goBack = new Button(service);
        goBack.setText("← Go Back");
        goBack.setTextColor(Color.WHITE);
        goBack.setTextSize(15);
        goBack.setTypeface(null, Typeface.BOLD);
        goBack.setBackgroundColor(Color.parseColor("#221B6B"));
        int btnPadH = dpToPx(32);
        int btnPadV = dpToPx(16);
        goBack.setPadding(btnPadH, btnPadV, btnPadH, btnPadV);
        // The gate stays up until the home screen reports in, so the locked app isn't seen again
        goBack.setOnClickListener(v -> {
            if (!service.performGlobalAction(AccessibilityService.GLOBAL_ACTION_HOME)) return;
            goingBack = true;
            handler.removeCallbacks(hideNow);
            handler.postDelayed(hideNow, GO_BACK_TIMEOUT_MS);
        });

        root.addView(emoji);
        root.addView(title);
        root.addView(body);
        root.addView(goBack);

        return root;
    }

    private int dpToPx(int dp) {
        float density = service.getResources().getDisplayMetrics().density;
        return Math.round(dp * density);
    }
}
