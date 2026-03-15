package com.zenfocus;

import android.content.ComponentName;
import android.content.Intent;
import android.content.SharedPreferences;
import android.provider.Settings;
import android.text.TextUtils;

import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.ReadableArray;

import org.json.JSONArray;

/**
 * Native module exposed to React Native.
 * Call from JS via NativeModules.AccessibilityServiceModule
 */
public class AccessibilityServiceModule extends ReactContextBaseJavaModule {

    private static final String PREFS_NAME = "ZenFocusPrefs";

    public AccessibilityServiceModule(ReactApplicationContext ctx) {
        super(ctx);
    }

    @Override
    public String getName() {
        return "AccessibilityServiceModule";
    }

    /** Check if our AccessibilityService is enabled. */
    @ReactMethod
    public void isAccessibilityEnabled(Promise promise) {
        try {
            String enabledServices = Settings.Secure.getString(
                getReactApplicationContext().getContentResolver(),
                Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
            );
            ComponentName ourService = new ComponentName(
                getReactApplicationContext(),
                ZenFocusAccessibilityService.class
            );
            boolean enabled = enabledServices != null
                && enabledServices.contains(ourService.flattenToString());
            promise.resolve(enabled);
        } catch (Exception e) {
            promise.resolve(false);
        }
    }

    /** Open Accessibility Settings so user can enable the service. */
    @ReactMethod
    public void openAccessibilitySettings(Promise promise) {
        try {
            Intent intent = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getReactApplicationContext().startActivity(intent);
            promise.resolve(true);
        } catch (Exception e) {
            promise.reject("ERROR", e.getMessage());
        }
    }

    /** Check if SYSTEM_ALERT_WINDOW permission is granted. */
    @ReactMethod
    public void canDrawOverlays(Promise promise) {
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.M) {
            promise.resolve(Settings.canDrawOverlays(getReactApplicationContext()));
        } else {
            promise.resolve(true);
        }
    }

    /** Open the "Draw over other apps" settings screen. */
    @ReactMethod
    public void openOverlaySettings(Promise promise) {
        try {
            Intent intent = new Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                android.net.Uri.parse("package:" + getReactApplicationContext().getPackageName())
            );
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getReactApplicationContext().startActivity(intent);
            promise.resolve(true);
        } catch (Exception e) {
            promise.reject("ERROR", e.getMessage());
        }
    }

    /**
     * Persist lock info to SharedPreferences so the AccessibilityService
     * can read it (it runs in a separate process/thread).
     */
    @ReactMethod
    public void setActiveLock(ReadableArray apps, double endsAtMs, Promise promise) {
        try {
            JSONArray arr = new JSONArray();
            for (int i = 0; i < apps.size(); i++) {
                arr.put(apps.getString(i));
            }
            SharedPreferences prefs = getReactApplicationContext()
                .getSharedPreferences(PREFS_NAME, 0);
            prefs.edit()
                .putBoolean("lock_active", true)
                .putString("locked_apps", arr.toString())
                .putString("lock_ends_at", String.valueOf((long) endsAtMs))
                .apply();
            promise.resolve(true);
        } catch (Exception e) {
            promise.reject("ERROR", e.getMessage());
        }
    }

    /** Clear the lock from SharedPreferences. */
    @ReactMethod
    public void clearLock(Promise promise) {
        try {
            getReactApplicationContext()
                .getSharedPreferences(PREFS_NAME, 0)
                .edit()
                .putBoolean("lock_active", false)
                .remove("locked_apps")
                .remove("lock_ends_at")
                .apply();
            promise.resolve(true);
        } catch (Exception e) {
            promise.reject("ERROR", e.getMessage());
        }
    }

    /** Return today's social media open count (resets at midnight automatically). */
    @ReactMethod
    public void getDistractionCount(Promise promise) {
        try {
            SharedPreferences prefs = getReactApplicationContext()
                .getSharedPreferences(PREFS_NAME, 0);
            String today = new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US)
                .format(new java.util.Date());
            String storedDate = prefs.getString("distraction_date", "");
            int count = storedDate.equals(today) ? prefs.getInt("distraction_count", 0) : 0;
            promise.resolve(count);
        } catch (Exception e) {
            promise.resolve(0);
        }
    }

    /** Reset today's distraction count to zero. */
    @ReactMethod
    public void resetDistractionCount(Promise promise) {
        try {
            String today = new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US)
                .format(new java.util.Date());
            getReactApplicationContext()
                .getSharedPreferences(PREFS_NAME, 0)
                .edit()
                .putString("distraction_date", today)
                .putInt("distraction_count", 0)
                .apply();
            promise.resolve(true);
        } catch (Exception e) {
            promise.reject("ERROR", e.getMessage());
        }
    }
}
