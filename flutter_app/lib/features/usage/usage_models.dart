class AppUsageDelta {
  final String packageName;
  final String appLabel;
  final double foregroundMinutes;
  final bool isSocial;

  const AppUsageDelta({
    required this.packageName,
    required this.appLabel,
    required this.foregroundMinutes,
    required this.isSocial,
  });

  factory AppUsageDelta.fromMap(Map<String, dynamic> m) => AppUsageDelta(
        packageName: m['package_name'] as String,
        appLabel: m['app_label'] as String,
        foregroundMinutes: (m['foreground_minutes'] as num).toDouble(),
        isSocial: m['is_social'] as bool,
      );

  Map<String, dynamic> toJson() => {
        'package_name': packageName,
        'app_label': appLabel,
        'foreground_minutes': foregroundMinutes,
        'is_social': isSocial,
      };
}

class InterventionDecision {
  final bool shouldIntervene;
  final String urgency;
  final String notificationTitle;
  final String notificationBody;
  final String coachPreloadMessage;
  final String? conversationId;

  const InterventionDecision({
    required this.shouldIntervene,
    required this.urgency,
    required this.notificationTitle,
    required this.notificationBody,
    required this.coachPreloadMessage,
    this.conversationId,
  });

  factory InterventionDecision.fromJson(Map<String, dynamic> j) =>
      InterventionDecision(
        shouldIntervene: j['should_intervene'] as bool,
        urgency: j['urgency'] as String,
        notificationTitle: j['notification_title'] as String,
        notificationBody: j['notification_body'] as String,
        coachPreloadMessage: j['coach_preload_message'] as String,
        conversationId: j['conversation_id'] as String?,
      );

  static InterventionDecision get noIntervention => const InterventionDecision(
        shouldIntervene: false,
        urgency: 'none',
        notificationTitle: '',
        notificationBody: '',
        coachPreloadMessage: '',
      );
}
