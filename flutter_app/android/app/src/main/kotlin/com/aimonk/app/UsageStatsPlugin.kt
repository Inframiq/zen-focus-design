package com.aimonk.app

import android.app.AppOpsManager
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.provider.Settings
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel

class UsageStatsPlugin(private val context: Context) {

    companion object {
        const val CHANNEL = "com.aimonk.app/usage_stats"

        // All apps in this set are classified as is_social = true
        val SOCIAL_PACKAGES = setOf(
            "com.instagram.android",
            "com.facebook.katana",
            "com.twitter.android",
            "com.zhiliaoapp.musically",       // TikTok
            "com.snapchat.android",
            "com.reddit.frontpage",
            "com.pinterest",
            "com.linkedin.android",
            "com.google.android.youtube",
            "com.facebook.orca",              // Messenger
            "com.whatsapp",
            "org.telegram.messenger",
        )
    }

    fun handle(call: MethodCall, result: MethodChannel.Result) {
        when (call.method) {
            "hasPermission"    -> result.success(hasUsagePermission())
            "requestPermission" -> { openUsageSettings(); result.success(null) }
            "getUsageDelta"    -> {
                val windowMinutes = call.argument<Int>("windowMinutes") ?: 5
                result.success(getUsageDelta(windowMinutes))
            }
            else -> result.notImplemented()
        }
    }

    private fun hasUsagePermission(): Boolean {
        val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
        val mode = appOps.checkOpNoThrow(
            AppOpsManager.OPSTR_GET_USAGE_STATS,
            android.os.Process.myUid(),
            context.packageName
        )
        return mode == AppOpsManager.MODE_ALLOWED
    }

    private fun openUsageSettings() {
        val intent = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK
        }
        context.startActivity(intent)
    }

    private fun getUsageDelta(windowMinutes: Int): List<Map<String, Any>> {
        val usageStatsManager =
            context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
        val endTime = System.currentTimeMillis()
        val startTime = endTime - (windowMinutes * 60 * 1000L)

        val stats = usageStatsManager.queryUsageStats(
            UsageStatsManager.INTERVAL_BEST, startTime, endTime
        ) ?: return emptyList()

        val pm = context.packageManager
        return stats
            .filter { it.totalTimeInForeground > 10_000L } // ignore <10s blips
            .mapNotNull { stat ->
                val label = try {
                    pm.getApplicationLabel(
                        pm.getApplicationInfo(stat.packageName, PackageManager.GET_META_DATA)
                    ).toString()
                } catch (_: PackageManager.NameNotFoundException) {
                    return@mapNotNull null // skip uninstalled packages
                }

                mapOf(
                    "package_name"       to stat.packageName,
                    "app_label"          to label,
                    "foreground_minutes" to (stat.totalTimeInForeground / 60_000.0),
                    "is_social"          to SOCIAL_PACKAGES.contains(stat.packageName),
                )
            }
    }
}
