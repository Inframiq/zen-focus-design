import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../core/api_service.dart';

/// All data the home screen needs in one fetch.
class HomeData {
  final String displayName;
  final int score;
  final int currentStreak;
  final int longestStreak;
  final double weeklyAverage;
  final Map<String, dynamic> currentLevel;
  final Map<String, dynamic> disciplineTracker;
  final List<Map<String, dynamic>> habitsToday;

  const HomeData({
    required this.displayName,
    required this.score,
    required this.currentStreak,
    required this.longestStreak,
    required this.weeklyAverage,
    required this.currentLevel,
    required this.disciplineTracker,
    required this.habitsToday,
  });

  int get habitsCompleted =>
      habitsToday.where((h) => h['completed_today'] == true).length;

  int get habitsTotal => habitsToday.length;

  static HomeData empty(String name) => HomeData(
        displayName: name,
        score: 0,
        currentStreak: 0,
        longestStreak: 0,
        weeklyAverage: 0,
        currentLevel: {'name': 'Novice', 'level': 1},
        disciplineTracker: {},
        habitsToday: [],
      );
}

/// Fetches progress summary + today's habits in parallel.
final homeDataProvider = FutureProvider.autoDispose<HomeData>((ref) async {
  final results = await Future.wait([
    ApiService.getProgressSummary(),
    ApiService.getHabitsToday(),
    ApiService.getMe(),
  ]);

  final summary = results[0] as Map<String, dynamic>?;
  final habits  = results[1] as List<dynamic>?;
  final user    = results[2] as Map<String, dynamic>?;

  final name = user?['display_name'] as String?
      ?? user?['email'] as String?
      ?? 'There';

  if (summary == null) return HomeData.empty(name);

  return HomeData(
    displayName:      name,
    score:            summary['today_score']    as int?    ?? 0,
    currentStreak:    summary['current_streak'] as int?    ?? 0,
    longestStreak:    summary['longest_streak'] as int?    ?? 0,
    weeklyAverage:    (summary['weekly_average'] as num?)?.toDouble() ?? 0,
    currentLevel:     summary['current_level']  as Map<String, dynamic>? ?? {},
    disciplineTracker: summary['discipline_tracker'] as Map<String, dynamic>? ?? {},
    habitsToday:      (habits ?? []).map((h) => Map<String, dynamic>.from(h as Map)).toList(),
  );
});
