package com.zenfocus;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.AccessibilityServiceInfo;
import android.content.Intent;
import android.content.SharedPreferences;
import android.view.accessibility.AccessibilityEvent;

import org.json.JSONArray;

import java.util.HashSet;
import java.util.Set;

/**
 * Detects when a locked app comes to foreground.
 * When detected, launches MonkGateService to show the full-screen overlay.
 */
public class ZenFocusAccessibilityService extends AccessibilityService {

    private static final String PREFS_NAME = "ZenFocusPrefs";
    private static final String KEY_LOCKED_APPS = "locked_apps";
    private static final String KEY_LOCK_ACTIVE = "lock_active";
    private static final String KEY_ENDS_AT = "lock_ends_at";

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        if (event.getEventType() != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return;

        CharSequence packageName = event.getPackageName();
        if (packageName == null) return;

        String pkg = packageName.toString();

        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        boolean lockActive = prefs.getBoolean(KEY_LOCK_ACTIVE, false);
        if (!lockActive) return;

        // Check if lock has expired
        String endsAtStr = prefs.getString(KEY_ENDS_AT, null);
        if (endsAtStr != null) {
            try {
                long endsAt = Long.parseLong(endsAtStr);
                if (System.currentTimeMillis() > endsAt) {
                    // Lock expired — clear it
                    prefs.edit()
                        .putBoolean(KEY_LOCK_ACTIVE, false)
                        .remove(KEY_LOCKED_APPS)
                        .remove(KEY_ENDS_AT)
                        .apply();
                    return;
                }
            } catch (NumberFormatException ignored) {}
        }

        String lockedAppsJson = prefs.getString(KEY_LOCKED_APPS, "[]");
        Set<String> lockedPackages = getLockedPackages(lockedAppsJson);

        if (lockedPackages.contains(pkg)) {
            // User opened a locked app — show the Monk Gate overlay
            Intent intent = new Intent(this, MonkGateService.class);
            intent.putExtra("blocked_package", pkg);
            intent.putExtra("ends_at", endsAtStr);
            startService(intent);
        }
    }

    @Override
    public void onInterrupt() {}

    @Override
    protected void onServiceConnected() {
        AccessibilityServiceInfo info = new AccessibilityServiceInfo();
        info.eventTypes = AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED
                | AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED;
        info.feedbackType = AccessibilityServiceInfo.FEEDBACK_GENERIC;
        info.flags = AccessibilityServiceInfo.FLAG_INCLUDE_NOT_IMPORTANT_VIEWS;
        info.notificationTimeout = 100;
        setServiceInfo(info);
    }

    /**
     * Maps app IDs ("instagram", "youtube"…) to their package names.
     */
    private Set<String> getLockedPackages(String json) {
        Set<String> packages = new HashSet<>();
        try {
            JSONArray arr = new JSONArray(json);
            for (int i = 0; i < arr.length(); i++) {
                String appId = arr.getString(i);
                String pkg = appIdToPackage(appId);
                if (pkg != null) packages.add(pkg);
            }
        } catch (Exception ignored) {}
        return packages;
    }

    private String appIdToPackage(String appId) {
        switch (appId) {
            case "instagram": return "com.instagram.android";
            case "youtube":   return "com.google.android.youtube";
            case "twitter":   return "com.twitter.android";
            case "tiktok":    return "com.zhiliaoapp.musically";
            case "reddit":    return "com.reddit.frontpage";
            case "facebook":  return "com.facebook.katana";
            case "snapchat":  return "com.snapchat.android";
            case "linkedin":  return "com.linkedin.android";
            default:          return null;
        }
    }
}
