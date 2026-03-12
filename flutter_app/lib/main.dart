import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:workmanager/workmanager.dart';
import 'core/theme.dart';
import 'core/router.dart';
import 'services/local_notification_service.dart';
import 'features/usage/usage_reporter.dart';

// Stored until the router is live enough to handle deep-link navigation
Map<String, dynamic>? _pendingNotificationPayload;

void main() async {
  WidgetsFlutterBinding.ensureInitialized();

  // ── Supabase ──────────────────────────────────────────────────────────────
  await Supabase.initialize(
    url: 'https://vjvtjxbgyaeqyumcdfkg.supabase.co',
    anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9'
        '.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZqdnRqeGJneWFlcXl1bWNkZmtnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzMzMjc0MTAsImV4cCI6MjA4ODkwMzQxMH0'
        '.66dJd_pCGicskAJZP-z7HOIckkMQyBwH4uWyKN5TWK4',
  );

  // Initialize WorkManager for background usage reporting
  await Workmanager().initialize(callbackDispatcher, isInDebugMode: false);

  // Initialize local notifications with deep-link handler
  await LocalNotificationService.init(
    tapCallback: (payload) {
      // Store payload — drained once the router widget is mounted
      _pendingNotificationPayload = payload;
    },
  );

  // iOS: schedule high-risk hour notifications
  await LocalNotificationService.scheduleHighRiskReminders();

  runApp(
    const ProviderScope(
      child: AiMonkApp(),
    ),
  );
}

class AiMonkApp extends ConsumerWidget {
  const AiMonkApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(routerProvider);

    // Drain any pending notification payload on the first frame after router is ready
    if (_pendingNotificationPayload != null) {
      final payload = _pendingNotificationPayload!;
      _pendingNotificationPayload = null;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        router.go('/coach', extra: {
          'conversation_id': payload['conversation_id'] as String?,
          'intervention_mode': true,
        });
      });
    }

    return MaterialApp.router(
      title: 'AI Monk',
      theme: buildTheme(),
      routerConfig: router,
      debugShowCheckedModeBanner: false,
    );
  }
}
