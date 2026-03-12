import 'package:flutter/material.dart';
import '../core/theme.dart';

class MonkCard extends StatelessWidget {
  final Widget child;
  final List<Color> gradientColors;
  final bool ambientGlow;
  final double borderRadius;
  final EdgeInsetsGeometry? padding;

  const MonkCard({
    super.key,
    required this.child,
    this.gradientColors = const [
      AppColors.darkCardStart,
      AppColors.darkCardMid,
      AppColors.darkCardEnd,
    ],
    this.ambientGlow = false,
    this.borderRadius = 24,
    this.padding,
  });

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(borderRadius),
      child: Container(
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: gradientColors,
          ),
          borderRadius: BorderRadius.circular(borderRadius),
        ),
        child: Stack(
          children: [
            // Amber radial glow — top right
            if (ambientGlow)
              Positioned(
                top: -40,
                right: -40,
                child: Container(
                  width: 200,
                  height: 200,
                  decoration: const BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: RadialGradient(
                      colors: [
                        Color(0x38CFA043), // gold at 22% opacity
                        Colors.transparent,
                      ],
                      stops: [0.0, 0.65],
                    ),
                  ),
                ),
              ),
            // Soft indigo glow — bottom left
            if (ambientGlow)
              Positioned(
                bottom: -50,
                left: -40,
                child: Container(
                  width: 180,
                  height: 180,
                  decoration: const BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: RadialGradient(
                      colors: [
                        Color(0x2D3D4D8A), // indigo at 18% opacity
                        Colors.transparent,
                      ],
                      stops: [0.0, 0.65],
                    ),
                  ),
                ),
              ),
            Padding(
              padding: padding ?? const EdgeInsets.all(24),
              child: child,
            ),
          ],
        ),
      ),
    );
  }
}
