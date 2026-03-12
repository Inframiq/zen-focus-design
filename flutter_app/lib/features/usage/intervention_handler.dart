import 'dart:convert';
import '../../services/local_notification_service.dart';
import 'usage_models.dart';

class InterventionHandler {
  static Future<void> fire(InterventionDecision decision) async {
    await LocalNotificationService.showIntervention(
      title: decision.notificationTitle,
      body: decision.notificationBody,
      payload: jsonEncode({
        'type': 'intervention',
        'conversation_id': decision.conversationId,
        'preload_message': decision.coachPreloadMessage,
        'urgency': decision.urgency,
      }),
    );
  }
}
