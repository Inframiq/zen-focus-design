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
 * Displays a full-screen system overlay when the user opens a locked app.
 * Requires SYSTEM_ALERT_WINDOW permission.
 */
public class MonkGateService extends Service {

    private View overlayView;
    private WindowManager windowManager;

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (!Settings.canDrawOverlays(this)) {
            stopSelf();
            return START_NOT_STICKY;
        }

        // Don't stack multiple overlays
        if (overlayView != null) return START_NOT_STICKY;

        windowManager = (WindowManager) getSystemService(WINDOW_SERVICE);

        // ── Layout ────────────────────────────────────────────────────────────
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER);
        root.setBackgroundColor(Color.parseColor("#F8F6F3"));
        int pad = dpToPx(32);
        root.setPadding(pad, pad, pad, pad);

        TextView emoji = new TextView(this);
        emoji.setText("🧘");
        emoji.setTextSize(56);
        emoji.setGravity(Gravity.CENTER);

        TextView title = new TextView(this);
        title.setText("Focus Lock Active");
        title.setTextSize(22);
        title.setTypeface(null, Typeface.BOLD);
        title.setTextColor(Color.parseColor("#171534"));
        title.setGravity(Gravity.CENTER);
        title.setPadding(0, dpToPx(20), 0, dpToPx(10));

        TextView body = new TextView(this);
        body.setText("This app is locked during your focus session.\nStay the course — the discomfort is temporary.");
        body.setTextSize(15);
        body.setTextColor(Color.parseColor("#6D6B80"));
        body.setGravity(Gravity.CENTER);
        body.setLineSpacing(dpToPx(4), 1f);
        body.setPadding(0, 0, 0, dpToPx(36));

        Button goBack = new Button(this);
        goBack.setText("← Go Back");
        goBack.setTextColor(Color.WHITE);
        goBack.setTextSize(15);
        goBack.setTypeface(null, Typeface.BOLD);
        goBack.setBackgroundColor(Color.parseColor("#221B6B"));
        int btnPadH = dpToPx(32);
        int btnPadV = dpToPx(16);
        goBack.setPadding(btnPadH, btnPadV, btnPadH, btnPadV);
        goBack.setOnClickListener(v -> {
            // Send user to home screen
            Intent homeIntent = new Intent(Intent.ACTION_MAIN);
            homeIntent.addCategory(Intent.CATEGORY_HOME);
            homeIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(homeIntent);
            stopSelf();
        });

        root.addView(emoji);
        root.addView(title);
        root.addView(body);
        root.addView(goBack);

        // ── Window params ─────────────────────────────────────────────────────
        int overlayType = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                : WindowManager.LayoutParams.TYPE_PHONE;

        WindowManager.LayoutParams params = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.MATCH_PARENT,
                WindowManager.LayoutParams.MATCH_PARENT,
                overlayType,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                        | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
                        | WindowManager.LayoutParams.FLAG_FULLSCREEN,
                PixelFormat.OPAQUE
        );
        params.gravity = Gravity.TOP | Gravity.START;

        overlayView = root;
        windowManager.addView(overlayView, params);

        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() {
        if (overlayView != null && windowManager != null) {
            windowManager.removeView(overlayView);
            overlayView = null;
        }
        super.onDestroy();
    }

    private int dpToPx(int dp) {
        float density = getResources().getDisplayMetrics().density;
        return Math.round(dp * density);
    }
}
