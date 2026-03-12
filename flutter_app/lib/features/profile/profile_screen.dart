import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../core/theme.dart';
import '../../core/api_service.dart';
import '../../providers/auth_provider.dart';

// ── Discipline modes ──────────────────────────────────────────────────────────

class _DisciplineMode {
  final String id, label, desc;
  const _DisciplineMode({required this.id, required this.label, required this.desc});
}

const _disciplineModes = [
  _DisciplineMode(id: 'gentle',   label: 'Gentle',   desc: 'Soft reminders, flexible scheduling'),
  _DisciplineMode(id: 'balanced', label: 'Balanced', desc: 'Consistent nudges, moderate goals'),
  _DisciplineMode(id: 'strict',   label: 'Strict',   desc: 'Strong accountability, daily commitments'),
];

// ── Subscription state ────────────────────────────────────────────────────────

class _SubState {
  final bool isLoading;
  final bool isPro;
  final String planType;
  final String status;
  final int aiUsedToday;
  final int? aiLimit;
  final String? endDate;

  const _SubState({
    this.isLoading = true,
    this.isPro = false,
    this.planType = 'free',
    this.status = 'active',
    this.aiUsedToday = 0,
    this.aiLimit = 3,
    this.endDate,
  });

  _SubState copyWith({
    bool? isLoading, bool? isPro, String? planType, String? status,
    int? aiUsedToday, int? aiLimit, String? endDate,
  }) => _SubState(
    isLoading:    isLoading    ?? this.isLoading,
    isPro:        isPro        ?? this.isPro,
    planType:     planType     ?? this.planType,
    status:       status       ?? this.status,
    aiUsedToday:  aiUsedToday  ?? this.aiUsedToday,
    aiLimit:      aiLimit      ?? this.aiLimit,
    endDate:      endDate      ?? this.endDate,
  );
}

// ── Screen ────────────────────────────────────────────────────────────────────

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
  bool _focusNotif   = false;
  _SubState _sub = const _SubState();

  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this, duration: const Duration(milliseconds: 700),
    )..forward();

    final user = ref.read(authProvider).user;
    if (user != null) {
      final mode = user['discipline_mode'] as String?;
      if (mode != null && _disciplineModes.any((m) => m.id == mode)) _disciplineMode = mode;
    }

    _loadSubscription();
  }

  @override
  void dispose() { _controller.dispose(); super.dispose(); }

  Future<void> _loadSubscription() async {
    final data = await ApiService.getMySubscription();
    if (!mounted) return;
    setState(() {
      _sub = data != null
          ? _SubState(
              isLoading:   false,
              isPro:       data['is_pro'] as bool? ?? false,
              planType:    data['plan_type'] as String? ?? 'free',
              status:      data['status'] as String? ?? 'active',
              aiUsedToday: data['ai_messages_used_today'] as int? ?? 0,
              aiLimit:     data['ai_messages_limit'] as int?,
              endDate:     data['end_date'] as String?,
            )
          : _sub.copyWith(isLoading: false);
    });
  }

  Future<void> _setDisciplineMode(String mode) async {
    setState(() => _disciplineMode = mode);
    await ApiService.updateUser({'discipline_mode': mode});
    if (mounted) ref.read(authProvider.notifier).loadUser();
  }

  Widget _fade({required Widget child, required double delay}) {
    return AnimatedBuilder(
      animation: _controller,
      builder: (context, _) {
        final t = ((_controller.value - delay) / (1.0 - delay)).clamp(0.0, 1.0);
        final curve = Curves.easeOut.transform(t);
        return Opacity(
          opacity: curve,
          child: Transform.translate(offset: Offset(0, 10 * (1 - curve)), child: child),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(authProvider).user;
    final displayName = (user?['display_name'] as String?)?.isNotEmpty == true
        ? user!['display_name'] as String
        : (user?['email'] as String? ?? '').split('@').first;
    final email = user?['email'] as String? ?? '';
    final joinedDate = user?['created_at'] as String?;

    return Scaffold(
      backgroundColor: AppColors.background,
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.only(bottom: 100),
          children: [
            // Title
            _fade(delay: 0.0, child: Padding(
              padding: const EdgeInsets.fromLTRB(24, 32, 24, 8),
              child: Text('Profile', style: GoogleFonts.dmSerifDisplay(
                fontSize: 28, color: AppColors.foreground,
              )),
            )),

            const SizedBox(height: 8),

            // ── User card ──────────────────────────────────────────────────
            _fade(delay: 0.05, child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 24),
              child: GestureDetector(
                onTap: () => context.push('/account'),
                child: _SectionCard(child: Row(children: [
                Container(
                  width: 56, height: 56,
                  decoration: const BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: LinearGradient(
                      colors: [AppColors.primary, AppColors.primaryVariant],
                      begin: Alignment.topLeft, end: Alignment.bottomRight,
                    ),
                  ),
                  child: const Icon(Icons.person_rounded, size: 26, color: Colors.white),
                ),
                const SizedBox(width: 16),
                Expanded(child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(displayName, style: GoogleFonts.dmSerifDisplay(
                      fontSize: 20, color: AppColors.foreground,
                    )),
                    if (email.isNotEmpty)
                      Text(email, style: GoogleFonts.dmSans(
                        fontSize: 12, color: AppColors.mutedForeground,
                      )),
                  ],
                )),
                const Icon(Icons.chevron_right_rounded,
                    color: AppColors.mutedForeground, size: 20),
              ])),
              ),
            )),

            const SizedBox(height: 16),

            // ── Subscription card ──────────────────────────────────────────
            _fade(delay: 0.08, child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 24),
              child: _sub.isLoading
                  ? const _SectionCard(child: Center(child: Padding(
                      padding: EdgeInsets.all(20),
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )))
                  : _sub.isPro
                      ? _ProCard(sub: _sub, onCancel: () => _showCancelDialog(context))
                      : _FreeCard(sub: _sub, onUpgrade: () => _showUpgradeSheet(context)),
            )),

            const SizedBox(height: 16),

            // ── Discipline mode ────────────────────────────────────────────
            _fade(delay: 0.12, child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 24),
              child: _SectionCard(child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _CardHeader(icon: Icons.shield_rounded, title: 'Discipline Mode'),
                  const SizedBox(height: 14),
                  ..._disciplineModes.map((mode) {
                    final selected = _disciplineMode == mode.id;
                    return Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: GestureDetector(
                        onTap: () => _setDisciplineMode(mode.id),
                        child: AnimatedContainer(
                          duration: const Duration(milliseconds: 200),
                          width: double.infinity,
                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(14),
                            color: selected
                                ? AppColors.primary.withOpacity(0.1)
                                : AppColors.muted.withOpacity(0.5),
                            border: Border.all(
                              color: selected
                                  ? AppColors.primary.withOpacity(0.3)
                                  : Colors.transparent,
                            ),
                          ),
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Text(mode.label, style: GoogleFonts.dmSans(
                              fontSize: 14, fontWeight: FontWeight.w600,
                              color: selected ? AppColors.primary : AppColors.foreground,
                            )),
                            const SizedBox(height: 2),
                            Text(mode.desc, style: GoogleFonts.dmSans(
                              fontSize: 12, color: AppColors.mutedForeground,
                            )),
                          ]),
                        ),
                      ),
                    );
                  }),
                ],
              )),
            )),

            const SizedBox(height: 16),

            // ── Notifications ──────────────────────────────────────────────
            _fade(delay: 0.16, child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 24),
              child: _SectionCard(child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _CardHeader(icon: Icons.notifications_rounded, title: 'Notifications'),
                  const SizedBox(height: 16),
                  _NotifRow(label: 'Morning focus reminder',     value: _morningNotif, onChanged: (v) => setState(() => _morningNotif = v)),
                  const SizedBox(height: 14),
                  _NotifRow(label: 'Evening reflection reminder', value: _eveningNotif, onChanged: (v) => setState(() => _eveningNotif = v)),
                  const SizedBox(height: 14),
                  _NotifRow(label: 'Focus session alerts',        value: _focusNotif,   onChanged: (v) => setState(() => _focusNotif = v)),
                ],
              )),
            )),

            const SizedBox(height: 16),

            // ── Privacy ────────────────────────────────────────────────────
            _fade(delay: 0.2, child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 24),
              child: _SectionCard(child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _CardHeader(icon: Icons.lock_rounded, title: 'Privacy'),
                  const SizedBox(height: 12),
                  Text(
                    'Your focus data stays private and secure. AI Monk processes '
                    'insights on-device and never shares your personal data.',
                    style: GoogleFonts.dmSans(
                      fontSize: 13, color: AppColors.mutedForeground, height: 1.6,
                    ),
                  ),
                ],
              )),
            )),

            const SizedBox(height: 24),

            // ── Sign out ───────────────────────────────────────────────────
            _fade(delay: 0.24, child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 24),
              child: GestureDetector(
                onTap: () => _confirmLogout(context),
                child: Container(
                  width: double.infinity,
                  padding: const EdgeInsets.symmetric(vertical: 15),
                  decoration: BoxDecoration(
                    color: Colors.redAccent.withOpacity(0.08),
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: Colors.redAccent.withOpacity(0.25)),
                  ),
                  child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                    const Icon(Icons.logout_rounded, size: 18, color: Colors.redAccent),
                    const SizedBox(width: 8),
                    Text('Sign Out', style: GoogleFonts.dmSans(
                      fontSize: 15, fontWeight: FontWeight.w600, color: Colors.redAccent,
                    )),
                  ]),
                ),
              ),
            )),

            const SizedBox(height: 12),
            // App version
            _fade(delay: 0.26, child: Center(
              child: Text(
                'AI Monk · v1.0.0',
                style: GoogleFonts.dmSans(fontSize: 11, color: AppColors.mutedForeground),
              ),
            )),
          ],
        ),
      ),
    );
  }

  void _confirmLogout(BuildContext context) {
    showDialog(
      context: context,
      builder: (_) => AlertDialog(
        backgroundColor: AppColors.card,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Text('Sign Out?', style: GoogleFonts.dmSerifDisplay(
          fontSize: 18, color: AppColors.foreground,
        )),
        content: Text(
          'Your progress and habits are saved. You can sign back in any time.',
          style: GoogleFonts.dmSans(fontSize: 14, color: AppColors.mutedForeground, height: 1.5),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text('Cancel', style: GoogleFonts.dmSans(
              color: AppColors.primary, fontWeight: FontWeight.w600,
            )),
          ),
          TextButton(
            onPressed: () {
              Navigator.pop(context);
              ref.read(authProvider.notifier).logout();
            },
            child: Text('Sign Out', style: GoogleFonts.dmSans(color: Colors.redAccent)),
          ),
        ],
      ),
    );
  }

  void _showUpgradeSheet(BuildContext context) {
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      isScrollControlled: true,
      builder: (_) => _UpgradeSheet(onSubscribe: (planType) async {
        Navigator.pop(context);
        final result = await ApiService.subscribe(planType);
        if (result != null && mounted) {
          await _loadSubscription();
          ScaffoldMessenger.of(context).showSnackBar(SnackBar(
            content: Text('Welcome to Pro.', style: GoogleFonts.dmSans()),
            backgroundColor: AppColors.primary,
            behavior: SnackBarBehavior.floating,
          ));
        }
      }),
    );
  }

  void _showCancelDialog(BuildContext context) {
    showDialog(
      context: context,
      builder: (_) => AlertDialog(
        backgroundColor: AppColors.card,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Text('Cancel Subscription', style: GoogleFonts.dmSerifDisplay(
          fontSize: 18, color: AppColors.foreground,
        )),
        content: Text(
          'You will keep Pro access until the end of your billing period.',
          style: GoogleFonts.dmSans(fontSize: 14, color: AppColors.mutedForeground, height: 1.5),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text('Keep Pro', style: GoogleFonts.dmSans(
              color: AppColors.primary, fontWeight: FontWeight.w600,
            )),
          ),
          TextButton(
            onPressed: () async {
              Navigator.pop(context);
              await ApiService.cancelSubscription();
              if (mounted) _loadSubscription();
            },
            child: Text('Cancel', style: GoogleFonts.dmSans(color: Colors.redAccent)),
          ),
        ],
      ),
    );
  }
}

// ── Free plan card ────────────────────────────────────────────────────────────

class _FreeCard extends StatelessWidget {
  final _SubState sub;
  final VoidCallback onUpgrade;
  const _FreeCard({required this.sub, required this.onUpgrade});

  @override
  Widget build(BuildContext context) {
    final used      = sub.aiUsedToday;
    final limit     = sub.aiLimit ?? 3;
    final remaining = limit - used;
    final depleted  = remaining <= 0;

    return _SectionCard(child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // Plan badge row
        Row(children: [
          _PlanBadge(label: 'FREE', color: AppColors.muted, textColor: AppColors.mutedForeground),
          const Spacer(),
          Text('Build Awareness', style: GoogleFonts.dmSans(
            fontSize: 12, color: AppColors.mutedForeground,
          )),
        ]),

        const SizedBox(height: 18),

        // AI message usage
        Row(children: [
          const Icon(Icons.chat_bubble_outline_rounded, size: 14, color: AppColors.mutedForeground),
          const SizedBox(width: 6),
          Text('AI Messages Today', style: GoogleFonts.dmSans(
            fontSize: 13, color: AppColors.foreground,
          )),
          const Spacer(),
          Text('$used / $limit', style: GoogleFonts.dmSans(
            fontSize: 13, fontWeight: FontWeight.w600,
            color: depleted ? Colors.redAccent : AppColors.foreground,
          )),
        ]),
        const SizedBox(height: 8),
        ClipRRect(
          borderRadius: BorderRadius.circular(4),
          child: LinearProgressIndicator(
            value: (used / limit).clamp(0.0, 1.0),
            minHeight: 6,
            backgroundColor: AppColors.muted,
            valueColor: AlwaysStoppedAnimation(
              depleted ? Colors.redAccent : AppColors.primary,
            ),
          ),
        ),
        if (depleted)
          Padding(
            padding: const EdgeInsets.only(top: 5),
            child: Text('Resets at midnight.', style: GoogleFonts.dmSans(
              fontSize: 11, color: Colors.redAccent,
            )),
          ),

        const SizedBox(height: 20),

        // Locked features
        _LockedRow(label: 'Unlimited AI Coaching'),
        const SizedBox(height: 8),
        _LockedRow(label: 'Full Attention Ladder — Level 4 & 5'),
        const SizedBox(height: 8),
        _LockedRow(label: 'Behavior Insights & Advanced Analytics'),
        const SizedBox(height: 8),
        _LockedRow(label: 'Deep Focus Monk Mode'),

        const SizedBox(height: 20),

        // Upgrade CTA
        GestureDetector(
          onTap: onUpgrade,
          child: Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(vertical: 14),
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                colors: [Color(0xFF1F2860), Color(0xFF3A3590), Color(0xFF5040A0)],
                begin: Alignment.centerLeft, end: Alignment.centerRight,
              ),
              borderRadius: BorderRadius.circular(16),
            ),
            child: Center(child: Text('Upgrade to Pro', style: GoogleFonts.dmSans(
              fontSize: 14, fontWeight: FontWeight.w600, color: Colors.white,
            ))),
          ),
        ),
      ],
    ));
  }
}

// ── Pro plan card ─────────────────────────────────────────────────────────────

class _ProCard extends StatelessWidget {
  final _SubState sub;
  final VoidCallback onCancel;
  const _ProCard({required this.sub, required this.onCancel});

  String get _label => sub.planType == 'pro_annual' ? 'Pro Annual' : 'Pro Monthly';

  String _formatDate(String? iso) {
    if (iso == null) return '';
    try {
      final dt = DateTime.parse(iso);
      const m = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
      return '${m[dt.month - 1]} ${dt.day}, ${dt.year}';
    } catch (_) { return iso ?? ''; }
  }

  String get _renewalLine => sub.status == 'cancelled'
      ? 'Access until ${_formatDate(sub.endDate)}'
      : sub.endDate != null
          ? 'Renews ${_formatDate(sub.endDate)}'
          : 'Active';

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          colors: [Color(0xFF1A2050), Color(0xFF2D2870), Color(0xFF3E3488)],
          begin: Alignment.topLeft, end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(24),
        boxShadow: [BoxShadow(
          color: const Color(0xFF2D3570).withOpacity(0.35),
          blurRadius: 20, offset: const Offset(0, 6),
        )],
      ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        // Header
        Row(children: [
          _PlanBadge(label: 'PRO', color: const Color(0xFFCFA043), textColor: Colors.white),
          const SizedBox(width: 10),
          Text(_label, style: GoogleFonts.dmSans(
            fontSize: 14, fontWeight: FontWeight.w600, color: Colors.white,
          )),
          const Spacer(),
          if (sub.status == 'cancelled')
            _StatusPill(label: 'Cancelling', color: Colors.orange)
          else
            Row(children: [
              Container(width: 6, height: 6, decoration: const BoxDecoration(
                color: Color(0xFF4ADE80), shape: BoxShape.circle,
              )),
              const SizedBox(width: 5),
              Text('Active', style: GoogleFonts.dmSans(fontSize: 12, color: Colors.white70)),
            ]),
        ]),

        const SizedBox(height: 4),
        Text('Train Your Attention', style: GoogleFonts.dmSans(
          fontSize: 12, color: Colors.white38,
        )),

        const SizedBox(height: 20),

        // Pro features
        _ProRow(label: 'Unlimited AI Coaching'),
        const SizedBox(height: 10),
        _ProRow(label: 'Full Attention Ladder — All 5 Levels'),
        const SizedBox(height: 10),
        _ProRow(label: 'Behavior Insights & Advanced Analytics'),
        const SizedBox(height: 10),
        _ProRow(label: 'Deep Focus Monk Mode'),
        const SizedBox(height: 10),
        _ProRow(label: 'Personalized Discipline Plan'),

        const SizedBox(height: 20),

        // Footer
        Row(children: [
          const Icon(Icons.calendar_today_outlined, size: 13, color: Colors.white38),
          const SizedBox(width: 6),
          Text(_renewalLine, style: GoogleFonts.dmSans(fontSize: 12, color: Colors.white38)),
          const Spacer(),
          if (sub.status != 'cancelled')
            GestureDetector(
              onTap: onCancel,
              child: Text('Cancel', style: GoogleFonts.dmSans(
                fontSize: 12, color: Colors.white38,
                decoration: TextDecoration.underline,
              )),
            ),
        ]),
      ]),
    );
  }
}

// ── Upgrade bottom sheet ──────────────────────────────────────────────────────

class _UpgradeSheet extends StatelessWidget {
  final Function(String) onSubscribe;
  const _UpgradeSheet({required this.onSubscribe});

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: const BoxDecoration(
        color: Color(0xFFF8F6F2),
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      padding: const EdgeInsets.fromLTRB(24, 16, 24, 40),
      child: Column(mainAxisSize: MainAxisSize.min, children: [
        Container(width: 40, height: 4, decoration: BoxDecoration(
          color: const Color(0xFFE8E0D4), borderRadius: BorderRadius.circular(2),
        )),
        const SizedBox(height: 24),
        Text('Upgrade to Pro', style: GoogleFonts.dmSerifDisplay(
          fontSize: 26, color: const Color(0xFF1A1F3A),
        )),
        const SizedBox(height: 6),
        Text('Train your attention. Build real discipline.', style: GoogleFonts.dmSans(
          fontSize: 14, color: const Color(0xFF6B7080),
        )),
        const SizedBox(height: 28),

        _PlanTile(
          title: 'Pro Monthly',
          price: '\$8', period: '/month',
          onTap: () => onSubscribe('pro_monthly'),
        ),
        const SizedBox(height: 12),
        _PlanTile(
          title: 'Pro Annual',
          price: '\$60', period: '/year',
          badge: 'Save 37%', note: '\$5 / month effective',
          onTap: () => onSubscribe('pro_annual'),
        ),

        const SizedBox(height: 20),
        Text('Cancel anytime. No hidden fees.', style: GoogleFonts.dmSans(
          fontSize: 12, color: const Color(0xFF6B7080),
        )),
      ]),
    );
  }
}

class _PlanTile extends StatelessWidget {
  final String title, price, period;
  final String? badge, note;
  final VoidCallback onTap;
  const _PlanTile({required this.title, required this.price, required this.period,
      this.badge, this.note, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        width: double.infinity, padding: const EdgeInsets.all(18),
        decoration: BoxDecoration(
          gradient: const LinearGradient(
            colors: [Color(0xFF1F2860), Color(0xFF3A3590), Color(0xFF5040A0)],
            begin: Alignment.topLeft, end: Alignment.bottomRight,
          ),
          borderRadius: BorderRadius.circular(20),
        ),
        child: Row(children: [
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Text(title, style: GoogleFonts.dmSans(
                fontSize: 15, fontWeight: FontWeight.w600, color: Colors.white,
              )),
              if (badge != null) ...[
                const SizedBox(width: 8),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                  decoration: BoxDecoration(
                    color: const Color(0xFFCFA043), borderRadius: BorderRadius.circular(10),
                  ),
                  child: Text(badge!, style: GoogleFonts.dmSans(
                    fontSize: 10, fontWeight: FontWeight.w700, color: Colors.white,
                  )),
                ),
              ],
            ]),
            if (note != null)
              Text(note!, style: GoogleFonts.dmSans(fontSize: 12, color: Colors.white54)),
          ])),
          RichText(text: TextSpan(children: [
            TextSpan(text: price, style: GoogleFonts.dmSerifDisplay(
              fontSize: 22, color: Colors.white,
            )),
            TextSpan(text: period, style: GoogleFonts.dmSans(
              fontSize: 12, color: Colors.white60,
            )),
          ])),
        ]),
      ),
    );
  }
}

// ── Shared small widgets ──────────────────────────────────────────────────────

class _PlanBadge extends StatelessWidget {
  final String label;
  final Color color, textColor;
  const _PlanBadge({required this.label, required this.color, required this.textColor});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(20)),
      child: Text(label, style: GoogleFonts.dmSans(
        fontSize: 11, fontWeight: FontWeight.w700, color: textColor, letterSpacing: 1,
      )),
    );
  }
}

class _StatusPill extends StatelessWidget {
  final String label;
  final Color color;
  const _StatusPill({required this.label, required this.color});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: color.withOpacity(0.2), borderRadius: BorderRadius.circular(10),
      ),
      child: Text(label, style: GoogleFonts.dmSans(fontSize: 11, color: color)),
    );
  }
}

class _LockedRow extends StatelessWidget {
  final String label;
  const _LockedRow({required this.label});

  @override
  Widget build(BuildContext context) {
    return Row(children: [
      const Icon(Icons.lock_outline_rounded, size: 13, color: AppColors.mutedForeground),
      const SizedBox(width: 8),
      Expanded(child: Text(label, style: GoogleFonts.dmSans(
        fontSize: 13, color: AppColors.mutedForeground,
      ))),
    ]);
  }
}

class _ProRow extends StatelessWidget {
  final String label;
  const _ProRow({required this.label});

  @override
  Widget build(BuildContext context) {
    return Row(children: [
      const Icon(Icons.check_rounded, size: 14, color: Color(0xFFCFA043)),
      const SizedBox(width: 8),
      Expanded(child: Text(label, style: GoogleFonts.dmSans(
        fontSize: 13, color: Colors.white70,
      ))),
    ]);
  }
}

class _CardHeader extends StatelessWidget {
  final IconData icon;
  final String title;
  const _CardHeader({required this.icon, required this.title});

  @override
  Widget build(BuildContext context) {
    return Row(children: [
      Icon(icon, size: 16, color: AppColors.primary),
      const SizedBox(width: 8),
      Text(title, style: GoogleFonts.dmSerifDisplay(fontSize: 16, color: AppColors.foreground)),
    ]);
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
        boxShadow: [BoxShadow(
          color: const Color(0xFF2D3570).withOpacity(0.06),
          blurRadius: 16, offset: const Offset(0, 4),
        )],
      ),
      child: child,
    );
  }
}

class _NotifRow extends StatelessWidget {
  final String label;
  final bool value;
  final ValueChanged<bool> onChanged;
  const _NotifRow({required this.label, required this.value, required this.onChanged});

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(label, style: GoogleFonts.dmSans(fontSize: 14, color: AppColors.foreground)),
        CupertinoSwitch(value: value, onChanged: onChanged,
            activeColor: AppColors.primary, trackColor: AppColors.muted),
      ],
    );
  }
}
