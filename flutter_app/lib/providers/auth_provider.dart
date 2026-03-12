import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../core/api_service.dart';
import '../core/auth_storage.dart';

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
  }) {
    return AuthState(
      isLoggedIn: isLoggedIn ?? this.isLoggedIn,
      user: user ?? this.user,
      isLoading: isLoading ?? this.isLoading,
      error: error,
    );
  }
}

class AuthNotifier extends StateNotifier<AuthState> {
  AuthNotifier() : super(const AuthState()) {
    _init();
  }

  Future<void> _init() async {
    final token = await AuthStorage.getToken();
    if (token != null) {
      state = state.copyWith(isLoading: true);
      final user = await ApiService.getMe();
      if (user != null) {
        state = AuthState(isLoggedIn: true, user: user);
      } else {
        await AuthStorage.clear();
        state = const AuthState();
      }
    }
  }

  Future<bool> login(String email, String password) async {
    state = state.copyWith(isLoading: true, error: null);
    final result = await ApiService.login(email, password);
    if (result == null) {
      state = state.copyWith(isLoading: false, error: 'Invalid credentials');
      return false;
    }

    await AuthStorage.saveTokens(
      accessToken: result['access_token'] as String,
      refreshToken: result['refresh_token'] as String? ?? '',
    );

    final user = await ApiService.getMe();
    state = AuthState(
      isLoggedIn: true,
      user: user ?? result['user'] as Map<String, dynamic>?,
    );
    return true;
  }

  Future<bool> signup(
    String email,
    String password,
    String displayName,
    String timezone,
  ) async {
    state = state.copyWith(isLoading: true, error: null);
    final result = await ApiService.signup(email, password, displayName, timezone);
    if (result == null) {
      state = state.copyWith(isLoading: false, error: 'Signup failed. Please try again.');
      return false;
    }

    await AuthStorage.saveTokens(
      accessToken: result['access_token'] as String,
      refreshToken: result['refresh_token'] as String? ?? '',
    );

    final user = await ApiService.getMe();
    state = AuthState(
      isLoggedIn: true,
      user: user ?? result['user'] as Map<String, dynamic>?,
    );
    return true;
  }

  Future<void> logout() async {
    await AuthStorage.clear();
    state = const AuthState();
  }

  Future<void> loadUser() async {
    final user = await ApiService.getMe();
    if (user != null) {
      state = state.copyWith(user: user);
    }
  }

  void clearError() {
    state = state.copyWith(error: null);
  }
}

final authProvider = StateNotifierProvider<AuthNotifier, AuthState>((ref) {
  return AuthNotifier();
});
