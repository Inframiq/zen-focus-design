import 'package:flutter/material.dart';
import 'package:fl_chart/fl_chart.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../core/theme.dart';

class ProgressScreen extends StatefulWidget {
  const ProgressScreen({super.key});

  @override
  State<ProgressScreen> createState() => _ProgressScreenState();
}

class _ProgressScreenState extends State<ProgressScreen>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late final Animation<double> _fadeAnim;

  static const _attentionData = [
    FlSpot(0, 45),
    FlSpot(1, 60),
    FlSpot(2, 72),
    FlSpot(3, 68),
    FlSpot(4, 80),
    FlSpot(5, 85),
  ];

  static const _weekLabels = ['W1', 'W2', 'W3', 'W4', 'W5', 'W6'];

  static const _ladderLevels = [
    _LadderLevel(level: 1, label: '30s reading', done: true),
    _LadderLevel(level: 2, label: '1 min reading', done: true),
    _LadderLevel(level: 3, label: '2 min reading', done: true),
    _LadderLevel(level: 4, label: '5 min focus', done: true),
    _LadderLevel(level: 5, label: '10 min focus', done: false),
    _LadderLevel(level: 6, label: '20 min focus', done: false),
  ];

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 700),
    )..forward();
    _fadeAnim = CurvedAnimation(parent: _controller, curve: Curves.easeOut);
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Widget _sectionCard({required Widget child, double delay = 0}) {
    return FadeTransition(
      opacity: Tween<double>(begin: 0, end: 1).animate(
        CurvedAnimation(
          parent: _controller,
          curve: Interval(delay, (delay + 0.4).clamp(0.0, 1.0),
              curve: Curves.easeOut),
        ),
      ),
      child: SlideTransition(
        position: Tween<Offset>(begin: const Offset(0, 0.15), end: Offset.zero)
            .animate(CurvedAnimation(
          parent: _controller,
          curve: Interval(delay, (delay + 0.4).clamp(0.0, 1.0),
              curve: Curves.easeOut),
        )),
        child: Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            color: AppColors.card.withValues(alpha: 0.8),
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
          child: child,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.only(bottom: 100),
          children: [
            // Header
            FadeTransition(
              opacity: _fadeAnim,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(24, 32, 24, 8),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Your Progress',
                      style: GoogleFonts.dmSerifDisplay(
                        fontSize: 28,
                        color: AppColors.foreground,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'Long-term discipline growth',
                      style: GoogleFonts.dmSans(
                        fontSize: 14,
                        color: AppColors.mutedForeground,
                      ),
                    ),
                  ],
                ),
              ),
            ),

            const SizedBox(height: 16),

            // Attention score chart
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 24),
              child: _sectionCard(
                delay: 0.1,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        const Icon(Icons.trending_up_rounded,
                            size: 16, color: AppColors.primary),
                        const SizedBox(width: 8),
                        Text(
                          'Attention Score',
                          style: GoogleFonts.dmSerifDisplay(
                            fontSize: 16,
                            color: AppColors.foreground,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 20),
                    SizedBox(
                      height: 160,
                      child: LineChart(
                        LineChartData(
                          minX: 0,
                          maxX: 5,
                          minY: 0,
                          maxY: 100,
                          gridData: FlGridData(
                            show: true,
                            drawVerticalLine: false,
                            horizontalInterval: 25,
                            getDrawingHorizontalLine: (value) => FlLine(
                              color: AppColors.border,
                              strokeWidth: 1,
                              dashArray: [4, 4],
                            ),
                          ),
                          borderData: FlBorderData(show: false),
                          titlesData: FlTitlesData(
                            topTitles: const AxisTitles(
                              sideTitles: SideTitles(showTitles: false),
                            ),
                            rightTitles: const AxisTitles(
                              sideTitles: SideTitles(showTitles: false),
                            ),
                            bottomTitles: AxisTitles(
                              sideTitles: SideTitles(
                                showTitles: true,
                                interval: 1,
                                getTitlesWidget: (value, meta) {
                                  final idx = value.toInt();
                                  if (idx < 0 || idx >= _weekLabels.length) {
                                    return const SizedBox.shrink();
                                  }
                                  return Padding(
                                    padding: const EdgeInsets.only(top: 6),
                                    child: Text(
                                      _weekLabels[idx],
                                      style: GoogleFonts.dmSans(
                                        fontSize: 11,
                                        color: AppColors.mutedForeground,
                                      ),
                                    ),
                                  );
                                },
                              ),
                            ),
                            leftTitles: AxisTitles(
                              sideTitles: SideTitles(
                                showTitles: true,
                                interval: 25,
                                reservedSize: 32,
                                getTitlesWidget: (value, meta) {
                                  if (value == 0) return const SizedBox.shrink();
                                  return Text(
                                    value.toInt().toString(),
                                    style: GoogleFonts.dmSans(
                                      fontSize: 11,
                                      color: AppColors.mutedForeground,
                                    ),
                                  );
                                },
                              ),
                            ),
                          ),
                          lineTouchData: LineTouchData(
                            touchTooltipData: LineTouchTooltipData(
                              getTooltipColor: (_) => AppColors.card,
                              tooltipBorder: const BorderSide(
                                color: AppColors.border,
                              ),
                              tooltipRoundedRadius: 12,
                              getTooltipItems: (spots) => spots
                                  .map((s) => LineTooltipItem(
                                        s.y.toInt().toString(),
                                        GoogleFonts.dmSans(
                                          fontSize: 12,
                                          fontWeight: FontWeight.w600,
                                          color: AppColors.primary,
                                        ),
                                      ))
                                  .toList(),
                            ),
                          ),
                          lineBarsData: [
                            LineChartBarData(
                              spots: _attentionData,
                              isCurved: true,
                              curveSmoothness: 0.3,
                              color: AppColors.primary,
                              barWidth: 2.5,
                              dotData: FlDotData(
                                show: true,
                                getDotPainter: (spot, _, __, ___) =>
                                    FlDotCirclePainter(
                                  radius: 3,
                                  color: AppColors.primary,
                                  strokeWidth: 2,
                                  strokeColor: AppColors.background,
                                ),
                              ),
                              belowBarData: BarAreaData(
                                show: true,
                                gradient: LinearGradient(
                                  begin: Alignment.topCenter,
                                  end: Alignment.bottomCenter,
                                  colors: [
                                    AppColors.primary.withValues(alpha: 0.28),
                                    AppColors.primary.withValues(alpha: 0.0),
                                  ],
                                ),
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

            const SizedBox(height: 16),

            // Stats row
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 24),
              child: Row(
                children: [
                  Expanded(
                    child: _sectionCard(
                      delay: 0.2,
                      child: Column(
                        children: [
                          const Icon(Icons.access_time_rounded,
                              size: 20, color: AppColors.primary),
                          const SizedBox(height: 8),
                          Text(
                            'Focus This Week',
                            style: GoogleFonts.dmSans(
                              fontSize: 11,
                              color: AppColors.mutedForeground,
                            ),
                            textAlign: TextAlign.center,
                          ),
                          const SizedBox(height: 4),
                          Text(
                            '2h 40m',
                            style: GoogleFonts.dmSerifDisplay(
                              fontSize: 24,
                              color: AppColors.foreground,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _sectionCard(
                      delay: 0.2,
                      child: Column(
                        children: [
                          const Icon(Icons.local_fire_department_rounded,
                              size: 20, color: AppColors.accent),
                          const SizedBox(height: 8),
                          Text(
                            'Focus Streak',
                            style: GoogleFonts.dmSans(
                              fontSize: 11,
                              color: AppColors.mutedForeground,
                            ),
                            textAlign: TextAlign.center,
                          ),
                          const SizedBox(height: 4),
                          Text(
                            '12 days',
                            style: GoogleFonts.dmSerifDisplay(
                              fontSize: 24,
                              color: AppColors.foreground,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),

            const SizedBox(height: 16),

            // Attention Ladder
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 24),
              child: _sectionCard(
                delay: 0.3,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        const Icon(Icons.emoji_events_rounded,
                            size: 16, color: AppColors.accent),
                        const SizedBox(width: 8),
                        Text(
                          'Attention Ladder',
                          style: GoogleFonts.dmSerifDisplay(
                            fontSize: 16,
                            color: AppColors.foreground,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),
                    ..._ladderLevels.map(
                      (lvl) => Padding(
                        padding: const EdgeInsets.only(bottom: 12),
                        child: Row(
                          children: [
                            AnimatedContainer(
                              duration: const Duration(milliseconds: 300),
                              width: 32,
                              height: 32,
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                gradient: lvl.done
                                    ? const LinearGradient(
                                        colors: [
                                          AppColors.primary,
                                          AppColors.primaryVariant,
                                        ],
                                      )
                                    : null,
                                color: lvl.done ? null : AppColors.muted,
                              ),
                              child: Center(
                                child: Text(
                                  '${lvl.level}',
                                  style: GoogleFonts.dmSans(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w700,
                                    color: lvl.done
                                        ? Colors.white
                                        : AppColors.mutedForeground,
                                  ),
                                ),
                              ),
                            ),
                            const SizedBox(width: 12),
                            Text(
                              lvl.label,
                              style: GoogleFonts.dmSans(
                                fontSize: 14,
                                color: lvl.done
                                    ? AppColors.foreground
                                    : AppColors.mutedForeground,
                              ),
                            ),
                            if (lvl.done) ...[
                              const Spacer(),
                              Text(
                                '✓',
                                style: GoogleFonts.dmSans(
                                  fontSize: 13,
                                  color: AppColors.accent,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _LadderLevel {
  final int level;
  final String label;
  final bool done;

  const _LadderLevel({
    required this.level,
    required this.label,
    required this.done,
  });
}
