import 'dart:io';
import 'package:flutter/services.dart';
import '../../core/constants.dart';
import 'usage_models.dart';

class UsageChannel {
  static const _channel = MethodChannel(AppConstants.usageChannel);

  /// Returns true if Usage Access permission is granted (Android only).
  static Future<bool> hasPermission() async {
    if (!Platform.isAndroid) return false;
    return await _channel.invokeMethod<bool>('hasPermission') ?? false;
  }

  /// Opens Android Settings > Apps > Usage Access screen.
  static Future<void> requestPermission() async {
    if (!Platform.isAndroid) return;
    await _channel.invokeMethod('requestPermission');
  }

  /// Returns usage delta for the last [windowMinutes] minutes.
  /// Returns null on iOS or if permission is not granted.
  static Future<List<AppUsageDelta>?> getUsageDelta({
    int windowMinutes = 5,
  }) async {
    if (!Platform.isAndroid) return null;

    final hasPerms = await hasPermission();
    if (!hasPerms) return null;

    final raw = await _channel.invokeListMethod<Object?>(
      'getUsageDelta',
      {'windowMinutes': windowMinutes},
    );

    return raw
        ?.whereType<Map>()
        .map((m) => AppUsageDelta.fromMap(Map<String, dynamic>.from(m)))
        .toList();
  }
}
