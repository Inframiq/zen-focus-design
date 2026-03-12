import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../core/theme.dart';
import '../../core/api_service.dart';
import '../../providers/auth_provider.dart';

class _DisciplineMode {
  final String id;
  final String label;
  final String desc;

  const _DisciplineMode({
    required this.id,
    required this.label,
    required this.desc,
  });
}

const _disciplineModes = [
  _DisciplineMode(
    id: 'gentle',
    label: 'Gentle',
    desc: 'Soft reminders, flexible scheduling',
  ),
  _DisciplineMode(
    id: 'balanced',
    label: 'Balanced',
    desc: 'Consistent nudges, moderate goals',
  ),
  _DisciplineMode(
    id: 'strict',
    label: 'Strict',
    desc: 'Strong accountability, daily commitments',
  ),
];

class ProfileScreen extends ConsumerStatefulWidget {
  const ProfileScreen({super.key});

  @override
  ConsumerState<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends ConsumerState<ProfileScreen>
    with SingleTickerProviderStateMixin {
  String _disciplineMode = 'balanced';
  bool _morningNotif = true;
  bool _eveningNotif = true;
  bool _focusNotif = false;

  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 600),
    )..forward();

    // Load user's saved discipline mode
    final user = ref.read(authProvider).user;
    if (user != null) {
      final mode = user['discipline_mode'] as String?;
      if (mode != null && _disciplineModes.any((m) => m.id == mode)) {
        _disciplineMode = mode;
      }
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _setDisciplineMode(String mode) async {
    setState(() => _disciplineMode = mode);
    await ApiService.updateUser({'discipline_mode': mode});
    if (mounted) {
      ref.read(authProvider.notifier).loadUser();
    }
  }

  Widget _animatedSection({required Widget child, required double delay}) {
    return AnimatedBuilder(
      animation: _controller,
      builder: (context, _) {
        final t = (((_controller.value - delay) / (1.0 - delay)).clamp(0.0, 1.0));
        final curve = Curves.easeOut.transform(t);
        return Opacity(
          opacity: curve,
          child: Transform.translate(
            offset: Offset(0, 10 * (1 - curve)),
            child: child,
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authProvider);
    final user = auth.user;
    final displayName = user?['display_name'] as String? ??
        user?['name'] as String? ??
        'Bharath';

    return Scaffold(
      backgroundColor: AppColors.background,
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.only(bottom: 100),
          children: [
            // Header
            _animatedSection(
              delay: 0.0,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(24, 32, 24, 8),
                child: Text(
                  'Profile',
                  style: GoogleFonts.dmSerifDisplay(
                    fontSize: 28,
                    color: AppColors.foreground,
                  ),
                ),
              ),
            ),

            const SizedBox(height: 8),

            // User card
            _animatedSection(
              delay: 0.05,
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 24),
                child: _SectionCard(
                  child: Row(
                    children: [
                      Container(
                        width: 56,
                        height: 56,
                        decoration: const BoxDecoration(
                          shape: BoxShape.circle,
                          gradient: LinearGradient(
                            begin: Alignment.topLeft,
                            end: Alignment.bottomRight,
                            colors: [AppColors.primary, AppColors.primaryVariant],
                          ),
                        ),
                        child: const Icon(
                          Icons.person_rounded,
                          size: 26,
                          color: Colors.white,
                        ),
                      ),
                      const SizedBox(width: 16),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              displayName,
                              style: GoogleFonts.dmSerifDisplay(
                                fontSize: 20,
                                color: AppColors.foreground,
                              ),
                            ),
                            Text(
                              'Goal: Build deep focus',
                              style: GoogleFonts.dmSans(
                                fontSize: 12,
                                color: AppColors.mutedForeground,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const Icon(
                        Icons.chevron_right_rounded,
                        color: AppColors.mutedForeground,
                        size: 20,
                      ),
                    ],
                  ),
                ),
              ),
            ),

            const SizedBox(height: 16),

            // Discipline Mode card
            _animatedSection(
              delay: 0.1,
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 24),
                child: _SectionCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          const Icon(Icons.shield_rounded,
                              size: 16, color: AppColors.primary),
                          const SizedBox(width: 8),
                          Text(
                            'Discipline Mode',
                            style: GoogleFonts.dmSerifDisplay(
                              fontSize: 16,
                              color: AppColors.foreground,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 14),
                      ..._disciplineModes.map((mode) {
                        final isSelected = _disciplineMode == mode.id;
                        return Padding(
                          padding: const EdgeInsets.only(bottom: 8),
                          child: GestureDetector(
                            onTap: () => _setDisciplineMode(mode.id),
                            child: AnimatedContainer(
                              duration: const Duration(milliseconds: 200),
                              width: double.infinity,
                              padding: const EdgeInsets.symmetric(
                                  horizontal: 14, vertical: 12),
                              decoration: BoxDecoration(
                                borderRadius: BorderRadius.circular(14),
                                color: isSelected
                                    ? AppColors.primary.withOpacity(0.1)
                                    : AppColors.muted.withOpacity(0.5),
                                border: Border.all(
                                  color: isSelected
                                      ? AppColors.primary.withOpacity(0.3)
                                      : Colors.transparent,
                                ),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    mode.label,
                                    style: GoogleFonts.dmSans(
                                      fontSize: 14,
                                      fontWeight: FontWeight.w600,
                                      color: isSelected
                                          ? AppColors.primary
                                          : AppColors.foreground,
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    mode.desc,
                                    style: GoogleFonts.dmSans(
                                      fontSize: 12,
                                      color: AppColors.mutedForeground,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        );
                      }),
                    ],
                  ),
                ),
              ),
            ),

            const SizedBox(height: 16),

            // Notifications card
            _animatedSection(
              delay: 0.15,
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 24),
                child: _SectionCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          const Icon(Icons.notifications_rounded,
                              size: 16, color: AppColors.primary),
                          const SizedBox(width: 8),
                          Text(
                            'Notifications',
                            style: GoogleFonts.dmSerifDisplay(
                              fontSize: 16,
                              color: AppColors.foreground,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 16),
                      _NotifRow(
                        label: 'Morning focus reminder',
                        value: _morningNotif,
                        onChanged: (v) => setState(() => _morningNotif = v),
                      ),
                      const SizedBox(height: 14),
                      _NotifRow(
                        label: 'Evening reflection reminder',
                        value: _eveningNotif,
                        onChanged: (v) => setState(() => _eveningNotif = v),
                      ),
                      const SizedBox(height: 14),
                      _NotifRow(
                        label: 'Focus session alerts',
                        value: _focusNotif,
                        onChanged: (v) => setState(() => _focusNotif = v),
                      ),
                    ],
                  ),
                ),
              ),
            ),

            const SizedBox(height: 16),

            // Privacy card
            _animatedSection(
              delay: 0.2,
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 24),
                child: _SectionCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          const Icon(Icons.lock_rounded,
                              size: 16, color: AppColors.primary),
                          const SizedBox(width: 8),
                          Text(
                            'Privacy',
                            style: GoogleFonts.dmSerifDisplay(
                              fontSize: 16,
                              color: AppColors.foreground,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 12),
                      Text(
                        'Your focus data stays private and secure. '
                        'AI Monk processes insights on-device and never shares '
                        'your personal data with third parties.',
                        style: GoogleFonts.dmSans(
                          fontSize: 13,
                          color: AppColors.mutedForeground,
                          height: 1.6,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),

            const SizedBox(height: 24),

            // Sign out
            _animatedSection(
              delay: 0.25,
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 24),
                child: TextButton(
                  onPressed: () async {
                    await ref.read(authProvider.notifier).logout();
                  },
                  style: TextButton.styleFrom(
                    foregroundColor: Colors.redAccent,
                  ),
                  child: Text(
                    'Sign Out',
                    style: GoogleFonts.dmSans(
                      fontSize: 14,
                      fontWeight: FontWeight.w500,
                      color: Colors.redAccent,
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _SectionCard extends StatelessWidget {
  final Widget child;

  const _SectionCard({required this.child});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: AppColors.card.withOpacity(0.8),
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: AppColors.border),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF2D3570).withOpacity(0.06),
            blurRadius: 16,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: child,
    );
  }
}

class _NotifRow extends StatelessWidget {
  final String label;
  final bool value;
  final ValueChanged<bool> onChanged;

  const _NotifRow({
    required this.label,
    required this.value,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(
          label,
          style: GoogleFonts.dmSans(
            fontSize: 14,
            color: AppColors.foreground,
          ),
        ),
        CupertinoSwitch(
          value: value,
          onChanged: onChanged,
          activeColor: AppColors.primary,
          trackColor: AppColors.muted,
        ),
      ],
    );
  }
}
