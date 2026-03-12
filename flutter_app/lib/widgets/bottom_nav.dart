import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../core/theme.dart';
import 'package:google_fonts/google_fonts.dart';

class _NavTab {
  final String path;
  final String label;
  final IconData icon;

  const _NavTab({required this.path, required this.label, required this.icon});
}

const _tabs = [
  _NavTab(path: '/', label: 'Home', icon: Icons.home_rounded),
  _NavTab(path: '/focus', label: 'Focus', icon: Icons.track_changes_rounded),
  _NavTab(path: '/coach', label: 'AI Monk', icon: Icons.auto_awesome_rounded),
  _NavTab(path: '/progress', label: 'Progress', icon: Icons.bar_chart_rounded),
  _NavTab(path: '/profile', label: 'Profile', icon: Icons.person_rounded),
];

class BottomNavBar extends StatelessWidget {
  const BottomNavBar({super.key});

  @override
  Widget build(BuildContext context) {
    final location = GoRouterState.of(context).matchedLocation;

    return Container(
      decoration: const BoxDecoration(
        color: Color(0xFFFAF8F5),
        border: Border(
          top: BorderSide(color: AppColors.border, width: 1),
        ),
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 8),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceAround,
            children: _tabs.map((tab) {
              final isActive = location == tab.path;
              return _NavItem(tab: tab, isActive: isActive);
            }).toList(),
          ),
        ),
      ),
    );
  }
}

class _NavItem extends StatelessWidget {
  final _NavTab tab;
  final bool isActive;

  const _NavItem({required this.tab, required this.isActive});

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: () => context.go(tab.path),
      behavior: HitTestBehavior.opaque,
      child: SizedBox(
        width: 64,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Stack(
              alignment: Alignment.topCenter,
              clipBehavior: Clip.none,
              children: [
                if (isActive)
                  Positioned(
                    top: -8,
                    child: AnimatedContainer(
                      duration: const Duration(milliseconds: 200),
                      width: 32,
                      height: 3,
                      decoration: BoxDecoration(
                        gradient: const LinearGradient(
                          colors: [AppColors.primary, AppColors.primaryVariant],
                        ),
                        borderRadius: BorderRadius.circular(2),
                      ),
                    ),
                  ),
                Icon(
                  tab.icon,
                  size: 22,
                  color: isActive ? AppColors.primary : AppColors.mutedForeground,
                ),
              ],
            ),
            const SizedBox(height: 4),
            Text(
              tab.label,
              style: GoogleFonts.dmSans(
                fontSize: 10,
                fontWeight: isActive ? FontWeight.w600 : FontWeight.w400,
                color: isActive ? AppColors.primary : AppColors.mutedForeground,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
