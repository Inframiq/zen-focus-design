import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../features/auth/login_screen.dart';
import '../features/auth/signup_screen.dart';
import '../features/home/home_screen.dart';
import '../features/focus/focus_screen.dart';
import '../features/habits/habits_screen.dart';
import '../features/progress/progress_screen.dart';
import '../features/coach/coach_screen.dart';
import '../features/reflection/reflection_screen.dart';
import '../features/profile/profile_screen.dart';
import '../features/profile/account_details_screen.dart';
import '../features/auth/onboarding_screen.dart';
import '../widgets/bottom_nav.dart';
import '../providers/auth_provider.dart';

final _rootNavigatorKey = GlobalKey<NavigatorState>();
final _shellNavigatorKey = GlobalKey<NavigatorState>();

final routerProvider = Provider<GoRouter>((ref) {
  final authState = ref.watch(authProvider);

  return GoRouter(
    navigatorKey: _rootNavigatorKey,
    initialLocation: '/',
    redirect: (context, state) {
      final isLoggedIn = authState.isLoggedIn;
      final isAuthRoute = state.matchedLocation.startsWith('/auth');

      if (!isLoggedIn && !isAuthRoute) {
        return '/auth/login';
      }
      if (isLoggedIn && isAuthRoute) {
        return '/';
      }
      return null;
    },
    routes: [
      // Auth routes — no bottom nav
      GoRoute(
        path: '/auth/login',
        builder: (context, state) => const LoginScreen(),
      ),
      GoRoute(
        path: '/auth/signup',
        builder: (context, state) => const SignupScreen(),
      ),

      // Onboarding — after signup, no bottom nav
      GoRoute(
        path: '/onboarding',
        builder: (context, state) => const OnboardingScreen(),
      ),

      // Reflection — no bottom nav
      GoRoute(
        path: '/reflection',
        builder: (context, state) => const ReflectionScreen(),
      ),

      // Account details — no bottom nav
      GoRoute(
        path: '/account',
        builder: (context, state) => const AccountDetailsScreen(),
      ),

      // Main shell with bottom nav
      ShellRoute(
        navigatorKey: _shellNavigatorKey,
        builder: (context, state, child) {
          return ScaffoldWithBottomNav(child: child);
        },
        routes: [
          GoRoute(
            path: '/',
            builder: (context, state) => const HomeScreen(),
          ),
          GoRoute(
            path: '/focus',
            builder: (context, state) {
              final extra = state.extra as Map<String, dynamic>?;
              return FocusScreen(
                duration: extra?['duration'] as int? ?? 25 * 60,
                title: extra?['title'] as String? ?? 'Focus Session',
              );
            },
          ),
          GoRoute(
            path: '/habits',
            builder: (context, state) => const HabitsScreen(),
          ),
          GoRoute(
            path: '/progress',
            builder: (context, state) => const ProgressScreen(),
          ),
          GoRoute(
            path: '/coach',
            builder: (context, state) {
              final extra = state.extra as Map<String, dynamic>?;
              return CoachScreen(
                conversationId: extra?['conversation_id'] as String?,
                interventionMode: extra?['intervention_mode'] as bool? ?? false,
              );
            },
          ),
          GoRoute(
            path: '/profile',
            builder: (context, state) => const ProfileScreen(),
          ),
        ],
      ),
    ],
  );
});

class ScaffoldWithBottomNav extends StatelessWidget {
  final Widget child;
  const ScaffoldWithBottomNav({super.key, required this.child});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: child,
      bottomNavigationBar: const BottomNavBar(),
    );
  }
}
