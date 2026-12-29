package com.zenfocus;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.provider.Settings;

import androidx.annotation.NonNull;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.ReadableArray;
import com.facebook.react.bridge.WritableArray;
import com.facebook.react.bridge.WritableMap;

import expo.modules.notifications.service.NotificationsService;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

public class AccessibilityServiceModule extends ReactContextBaseJavaModule {

    static final String PREFS_NAME = "ZenFocusPrefs";

    public AccessibilityServiceModule(ReactApplicationContext context) {
        super(context);
    }

    @NonNull
    @Override
    public String getName() {
        return "AccessibilityServiceModule";
    }

    /** True once the user has agreed to it in the app and turned the service on. */
    @ReactMethod
    public void isAccessibilityEnabled(Promise promise) {
        try {
            promise.resolve(hasConsent(getReactApplicationContext()) && isServiceOn());
        } catch (Exception e) {
            promise.reject("ERROR", e.getMessage(), e);
        }
    }

    /** Whether the service is on in settings, agreed to or not. */
    @ReactMethod
    public void isAccessibilityServiceOn(Promise promise) {
        try {
            promise.resolve(isServiceOn());
        } catch (Exception e) {
            promise.reject("ERROR", e.getMessage(), e);
        }
    }

    /** The user's answer to the in-app disclosure. The service does nothing until it's yes. */
    @ReactMethod
    public void setAccessibilityConsent(boolean agreed, Promise promise) {
        getReactApplicationContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit().putBoolean("accessibility_consent", agreed).apply();
        promise.resolve(true);
    }

    static boolean hasConsent(Context context) {
        return context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .getBoolean("accessibility_consent", false);
    }

    private boolean isServiceOn() {
        Context context = getReactApplicationContext();
        String serviceName = context.getPackageName() + "/" +
                ZenFocusAccessibilityService.class.getName();
        String enabledServices = Settings.Secure.getString(
                context.getContentResolver(),
                Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
        );
        return enabledServices != null && enabledServices.contains(serviceName);
    }

    @ReactMethod
    public void openAccessibilitySettings(Promise promise) {
        try {
            Intent intent = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getReactApplicationContext().startActivity(intent);
            promise.resolve(true);
        } catch (Exception e) {
            promise.reject("ERROR", e.getMessage(), e);
        }
    }

    /** Usage access lets the gate cover a locked app before the app has finished starting. */
    @ReactMethod
    public void hasUsageAccess(Promise promise) {
        promise.resolve(HomeWatcher.isAllowed(getReactApplicationContext()));
    }

    @ReactMethod
    public void openUsageAccessSettings(Promise promise) {
        Context context = getReactApplicationContext();
        Intent intent = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS,
                Uri.parse("package:" + context.getPackageName()));
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            context.startActivity(intent);
        } catch (RuntimeException e) { // some phones only have the full list
            try {
                context.startActivity(intent.setData(null));
            } catch (RuntimeException e2) {
                promise.reject("ERROR", e2.getMessage(), e2);
                return;
            }
        }
        promise.resolve(true);
    }

    /** The social apps on this phone, as { id, icon }. */
    @ReactMethod
    public void getInstalledSocialApps(Promise promise) {
        try {
            Context context = getReactApplicationContext();
            WritableArray apps = Arguments.createArray();
            for (String id : SocialApps.ids()) {
                String pkg = SocialApps.installedPackage(context, id);
                if (pkg == null) continue;
                WritableMap app = Arguments.createMap();
                app.putString("id", id);
                app.putString("icon", SocialApps.icon(context, pkg));
                apps.pushMap(app);
            }
            promise.resolve(apps);
        } catch (Exception e) {
            promise.reject("ERROR", e.getMessage(), e);
        }
    }

    /**
     * Writes the active lock configuration to SharedPreferences.
     * The AccessibilityService reads this on every window change.
     *
     * @param apps      ReadableArray of app-id strings (e.g. "instagram", "youtube")
     * @param endsAtMs  Unix timestamp in milliseconds when the lock expires
     */
    @ReactMethod
    public void setActiveLock(ReadableArray apps, double endsAtMs, Promise promise) {
        try {
            SharedPreferences prefs = getReactApplicationContext()
                    .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            Set<String> appSet = new HashSet<>();
            for (int i = 0; i < apps.size(); i++) {
                appSet.add(apps.getString(i));
            }
            prefs.edit()
                    .putStringSet("locked_apps", appSet)
                    .putLong("lock_ends_at_ms", (long) endsAtMs)
                    .putBoolean("lock_active", true)
                    .apply();
            promise.resolve(true);
        } catch (Exception e) {
            promise.reject("ERROR", e.getMessage(), e);
        }
    }

    /** Removes the active lock from SharedPreferences. */
    @ReactMethod
    public void clearLock(Promise promise) {
        try {
            SharedPreferences prefs = getReactApplicationContext()
                    .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            prefs.edit()
                    .remove("locked_apps")
                    .remove("lock_ends_at_ms")
                    .putBoolean("lock_active", false)
                    .apply();
            promise.resolve(true);
        } catch (Exception e) {
            promise.reject("ERROR", e.getMessage(), e);
        }
    }

    /**
     * Makes an already scheduled notification fire like an alarm clock's. Some phones
     * (ColorOS) deliver every other kind of alarm late, even exact ones. It has the same
     * PendingIntent as Expo's own alarm, so it replaces it, and cancelling the
     * notification cancels this too.
     */
    @ReactMethod
    public void setAlarmClock(String notificationId, double atMs, Promise promise) {
        try {
            Context context = getReactApplicationContext();
            PendingIntent open = PendingIntent.getActivity(
                    context, 0,
                    context.getPackageManager().getLaunchIntentForPackage(context.getPackageName()),
                    PendingIntent.FLAG_IMMUTABLE);
            ((AlarmManager) context.getSystemService(Context.ALARM_SERVICE)).setAlarmClock(
                    new AlarmManager.AlarmClockInfo((long) atMs, open),
                    NotificationsService.Companion.createNotificationTrigger(context, notificationId));
            promise.resolve(true);
        } catch (Exception e) {
            promise.reject("ERROR", e.getMessage(), e);
        }
    }

    /** Returns today's distraction count. Resets automatically at midnight. */
    @ReactMethod
    public void getDistractionCount(Promise promise) {
        try {
            SharedPreferences prefs = getReactApplicationContext()
                    .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
            String storedDate = prefs.getString("distraction_date", "");
            int count = today.equals(storedDate) ? prefs.getInt("distraction_count", 0) : 0;
            promise.resolve(count);
        } catch (Exception e) {
            promise.resolve(0);
        }
    }

    /** Resets today's distraction count to zero. */
    @ReactMethod
    public void resetDistractionCount(Promise promise) {
        try {
            SharedPreferences prefs = getReactApplicationContext()
                    .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
            prefs.edit()
                    .putString("distraction_date", today)
                    .putInt("distraction_count", 0)
                    .apply();
            promise.resolve(true);
        } catch (Exception e) {
            promise.reject("ERROR", e.getMessage(), e);
        }
    }
}
