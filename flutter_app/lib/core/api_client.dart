import 'package:dio/dio.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

class ApiClient {
  static const baseUrl = 'http://10.0.2.2:8000'; // Android emulator → host
  // Physical device: use your machine's LAN IP e.g. 'http://192.168.1.x:8000'
  // Production: 'https://api.yourapp.com'

  static final _dio = Dio(BaseOptions(
    baseUrl: baseUrl,
    connectTimeout: const Duration(seconds: 10),
    receiveTimeout: const Duration(seconds: 15),
  ))..interceptors.add(_SupabaseAuthInterceptor());

  static Future<Map<String, dynamic>?> post(
    String path,
    Map<String, dynamic> data, {
    String? token,
  }) async {
    try {
      final headers = token != null
          ? {'Authorization': 'Bearer $token'}
          : <String, String>{};
      final res = await _dio.post(
        path,
        data: data,
        options: Options(headers: headers),
      );
      return res.data as Map<String, dynamic>;
    } on DioException {
      return null;
    }
  }
}

/// Automatically attaches the Supabase session token to every request.
/// On 401, refreshes the Supabase session and retries once.
class _SupabaseAuthInterceptor extends Interceptor {
  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) {
    final session = Supabase.instance.client.auth.currentSession;
    final token = session?.accessToken;
    if (token != null && !options.headers.containsKey('Authorization')) {
      options.headers['Authorization'] = 'Bearer $token';
    }
    handler.next(options);
  }

  @override
  Future<void> onError(
    DioException err,
    ErrorInterceptorHandler handler,
  ) async {
    if (err.response?.statusCode == 401) {
      try {
        // Ask Supabase to refresh the session
        final refreshed = await Supabase.instance.client.auth.refreshSession();
        final newToken = refreshed.session?.accessToken;
        if (newToken != null) {
          err.requestOptions.headers['Authorization'] = 'Bearer $newToken';
          final retried = await Dio().fetch(err.requestOptions);
          return handler.resolve(retried);
        }
      } catch (_) {
        // Refresh failed — sign the user out
        await Supabase.instance.client.auth.signOut();
      }
    }
    handler.next(err);
  }
}
