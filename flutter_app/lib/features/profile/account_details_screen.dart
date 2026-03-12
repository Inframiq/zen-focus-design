import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../core/theme.dart';
import '../../core/api_service.dart';
import '../../providers/auth_provider.dart';

class AccountDetailsScreen extends ConsumerStatefulWidget {
  const AccountDetailsScreen({super.key});

  @override
  ConsumerState<AccountDetailsScreen> createState() => _AccountDetailsScreenState();
}

class _AccountDetailsScreenState extends ConsumerState<AccountDetailsScreen>
    with SingleTickerProviderStateMixin {
  // Personal info
  bool _editingPersonal = false;
  bool _loadingProfile  = true;
  bool _savingProfile   = false;

  late TextEditingController _nameCtrl;
  late TextEditingController _emailCtrl;
  late TextEditingController _ageCtrl;
  late TextEditingController _occupationCtrl;
  String _gender         = '';
  String _workStart      = '09:00';
  String _workEnd        = '17:00';
  String _focusGoal      = '2';

  // Password
  bool _showPasswordForm = false;
  bool _showCurrent = false;
  bool _showNew = false;
  final _currentPassCtrl = TextEditingController();
  final _newPassCtrl     = TextEditingController();
  final _confirmPassCtrl = TextEditingController();
  bool _passwordSaved = false;

  late final AnimationController _animController;

  @override
  void initState() {
    super.initState();
    _animController = AnimationController(
      vsync: this, duration: const Duration(milliseconds: 600),
    )..forward();

    final user = ref.read(authProvider).user;
    _nameCtrl       = TextEditingController(text: user?['display_name'] as String? ?? '');
    _emailCtrl      = TextEditingController(text: user?['email']        as String? ?? '');
    _ageCtrl        = TextEditingController();
    _occupationCtrl = TextEditingController();

    _loadProfile();
  }

  Future<void> _loadProfile() async {
    final data = await ApiService.getMe();
    if (!mounted) return;
    if (data != null) {
      _nameCtrl.text       = data['display_name'] as String? ?? _nameCtrl.text;
      _emailCtrl.text      = data['email']        as String? ?? _emailCtrl.text;
      _ageCtrl.text        = data['age'] != null ? '${data['age']}' : '';
      _occupationCtrl.text = data['occupation'] as String? ?? '';
      setState(() {
        _gender    = data['gender']          as String? ?? '';
        _workStart = data['work_start_time'] as String? ?? '09:00';
        _workEnd   = data['work_end_time']   as String? ?? '17:00';
        _focusGoal = data['daily_focus_goal'] != null ? '${data['daily_focus_goal']}' : '2';
        _loadingProfile = false;
      });
    } else {
      setState(() => _loadingProfile = false);
    }
  }

  @override
  void dispose() {
    _animController.dispose();
    _nameCtrl.dispose();
    _emailCtrl.dispose();
    _ageCtrl.dispose();
    _occupationCtrl.dispose();
    _currentPassCtrl.dispose();
    _newPassCtrl.dispose();
    _confirmPassCtrl.dispose();
    super.dispose();
  }

  Widget _fade({required Widget child, required double delay}) {
    return AnimatedBuilder(
      animation: _animController,
      builder: (context, _) {
        final t = ((_animController.value - delay) / (1.0 - delay)).clamp(0.0, 1.0);
        final curve = Curves.easeOut.transform(t);
        return Opacity(
          opacity: curve,
          child: Transform.translate(offset: Offset(0, 12 * (1 - curve)), child: child),
        );
      },
    );
  }

  Future<void> _savePersonal() async {
    setState(() => _savingProfile = true);
    await ApiService.updateUser({
      'display_name': _nameCtrl.text.trim(),
      if (_ageCtrl.text.isNotEmpty) 'age': int.tryParse(_ageCtrl.text),
      if (_gender.isNotEmpty) 'gender': _gender,
      if (_occupationCtrl.text.isNotEmpty) 'occupation': _occupationCtrl.text.trim(),
      'work_start_time': _workStart,
      'work_end_time': _workEnd,
      if (_focusGoal.isNotEmpty) 'daily_focus_goal': int.tryParse(_focusGoal),
    });
    setState(() => _savingProfile = false);
    if (mounted) {
      ref.read(authProvider.notifier).loadUser();
      setState(() => _editingPersonal = false);
      _showSnack('Changes saved.');
    }
  }

  void _savePassword() {
    if (_newPassCtrl.text == _confirmPassCtrl.text && _newPassCtrl.text.isNotEmpty) {
      setState(() {
        _showPasswordForm = false;
        _passwordSaved = true;
        _currentPassCtrl.clear();
        _newPassCtrl.clear();
        _confirmPassCtrl.clear();
      });
      _showSnack('Password updated.');
      Future.delayed(const Duration(seconds: 3), () {
        if (mounted) setState(() => _passwordSaved = false);
      });
    }
  }

  void _showSnack(String msg) {
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
      content: Text(msg, style: GoogleFonts.dmSans()),
      backgroundColor: AppColors.primary,
      behavior: SnackBarBehavior.floating,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
    ));
  }

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(authProvider).user;
    final displayName = user?['display_name'] as String? ?? 'Bharath';
    final email       = user?['email']        as String? ?? '';

    return Scaffold(
      backgroundColor: AppColors.background,
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.only(bottom: 40),
          children: [
            // ── Header ──────────────────────────────────────────────────────
            _fade(delay: 0.0, child: Padding(
              padding: const EdgeInsets.fromLTRB(20, 16, 20, 8),
              child: Row(children: [
                GestureDetector(
                  onTap: () => Navigator.of(context).pop(),
                  child: Container(
                    width: 38, height: 38,
                    decoration: BoxDecoration(
                      color: AppColors.card,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: AppColors.border),
                    ),
                    child: const Icon(Icons.arrow_back_ios_new_rounded,
                        size: 16, color: AppColors.foreground),
                  ),
                ),
                const SizedBox(width: 14),
                Text('Account', style: GoogleFonts.dmSerifDisplay(
                  fontSize: 22, color: AppColors.foreground,
                )),
              ]),
            )),

            // ── Avatar ──────────────────────────────────────────────────────
            _fade(delay: 0.06, child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 20),
              child: Column(children: [
                Stack(children: [
                  Container(
                    width: 80, height: 80,
                    decoration: const BoxDecoration(
                      shape: BoxShape.circle,
                      gradient: LinearGradient(
                        colors: [AppColors.primary, AppColors.primaryVariant],
                        begin: Alignment.topLeft, end: Alignment.bottomRight,
                      ),
                    ),
                    child: const Icon(Icons.person_rounded, size: 38, color: Colors.white),
                  ),
                  Positioned(
                    bottom: 0, right: 0,
                    child: Container(
                      width: 26, height: 26,
                      decoration: BoxDecoration(
                        color: const Color(0xFFCFA043),
                        shape: BoxShape.circle,
                        border: Border.all(color: AppColors.background, width: 2),
                      ),
                      child: const Icon(Icons.camera_alt_rounded, size: 13, color: Colors.white),
                    ),
                  ),
                ]),
                const SizedBox(height: 12),
                Text(displayName, style: GoogleFonts.dmSerifDisplay(
                  fontSize: 20, color: AppColors.foreground,
                )),
                if (email.isNotEmpty)
                  Text(email, style: GoogleFonts.dmSans(
                    fontSize: 13, color: AppColors.mutedForeground,
                  )),
              ]),
            )),

            // ── Personal Information ─────────────────────────────────────────
            _fade(delay: 0.1, child: Padding(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
              child: _Card(child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(children: [
                    _SectionHeader(icon: Icons.person_outline_rounded, title: 'Personal Information'),
                    const Spacer(),
                    if (_editingPersonal) ...[
                      GestureDetector(
                        onTap: () => setState(() => _editingPersonal = false),
                        child: Text('Cancel', style: GoogleFonts.dmSans(
                          fontSize: 13, color: AppColors.mutedForeground,
                        )),
                      ),
                      const SizedBox(width: 12),
                      GestureDetector(
                        onTap: _savePersonal,
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 5),
                          decoration: BoxDecoration(
                            color: AppColors.primary,
                            borderRadius: BorderRadius.circular(20),
                          ),
                          child: Text('Save', style: GoogleFonts.dmSans(
                            fontSize: 12, fontWeight: FontWeight.w600, color: Colors.white,
                          )),
                        ),
                      ),
                    ] else
                      GestureDetector(
                        onTap: () => setState(() => _editingPersonal = true),
                        child: Text('Edit', style: GoogleFonts.dmSans(
                          fontSize: 13, color: AppColors.primary, fontWeight: FontWeight.w600,
                        )),
                      ),
                  ]),
                  const SizedBox(height: 16),
                  _FieldRow(label: 'Display Name', controller: _nameCtrl, enabled: _editingPersonal),
                  const SizedBox(height: 14),
                  _FieldRow(label: 'Email Address', controller: _emailCtrl,
                      enabled: _editingPersonal, keyboardType: TextInputType.emailAddress),
                  const SizedBox(height: 14),
                  _FieldRow(label: 'Age', controller: _ageCtrl,
                      enabled: _editingPersonal, keyboardType: TextInputType.number),
                  const SizedBox(height: 14),
                  // Gender
                  Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text('GENDER', style: GoogleFonts.dmSans(
                      fontSize: 10, letterSpacing: 1.2,
                      color: AppColors.mutedForeground, fontWeight: FontWeight.w500,
                    )),
                    const SizedBox(height: 8),
                    if (_editingPersonal)
                      Wrap(spacing: 8, runSpacing: 8, children: [
                        for (final opt in [
                          {'id': 'male',       'label': 'Male'},
                          {'id': 'female',     'label': 'Female'},
                          {'id': 'other',      'label': 'Other'},
                          {'id': 'prefer_not', 'label': 'Prefer not to say'},
                        ])
                          GestureDetector(
                            onTap: () => setState(() => _gender = opt['id']!),
                            child: AnimatedContainer(
                              duration: const Duration(milliseconds: 180),
                              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
                              decoration: BoxDecoration(
                                color: _gender == opt['id']
                                    ? AppColors.primary
                                    : AppColors.muted.withOpacity(0.5),
                                borderRadius: BorderRadius.circular(20),
                                border: Border.all(
                                  color: _gender == opt['id']
                                      ? AppColors.primary
                                      : AppColors.border,
                                ),
                              ),
                              child: Text(opt['label']!, style: GoogleFonts.dmSans(
                                fontSize: 12,
                                color: _gender == opt['id'] ? Colors.white : AppColors.foreground,
                                fontWeight: FontWeight.w500,
                              )),
                            ),
                          ),
                      ])
                    else
                      Text(
                        _gender == 'prefer_not' ? 'Prefer not to say'
                            : _gender[0].toUpperCase() + _gender.substring(1),
                        style: GoogleFonts.dmSans(fontSize: 14, color: AppColors.foreground),
                      ),
                  ]),

                  const SizedBox(height: 14),
                  _FieldRow(label: 'Occupation', controller: _occupationCtrl,
                      enabled: _editingPersonal, placeholder: 'e.g. Software Engineer, Student...'),

                  // Work hours
                  const SizedBox(height: 14),
                  Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text('WORK HOURS', style: GoogleFonts.dmSans(
                      fontSize: 10, letterSpacing: 1.2,
                      color: AppColors.mutedForeground, fontWeight: FontWeight.w500,
                    )),
                    const SizedBox(height: 8),
                    if (_editingPersonal)
                      Row(children: [
                        Expanded(child: _TimePickerTile(
                          label: 'Start', value: _workStart,
                          onChanged: (v) => setState(() => _workStart = v),
                        )),
                        const SizedBox(width: 12),
                        Expanded(child: _TimePickerTile(
                          label: 'End', value: _workEnd,
                          onChanged: (v) => setState(() => _workEnd = v),
                        )),
                      ])
                    else
                      Text(
                        _workStart.isNotEmpty ? '$_workStart – $_workEnd' : '—',
                        style: GoogleFonts.dmSans(fontSize: 14, color: AppColors.foreground),
                      ),
                  ]),

                  // Daily focus goal
                  const SizedBox(height: 14),
                  _FieldRow(label: 'Daily Focus Goal (hours)', controller: TextEditingController(text: _focusGoal),
                      enabled: _editingPersonal, keyboardType: TextInputType.number,
                      onChanged: (v) => _focusGoal = v),
                ],
              )),
            )),

            // ── Security ────────────────────────────────────────────────────
            _fade(delay: 0.14, child: Padding(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
              child: _Card(child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _SectionHeader(icon: Icons.shield_outlined, title: 'Security'),
                  const SizedBox(height: 12),

                  // Change password row
                  GestureDetector(
                    onTap: () => setState(() => _showPasswordForm = !_showPasswordForm),
                    child: Row(children: [
                      Container(
                        width: 36, height: 36,
                        decoration: BoxDecoration(
                          color: AppColors.muted.withOpacity(0.6),
                          borderRadius: BorderRadius.circular(10),
                        ),
                        child: const Icon(Icons.lock_outline_rounded,
                            size: 16, color: AppColors.mutedForeground),
                      ),
                      const SizedBox(width: 12),
                      Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text('Change Password', style: GoogleFonts.dmSans(
                          fontSize: 14, fontWeight: FontWeight.w600, color: AppColors.foreground,
                        )),
                        Text('Last changed 30 days ago', style: GoogleFonts.dmSans(
                          fontSize: 11, color: AppColors.mutedForeground,
                        )),
                      ])),
                      AnimatedRotation(
                        turns: _showPasswordForm ? 0.25 : 0,
                        duration: const Duration(milliseconds: 200),
                        child: const Icon(Icons.chevron_right_rounded,
                            size: 20, color: AppColors.mutedForeground),
                      ),
                    ]),
                  ),

                  // Password form
                  AnimatedCrossFade(
                    duration: const Duration(milliseconds: 250),
                    crossFadeState: _showPasswordForm
                        ? CrossFadeState.showFirst
                        : CrossFadeState.showSecond,
                    firstChild: _showPasswordForm
                        ? Padding(
                            padding: const EdgeInsets.only(top: 16),
                            child: Column(children: [
                              const Divider(height: 1),
                              const SizedBox(height: 16),
                              _PassField(
                                label: 'Current Password',
                                controller: _currentPassCtrl,
                                obscure: !_showCurrent,
                                onToggle: () => setState(() => _showCurrent = !_showCurrent),
                              ),
                              const SizedBox(height: 12),
                              _PassField(
                                label: 'New Password',
                                controller: _newPassCtrl,
                                obscure: !_showNew,
                                onToggle: () => setState(() => _showNew = !_showNew),
                              ),
                              const SizedBox(height: 12),
                              _PassField(
                                label: 'Confirm New Password',
                                controller: _confirmPassCtrl,
                                obscure: true,
                                hasError: _confirmPassCtrl.text.isNotEmpty &&
                                    _newPassCtrl.text != _confirmPassCtrl.text,
                              ),
                              const SizedBox(height: 16),
                              GestureDetector(
                                onTap: _savePassword,
                                child: Container(
                                  width: double.infinity,
                                  padding: const EdgeInsets.symmetric(vertical: 13),
                                  decoration: BoxDecoration(
                                    gradient: const LinearGradient(
                                      colors: [AppColors.primary, AppColors.primaryVariant],
                                    ),
                                    borderRadius: BorderRadius.circular(14),
                                  ),
                                  child: Center(child: Text('Update Password',
                                    style: GoogleFonts.dmSans(
                                      fontSize: 14, fontWeight: FontWeight.w600,
                                      color: Colors.white,
                                    ))),
                                ),
                              ),
                            ]),
                          )
                        : const SizedBox.shrink(),
                    secondChild: const SizedBox.shrink(),
                  ),

                  // 2FA row
                  const SizedBox(height: 12),
                  const Divider(height: 1),
                  const SizedBox(height: 12),
                  Row(children: [
                    Container(
                      width: 36, height: 36,
                      decoration: BoxDecoration(
                        color: AppColors.muted.withOpacity(0.6),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: const Icon(Icons.security_rounded,
                          size: 16, color: AppColors.mutedForeground),
                    ),
                    const SizedBox(width: 12),
                    Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text('Two-Factor Auth', style: GoogleFonts.dmSans(
                        fontSize: 14, fontWeight: FontWeight.w600, color: AppColors.foreground,
                      )),
                      Text('Coming soon', style: GoogleFonts.dmSans(
                        fontSize: 11, color: AppColors.mutedForeground,
                      )),
                    ])),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                      decoration: BoxDecoration(
                        color: AppColors.muted,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Text('Soon', style: GoogleFonts.dmSans(
                        fontSize: 10, color: AppColors.mutedForeground,
                      )),
                    ),
                  ]),
                ],
              )),
            )),

            // ── Billing ─────────────────────────────────────────────────────
            _fade(delay: 0.18, child: Padding(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
              child: _Card(child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _SectionHeader(icon: Icons.credit_card_rounded, title: 'Billing'),
                  const SizedBox(height: 12),

                  // Current plan
                  Container(
                    width: double.infinity, padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: AppColors.muted.withOpacity(0.5),
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Row(children: [
                      Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text('Current Plan', style: GoogleFonts.dmSans(
                          fontSize: 11, color: AppColors.mutedForeground,
                        )),
                        const SizedBox(height: 2),
                        Text('Free', style: GoogleFonts.dmSans(
                          fontSize: 15, fontWeight: FontWeight.w600, color: AppColors.foreground,
                        )),
                      ]),
                      const Spacer(),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                        decoration: BoxDecoration(
                          color: AppColors.muted,
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: Text('FREE', style: GoogleFonts.dmSans(
                          fontSize: 10, fontWeight: FontWeight.w700,
                          color: AppColors.mutedForeground, letterSpacing: 1,
                        )),
                      ),
                    ]),
                  ),

                  const SizedBox(height: 14),
                  const Divider(height: 1),
                  const SizedBox(height: 14),

                  // Payment method
                  Row(children: [
                    Container(
                      width: 36, height: 36,
                      decoration: BoxDecoration(
                        color: AppColors.muted.withOpacity(0.6),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: const Icon(Icons.credit_card_outlined,
                          size: 16, color: AppColors.mutedForeground),
                    ),
                    const SizedBox(width: 12),
                    Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text('Payment Method', style: GoogleFonts.dmSans(
                        fontSize: 14, fontWeight: FontWeight.w600, color: AppColors.foreground,
                      )),
                      Text('No payment on file', style: GoogleFonts.dmSans(
                        fontSize: 11, color: AppColors.mutedForeground,
                      )),
                    ]),
                  ]),

                  const SizedBox(height: 16),

                  // Upgrade CTA
                  GestureDetector(
                    onTap: () => Navigator.of(context).pop(),
                    child: Container(
                      width: double.infinity,
                      padding: const EdgeInsets.symmetric(vertical: 13),
                      decoration: BoxDecoration(
                        gradient: const LinearGradient(
                          colors: [Color(0xFF1F2860), Color(0xFF3A3590), Color(0xFF5040A0)],
                          begin: Alignment.centerLeft, end: Alignment.centerRight,
                        ),
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: Center(child: Text('Upgrade to Pro', style: GoogleFonts.dmSans(
                        fontSize: 14, fontWeight: FontWeight.w600, color: Colors.white,
                      ))),
                    ),
                  ),
                ],
              )),
            )),

            // ── Danger zone ─────────────────────────────────────────────────
            _fade(delay: 0.22, child: Center(
              child: TextButton(
                onPressed: () => _showDeleteDialog(context),
                child: Text('Delete Account', style: GoogleFonts.dmSans(
                  fontSize: 13, color: AppColors.mutedForeground,
                )),
              ),
            )),
          ],
        ),
      ),
    );
  }

  void _showDeleteDialog(BuildContext context) {
    showDialog(
      context: context,
      builder: (_) => AlertDialog(
        backgroundColor: AppColors.card,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Text('Delete Account', style: GoogleFonts.dmSerifDisplay(
          fontSize: 18, color: AppColors.foreground,
        )),
        content: Text(
          'This will permanently delete your account and all your data. This cannot be undone.',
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
            onPressed: () => Navigator.pop(context),
            child: Text('Delete', style: GoogleFonts.dmSans(color: Colors.redAccent)),
          ),
        ],
      ),
    );
  }
}

// ── Shared widgets ────────────────────────────────────────────────────────────

class _Card extends StatelessWidget {
  final Widget child;
  const _Card({required this.child});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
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

class _SectionHeader extends StatelessWidget {
  final IconData icon;
  final String title;
  const _SectionHeader({required this.icon, required this.title});

  @override
  Widget build(BuildContext context) {
    return Row(children: [
      Icon(icon, size: 16, color: AppColors.primary),
      const SizedBox(width: 8),
      Text(title, style: GoogleFonts.dmSerifDisplay(fontSize: 16, color: AppColors.foreground)),
    ]);
  }
}

class _TimePickerTile extends StatelessWidget {
  final String label, value;
  final ValueChanged<String> onChanged;
  const _TimePickerTile({required this.label, required this.value, required this.onChanged});

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: () async {
        final parts = value.split(':');
        final initial = TimeOfDay(hour: int.parse(parts[0]), minute: int.parse(parts[1]));
        final picked = await showTimePicker(context: context, initialTime: initial);
        if (picked != null) {
          onChanged('${picked.hour.toString().padLeft(2,'0')}:${picked.minute.toString().padLeft(2,'0')}');
        }
      },
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
        decoration: BoxDecoration(
          color: AppColors.muted.withOpacity(0.5),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: AppColors.border),
        ),
        child: Row(children: [
          const Icon(Icons.access_time_rounded, size: 14, color: AppColors.mutedForeground),
          const SizedBox(width: 6),
          Text(value, style: GoogleFonts.dmSans(fontSize: 13, color: AppColors.foreground)),
          const Spacer(),
          Text(label, style: GoogleFonts.dmSans(fontSize: 10, color: AppColors.mutedForeground)),
        ]),
      ),
    );
  }
}

class _FieldRow extends StatelessWidget {
  final String label;
  final TextEditingController controller;
  final bool enabled;
  final TextInputType keyboardType;
  final String? placeholder;
  final ValueChanged<String>? onChanged;
  const _FieldRow({
    required this.label, required this.controller,
    this.enabled = false, this.keyboardType = TextInputType.text,
    this.placeholder, this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text(label.toUpperCase(), style: GoogleFonts.dmSans(
        fontSize: 10, letterSpacing: 1.2,
        color: AppColors.mutedForeground, fontWeight: FontWeight.w500,
      )),
      const SizedBox(height: 6),
      enabled
          ? TextField(
              controller: controller,
              keyboardType: keyboardType,
              onChanged: onChanged,
              style: GoogleFonts.dmSans(fontSize: 14, color: AppColors.foreground),
              decoration: InputDecoration(
                hintText: placeholder,
                hintStyle: GoogleFonts.dmSans(fontSize: 13, color: AppColors.mutedForeground),
                contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                filled: true,
                fillColor: AppColors.muted.withOpacity(0.5),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: BorderSide(color: AppColors.border),
                ),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: BorderSide(color: AppColors.border),
                ),
                focusedBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: BorderSide(color: AppColors.primary.withOpacity(0.5)),
                ),
              ),
            )
          : Text(controller.text.isNotEmpty ? controller.text : '—',
              style: GoogleFonts.dmSans(fontSize: 14, color: AppColors.foreground)),
    ]);
  }
}

class _PassField extends StatelessWidget {
  final String label;
  final TextEditingController controller;
  final bool obscure;
  final VoidCallback? onToggle;
  final bool hasError;
  const _PassField({
    required this.label, required this.controller,
    required this.obscure, this.onToggle, this.hasError = false,
  });

  @override
  Widget build(BuildContext context) {
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text(label.toUpperCase(), style: GoogleFonts.dmSans(
        fontSize: 10, letterSpacing: 1.2,
        color: AppColors.mutedForeground, fontWeight: FontWeight.w500,
      )),
      const SizedBox(height: 6),
      TextField(
        controller: controller,
        obscureText: obscure,
        style: GoogleFonts.dmSans(fontSize: 14, color: AppColors.foreground),
        decoration: InputDecoration(
          contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
          filled: true,
          fillColor: AppColors.muted.withOpacity(0.5),
          border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(12),
            borderSide: BorderSide(color: hasError ? Colors.redAccent : AppColors.border),
          ),
          enabledBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(12),
            borderSide: BorderSide(color: hasError ? Colors.redAccent : AppColors.border),
          ),
          focusedBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(12),
            borderSide: BorderSide(color: hasError ? Colors.redAccent : AppColors.primary.withOpacity(0.5)),
          ),
          suffixIcon: onToggle != null
              ? IconButton(
                  icon: Icon(
                    obscure ? Icons.visibility_off_outlined : Icons.visibility_outlined,
                    size: 18, color: AppColors.mutedForeground,
                  ),
                  onPressed: onToggle,
                )
              : null,
        ),
      ),
      if (hasError)
        Padding(
          padding: const EdgeInsets.only(top: 4),
          child: Text('Passwords do not match', style: GoogleFonts.dmSans(
            fontSize: 11, color: Colors.redAccent,
          )),
        ),
    ]);
  }
}
