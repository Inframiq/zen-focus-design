import 'package:flutter/services.dart';
import '../../core/api_service.dart';
import '../../core/auth_storage.dart';
import 'focus_lock_models.dart';

/// Flutter-side coordinator for Focus Lock.
/// Calls both the backend API and the Kotlin platform channel.
class FocusLockService {
  static const _channel = MethodChannel('com.aimonk.app/focus_lock');

  // ── API calls ────────────────────────────────────────────────────────────

  static Future<ActiveLock?> activateLock({
    required List<String> apps,
    required int durationMinutes,
  }) async {
    final data = await ApiService.createLock(apps: apps, durationMinutes: durationMinutes);
    if (data == null) return null;
    final lock = ActiveLock.fromJson(data);
    // Push lock state to Kotlin so AccessibilityService can enforce it
    await _pushLockToKotlin(lock);
    return lock;
  }

  static Future<ActiveLock?> getActiveLock() async {
    final data = await ApiService.getActiveLock();
    if (data == null) return null;
    final lock = ActiveLock.fromJson(data);
    if (lock.isActive) await _pushLockToKotlin(lock);
    return lock;
  }

  static Future<void> unlockEarly(String reason) async {
    await ApiService.unlockEarly(reason: reason);
    await _clearLockFromKotlin();
  }

  // ── Kotlin channel ───────────────────────────────────────────────────────

  /// Writes lock state to SharedPreferences via platform channel.
  /// The Kotlin AccessibilityService reads this to know which apps to block.
  static Future<void> _pushLockToKotlin(ActiveLock lock) async {
    try {
      await _channel.invokeMethod('setLock', {
        'locked_apps': lock.lockedApps,
        'ends_at_ms': lock.endsAt.millisecondsSinceEpoch,
      });
    } on PlatformException catch (_) {}
  }

  static Future<void> _clearLockFromKotlin() async {
    try {
      await _channel.invokeMethod('clearLock');
    } on PlatformException catch (_) {}
  }

  static Future<bool> isAccessibilityEnabled() async {
    try {
      return await _channel.invokeMethod<bool>('isAccessibilityEnabled') ?? false;
    } on PlatformException {
      return false;
    }
  }

  static Future<void> openAccessibilitySettings() async {
    try {
      await _channel.invokeMethod('openAccessibilitySettings');
    } on PlatformException catch (_) {}
  }
}
