import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../core/theme.dart';
import '../../core/api_service.dart';

class OnboardingScreen extends ConsumerStatefulWidget {
  const OnboardingScreen({super.key});

  @override
  ConsumerState<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends ConsumerState<OnboardingScreen> {
  int _step = 0;
  bool _saving = false;
  static const int _totalSteps = 4;

  final _ageCtrl        = TextEditingController();
  final _occupationCtrl = TextEditingController();
  String _gender          = '';
  String _workStart       = '09:00';
  String _workEnd         = '17:00';
  int    _dailyFocusGoal  = 2;

  @override
  void dispose() {
    _ageCtrl.dispose();
    _occupationCtrl.dispose();
    super.dispose();
  }

  Future<void> _finish() async {
    setState(() => _saving = true);
    try {
      await ApiService.updateUser({
        if (_ageCtrl.text.isNotEmpty) 'age': int.tryParse(_ageCtrl.text),
        if (_gender.isNotEmpty) 'gender': _gender,
        if (_occupationCtrl.text.isNotEmpty) 'occupation': _occupationCtrl.text.trim(),
        'work_start_time': _workStart,
        'work_end_time': _workEnd,
        'daily_focus_goal': _dailyFocusGoal,
        'onboarding_complete': true,
      });
    } catch (_) {}
    if (mounted) context.go('/');
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(24, 24, 24, 24),
          child: Column(
            children: [
              // Logo + title
              const SizedBox(height: 16),
              Container(
                width: 56, height: 56,
                decoration: const BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: LinearGradient(
                    colors: [AppColors.primary, AppColors.primaryVariant],
                    begin: Alignment.topLeft, end: Alignment.bottomRight,
                  ),
                ),
                child: const Center(child: Text('✦', style: TextStyle(color: Colors.white, fontSize: 24))),
              ),
              const SizedBox(height: 16),
              Text('Set Up Your Profile', style: GoogleFonts.dmSerifDisplay(
                fontSize: 24, color: AppColors.foreground,
              )),
              Text('Help the AI Monk understand you better', style: GoogleFonts.dmSans(
                fontSize: 13, color: AppColors.mutedForeground,
              )),
              const SizedBox(height: 28),

              // Step indicator
              Row(
                children: List.generate(_totalSteps, (i) {
                  return Expanded(
                    child: AnimatedContainer(
                      duration: const Duration(milliseconds: 300),
                      height: 6,
                      margin: EdgeInsets.only(right: i < _totalSteps - 1 ? 6 : 0),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(3),
                        color: i < _step
                            ? AppColors.primary.withValues(alpha: 0.4)
                            : i == _step
                                ? AppColors.primary
                                : AppColors.border,
                      ),
                    ),
                  );
                }),
              ),
              const SizedBox(height: 32),

              // Step content
              Expanded(child: _buildStep()),

              // Navigation buttons
              const SizedBox(height: 24),
              Row(children: [
                if (_step > 0)
                  GestureDetector(
                    onTap: () => setState(() => _step--),
                    child: Container(
                      width: 48, height: 48,
                      margin: const EdgeInsets.only(right: 12),
                      decoration: BoxDecoration(
                        color: AppColors.card,
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: AppColors.border),
                      ),
                      child: const Icon(Icons.arrow_back_ios_new_rounded,
                          size: 16, color: AppColors.foreground),
                    ),
                  ),
                Expanded(
                  child: GestureDetector(
                    onTap: _saving
                        ? null
                        : _step < _totalSteps - 1
                            ? () => setState(() => _step++)
                            : _finish,
                    child: AnimatedContainer(
                      duration: const Duration(milliseconds: 200),
                      height: 52,
                      decoration: BoxDecoration(
                        gradient: const LinearGradient(
                          colors: [AppColors.primary, AppColors.primaryVariant],
                          begin: Alignment.centerLeft, end: Alignment.centerRight,
                        ),
                        borderRadius: BorderRadius.circular(16),
                      ),
                      child: Center(child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            _saving
                                ? 'Saving...'
                                : _step < _totalSteps - 1
                                    ? 'Continue'
                                    : 'Start My Journey',
                            style: GoogleFonts.dmSans(
                              fontSize: 15, fontWeight: FontWeight.w600, color: Colors.white,
                            ),
                          ),
                          if (!_saving) ...[
                            const SizedBox(width: 6),
                            const Icon(Icons.arrow_forward_rounded, size: 16, color: Colors.white),
                          ],
                        ],
                      )),
                    ),
                  ),
                ),
              ]),

              // Skip
              TextButton(
                onPressed: () => context.go('/'),
                child: Text('Skip for now', style: GoogleFonts.dmSans(
                  fontSize: 12, color: AppColors.mutedForeground,
                  decoration: TextDecoration.underline,
                )),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildStep() {
    switch (_step) {
      case 0: return _StepAboutYou(
        ageCtrl: _ageCtrl,
        gender: _gender,
        onGenderChanged: (v) => setState(() => _gender = v),
      );
      case 1: return _StepOccupation(ctrl: _occupationCtrl);
      case 2: return _StepWorkHours(
        start: _workStart, end: _workEnd,
        onStartChanged: (v) => setState(() => _workStart = v),
        onEndChanged: (v) => setState(() => _workEnd = v),
      );
      case 3: return _StepFocusGoal(
        value: _dailyFocusGoal,
        onChanged: (v) => setState(() => _dailyFocusGoal = v),
      );
      default: return const SizedBox();
    }
  }
}

// ── Step widgets ──────────────────────────────────────────────────────────────

class _StepAboutYou extends StatelessWidget {
  final TextEditingController ageCtrl;
  final String gender;
  final ValueChanged<String> onGenderChanged;
  const _StepAboutYou({required this.ageCtrl, required this.gender, required this.onGenderChanged});

  @override
  Widget build(BuildContext context) {
    final genders = [
      {'id': 'male',       'label': 'Male'},
      {'id': 'female',     'label': 'Female'},
      {'id': 'other',      'label': 'Other'},
      {'id': 'prefer_not', 'label': 'Prefer not to say'},
    ];
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      _StepHeader(icon: Icons.person_outline_rounded, step: '1 of 4', title: 'About you',
          sub: 'Used to personalise your focus recommendations.'),
      const SizedBox(height: 24),
      _Label('Age'),
      const SizedBox(height: 6),
      TextField(
        controller: ageCtrl,
        keyboardType: TextInputType.number,
        style: GoogleFonts.dmSans(fontSize: 14),
        decoration: _inputDecoration('Enter your age'),
      ),
      const SizedBox(height: 20),
      _Label('Gender'),
      const SizedBox(height: 10),
      Wrap(
        spacing: 8, runSpacing: 8,
        children: genders.map((g) => GestureDetector(
          onTap: () => onGenderChanged(g['id']!),
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 180),
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 9),
            decoration: BoxDecoration(
              gradient: gender == g['id'] ? const LinearGradient(
                colors: [AppColors.primary, AppColors.primaryVariant],
              ) : null,
              color: gender == g['id'] ? null : AppColors.card,
              borderRadius: BorderRadius.circular(20),
              border: Border.all(
                color: gender == g['id'] ? Colors.transparent : AppColors.border,
              ),
            ),
            child: Text(g['label']!, style: GoogleFonts.dmSans(
              fontSize: 13, fontWeight: FontWeight.w500,
              color: gender == g['id'] ? Colors.white : AppColors.foreground,
            )),
          ),
        )).toList(),
      ),
    ]);
  }
}

class _StepOccupation extends StatelessWidget {
  final TextEditingController ctrl;
  const _StepOccupation({required this.ctrl});

  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
    _StepHeader(icon: Icons.work_outline_rounded, step: '2 of 4', title: 'What do you do?',
        sub: 'Helps the Monk tailor sessions to your work style.'),
    const SizedBox(height: 24),
    _Label('Occupation'),
    const SizedBox(height: 6),
    TextField(
      controller: ctrl,
      style: GoogleFonts.dmSans(fontSize: 14),
      decoration: _inputDecoration('e.g. Software Engineer, Designer, Student...'),
    ),
  ]);
}

class _StepWorkHours extends StatelessWidget {
  final String start, end;
  final ValueChanged<String> onStartChanged, onEndChanged;
  const _StepWorkHours({required this.start, required this.end,
      required this.onStartChanged, required this.onEndChanged});

  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
    _StepHeader(icon: Icons.schedule_rounded, step: '3 of 4', title: 'Your work hours',
        sub: 'The Monk will schedule focus sessions within these hours.'),
    const SizedBox(height: 24),
    Row(children: [
      Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        _Label('Start time'),
        const SizedBox(height: 6),
        _TimePickerField(value: start, onChanged: onStartChanged),
      ])),
      const SizedBox(width: 16),
      Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        _Label('End time'),
        const SizedBox(height: 6),
        _TimePickerField(value: end, onChanged: onEndChanged),
      ])),
    ]),
  ]);
}

class _TimePickerField extends StatelessWidget {
  final String value;
  final ValueChanged<String> onChanged;
  const _TimePickerField({required this.value, required this.onChanged});

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: () async {
        final parts = value.split(':');
        final initial = TimeOfDay(hour: int.parse(parts[0]), minute: int.parse(parts[1]));
        final picked = await showTimePicker(context: context, initialTime: initial);
        if (picked != null) {
          onChanged('${picked.hour.toString().padLeft(2, '0')}:${picked.minute.toString().padLeft(2, '0')}');
        }
      },
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
        decoration: BoxDecoration(
          color: AppColors.card,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: AppColors.border),
        ),
        child: Row(children: [
          const Icon(Icons.access_time_rounded, size: 16, color: AppColors.mutedForeground),
          const SizedBox(width: 8),
          Text(value, style: GoogleFonts.dmSans(fontSize: 14, color: AppColors.foreground)),
        ]),
      ),
    );
  }
}

class _StepFocusGoal extends StatelessWidget {
  final int value;
  final ValueChanged<int> onChanged;
  const _StepFocusGoal({required this.value, required this.onChanged});

  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
    _StepHeader(icon: Icons.track_changes_rounded, step: '4 of 4', title: 'Daily focus goal',
        sub: 'How many hours of deep focus do you want per day?'),
    const SizedBox(height: 24),
    GridView.count(
      crossAxisCount: 3,
      shrinkWrap: true,
      crossAxisSpacing: 12,
      mainAxisSpacing: 12,
      childAspectRatio: 1.1,
      children: List.generate(6, (i) {
        final h = i + 1;
        final selected = value == h;
        return GestureDetector(
          onTap: () => onChanged(h),
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 180),
            decoration: BoxDecoration(
              gradient: selected ? const LinearGradient(
                colors: [AppColors.primary, AppColors.primaryVariant],
                begin: Alignment.topLeft, end: Alignment.bottomRight,
              ) : null,
              color: selected ? null : AppColors.card,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(
                color: selected ? Colors.transparent : AppColors.border,
              ),
            ),
            child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
              Text('$h', style: GoogleFonts.dmSerifDisplay(
                fontSize: 28,
                color: selected ? Colors.white : AppColors.foreground,
              )),
              Text(h == 1 ? 'hour' : 'hours', style: GoogleFonts.dmSans(
                fontSize: 10, color: selected ? Colors.white70 : AppColors.mutedForeground,
              )),
            ]),
          ),
        );
      }),
    ),
  ]);
}

// ── Shared helpers ────────────────────────────────────────────────────────────

class _StepHeader extends StatelessWidget {
  final IconData icon;
  final String step, title, sub;
  const _StepHeader({required this.icon, required this.step, required this.title, required this.sub});

  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
    Row(children: [
      Icon(icon, size: 16, color: AppColors.primary),
      const SizedBox(width: 6),
      Text('STEP $step'.toUpperCase(), style: GoogleFonts.dmSans(
        fontSize: 10, letterSpacing: 1.5, color: AppColors.mutedForeground,
      )),
    ]),
    const SizedBox(height: 6),
    Text(title, style: GoogleFonts.dmSerifDisplay(fontSize: 24, color: AppColors.foreground)),
    const SizedBox(height: 4),
    Text(sub, style: GoogleFonts.dmSans(fontSize: 13, color: AppColors.mutedForeground)),
  ]);
}

Widget _Label(String text) => Text(text.toUpperCase(), style: GoogleFonts.dmSans(
  fontSize: 10, letterSpacing: 1.2, color: AppColors.mutedForeground, fontWeight: FontWeight.w500,
));

InputDecoration _inputDecoration(String hint) => InputDecoration(
  hintText: hint,
  hintStyle: GoogleFonts.dmSans(fontSize: 13, color: AppColors.mutedForeground),
  filled: true,
  fillColor: AppColors.card,
  contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
  border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide(color: AppColors.border)),
  enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide(color: AppColors.border)),
  focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide(color: AppColors.primary.withValues(alpha: 0.5))),
);
