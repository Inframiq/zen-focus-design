import 'dart:convert';
import 'dart:io';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:timezone/timezone.dart' as tz;
import '../core/constants.dart';

// Callback for notification taps — set by main.dart before runApp
typedef NotificationTapCallback = void Function(Map<String, dynamic> payload);

class LocalNotificationService {
  static final _plugin = FlutterLocalNotificationsPlugin();
  static NotificationTapCallback? onTap;

  static Future<void> init({NotificationTapCallback? tapCallback}) async {
    onTap = tapCallback;

    const android = AndroidInitializationSettings('@mipmap/ic_launcher');
    const ios = DarwinInitializationSettings(
      requestAlertPermission: true,
      requestBadgePermission: true,
      requestSoundPermission: true,
    );

    await _plugin.initialize(
      const InitializationSettings(android: android, iOS: ios),
      onDidReceiveNotificationResponse: _onNotificationTap,
    );

    // Create Android high-priority channel for monk interventions
    if (Platform.isAndroid) {
      await _plugin
          .resolvePlatformSpecificImplementation<
              AndroidFlutterLocalNotificationsPlugin>()
          ?.createNotificationChannel(const AndroidNotificationChannel(
            'ai_monk_intervention',
            'Monk Interventions',
            description: 'AI Monk mindfulness nudges',
            importance: Importance.high,
            playSound: true,
          ));
    }
  }

  static void _onNotificationTap(NotificationResponse response) {
    if (response.payload == null || onTap == null) return;
    try {
      final data = jsonDecode(response.payload!) as Map<String, dynamic>;
      onTap!(data);
    } catch (_) {}
  }

  /// Fires an immediate local notification for an AI Monk intervention.
  static Future<void> showIntervention({
    required String title,
    required String body,
    String? payload,
  }) async {
    await _plugin.show(
      // Unique ID from timestamp (avoids stacking identical IDs)
      DateTime.now().millisecondsSinceEpoch ~/ 1000 & 0x7FFFFFFF,
      title,
      body,
      NotificationDetails(
        android: const AndroidNotificationDetails(
          'ai_monk_intervention',
          'Monk Interventions',
          importance: Importance.high,
          priority: Priority.high,
          // No full-screen intent — respect user, don't lock-screen intrude
          fullScreenIntent: false,
          styleInformation: BigTextStyleInformation(''),
        ),
        iOS: DarwinNotificationDetails(
          presentAlert: true,
          presentBadge: false,
          presentSound: true,
          sound: 'monk_bell.aiff',
          interruptionLevel: InterruptionLevel.active,
        ),
      ),
      payload: payload,
    );
  }

  /// iOS only: schedule daily reminders at high-risk scroll hours.
  static Future<void> scheduleHighRiskReminders() async {
    if (!Platform.isIOS) return;

    // Cancel any previously scheduled
    await _plugin.cancelAll();

    for (final hour in AppConstants.highRiskHours) {
      final scheduledDate = _nextInstanceOfHour(hour);
      await _plugin.zonedSchedule(
        hour, // stable ID per hour
        _highRiskTitles[hour % _highRiskTitles.length],
        _highRiskBodies[hour % _highRiskBodies.length],
        scheduledDate,
        const NotificationDetails(
          iOS: DarwinNotificationDetails(
            presentAlert: true,
            presentSound: true,
            sound: 'monk_bell.aiff',
          ),
        ),
        androidScheduleMode: AndroidScheduleMode.exactAllowWhileIdle,
        uiLocalNotificationDateInterpretation:
            UILocalNotificationDateInterpretation.absoluteTime,
        matchDateTimeComponents: DateTimeComponents.time,
      );
    }
  }

  static tz.TZDateTime _nextInstanceOfHour(int hour) {
    final now = tz.TZDateTime.now(tz.local);
    var scheduled =
        tz.TZDateTime(tz.local, now.year, now.month, now.day, hour);
    if (scheduled.isBefore(now)) {
      scheduled = scheduled.add(const Duration(days: 1));
    }
    return scheduled;
  }

  // Rotating monk-voiced messages for iOS scheduled notifications
  static const _highRiskTitles = [
    'The evening pulls.',
    'Notice the reach.',
    'This hour is predictable.',
    'The phone is open again.',
  ];

  static const _highRiskBodies = [
    'You know what happens here. Return to something real.',
    'What are you looking for? It is not in there.',
    'Three minutes of stillness changes this entire night.',
    'Put it down. Open the Monk instead.',
  ];
}
