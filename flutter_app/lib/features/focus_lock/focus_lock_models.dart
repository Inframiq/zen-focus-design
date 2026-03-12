class LockSuggestion {
  final bool ask;
  final int suggestedDurationMinutes;
  final List<String> apps;
  final String askMessage;

  const LockSuggestion({
    required this.ask,
    this.suggestedDurationMinutes = 30,
    this.apps = const [],
    this.askMessage = '',
  });

  factory LockSuggestion.fromJson(Map<String, dynamic> j) => LockSuggestion(
        ask: j['ask'] as bool? ?? false,
        suggestedDurationMinutes: j['suggested_duration_minutes'] as int? ?? 30,
        apps: (j['apps'] as List<dynamic>?)?.cast<String>() ?? [],
        askMessage: j['ask_message'] as String? ?? '',
      );

  static LockSuggestion get none => const LockSuggestion(ask: false);
}

class ActiveLock {
  final String id;
  final List<String> lockedApps;
  final int durationMinutes;
  final DateTime endsAt;
  final int timeRemainingSeconds;
  final bool isActive;

  const ActiveLock({
    required this.id,
    required this.lockedApps,
    required this.durationMinutes,
    required this.endsAt,
    required this.timeRemainingSeconds,
    required this.isActive,
  });

  factory ActiveLock.fromJson(Map<String, dynamic> j) => ActiveLock(
        id: j['id'] as String,
        lockedApps: (j['locked_apps'] as List<dynamic>).cast<String>(),
        durationMinutes: j['duration_minutes'] as int,
        endsAt: DateTime.parse(j['ends_at'] as String),
        timeRemainingSeconds: j['time_remaining_seconds'] as int,
        isActive: j['is_active'] as bool,
      );

  String get timeRemainingFormatted {
    final m = timeRemainingSeconds ~/ 60;
    final s = timeRemainingSeconds % 60;
    return '${m.toString().padLeft(2, '0')}:${s.toString().padLeft(2, '0')}';
  }
}
