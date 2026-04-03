import 'dart:async';
import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../core/theme.dart';

class FocusScreen extends StatefulWidget {
  final int duration; // seconds
  final String title;

  const FocusScreen({
    super.key,
    required this.duration,
    required this.title,
  });

  @override
  State<FocusScreen> createState() => _FocusScreenState();
}

class _FocusScreenState extends State<FocusScreen> with TickerProviderStateMixin {
  late int _totalSeconds;
  late int _remaining;
  bool _isRunning = true;
  bool _isFinished = false;
  bool _ambientMode = true;

  Timer? _timer;

  // Ambient breathing animation
  late final AnimationController _breathController;
  late final Animation<double> _breathAnim;

  // Completion spring animation
  late final AnimationController _completionController;
  late final Animation<double> _completionScale;
  late final Animation<double> _completionFade;
  late final Animation<Offset> _completionSlide;

  // Progress ring animation
  late final AnimationController _ringController;

  @override
  void initState() {
    super.initState();
    _totalSeconds = widget.duration;
    _remaining = widget.duration;

    _breathController = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 6),
    )..repeat(reverse: true);

    _breathAnim = Tween<double>(begin: 0.04, end: 0.14).animate(
      CurvedAnimation(parent: _breathController, curve: Curves.easeInOut),
    );

    _completionController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 600),
    );

    _completionScale = Tween<double>(begin: 0.0, end: 1.0).animate(
      CurvedAnimation(
        parent: _completionController,
        curve: const Interval(0.2, 0.8, curve: Curves.elasticOut),
      ),
    );
    _completionFade = Tween<double>(begin: 0.0, end: 1.0).animate(
      CurvedAnimation(
        parent: _completionController,
        curve: const Interval(0.0, 0.5, curve: Curves.easeOut),
      ),
    );
    _completionSlide = Tween<Offset>(
      begin: const Offset(0, 0.2),
      end: Offset.zero,
    ).animate(CurvedAnimation(
      parent: _completionController,
      curve: const Interval(0.3, 1.0, curve: Curves.easeOut),
    ));

    _ringController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 800),
    )..value = 1.0;

    _startTimer();
  }

  @override
  void dispose() {
    _timer?.cancel();
    _breathController.dispose();
    _completionController.dispose();
    _ringController.dispose();
    super.dispose();
  }

  void _startTimer() {
    _timer?.cancel();
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!_isRunning) return;
      setState(() {
        if (_remaining <= 1) {
          _remaining = 0;
          _isRunning = false;
          _finish();
        } else {
          _remaining--;
        }
      });
    });
  }

  void _finish() {
    _timer?.cancel();
    setState(() {
      _isFinished = true;
      _remaining = 0;
      _isRunning = false;
    });
    _completionController.forward();
  }

  void _togglePause() {
    setState(() => _isRunning = !_isRunning);
  }

  void _stop() {
    _finish();
  }

  void _extend() {
    setState(() {
      _totalSeconds += 5 * 60;
      _remaining += 5 * 60;
    });
  }

  void _resetAndStart() {
    _completionController.reset();
    setState(() {
      _totalSeconds = widget.duration;
      _remaining = widget.duration;
      _isRunning = true;
      _isFinished = false;
    });
    _startTimer();
  }

  String get _timeDisplay {
    final m = _remaining ~/ 60;
    final s = _remaining % 60;
    return '${m.toString().padLeft(2, '0')}:${s.toString().padLeft(2, '0')}';
  }

  double get _progress {
    if (_totalSeconds == 0) return 0;
    return 1.0 - (_remaining / _totalSeconds);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      body: Stack(
        children: [
          // Ambient breathing background
          if (_ambientMode)
            AnimatedBuilder(
              animation: _breathAnim,
              builder: (context, _) {
                return Positioned.fill(
                  child: Container(
                    decoration: BoxDecoration(
                      gradient: RadialGradient(
                        center: Alignment.center,
                        radius: 0.8,
                        colors: [
                          AppColors.primary.withValues(alpha: _breathAnim.value),
                          Colors.transparent,
                        ],
                      ),
                    ),
                  ),
                );
              },
            ),

          // Main content
          SafeArea(
            child: Column(
              children: [
                // Top bar
                Padding(
                  padding: const EdgeInsets.fromLTRB(8, 8, 24, 0),
                  child: Row(
                    children: [
                      IconButton(
                        icon: const Icon(Icons.arrow_back_rounded),
                        color: AppColors.foreground,
                        onPressed: () {
                          _timer?.cancel();
                          context.go('/');
                        },
                      ),
                      Expanded(
                        child: Text(
                          widget.title,
                          textAlign: TextAlign.center,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: GoogleFonts.dmSans(
                            fontSize: 13,
                            color: AppColors.mutedForeground,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      ),
                      const SizedBox(width: 48),
                    ],
                  ),
                ),

                const Spacer(),

                // Ring + timer
                _FocusRing(
                  progress: _progress,
                  timeDisplay: _timeDisplay,
                  isRunning: _isRunning,
                ),

                const SizedBox(height: 48),

                // Controls
                Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    // Pause / Play
                    _CircleButton(
                      onTap: _togglePause,
                      size: 56,
                      outlined: true,
                      child: Icon(
                        _isRunning
                            ? Icons.pause_rounded
                            : Icons.play_arrow_rounded,
                        size: 22,
                        color: AppColors.foreground,
                      ),
                    ),
                    const SizedBox(width: 16),

                    // Stop
                    _GradientCircleButton(
                      onTap: _stop,
                      size: 56,
                      child: const Icon(
                        Icons.stop_rounded,
                        size: 22,
                        color: Colors.white,
                      ),
                    ),
                    const SizedBox(width: 16),

                    // +5m
                    _CircleButton(
                      onTap: _totalSeconds >= 5 * 60 ? _extend : null,
                      size: 56,
                      outlined: true,
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          const Icon(Icons.add_rounded, size: 14, color: AppColors.foreground),
                          Text(
                            '5m',
                            style: GoogleFonts.dmSans(
                              fontSize: 12,
                              color: AppColors.foreground,
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),

                const SizedBox(height: 32),

                // Ambient toggle
                GestureDetector(
                  onTap: () => setState(() => _ambientMode = !_ambientMode),
                  child: Text(
                    _ambientMode ? 'Ambient On' : 'Ambient Off',
                    style: GoogleFonts.dmSans(
                      fontSize: 12,
                      color: AppColors.mutedForeground.withValues(alpha: 0.6),
                    ),
                  ),
                ),

                const Spacer(),
              ],
            ),
          ),

          // Completion overlay
          if (_isFinished)
            AnimatedBuilder(
              animation: _completionController,
              builder: (context, _) {
                return Opacity(
                  opacity: _completionFade.value,
                  child: Container(
                    color: AppColors.background,
                    child: SafeArea(
                      child: Center(
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            // Star icon with spring scale
                            ScaleTransition(
                              scale: _completionScale,
                              child: Container(
                                width: 80,
                                height: 80,
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  color: AppColors.accent.withValues(alpha: 0.2),
                                ),
                                child: Center(
                                  child: Text(
                                    '✦',
                                    style: TextStyle(
                                      fontSize: 32,
                                      color: AppColors.accent,
                                    ),
                                  ),
                                ),
                              ),
                            ),
                            const SizedBox(height: 24),

                            SlideTransition(
                              position: _completionSlide,
                              child: Column(
                                children: [
                                  Text(
                                    'Session Complete',
                                    style: GoogleFonts.dmSerifDisplay(
                                      fontSize: 28,
                                      color: AppColors.foreground,
                                    ),
                                  ),
                                  const SizedBox(height: 8),
                                  Text(
                                    'Well done. Your focus grows stronger.',
                                    style: GoogleFonts.dmSans(
                                      fontSize: 14,
                                      color: AppColors.mutedForeground,
                                    ),
                                  ),
                                ],
                              ),
                            ),

                            const SizedBox(height: 40),

                            // Back to Home
                            SizedBox(
                              width: 240,
                              height: 48,
                              child: DecoratedBox(
                                decoration: BoxDecoration(
                                  gradient: const LinearGradient(
                                    colors: [AppColors.primary, AppColors.primaryVariant],
                                  ),
                                  borderRadius: BorderRadius.circular(16),
                                ),
                                child: ElevatedButton(
                                  onPressed: () => context.go('/'),
                                  style: ElevatedButton.styleFrom(
                                    backgroundColor: Colors.transparent,
                                    shadowColor: Colors.transparent,
                                    shape: RoundedRectangleBorder(
                                      borderRadius: BorderRadius.circular(16),
                                    ),
                                  ),
                                  child: Text(
                                    'Back to Home',
                                    style: GoogleFonts.dmSans(
                                      fontSize: 14,
                                      fontWeight: FontWeight.w600,
                                      color: Colors.white,
                                    ),
                                  ),
                                ),
                              ),
                            ),
                            const SizedBox(height: 12),

                            // Start Again
                            TextButton(
                              onPressed: _resetAndStart,
                              child: Text(
                                'Start Again',
                                style: GoogleFonts.dmSans(
                                  fontSize: 14,
                                  color: AppColors.mutedForeground,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                );
              },
            ),
        ],
      ),
    );
  }
}

// ─── Focus Ring ──────────────────────────────────────────────────────────────

class _FocusRing extends StatelessWidget {
  final double progress;
  final String timeDisplay;
  final bool isRunning;

  const _FocusRing({
    required this.progress,
    required this.timeDisplay,
    required this.isRunning,
  });

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: 288,
      height: 288,
      child: CustomPaint(
        painter: _RingPainter(progress: progress),
        child: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                timeDisplay,
                style: GoogleFonts.dmSerifDisplay(
                  fontSize: 64,
                  color: AppColors.foreground,
                  height: 1,
                  letterSpacing: -1,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                isRunning ? 'Stay present' : 'Paused',
                style: GoogleFonts.dmSans(
                  fontSize: 13,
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

class _RingPainter extends CustomPainter {
  final double progress;

  const _RingPainter({required this.progress});

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    const strokeWidth = 3.0;
    final radius = (size.width / 2) - strokeWidth;
    final rect = Rect.fromCircle(center: center, radius: radius);

    // Track ring
    final trackPaint = Paint()
      ..color = AppColors.border
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth;
    canvas.drawCircle(center, radius, trackPaint);

    // Progress arc
    if (progress > 0) {
      final progressPaint = Paint()
        ..color = AppColors.primary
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
  }

  @override
  bool shouldRepaint(_RingPainter old) => old.progress != progress;
}

// ─── Reusable button widgets ─────────────────────────────────────────────────

class _CircleButton extends StatelessWidget {
  final VoidCallback? onTap;
  final double size;
  final bool outlined;
  final Widget child;

  const _CircleButton({
    required this.onTap,
    required this.size,
    required this.child,
    this.outlined = false,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        width: size,
        height: size,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: AppColors.card.withValues(alpha: 0.5),
          border: outlined
              ? Border.all(color: AppColors.border, width: 1.5)
              : null,
        ),
        child: Center(child: child),
      ),
    );
  }
}

class _GradientCircleButton extends StatelessWidget {
  final VoidCallback onTap;
  final double size;
  final Widget child;

  const _GradientCircleButton({
    required this.onTap,
    required this.size,
    required this.child,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        width: size,
        height: size,
        decoration: const BoxDecoration(
          shape: BoxShape.circle,
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [AppColors.primary, AppColors.primaryVariant],
          ),
        ),
        child: Center(child: child),
      ),
    );
  }
}
