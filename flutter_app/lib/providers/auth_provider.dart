import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../core/api_service.dart';

class AuthState {
  final bool isLoggedIn;
  final Map<String, dynamic>? user;
  final bool isLoading;
  final String? error;

  const AuthState({
    this.isLoggedIn = false,
    this.user,
    this.isLoading = false,
    this.error,
  });

  AuthState copyWith({
    bool? isLoggedIn,
    Map<String, dynamic>? user,
    bool? isLoading,
    String? error,
  }) => AuthState(
    isLoggedIn: isLoggedIn ?? this.isLoggedIn,
    user: user ?? this.user,
    isLoading: isLoading ?? this.isLoading,
    error: error,
  );
}

class AuthNotifier extends StateNotifier<AuthState> {
  AuthNotifier() : super(const AuthState()) {
    _init();
  }

  static SupabaseClient get _sb => Supabase.instance.client;

  void _init() {
    // Restore session if one already exists (app reopen)
    if (_sb.auth.currentSession != null) {
      state = state.copyWith(isLoggedIn: true, isLoading: true);
      _loadProfile();
    }

    // React to all future Supabase auth events
    _sb.auth.onAuthStateChange.listen((data) {
      switch (data.event) {
        case AuthChangeEvent.signedIn:
        case AuthChangeEvent.tokenRefreshed:
        case AuthChangeEvent.userUpdated:
          state = state.copyWith(isLoggedIn: true, isLoading: true);
          _loadProfile();
          break;
        case AuthChangeEvent.signedOut:
          state = const AuthState();
          break;
        default:
          break;
      }
    });
  }

  Future<void> _loadProfile() async {
    final data = await ApiService.getMe();
    if (mounted) {
      state = state.copyWith(isLoading: false, user: data);
    }
  }

  /// Sign in — Supabase handles credentials, FastAPI gets the JWT
  Future<bool> login(String email, String password) async {
    state = state.copyWith(isLoading: true, error: null);
    try {
      await _sb.auth.signInWithPassword(email: email, password: password);
      return true;
    } on AuthException catch (e) {
      state = state.copyWith(isLoading: false, error: e.message);
      return false;
    }
  }

  /// Sign up — profile auto-created by FastAPI on first authenticated request
  Future<bool> signup(
    String email,
    String password,
    String displayName,
    String timezone,
  ) async {
    state = state.copyWith(isLoading: true, error: null);
    try {
      await _sb.auth.signUp(
        email: email,
        password: password,
        data: {'display_name': displayName, 'timezone': timezone},
      );
      state = state.copyWith(isLoading: false);
      return true;
    } on AuthException catch (e) {
      state = state.copyWith(isLoading: false, error: e.message);
      return false;
    }
  }

  Future<void> logout() async {
    await _sb.auth.signOut();
    // onAuthStateChange fires signedOut → state reset in _init listener
  }

  Future<void> loadUser() async => _loadProfile();
  void clearError() => state = state.copyWith(error: null);
}

final authProvider = StateNotifierProvider<AuthNotifier, AuthState>(
  (_) => AuthNotifier(),
);
