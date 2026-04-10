package com.zenfocus;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.AccessibilityServiceInfo;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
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

    private String lastPackage = "";

    @Override
    protected void onServiceConnected() {
        AccessibilityServiceInfo info = new AccessibilityServiceInfo();
        info.eventTypes = AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED;
        info.feedbackType = AccessibilityServiceInfo.FEEDBACK_GENERIC;
        info.notificationTimeout = 100;
        setServiceInfo(info);
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        if (event.getEventType() != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return;

        CharSequence pkgSeq = event.getPackageName();
        if (pkgSeq == null) return;
        String pkg = pkgSeq.toString();

        // Ignore repeated events for same package
        if (pkg.equals(lastPackage)) return;
        lastPackage = pkg;

        SharedPreferences prefs = getSharedPreferences(
                AccessibilityServiceModule.PREFS_NAME, Context.MODE_PRIVATE);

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
        boolean lockActive = prefs.getBoolean("lock_active", false);
        if (!lockActive) return;

        // Auto-expire lock if time has passed
        long endsAtMs = prefs.getLong("lock_ends_at_ms", 0);
        if (endsAtMs > 0 && System.currentTimeMillis() > endsAtMs) {
            prefs.edit().putBoolean("lock_active", false).apply();
            return;
        }

        // Build the set of locked package names from locked app-ids
        Set<String> lockedAppIds = prefs.getStringSet("locked_apps", new HashSet<>());
        Set<String> lockedPackages = new HashSet<>();
        for (String id : lockedAppIds) {
            String mappedPkg = APP_ID_TO_PACKAGE.get(id);
            if (mappedPkg != null) lockedPackages.add(mappedPkg);
            // Also handle TikTok alternate package
            if ("tiktok".equals(id)) lockedPackages.add("com.ss.android.ugc.trill");
        }

        if (lockedPackages.contains(pkg)) {
            Intent intent = new Intent(this, MonkGateService.class);
            startService(intent);
        }
    }

    @Override
    public void onInterrupt() {}
}
