import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../core/api_service.dart';

class HabitItem {
  final String id;
  final String name;
  final String goal;
  final String iconKey;
  bool completed;

  HabitItem({
    required this.id,
    required this.name,
    required this.goal,
    required this.iconKey,
    this.completed = false,
  });

  HabitItem copyWith({bool? completed}) {
    return HabitItem(
      id: id,
      name: name,
      goal: goal,
      iconKey: iconKey,
      completed: completed ?? this.completed,
    );
  }

  factory HabitItem.fromJson(Map<String, dynamic> json) {
    return HabitItem(
      id: json['id'] as String,
      name: json['name'] as String,
      goal: json['goal'] as String? ?? '',
      iconKey: json['icon_key'] as String? ?? 'default',
      completed: json['completed'] as bool? ?? false,
    );
  }
}

class HabitState {
  final List<HabitItem> habits;
  final bool isLoading;
  final String? error;

  const HabitState({
    this.habits = const [],
    this.isLoading = false,
    this.error,
  });

  HabitState copyWith({
    List<HabitItem>? habits,
    bool? isLoading,
    String? error,
  }) {
    return HabitState(
      habits: habits ?? this.habits,
      isLoading: isLoading ?? this.isLoading,
      error: error,
    );
  }

  bool get allCompleted => habits.isNotEmpty && habits.every((h) => h.completed);
}

// Default habits used when API is not available
final _defaultHabits = [
  HabitItem(id: 'read', name: 'Reading', goal: '10 minutes', iconKey: 'book'),
  HabitItem(id: 'exercise', name: 'Exercise', goal: '20 minutes', iconKey: 'dumbbell'),
  HabitItem(id: 'meditate', name: 'Meditation', goal: '5 minutes', iconKey: 'brain'),
  HabitItem(id: 'journal', name: 'Journaling', goal: '1 entry', iconKey: 'pen'),
];

class HabitNotifier extends StateNotifier<HabitState> {
  HabitNotifier() : super(HabitState(habits: List.from(_defaultHabits)));

  Future<void> loadHabits() async {
    state = state.copyWith(isLoading: true, error: null);
    final result = await ApiService.getHabitsToday();
    if (result != null) {
      final habits = result
          .whereType<Map<String, dynamic>>()
          .map(HabitItem.fromJson)
          .toList();
      state = HabitState(habits: habits.isEmpty ? List.from(_defaultHabits) : habits);
    } else {
      // Use default habits if API is unavailable
      state = HabitState(habits: List.from(_defaultHabits));
    }
  }

  Future<void> toggleHabit(String id) async {
    final updated = state.habits.map((h) {
      if (h.id == id) return h.copyWith(completed: !h.completed);
      return h;
    }).toList();

    state = state.copyWith(habits: updated);

    // Sync completion to API
    final habit = updated.firstWhere((h) => h.id == id);
    if (habit.completed) {
      await ApiService.completeHabit(id);
    }
  }

  void resetHabits() {
    state = HabitState(
      habits: state.habits.map((h) => h.copyWith(completed: false)).toList(),
    );
  }
}

final habitProvider = StateNotifierProvider<HabitNotifier, HabitState>((ref) {
  return HabitNotifier();
});
