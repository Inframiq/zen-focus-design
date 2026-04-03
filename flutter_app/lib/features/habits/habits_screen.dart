import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../core/theme.dart';
import '../../providers/habit_provider.dart';

class HabitsScreen extends ConsumerStatefulWidget {
  const HabitsScreen({super.key});

  @override
  ConsumerState<HabitsScreen> createState() => _HabitsScreenState();
}

class _HabitsScreenState extends ConsumerState<HabitsScreen>
    with TickerProviderStateMixin {
  late final List<AnimationController> _itemControllers;
  late final AnimationController _praiseController;
  late final Animation<double> _praiseScale;
  late final Animation<double> _praiseFade;

  static const _habitCount = 4;

  @override
  void initState() {
    super.initState();

    _itemControllers = List.generate(
      _habitCount,
      (i) => AnimationController(
        vsync: this,
        duration: const Duration(milliseconds: 400),
      ),
    );

    _praiseController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 500),
    );
    _praiseScale = Tween<double>(begin: 0.0, end: 1.0).animate(
      CurvedAnimation(parent: _praiseController, curve: Curves.elasticOut),
    );
    _praiseFade = Tween<double>(begin: 0.0, end: 1.0).animate(
      CurvedAnimation(parent: _praiseController, curve: Curves.easeOut),
    );

    // Stagger the entry animations
    for (int i = 0; i < _habitCount; i++) {
      Future.delayed(Duration(milliseconds: 80 * i), () {
        if (mounted) _itemControllers[i].forward();
      });
    }
  }

  @override
  void dispose() {
    for (final c in _itemControllers) {
      c.dispose();
    }
    _praiseController.dispose();
    super.dispose();
  }

  IconData _iconForKey(String key) {
    switch (key) {
      case 'book':
        return Icons.menu_book_rounded;
      case 'dumbbell':
        return Icons.fitness_center_rounded;
      case 'brain':
        return Icons.self_improvement_rounded;
      case 'pen':
        return Icons.edit_note_rounded;
      default:
        return Icons.check_circle_outline_rounded;
    }
  }

  @override
  Widget build(BuildContext context) {
    final habitState = ref.watch(habitProvider);
    final habits = habitState.habits;

    // Show praise when all done
    if (habitState.allCompleted && !_praiseController.isAnimating &&
        _praiseController.value == 0) {
      Future.delayed(const Duration(milliseconds: 400), () {
        if (mounted) _praiseController.forward();
      });
    } else if (!habitState.allCompleted && _praiseController.value > 0) {
      _praiseController.reverse();
    }

    return Scaffold(
      backgroundColor: AppColors.background,
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.only(bottom: 100),
          children: [
            // Header
            Padding(
              padding: const EdgeInsets.fromLTRB(24, 32, 24, 8),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Daily Habits',
                    style: GoogleFonts.dmSerifDisplay(
                      fontSize: 28,
                      color: AppColors.foreground,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Small steps, strong discipline',
                    style: GoogleFonts.dmSans(
                      fontSize: 14,
                      color: AppColors.mutedForeground,
                    ),
                  ),
                ],
              ),
            ),

            const SizedBox(height: 8),

            // Habit cards
            ...habits.asMap().entries.map((entry) {
              final i = entry.key;
              final habit = entry.value;
              final ctrl = i < _itemControllers.length
                  ? _itemControllers[i]
                  : _itemControllers.last;

              return AnimatedBuilder(
                animation: ctrl,
                builder: (context, _) {
                  final t = CurvedAnimation(parent: ctrl, curve: Curves.easeOut);
                  return Opacity(
                    opacity: t.value,
                    child: Transform.translate(
                      offset: Offset(0, 10 * (1 - t.value)),
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(24, 0, 24, 12),
                        child: _HabitCard(
                          habit: habit,
                          iconData: _iconForKey(habit.iconKey),
                          onTap: () => ref
                              .read(habitProvider.notifier)
                              .toggleHabit(habit.id),
                        ),
                      ),
                    ),
                  );
                },
              );
            }),

            // Praise card
            AnimatedBuilder(
              animation: _praiseController,
              builder: (context, _) {
                if (_praiseController.value == 0) return const SizedBox.shrink();
                return Opacity(
                  opacity: _praiseFade.value,
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(24, 8, 24, 0),
                    child: Column(
                      children: [
                        ScaleTransition(
                          scale: _praiseScale,
                          child: Container(
                            width: 56,
                            height: 56,
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              color: AppColors.accent.withValues(alpha: 0.2),
                            ),
                            child: const Center(
                              child: Text(
                                '✦',
                                style: TextStyle(fontSize: 24, color: AppColors.accent),
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(height: 12),
                        Text(
                          'Nice discipline today.',
                          style: GoogleFonts.dmSerifDisplay(
                            fontSize: 20,
                            color: AppColors.foreground,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          'Every completed habit builds your identity.',
                          style: GoogleFonts.dmSans(
                            fontSize: 12,
                            color: AppColors.mutedForeground,
                          ),
                        ),
                      ],
                    ),
                  ),
                );
              },
            ),
          ],
        ),
      ),
    );
  }
}

class _HabitCard extends StatelessWidget {
  final HabitItem habit;
  final IconData iconData;
  final VoidCallback onTap;

  const _HabitCard({
    required this.habit,
    required this.iconData,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 300),
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: habit.completed
              ? AppColors.primary.withValues(alpha: 0.05)
              : AppColors.card,
          borderRadius: BorderRadius.circular(20),
          border: Border.all(
            color: habit.completed
                ? AppColors.primary.withValues(alpha: 0.2)
                : AppColors.border,
          ),
          boxShadow: [
            BoxShadow(
              color: const Color(0xFF2D3570).withValues(alpha: 0.05),
              blurRadius: 12,
              offset: const Offset(0, 3),
            ),
          ],
        ),
        child: Row(
          children: [
            // Icon container
            AnimatedContainer(
              duration: const Duration(milliseconds: 300),
              width: 44,
              height: 44,
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(12),
                gradient: habit.completed
                    ? const LinearGradient(
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight,
                        colors: [AppColors.primary, AppColors.primaryVariant],
                      )
                    : null,
                color: habit.completed ? null : AppColors.muted,
              ),
              child: Icon(
                habit.completed ? Icons.check_rounded : iconData,
                size: 20,
                color: habit.completed
                    ? Colors.white
                    : AppColors.mutedForeground,
              ),
            ),
            const SizedBox(width: 16),

            // Text
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    habit.name,
                    style: GoogleFonts.dmSans(
                      fontSize: 14,
                      fontWeight: FontWeight.w500,
                      color: habit.completed
                          ? AppColors.primary
                          : AppColors.foreground,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    'Goal: ${habit.goal}',
                    style: GoogleFonts.dmSans(
                      fontSize: 12,
                      color: AppColors.mutedForeground,
                    ),
                  ),
                ],
              ),
            ),

            // Done badge
            if (habit.completed)
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: AppColors.accent.withValues(alpha: 0.15),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Text(
                  'Done ✓',
                  style: GoogleFonts.dmSans(
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                    color: AppColors.accent,
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
