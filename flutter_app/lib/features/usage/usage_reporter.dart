import 'dart:io';
import 'dart:async';
import 'package:workmanager/workmanager.dart';
import '../../core/constants.dart';
import '../../core/api_client.dart';
import '../../core/auth_storage.dart';
import 'usage_channel.dart';
import 'usage_models.dart';
import 'intervention_handler.dart';

/// Entry point for WorkManager background tasks.
/// Must be a top-level function annotated with @pragma.
@pragma('vm:entry-point')
void callbackDispatcher() {
  Workmanager().executeTask((taskName, inputData) async {
    if (taskName == AppConstants.workManagerTaskId) {
      await UsageReporter.runReport();
    }
    return true;
  });
}

class UsageReporter {
  static Timer? _foregroundTimer;

  /// Call this once after user logs in.
  static void startMonitoring() {
    _scheduleBackground();
    _startForegroundPolling();
  }

  static void stopMonitoring() {
    _foregroundTimer?.cancel();
    Workmanager().cancelByTag(AppConstants.workManagerTaskTag);
  }

  /// Background polling via WorkManager (15-min minimum on modern Android).
  static void _scheduleBackground() {
    if (!Platform.isAndroid) return;
    Workmanager().registerPeriodicTask(
      AppConstants.workManagerTaskId,
      AppConstants.workManagerTaskId,
      tag: AppConstants.workManagerTaskTag,
      frequency: const Duration(minutes: 15),
      constraints: Constraints(networkType: NetworkType.connected),
      existingWorkPolicy: ExistingWorkPolicy.keep,
    );
  }

  /// Foreground polling every 5 minutes while the app is visible.
  /// This is the primary path for real-time intervention.
  static void _startForegroundPolling() {
    _foregroundTimer?.cancel();
    _foregroundTimer = Timer.periodic(
      const Duration(minutes: 5),
      (_) => runReport(),
    );
  }

  /// Core report logic — called from both background task and foreground timer.
  static Future<void> runReport() async {
    final token = await AuthStorage.getToken();
    if (token == null) return;

    // Android: read real usage data. iOS: send empty list (heartbeat).
    List<AppUsageDelta>? apps;
    if (Platform.isAndroid) {
      apps = await UsageChannel.getUsageDelta(windowMinutes: 5);
      if (apps == null) return; // Permission not granted — skip silently
    } else {
      apps = [];
    }

    final payload = {
      'platform': Platform.isAndroid ? 'android' : 'ios',
      'reported_at': DateTime.now().toUtc().toIso8601String(),
      'window_minutes': 5,
      'apps': apps.map((a) => a.toJson()).toList(),
    };

    final response = await ApiClient.post('/usage/report', payload, token: token);
    if (response == null) return;

    final interventionData =
        response['intervention'] as Map<String, dynamic>?;
    if (interventionData == null) return;

    final decision = InterventionDecision.fromJson(interventionData);
    if (decision.shouldIntervene) {
      await InterventionHandler.fire(decision);
    }
  }
}
