package com.aimonk.app

import android.accessibilityservice.AccessibilityServiceInfo
import android.content.Context
import android.content.Intent
import android.provider.Settings
import android.view.accessibility.AccessibilityManager
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel
import org.json.JSONArray

/**
 * Platform channel handler for Focus Lock.
 * Channel: com.aimonk.app/focus_lock
 *
 * Methods:
 *   setLock(locked_apps: List<String>, ends_at_ms: Long)  — writes to SharedPreferences
 *   clearLock()                                            — clears SharedPreferences
 *   isAccessibilityEnabled()                              — returns bool
 *   openAccessibilitySettings()                           — opens Settings
 */
class FocusLockPlugin(private val context: Context) {

    companion object {
        const val CHANNEL = "com.aimonk.app/focus_lock"
        const val PREFS    = "aimonk_lock"
    }

    fun handle(call: MethodCall, result: MethodChannel.Result) {
        when (call.method) {
            "setLock"                 -> setLock(call, result)
            "clearLock"               -> clearLock(result)
            "isAccessibilityEnabled"  -> result.success(isAccessibilityEnabled())
            "openAccessibilitySettings" -> { openAccessibilitySettings(); result.success(null) }
            else -> result.notImplemented()
        }
    }

    private fun setLock(call: MethodCall, result: MethodChannel.Result) {
        val apps     = call.argument<List<String>>("locked_apps") ?: emptyList()
        val endsAtMs = call.argument<Long>("ends_at_ms")          ?: return result.error("BAD_ARGS", "ends_at_ms required", null)

        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        prefs.edit()
            .putString("aimonk_locked_apps", JSONArray(apps).toString())
            .putLong("aimonk_lock_ends_at", endsAtMs)
            .apply()

        result.success(null)
    }

    private fun clearLock(result: MethodChannel.Result) {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        prefs.edit()
            .remove("aimonk_locked_apps")
            .remove("aimonk_lock_ends_at")
            .apply()
        result.success(null)
    }

    private fun isAccessibilityEnabled(): Boolean {
        val am = context.getSystemService(Context.ACCESSIBILITY_SERVICE) as AccessibilityManager
        val services = am.getEnabledAccessibilityServiceList(AccessibilityServiceInfo.FEEDBACK_ALL_MASK)
        return services.any { it.resolveInfo.serviceInfo.packageName == context.packageName }
    }

    private fun openAccessibilitySettings() {
        val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK
        }
        context.startActivity(intent)
    }
}
