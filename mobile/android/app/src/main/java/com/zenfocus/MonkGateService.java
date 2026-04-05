package com.zenfocus;

import android.app.Service;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.os.Build;
import android.os.IBinder;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * Uses SYSTEM_ALERT_WINDOW to show a full-screen overlay whenever a locked
 * app is detected in the foreground. The user must open Zen Focus and do a
 * reflection to unlock.
 */
public class MonkGateService extends Service {

    private WindowManager windowManager;
    private View overlayView;

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        // Guard: if the overlay permission was revoked after the service was
        // started, adding the view would throw a fatal exception.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
                && !Settings.canDrawOverlays(this)) {
            stopSelf();
            return START_NOT_STICKY;
        }

        String blockedPackage = intent != null ? intent.getStringExtra("blocked_package") : "";
        String appName = packageToName(blockedPackage);

        // Remove any stale overlay before adding a new one
        removeOverlay();

        windowManager = (WindowManager) getSystemService(WINDOW_SERVICE);

        // Root layout
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER);
        root.setBackgroundColor(Color.parseColor("#EE0F0F1A")); // near-opaque dark

        int pad = dpToPx(32);
        root.setPadding(pad, pad, pad, pad);

        // Lock emoji
        TextView lockEmoji = new TextView(this);
        lockEmoji.setText("\uD83D\uDD12"); // 🔒
        lockEmoji.setTextSize(56);
        lockEmoji.setGravity(Gravity.CENTER);
        lockEmoji.setPadding(0, 0, 0, dpToPx(16));
        root.addView(lockEmoji);

        // Title
        TextView title = new TextView(this);
        title.setText("App Locked");
        title.setTextColor(Color.WHITE);
        title.setTextSize(28);
        title.setGravity(Gravity.CENTER);
        title.setTypeface(null, Typeface.BOLD);
        title.setPadding(0, 0, 0, dpToPx(12));
        root.addView(title);

        // Subtitle
        TextView subtitle = new TextView(this);
        subtitle.setText(appName + " is locked by Zen Focus.\n\nTo unlock, open Zen Focus and reflect with the monk.");
        subtitle.setTextColor(Color.parseColor("#AAB0B8"));
        subtitle.setTextSize(15);
        subtitle.setGravity(Gravity.CENTER);
        subtitle.setLineSpacing(6, 1);
        subtitle.setPadding(0, 0, 0, dpToPx(32));
        root.addView(subtitle);

        // Open Zen Focus button
        Button openBtn = new Button(this);
        openBtn.setText("Reflect & Unlock \u2192");
        openBtn.setTextColor(Color.WHITE);
        openBtn.setBackgroundColor(Color.parseColor("#3B3B8F"));
        openBtn.setPadding(dpToPx(24), dpToPx(14), dpToPx(24), dpToPx(14));
        openBtn.setOnClickListener(v -> {
            Intent launchIntent = getPackageManager().getLaunchIntentForPackage(getPackageName());
            if (launchIntent != null) {
                launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                launchIntent.putExtra("navigate_to", "lock");
                startActivity(launchIntent);
            }
            removeOverlay();
            stopSelf();
        });
        root.addView(openBtn);

        // Back to home button
        Button homeBtn = new Button(this);
        homeBtn.setText("Go back home");
        homeBtn.setTextColor(Color.parseColor("#6B6B8A"));
        homeBtn.setBackgroundColor(Color.TRANSPARENT);
        homeBtn.setPadding(dpToPx(24), dpToPx(10), dpToPx(24), dpToPx(10));
        homeBtn.setOnClickListener(v -> {
            Intent homeIntent = new Intent(Intent.ACTION_MAIN);
            homeIntent.addCategory(Intent.CATEGORY_HOME);
            homeIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(homeIntent);
            removeOverlay();
            stopSelf();
        });
        root.addView(homeBtn);

        WindowManager.LayoutParams params = new WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
                | WindowManager.LayoutParams.FLAG_FULLSCREEN,
            PixelFormat.TRANSLUCENT
        );

        try {
            overlayView = root;
            windowManager.addView(root, params);
        } catch (Exception e) {
            // Overlay permission may have been revoked between the check above
            // and the addView call — handle gracefully.
            overlayView = null;
            stopSelf();
        }

        return START_NOT_STICKY;
    }

    private void removeOverlay() {
        if (overlayView != null && windowManager != null) {
            try {
                windowManager.removeView(overlayView);
            } catch (Exception ignored) {}
            overlayView = null;
        }
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }

    @Override
    public void onDestroy() {
        removeOverlay();
        super.onDestroy();
    }

    private String packageToName(String pkg) {
        if (pkg == null) return "This app";
        switch (pkg) {
            case "com.instagram.android":      return "Instagram";
            case "com.google.android.youtube": return "YouTube";
            case "com.twitter.android":        return "Twitter / X";
            case "com.zhiliaoapp.musically":   return "TikTok";
            case "com.reddit.frontpage":       return "Reddit";
            case "com.facebook.katana":        return "Facebook";
            case "com.snapchat.android":       return "Snapchat";
            case "com.linkedin.android":       return "LinkedIn";
            default:                           return "This app";
        }
    }

    private int dpToPx(int dp) {
        float density = getResources().getDisplayMetrics().density;
        return Math.round(dp * density);
    }
}
