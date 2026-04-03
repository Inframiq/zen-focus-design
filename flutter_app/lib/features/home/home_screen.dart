import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../core/theme.dart';
import '../../widgets/monk_card.dart';
import '../../providers/home_provider.dart';
import '../focus_lock/focus_lock_service.dart';
import '../focus_lock/focus_lock_models.dart';
import '../focus_lock/focus_lock_banner.dart';

class HomeScreen extends ConsumerStatefulWidget {
  const HomeScreen({super.key});

  @override
  ConsumerState<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends ConsumerState<HomeScreen> with TickerProviderStateMixin {
  late final AnimationController _fadeController;
  late final AnimationController _scoreRingController;
  late final AnimationController _streakController;
  late final AnimationController _disciplineController;

  ActiveLock? _activeLock;

  @override
  void initState() {
    super.initState();
    _fadeController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 700),
    )..forward();
    _checkActiveLock();
    _scoreRingController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1500),
    );
    _streakController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 400),
    );
    _disciplineController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 800),
    );

    Future.delayed(const Duration(milliseconds: 300), () {
      if (mounted) _scoreRingController.forward();
    });

    Future.delayed(const Duration(milliseconds: 500), () {
      if (mounted) _streakController.forward();
    });
    Future.delayed(const Duration(milliseconds: 1000), () {
      if (mounted) _disciplineController.forward();
    });
  }

  Future<void> _checkActiveLock() async {
    final lock = await FocusLockService.getActiveLock();
    if (mounted) setState(() => _activeLock = lock);
  }

  @override
  void dispose() {
    _fadeController.dispose();
    _scoreRingController.dispose();
    _streakController.dispose();
    _disciplineController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final homeAsync = ref.watch(homeDataProvider);

    return Scaffold(
      backgroundColor: AppColors.background,
      body: SafeArea(
        child: homeAsync.when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (_, __) => Center(
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              const Icon(Icons.wifi_off_rounded, color: AppColors.mutedForeground, size: 40),
              const SizedBox(height: 12),
              Text('Could not load data', style: GoogleFonts.dmSans(color: AppColors.mutedForeground)),
              const SizedBox(height: 12),
              TextButton(
                onPressed: () => ref.invalidate(homeDataProvider),
                child: const Text('Retry'),
              ),
            ]),
          ),
          data: (home) => RefreshIndicator(
            onRefresh: () async => ref.invalidate(homeDataProvider),
            child: ListView(
              padding: const EdgeInsets.only(bottom: 100),
              children: [
                _GreetingHeader(animation: _fadeController, displayName: home.displayName),
                if (_activeLock != null && _activeLock!.isActive)
                  FocusLockBanner(
                    lock: _activeLock!,
                    onUnlock: () => setState(() => _activeLock = null),
                  ),
                _ProgressIndicators(
                  scoreAnim: _scoreRingController,
                  streakAnim: _streakController,
                  score: home.score,
                  streak: home.currentStreak,
                  weeklyAverage: home.weeklyAverage,
                ),
                _FocusMissionCard(animation: _fadeController),
                _AttentionLadder(
                  animation: _fadeController,
                  currentLevel: home.currentLevel['level'] as int? ?? 1,
                ),
                _MonkThoughtSection(animation: _fadeController),
                _DisciplineTracker(
                  animation: _disciplineController,
                  habitsCompleted: home.habitsCompleted,
                  habitsTotal: home.habitsTotal,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

// ─── Greeting Header ────────────────────────────────────────────────────────

class _GreetingHeader extends StatelessWidget {
  final AnimationController animation;
  final String displayName;
  const _GreetingHeader({required this.animation, required this.displayName});

  static Map<String, String> _getGreeting() {
    final hour = DateTime.now().hour;
    if (hour < 5) return {'text': 'Still night', 'sub': 'Rest is part of the practice.'};
    if (hour < 12) return {'text': 'Good morning', 'sub': 'Your mind is clearest now.'};
    if (hour < 17) return {'text': 'Good afternoon', 'sub': 'Stay the course.'};
    if (hour < 21) return {'text': 'Good evening', 'sub': 'What did you build today?'};
    return {'text': 'Good night', 'sub': 'Reflect before you rest.'};
  }

  @override
  Widget build(BuildContext context) {
    final greeting = _getGreeting();
    // Capitalise first letter of display name
    final name = displayName.isNotEmpty
        ? displayName[0].toUpperCase() + displayName.substring(1)
        : displayName;

    return FadeTransition(
      opacity: animation,
      child: SlideTransition(
        position: Tween<Offset>(
          begin: const Offset(0, -0.3),
          end: Offset.zero,
        ).animate(CurvedAnimation(parent: animation, curve: Curves.easeOut)),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(24, 48, 24, 16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                (greeting['text'] ?? '').toUpperCase(),
                style: GoogleFonts.dmSans(
                  fontSize: 10,
                  fontWeight: FontWeight.w500,
                  letterSpacing: 2.5,
                  color: AppColors.mutedForeground,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                name,
                style: GoogleFonts.dmSerifDisplay(
                  fontSize: 42,
                  color: AppColors.foreground,
                  height: 1.1,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                greeting['sub'] ?? '',
                style: GoogleFonts.dmSans(
                  fontSize: 14,
                  color: AppColors.mutedForeground,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// ─── Progress Indicators ────────────────────────────────────────────────────

class _ProgressIndicators extends StatelessWidget {
  final AnimationController scoreAnim;
  final AnimationController streakAnim;
  final int score;
  final int streak;
  final double weeklyAverage;

  const _ProgressIndicators({
    required this.scoreAnim,
    required this.streakAnim,
    required this.score,
    required this.streak,
    required this.weeklyAverage,
  });

  @override
  Widget build(BuildContext context) {

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 24),
      child: Column(
        children: [
          // Score hero card
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 20),
            decoration: BoxDecoration(
              color: AppColors.card,
              borderRadius: BorderRadius.circular(24),
              border: Border.all(color: AppColors.border),
              boxShadow: [
                BoxShadow(
                  color: const Color(0xFF2D3570).withValues(alpha: 0.06),
                  blurRadius: 16,
                  offset: const Offset(0, 4),
                ),
              ],
            ),
            child: Row(
              children: [
                // Circular ring
                _CircularScoreRing(score: score, animation: scoreAnim),
                const SizedBox(width: 20),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'ATTENTION SCORE',
                        style: GoogleFonts.dmSans(
                          fontSize: 10,
                          fontWeight: FontWeight.w500,
                          letterSpacing: 2,
                          color: AppColors.mutedForeground,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          Text(
                            '$score',
                            style: GoogleFonts.dmSerifDisplay(
                              fontSize: 48,
                              color: AppColors.foreground,
                              height: 1,
                            ),
                          ),
                          Padding(
                            padding: const EdgeInsets.only(bottom: 6, left: 4),
                            child: Text(
                              '/ 100',
                              style: GoogleFonts.dmSans(
                                fontSize: 14,
                                color: AppColors.mutedForeground,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Row(
                        children: [
                          const Icon(
                            Icons.trending_up_rounded,
                            size: 14,
                            color: AppColors.accent,
                          ),
                          const SizedBox(width: 4),
                          Text(
                            '+5 from yesterday',
                            style: GoogleFonts.dmSans(
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                              color: AppColors.accent,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),

          // Streak pill
          ScaleTransition(
            scale: CurvedAnimation(parent: streakAnim, curve: Curves.easeOut),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
              decoration: BoxDecoration(
                color: AppColors.accent.withValues(alpha: 0.1),
                borderRadius: BorderRadius.circular(20),
                border: Border.all(
                  color: AppColors.accent.withValues(alpha: 0.2),
                ),
              ),
              child: Row(
                children: [
                  Container(
                    width: 36,
                    height: 36,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: AppColors.accent.withValues(alpha: 0.25),
                    ),
                    child: const Icon(
                      Icons.local_fire_department_rounded,
                      size: 20,
                      color: AppColors.accent,
                    ),
                  ),
                  const SizedBox(width: 16),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '$streak-day streak',
                        style: GoogleFonts.dmSans(
                          fontSize: 14,
                          fontWeight: FontWeight.w600,
                          color: AppColors.foreground,
                        ),
                      ),
                      Text(
                        'Keep the fire alive',
                        style: GoogleFonts.dmSans(
                          fontSize: 12,
                          color: AppColors.mutedForeground,
                        ),
                      ),
                    ],
                  ),
                  const Spacer(),
                  Row(
                    children: List.generate(7, (i) {
                      return Container(
                        width: 8,
                        height: 8,
                        margin: const EdgeInsets.only(left: 4),
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: i < streak
                              ? AppColors.accent
                              : AppColors.accent.withValues(alpha: 0.2),
                        ),
                      );
                    }),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 20),
        ],
      ),
    );
  }
}

class _CircularScoreRing extends StatelessWidget {
  final int score;
  final AnimationController animation;

  const _CircularScoreRing({required this.score, required this.animation});

  @override
  Widget build(BuildContext context) {
    final isHigh = score >= 70;
    return AnimatedBuilder(
      animation: animation,
      builder: (context, _) {
        return CustomPaint(
          size: const Size(96, 96),
          painter: _ScoreRingPainter(
            progress: (score / 100) * animation.value,
            trackColor: isHigh
                ? const Color(0xFFEED49F)
                : AppColors.muted,
            progressColor: isHigh ? AppColors.accent : AppColors.primary,
            strokeWidth: 7,
          ),
          child: SizedBox(
            width: 96,
            height: 96,
            child: Center(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    '$score',
                    style: GoogleFonts.dmSans(
                      fontSize: 24,
                      fontWeight: FontWeight.w700,
                      color: AppColors.foreground,
                      height: 1,
                    ),
                  ),
                  Text(
                    'SCORE',
                    style: GoogleFonts.dmSans(
                      fontSize: 8,
                      fontWeight: FontWeight.w500,
                      letterSpacing: 1.5,
                      color: AppColors.mutedForeground,
                    ),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}

class _ScoreRingPainter extends CustomPainter {
  final double progress;
  final Color trackColor;
  final Color progressColor;
  final double strokeWidth;

  _ScoreRingPainter({
    required this.progress,
    required this.trackColor,
    required this.progressColor,
    required this.strokeWidth,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = (size.width - strokeWidth) / 2;
    final rect = Rect.fromCircle(center: center, radius: radius);

    // Track
    final trackPaint = Paint()
      ..color = trackColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth
      ..strokeCap = StrokeCap.round;
    canvas.drawCircle(center, radius, trackPaint);

    // Progress arc
    final progressPaint = Paint()
      ..color = progressColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth
      ..strokeCap = StrokeCap.round;
    canvas.drawArc(
      rect,
      -math.pi / 2,
      2 * math.pi * progress,
      false,
      progressPaint,
    );
  }

  @override
  bool shouldRepaint(_ScoreRingPainter old) =>
      old.progress != progress || old.progressColor != progressColor;
}

// ─── Focus Mission Card ─────────────────────────────────────────────────────

class _FocusMissionCard extends StatelessWidget {
  final AnimationController animation;
  const _FocusMissionCard({required this.animation});

  @override
  Widget build(BuildContext context) {
    return FadeTransition(
      opacity: CurvedAnimation(
        parent: animation,
        curve: const Interval(0.4, 1.0, curve: Curves.easeOut),
      ),
      child: SlideTransition(
        position: Tween<Offset>(
          begin: const Offset(0, 0.5),
          end: Offset.zero,
        ).animate(CurvedAnimation(
          parent: animation,
          curve: const Interval(0.4, 1.0, curve: Curves.easeOut),
        )),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 24),
          child: MonkCard(
            gradientColors: const [
              Color(0xFF1F2860),
              Color(0xFF3A3590),
              Color(0xFF5040A0),
            ],
            ambientGlow: true,
            borderRadius: 28,
            padding: const EdgeInsets.all(24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Icon(Icons.bolt_rounded, size: 12, color: Color(0x66FFFFFF)),
                    const SizedBox(width: 6),
                    Text(
                      "TODAY'S FOCUS MISSION",
                      style: GoogleFonts.dmSans(
                        fontSize: 10,
                        fontWeight: FontWeight.w500,
                        letterSpacing: 2,
                        color: const Color(0x66FFFFFF),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Text(
                  "Read today's\nMonk Reflection",
                  style: GoogleFonts.dmSerifDisplay(
                    fontSize: 26,
                    color: Colors.white,
                    height: 1.2,
                  ),
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    const Icon(Icons.access_time_rounded,
                        size: 14, color: Color(0x73FFFFFF)),
                    const SizedBox(width: 6),
                    Text(
                      '30 seconds · Level 3',
                      style: GoogleFonts.dmSans(
                        fontSize: 12,
                        color: const Color(0x73FFFFFF),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 24),

                // Begin Session button (frosted glass)
                GestureDetector(
                  onTap: () => context.go('/focus', extra: {
                    'duration': 30,
                    'title': "Read today's Monk Reflection",
                  }),
                  child: Container(
                    width: double.infinity,
                    padding: const EdgeInsets.symmetric(vertical: 16),
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.13),
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(
                        color: Colors.white.withValues(alpha: 0.2),
                      ),
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Container(
                          width: 28,
                          height: 28,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: Colors.white.withValues(alpha: 0.2),
                          ),
                          child: const Icon(
                            Icons.play_arrow_rounded,
                            size: 16,
                            color: Colors.white,
                          ),
                        ),
                        const SizedBox(width: 10),
                        Text(
                          'Begin Session',
                          style: GoogleFonts.dmSans(
                            fontSize: 14,
                            fontWeight: FontWeight.w600,
                            color: Colors.white,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

// ─── Attention Ladder ────────────────────────────────────────────────────────

class _LevelData {
  final int level;
  final String label;
  final bool unlocked;
  final bool current;

  const _LevelData({
    required this.level,
    required this.label,
    required this.unlocked,
    required this.current,
  });
}

const _levelLabels = {
  1: '30 sec focus',
  2: '1 min breathing',
  3: '2 min reading',
  4: '3 min sustained focus',
  5: '5 min deep reading',
};

List<_LevelData> _buildLevels(int currentLevel) => [
  _LevelData(level: 5, label: _levelLabels[5]!, unlocked: currentLevel >= 5, current: currentLevel == 5),
  _LevelData(level: 4, label: _levelLabels[4]!, unlocked: currentLevel >= 4, current: currentLevel == 4),
  _LevelData(level: 3, label: _levelLabels[3]!, unlocked: currentLevel >= 3, current: currentLevel == 3),
  _LevelData(level: 2, label: _levelLabels[2]!, unlocked: currentLevel >= 2, current: currentLevel == 2),
  _LevelData(level: 1, label: _levelLabels[1]!, unlocked: currentLevel >= 1, current: currentLevel == 1),
];

class _AttentionLadder extends StatelessWidget {
  final AnimationController animation;
  final int currentLevel;
  const _AttentionLadder({required this.animation, this.currentLevel = 1});

  @override
  Widget build(BuildContext context) {
    return FadeTransition(
      opacity: CurvedAnimation(
        parent: animation,
        curve: const Interval(0.55, 1.0, curve: Curves.easeOut),
      ),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(24, 20, 24, 0),
        child: Container(
          padding: const EdgeInsets.all(24),
          decoration: BoxDecoration(
            color: AppColors.card,
            borderRadius: BorderRadius.circular(24),
            border: Border.all(color: AppColors.border),
            boxShadow: [
              BoxShadow(
                color: const Color(0xFF2D3570).withValues(alpha: 0.06),
                blurRadius: 16,
                offset: const Offset(0, 4),
              ),
            ],
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'ATTENTION LADDER',
                        style: GoogleFonts.dmSans(
                          fontSize: 10,
                          fontWeight: FontWeight.w500,
                          letterSpacing: 2,
                          color: AppColors.mutedForeground,
                        ),
                      ),
                      Text(
                        'Level $currentLevel',
                        style: GoogleFonts.dmSerifDisplay(
                          fontSize: 24,
                          color: AppColors.foreground,
                        ),
                      ),
                    ],
                  ),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Text(
                        'NEXT UP',
                        style: GoogleFonts.dmSans(
                          fontSize: 10,
                          color: AppColors.mutedForeground,
                          letterSpacing: 1.5,
                        ),
                      ),
                      Text(
                        '2 min reading',
                        style: GoogleFonts.dmSans(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                          color: AppColors.accent,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
              const SizedBox(height: 20),

              // Progress strip
              Row(
                children: _buildLevels(currentLevel).reversed.map((l) {
                  return Expanded(
                    child: Container(
                      height: 6,
                      margin: const EdgeInsets.only(right: 4),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(3),
                        color: l.current
                            ? AppColors.accent
                            : l.unlocked
                                ? AppColors.primary.withValues(alpha: 0.35)
                                : AppColors.border,
                      ),
                    ),
                  );
                }).toList(),
              ),
              const SizedBox(height: 16),

              // Level rows
              ..._buildLevels(currentLevel).asMap().entries.map((entry) {
                final l = entry.value;
                return Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(16),
                      gradient: l.current
                          ? const LinearGradient(
                              begin: Alignment.centerLeft,
                              end: Alignment.centerRight,
                              colors: [Color(0xFF2D3570), Color(0xFF3A3590)],
                            )
                          : null,
                      color: l.current
                          ? null
                          : l.unlocked
                              ? AppColors.muted.withValues(alpha: 0.6)
                              : AppColors.muted.withValues(alpha: 0.3),
                    ),
                    child: Row(
                      children: [
                        Container(
                          width: 28,
                          height: 28,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: l.current
                                ? Colors.white.withValues(alpha: 0.2)
                                : l.unlocked
                                    ? AppColors.accent.withValues(alpha: 0.25)
                                    : AppColors.border.withValues(alpha: 0.6),
                          ),
                          child: Center(
                            child: !l.unlocked && !l.current
                                ? const Icon(Icons.lock_rounded,
                                    size: 12, color: AppColors.mutedForeground)
                                : l.unlocked && !l.current
                                    ? const Icon(Icons.check_rounded,
                                        size: 14, color: AppColors.accent)
                                    : Text(
                                        '${l.level}',
                                        style: GoogleFonts.dmSans(
                                          fontSize: 12,
                                          fontWeight: FontWeight.w700,
                                          color: Colors.white,
                                        ),
                                      ),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Text(
                          l.label,
                          style: GoogleFonts.dmSans(
                            fontSize: 13,
                            fontWeight: l.current ? FontWeight.w600 : FontWeight.w400,
                            color: l.current
                                ? Colors.white
                                : l.unlocked
                                    ? AppColors.foreground
                                    : AppColors.mutedForeground,
                          ),
                        ),
                        if (l.current) ...[
                          const Spacer(),
                          Text(
                            'ACTIVE',
                            style: GoogleFonts.dmSans(
                              fontSize: 9,
                              fontWeight: FontWeight.w600,
                              letterSpacing: 1.5,
                              color: Colors.white.withValues(alpha: 0.55),
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                );
              }),
            ],
          ),
        ),
      ),
    );
  }
}

// ─── Monk Thought ────────────────────────────────────────────────────────────

class _MonkThoughtSection extends StatelessWidget {
  final AnimationController animation;
  const _MonkThoughtSection({required this.animation});

  @override
  Widget build(BuildContext context) {
    return FadeTransition(
      opacity: CurvedAnimation(
        parent: animation,
        curve: const Interval(0.7, 1.0, curve: Curves.easeOut),
      ),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(24, 20, 24, 0),
        child: MonkCard(
          gradientColors: const [
            Color(0xFF141838),
            Color(0xFF1F2454),
            Color(0xFF2A2060),
          ],
          ambientGlow: true,
          borderRadius: 28,
          padding: const EdgeInsets.fromLTRB(28, 28, 28, 24),
          child: Stack(
            children: [
              // Big decorative quote mark
              Positioned(
                top: -8,
                right: 0,
                child: Text(
                  '"',
                  style: GoogleFonts.dmSerifDisplay(
                    fontSize: 80,
                    color: const Color(0xFFCFA043).withValues(alpha: 0.2),
                    height: 1,
                  ),
                ),
              ),
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Container(
                        width: 20,
                        height: 1,
                        color: Colors.white.withValues(alpha: 0.2),
                      ),
                      const SizedBox(width: 8),
                      Text(
                        'MONK THOUGHT',
                        style: GoogleFonts.dmSans(
                          fontSize: 10,
                          fontWeight: FontWeight.w500,
                          letterSpacing: 2,
                          color: Colors.white.withValues(alpha: 0.4),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 20),
                  Text(
                    'Where attention goes,\nlife follows.',
                    style: GoogleFonts.dmSerifDisplay(
                      fontSize: 26,
                      color: Colors.white,
                      height: 1.3,
                    ),
                  ),
                  const SizedBox(height: 24),
                  Row(
                    children: [
                      Expanded(
                        child: Container(
                          height: 1,
                          color: Colors.white.withValues(alpha: 0.1),
                        ),
                      ),
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 12),
                        child: Text(
                          '~30 SEC READ',
                          style: GoogleFonts.dmSans(
                            fontSize: 9,
                            letterSpacing: 2,
                            color: Colors.white.withValues(alpha: 0.35),
                          ),
                        ),
                      ),
                      Expanded(
                        child: Container(
                          height: 1,
                          color: Colors.white.withValues(alpha: 0.1),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// ─── Discipline Tracker ──────────────────────────────────────────────────────

class _DisciplineItem {
  final IconData icon;
  final String label;
  final int value;
  final int? total;
  final String unit;
  final bool isDistraction;

  const _DisciplineItem({
    required this.icon,
    required this.label,
    required this.value,
    this.total,
    this.unit = '',
    this.isDistraction = false,
  });
}

const _disciplineItems = [
  _DisciplineItem(
    icon: Icons.psychology_rounded,
    label: 'Focus Sessions',
    value: 3,
    total: 4,
  ),
  _DisciplineItem(
    icon: Icons.check_circle_rounded,
    label: 'Habits Done',
    value: 5,
    total: 5,
  ),
  _DisciplineItem(
    icon: Icons.bolt_rounded,
    label: 'Distractions',
    value: 2,
    unit: 'today',
    isDistraction: true,
  ),
];

class _DisciplineTracker extends StatelessWidget {
  final AnimationController animation;
  final int habitsCompleted;
  final int habitsTotal;
  const _DisciplineTracker({
    required this.animation,
    this.habitsCompleted = 0,
    this.habitsTotal = 4,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(24, 20, 24, 0),
      child: Container(
        padding: const EdgeInsets.all(24),
        decoration: BoxDecoration(
          color: AppColors.card,
          borderRadius: BorderRadius.circular(24),
          border: Border.all(color: AppColors.border),
          boxShadow: [
            BoxShadow(
              color: const Color(0xFF2D3570).withValues(alpha: 0.06),
              blurRadius: 16,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'DAILY DISCIPLINE',
              style: GoogleFonts.dmSans(
                fontSize: 10,
                fontWeight: FontWeight.w500,
                letterSpacing: 2,
                color: AppColors.mutedForeground,
              ),
            ),
            const SizedBox(height: 20),
            ...[
              _DisciplineItem(icon: Icons.psychology_rounded, label: 'Habits Done', value: habitsCompleted, total: habitsTotal, unit: '', isDistraction: false),
              ..._disciplineItems.skip(1),
            ].asMap().entries.map((entry) {
              final i = entry.key;
              final item = entry.value;
              final isComplete = item.total != null && item.value == item.total;
              final pct = item.total != null ? item.value / item.total! : null;

              return Padding(
                padding: const EdgeInsets.only(bottom: 16),
                child: _AnimatedDisciplineRow(
                  item: item,
                  isComplete: isComplete,
                  pct: pct,
                  animation: animation,
                  delay: 0.0 + i * 0.1,
                ),
              );
            }),
          ],
        ),
      ),
    );
  }
}

class _AnimatedDisciplineRow extends StatelessWidget {
  final _DisciplineItem item;
  final bool isComplete;
  final double? pct;
  final AnimationController animation;
  final double delay;

  const _AnimatedDisciplineRow({
    required this.item,
    required this.isComplete,
    required this.pct,
    required this.animation,
    required this.delay,
  });

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: animation,
      builder: (context, _) {
        final t = ((animation.value - delay) / (1 - delay)).clamp(0.0, 1.0);
        return Opacity(
          opacity: t,
          child: Row(
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(12),
                  color: isComplete
                      ? AppColors.accent.withValues(alpha: 0.2)
                      : item.isDistraction
                          ? AppColors.muted
                          : AppColors.primary.withValues(alpha: 0.1),
                ),
                child: Icon(
                  item.icon,
                  size: 18,
                  color: isComplete
                      ? AppColors.accent
                      : item.isDistraction
                          ? AppColors.mutedForeground
                          : AppColors.primary,
                ),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          item.label,
                          style: GoogleFonts.dmSans(
                            fontSize: 12,
                            fontWeight: FontWeight.w500,
                            color: AppColors.foreground,
                          ),
                        ),
                        Text(
                          item.total != null
                              ? '${item.value} / ${item.total}'
                              : '${item.value} ${item.unit}',
                          style: GoogleFonts.dmSans(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: isComplete
                                ? AppColors.accent
                                : item.isDistraction
                                    ? AppColors.mutedForeground
                                    : AppColors.foreground,
                          ),
                        ),
                      ],
                    ),
                    if (pct != null) ...[
                      const SizedBox(height: 6),
                      ClipRRect(
                        borderRadius: BorderRadius.circular(3),
                        child: LinearProgressIndicator(
                          value: pct! * t,
                          minHeight: 6,
                          backgroundColor: AppColors.muted,
                          valueColor: AlwaysStoppedAnimation<Color>(
                            isComplete ? AppColors.accent : AppColors.primary.withValues(alpha: 0.6),
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}
