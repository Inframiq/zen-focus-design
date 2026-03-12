import 'package:dio/dio.dart';
import 'auth_storage.dart';

class ApiClient {
  static const baseUrl = 'http://10.0.2.2:8000'; // Android emulator → host machine
  // Use your server IP for physical device: 'http://192.168.x.x:8000'

  static final _dio = Dio(BaseOptions(
    baseUrl: baseUrl,
    connectTimeout: const Duration(seconds: 10),
    receiveTimeout: const Duration(seconds: 15),
  ))
    ..interceptors.add(_AuthInterceptor());

  /// Returns response data map or null on failure.
  static Future<Map<String, dynamic>?> post(
    String path,
    Map<String, dynamic> data, {
    String? token,
  }) async {
    try {
      final headers = token != null
          ? {'Authorization': 'Bearer $token'}
          : <String, String>{};
      final response = await _dio.post(
        path,
        data: data,
        options: Options(headers: headers),
      );
      return response.data as Map<String, dynamic>;
    } on DioException {
      return null;
    }
  }
}

class _AuthInterceptor extends Interceptor {
  @override
  Future<void> onRequest(
    RequestOptions options,
    RequestInterceptorHandler handler,
  ) async {
    final token = await AuthStorage.getToken();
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
      // Attempt token refresh
      final refreshToken = await AuthStorage.getRefreshToken();
      if (refreshToken != null) {
        try {
          final dio = Dio(BaseOptions(baseUrl: ApiClient.baseUrl));
          final res = await dio.post(
            '/auth/refresh',
            data: {'refresh_token': refreshToken},
          );
          final data = res.data as Map<String, dynamic>;
          await AuthStorage.saveTokens(
            accessToken: data['access_token'],
            refreshToken: data['refresh_token'],
          );
          // Retry original request
          err.requestOptions.headers['Authorization'] =
              'Bearer ${data['access_token']}';
          final retried = await Dio().fetch(err.requestOptions);
          return handler.resolve(retried);
        } catch (_) {
          await AuthStorage.clear();
        }
      }
    }
    handler.next(err);
  }
}
