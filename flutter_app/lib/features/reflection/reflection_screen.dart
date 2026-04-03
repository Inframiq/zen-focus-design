import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../core/theme.dart';
import '../../core/api_service.dart';

class _DistractionOption {
  final String id;
  final String label;
  final IconData icon;

  const _DistractionOption({
    required this.id,
    required this.label,
    required this.icon,
  });
}

const _distractions = [
  _DistractionOption(
    id: 'boredom',
    label: 'Boredom',
    icon: Icons.sentiment_dissatisfied_rounded,
  ),
  _DistractionOption(
    id: 'stress',
    label: 'Stress',
    icon: Icons.bolt_rounded,
  ),
  _DistractionOption(
    id: 'habit',
    label: 'Habit',
    icon: Icons.repeat_rounded,
  ),
  _DistractionOption(
    id: 'social',
    label: 'Social media',
    icon: Icons.smartphone_rounded,
  ),
];

class ReflectionScreen extends StatefulWidget {
  const ReflectionScreen({super.key});

  @override
  State<ReflectionScreen> createState() => _ReflectionScreenState();
}

class _ReflectionScreenState extends State<ReflectionScreen>
    with TickerProviderStateMixin {
  String? _selected;

  // Entry animation for question
  late final AnimationController _questionController;
  late final Animation<double> _questionFade;
  late final Animation<Offset> _questionSlide;

  // Response animation
  late final AnimationController _responseController;
  late final Animation<double> _responseFade;
  late final Animation<double> _responseScale;
  late final Animation<Offset> _responseSlide;

  // Star spring
  late final AnimationController _starController;
  late final Animation<double> _starScale;

  // "Reflect again" delayed fade
  late final AnimationController _againController;

  @override
  void initState() {
    super.initState();

    _questionController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 500),
    )..forward();

    _questionFade = Tween<double>(begin: 0, end: 1).animate(
      CurvedAnimation(parent: _questionController, curve: Curves.easeOut),
    );
    _questionSlide = Tween<Offset>(
      begin: const Offset(0, 0.15),
      end: Offset.zero,
    ).animate(CurvedAnimation(
        parent: _questionController, curve: Curves.easeOut));

    _responseController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 400),
    );
    _responseFade = Tween<double>(begin: 0, end: 1).animate(
      CurvedAnimation(parent: _responseController, curve: Curves.easeOut),
    );
    _responseScale = Tween<double>(begin: 0.95, end: 1.0).animate(
      CurvedAnimation(parent: _responseController, curve: Curves.easeOut),
    );
    _responseSlide = Tween<Offset>(
      begin: const Offset(0, 0.1),
      end: Offset.zero,
    ).animate(CurvedAnimation(
        parent: _responseController, curve: Curves.easeOut));

    _starController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 700),
    );
    _starScale = Tween<double>(begin: 0, end: 1).animate(
      CurvedAnimation(parent: _starController, curve: Curves.elasticOut),
    );

    _againController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 400),
    );
  }

  @override
  void dispose() {
    _questionController.dispose();
    _responseController.dispose();
    _starController.dispose();
    _againController.dispose();
    super.dispose();
  }

  Future<void> _select(String id) async {
    // Animate question out
    await _questionController.reverse();

    setState(() => _selected = id);

    // Save to API (fire and forget)
    ApiService.createReflection({
      'distraction_type': id,
      'date': DateTime.now().toIso8601String(),
    });

    // Animate response in
    await _responseController.forward();

    // Spring the star
    _starController.forward();

    // Delayed "Reflect again"
    await Future.delayed(const Duration(milliseconds: 900));
    if (mounted) _againController.forward();
  }

  void _reflectAgain() {
    _againController.reset();
    _starController.reset();
    _responseController.reset();

    setState(() => _selected = null);

    _questionController.forward();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 28),
          child: Center(
            child: _selected == null ? _buildQuestion() : _buildResponse(),
          ),
        ),
      ),
    );
  }

  Widget _buildQuestion() {
    return FadeTransition(
      opacity: _questionFade,
      child: SlideTransition(
        position: _questionSlide,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            // Moon icon
            Container(
              width: 56,
              height: 56,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: AppColors.primary.withValues(alpha: 0.1),
              ),
              child: const Icon(
                Icons.nightlight_round,
                size: 28,
                color: AppColors.primary,
              ),
            ),
            const SizedBox(height: 24),

            Text(
              'Evening Reflection',
              style: GoogleFonts.dmSerifDisplay(
                fontSize: 28,
                color: AppColors.foreground,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              'What distracted you most today?',
              textAlign: TextAlign.center,
              style: GoogleFonts.dmSans(
                fontSize: 14,
                color: AppColors.mutedForeground,
              ),
            ),
            const SizedBox(height: 32),

            // 2x2 grid
            GridView.count(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              crossAxisCount: 2,
              crossAxisSpacing: 12,
              mainAxisSpacing: 12,
              childAspectRatio: 1.05,
              children: _distractions.map((d) {
                return GestureDetector(
                  onTap: () => _select(d.id),
                  child: Container(
                    decoration: BoxDecoration(
                      color: AppColors.card,
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(color: AppColors.border),
                      boxShadow: [
                        BoxShadow(
                          color: const Color(0xFF2D3570).withValues(alpha: 0.05),
                          blurRadius: 10,
                          offset: const Offset(0, 3),
                        ),
                      ],
                    ),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Container(
                          width: 44,
                          height: 44,
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(12),
                            color: AppColors.muted,
                          ),
                          child: Icon(
                            d.icon,
                            size: 22,
                            color: AppColors.mutedForeground,
                          ),
                        ),
                        const SizedBox(height: 10),
                        Text(
                          d.label,
                          style: GoogleFonts.dmSans(
                            fontSize: 13,
                            color: AppColors.foreground,
                          ),
                        ),
                      ],
                    ),
                  ),
                );
              }).toList(),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildResponse() {
    return FadeTransition(
      opacity: _responseFade,
      child: ScaleTransition(
        scale: _responseScale,
        child: SlideTransition(
          position: _responseSlide,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              // Spring star
              ScaleTransition(
                scale: _starScale,
                child: Container(
                  width: 64,
                  height: 64,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: AppColors.accent.withValues(alpha: 0.2),
                  ),
                  child: const Center(
                    child: Text(
                      '\u{1F64F}',
                      style: TextStyle(fontSize: 28),
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 24),

              Text(
                'Nice awareness.',
                style: GoogleFonts.dmSerifDisplay(
                  fontSize: 24,
                  color: AppColors.foreground,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                "We'll improve tomorrow.",
                style: GoogleFonts.dmSans(
                  fontSize: 14,
                  color: AppColors.mutedForeground,
                ),
              ),
              const SizedBox(height: 40),

              // Reflect again
              FadeTransition(
                opacity: _againController,
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    GestureDetector(
                      onTap: _reflectAgain,
                      child: Text(
                        'Reflect again',
                        style: GoogleFonts.dmSans(
                          fontSize: 12,
                          color: AppColors.mutedForeground,
                          decoration: TextDecoration.underline,
                          decorationColor: AppColors.mutedForeground,
                        ),
                      ),
                    ),
                    const SizedBox(width: 16),
                    GestureDetector(
                      onTap: () => context.go('/'),
                      child: Text(
                        'Go home',
                        style: GoogleFonts.dmSans(
                          fontSize: 12,
                          color: AppColors.primary,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
