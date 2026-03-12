package com.aimonk.app

import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)

        // Usage stats channel (screen time monitoring)
        MethodChannel(
            flutterEngine.dartExecutor.binaryMessenger,
            UsageStatsPlugin.CHANNEL
        ).setMethodCallHandler { call, result ->
            UsageStatsPlugin(this).handle(call, result)
        }

        // Focus lock channel (app blocking)
        MethodChannel(
            flutterEngine.dartExecutor.binaryMessenger,
            FocusLockPlugin.CHANNEL
        ).setMethodCallHandler { call, result ->
            FocusLockPlugin(this).handle(call, result)
        }
    }
}
