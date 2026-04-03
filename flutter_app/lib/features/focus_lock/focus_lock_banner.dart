import 'dart:async';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../core/theme.dart';
import 'focus_lock_models.dart';
import 'focus_lock_service.dart';

/// Compact banner shown at the top of the home screen when a lock is active.
/// Auto-dismisses when the lock expires.
class FocusLockBanner extends StatefulWidget {
  final ActiveLock lock;
  final VoidCallback onUnlock;

  const FocusLockBanner({super.key, required this.lock, required this.onUnlock});

  @override
  State<FocusLockBanner> createState() => _FocusLockBannerState();
}

class _FocusLockBannerState extends State<FocusLockBanner> {
  late int _remaining;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _remaining = widget.lock.timeRemainingSeconds;
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted) return;
      setState(() => _remaining = (_remaining - 1).clamp(0, _remaining));
      if (_remaining == 0) widget.onUnlock();
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  String get _formatted {
    final m = _remaining ~/ 60;
    final s = _remaining % 60;
    return '${m.toString().padLeft(2, '0')}:${s.toString().padLeft(2, '0')}';
  }

  void _showUnlockDialog() {
    final reasonCtrl = TextEditingController();
    showDialog(
      context: context,
      builder: (_) => AlertDialog(
        backgroundColor: AppColors.card,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Text('Unlock Early?', style: GoogleFonts.dmSerifDisplay(
          fontSize: 18, color: AppColors.foreground,
        )),
        content: Column(mainAxisSize: MainAxisSize.min, children: [
          Text(
            'The monk will remember this. Why do you need to unlock?',
            style: GoogleFonts.dmSans(fontSize: 13, color: AppColors.mutedForeground, height: 1.5),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: reasonCtrl,
            decoration: InputDecoration(
              hintText: 'Be honest with yourself...',
              hintStyle: GoogleFonts.dmSans(fontSize: 13, color: AppColors.mutedForeground),
              border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
              contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
            ),
            style: GoogleFonts.dmSans(fontSize: 13),
          ),
        ]),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: Text('Stay Locked', style: GoogleFonts.dmSans(
              color: AppColors.primary, fontWeight: FontWeight.w600,
            )),
          ),
          TextButton(
            onPressed: () async {
              Navigator.pop(context);
              await FocusLockService.unlockEarly(reasonCtrl.text.trim());
              widget.onUnlock();
            },
            child: Text('Unlock', style: GoogleFonts.dmSans(color: Colors.redAccent)),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.fromLTRB(20, 0, 20, 12),
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          colors: [Color(0xFF1A2050), Color(0xFF2D2870)],
          begin: Alignment.topLeft, end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(18),
        boxShadow: [BoxShadow(
          color: const Color(0xFF2D3570).withValues(alpha: 0.3),
          blurRadius: 12, offset: const Offset(0, 4),
        )],
      ),
      child: Row(children: [
        // Lock icon
        Container(
          width: 36, height: 36,
          decoration: BoxDecoration(
            color: Colors.white.withValues(alpha: 0.12),
            borderRadius: BorderRadius.circular(10),
          ),
          child: const Icon(Icons.lock_rounded, size: 16, color: Colors.white),
        ),
        const SizedBox(width: 12),

        // Info
        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text('Focus Lock Active', style: GoogleFonts.dmSans(
            fontSize: 13, fontWeight: FontWeight.w600, color: Colors.white,
          )),
          Text(
            '${widget.lock.lockedApps.length} app${widget.lock.lockedApps.length > 1 ? 's' : ''} blocked · $_formatted remaining',
            style: GoogleFonts.dmSans(fontSize: 11, color: Colors.white54),
          ),
        ])),

        // Unlock button
        GestureDetector(
          onTap: _showUnlockDialog,
          child: Text('Unlock', style: GoogleFonts.dmSans(
            fontSize: 12, color: Colors.white38,
            decoration: TextDecoration.underline,
            decorationColor: Colors.white38,
          )),
        ),
      ]),
    );
  }
}
