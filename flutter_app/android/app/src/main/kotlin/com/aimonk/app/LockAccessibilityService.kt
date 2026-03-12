package com.aimonk.app

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.AccessibilityServiceInfo
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.view.accessibility.AccessibilityEvent
import org.json.JSONArray

/**
 * Monitors app foreground events and launches LockOverlayActivity
 * whenever a locked app comes to the foreground.
 *
 * Lock state is stored in SharedPreferences by FocusLockPlugin (via Flutter).
 * Key: "aimonk_locked_apps"  → JSON array of package names
 * Key: "aimonk_lock_ends_at" → epoch millis (Long)
 */
class LockAccessibilityService : AccessibilityService() {

    private lateinit var prefs: SharedPreferences
    private var lastBlockedPackage: String = ""

    override fun onCreate() {
        super.onCreate()
        prefs = getSharedPreferences("aimonk_lock", Context.MODE_PRIVATE)
    }

    override fun onServiceConnected() {
        serviceInfo = AccessibilityServiceInfo().apply {
            eventTypes = AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED
            feedbackType = AccessibilityServiceInfo.FEEDBACK_GENERIC
            flags = AccessibilityServiceInfo.FLAG_REPORT_VIEW_IDS
            notificationTimeout = 100
        }
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event?.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return
        val packageName = event.packageName?.toString() ?: return

        // Skip our own app
        if (packageName == "com.aimonk.app") return

        if (isLocked(packageName)) {
            // Avoid launching multiple overlays for the same package
            if (lastBlockedPackage == packageName) return
            lastBlockedPackage = packageName
            launchOverlay(packageName)
        } else {
            lastBlockedPackage = ""
        }
    }

    private fun isLocked(packageName: String): Boolean {
        val endsAtMs = prefs.getLong("aimonk_lock_ends_at", 0L)
        if (endsAtMs == 0L || System.currentTimeMillis() > endsAtMs) return false

        val appsJson = prefs.getString("aimonk_locked_apps", "[]") ?: return false
        return try {
            val arr = JSONArray(appsJson)
            (0 until arr.length()).any { arr.getString(it) == packageName }
        } catch (e: Exception) {
            false
        }
    }

    private fun launchOverlay(blockedPackage: String) {
        val endsAtMs = prefs.getLong("aimonk_lock_ends_at", 0L)
        val intent = Intent(this, LockOverlayActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_SINGLE_TOP or
                    Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra("blocked_package", blockedPackage)
            putExtra("ends_at_ms", endsAtMs)
        }
        startActivity(intent)
    }

    override fun onInterrupt() {}
}
