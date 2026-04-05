package com.zenfocus;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.AccessibilityServiceInfo;
import android.content.Intent;
import android.content.SharedPreferences;
import android.view.accessibility.AccessibilityEvent;

import org.json.JSONArray;

import java.text.SimpleDateFormat;
import java.util.Arrays;
import java.util.Date;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

/**
 * Detects when a social media app comes to foreground.
 * Always counts social media opens as distractions (no lock required).
 * When a lock is active, also shows the MonkGate overlay.
 *
 * Performance note: SharedPreferences is read lazily and cached in-memory
 * for CACHE_TTL_MS milliseconds so that rapid window events (e.g. animated
 * transitions) don't hammer the disk on every callback.
 */
public class ZenFocusAccessibilityService extends AccessibilityService {

    private static final String PREFS_NAME        = "ZenFocusPrefs";
    private static final String KEY_LOCKED_APPS   = "locked_apps";
    private static final String KEY_LOCK_ACTIVE   = "lock_active";
    private static final String KEY_ENDS_AT       = "lock_ends_at";
    private static final String KEY_DISTRACTION_COUNT = "distraction_count";
    private static final String KEY_DISTRACTION_DATE  = "distraction_date";

    /** Re-read SharedPreferences at most once every 5 seconds. */
    private static final long CACHE_TTL_MS = 5_000;

    // All social media packages we always track
    private static final Set<String> SOCIAL_PACKAGES = new HashSet<>(Arrays.asList(
        "com.instagram.android",
        "com.google.android.youtube",
        "com.twitter.android",
        "com.zhiliaoapp.musically",
        "com.reddit.frontpage",
        "com.facebook.katana",
        "com.snapchat.android",
        "com.linkedin.android"
    ));

    // volatile ensures the main thread and the accessibility thread both see
    // the latest value without introducing a full synchronised block.
    private volatile String lastTrackedPkg = "";

    // In-memory cache for lock state (avoids per-event disk reads)
    private volatile boolean cachedLockActive = false;
    private volatile long    cachedEndsAtMs   = 0;
    private volatile Set<String> cachedLockedPackages = new HashSet<>();
    private long lastCacheRefreshMs = 0;

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        if (event.getEventType() != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return;

        CharSequence packageName = event.getPackageName();
        if (packageName == null) return;

        String pkg = packageName.toString();
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);

        // ── Always track social media opens as distractions ──────────────────
        if (SOCIAL_PACKAGES.contains(pkg) && !pkg.equals(lastTrackedPkg)) {
            lastTrackedPkg = pkg;
            incrementDailyDistraction(prefs);
        } else if (!SOCIAL_PACKAGES.contains(pkg)) {
            // Reset so re-opening the same app after leaving counts again
            lastTrackedPkg = "";
        }

        // ── Monk Gate overlay (only when lock is active) ─────────────────────
        refreshCacheIfNeeded(prefs);
        if (!cachedLockActive) return;

        // Check expiry
        if (cachedEndsAtMs > 0 && System.currentTimeMillis() > cachedEndsAtMs) {
            // Lock has expired — clear it and invalidate cache immediately
            prefs.edit()
                .putBoolean(KEY_LOCK_ACTIVE, false)
                .remove(KEY_LOCKED_APPS)
                .remove(KEY_ENDS_AT)
                .apply();
            cachedLockActive = false;
            cachedEndsAtMs   = 0;
            cachedLockedPackages = new HashSet<>();
            return;
        }

        if (cachedLockedPackages.contains(pkg)) {
            Intent intent = new Intent(this, MonkGateService.class);
            intent.putExtra("blocked_package", pkg);
            intent.putExtra("ends_at", String.valueOf(cachedEndsAtMs));
            startService(intent);
        }
    }

    /**
     * Refreshes the in-memory lock-state cache from SharedPreferences,
     * but at most once every CACHE_TTL_MS milliseconds.
     */
    private void refreshCacheIfNeeded(SharedPreferences prefs) {
        long now = System.currentTimeMillis();
        if (now - lastCacheRefreshMs < CACHE_TTL_MS) return;
        lastCacheRefreshMs = now;

        cachedLockActive = prefs.getBoolean(KEY_LOCK_ACTIVE, false);
        String endsAtStr = prefs.getString(KEY_ENDS_AT, null);
        if (endsAtStr != null) {
            try {
                cachedEndsAtMs = Long.parseLong(endsAtStr);
            } catch (NumberFormatException ignored) {
                cachedEndsAtMs = 0;
            }
        } else {
            cachedEndsAtMs = 0;
        }
        cachedLockedPackages = getLockedPackages(
            prefs.getString(KEY_LOCKED_APPS, "[]")
        );
    }

    private void incrementDailyDistraction(SharedPreferences prefs) {
        String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
        String storedDate = prefs.getString(KEY_DISTRACTION_DATE, "");
        int count = storedDate.equals(today) ? prefs.getInt(KEY_DISTRACTION_COUNT, 0) : 0;
        prefs.edit()
            .putString(KEY_DISTRACTION_DATE, today)
            .putInt(KEY_DISTRACTION_COUNT, count + 1)
            .apply();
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
     * Maps app IDs ("instagram", "youtube" …) to their package names.
     */
    private Set<String> getLockedPackages(String json) {
        Set<String> packages = new HashSet<>();
        try {
            JSONArray arr = new JSONArray(json);
            for (int i = 0; i < arr.length(); i++) {
                String pkg = appIdToPackage(arr.getString(i));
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
