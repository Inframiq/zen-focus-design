import 'dart:async';
import 'dart:convert';
import 'package:dio/dio.dart';
import 'api_client.dart';
import 'auth_storage.dart';

class ApiService {
  static final _dio = Dio(BaseOptions(
    baseUrl: ApiClient.baseUrl,
    connectTimeout: const Duration(seconds: 10),
    receiveTimeout: const Duration(seconds: 30),
  ));

  // ─── Auth ───────────────────────────────────────────────────────────────────

  static Future<Map<String, dynamic>?> signup(
    String email,
    String password,
    String displayName,
    String timezone,
  ) async {
    try {
      final res = await _dio.post('/auth/signup', data: {
        'email': email,
        'password': password,
        'display_name': displayName,
        'timezone': timezone,
      });
      return res.data as Map<String, dynamic>;
    } on DioException {
      return null;
    }
  }

  static Future<Map<String, dynamic>?> login(
    String email,
    String password,
  ) async {
    try {
      final res = await _dio.post('/auth/login', data: {
        'email': email,
        'password': password,
      });
      return res.data as Map<String, dynamic>;
    } on DioException {
      return null;
    }
  }

  // ─── Focus Lock ─────────────────────────────────────────────────────────────

  static Future<Map<String, dynamic>?> createLock({
    required List<String> apps,
    required int durationMinutes,
  }) async {
    try {
      final token = await AuthStorage.getToken();
      if (token == null) return null;
      final res = await _dio.post(
        '/focus/lock',
        data: {'apps': apps, 'duration_minutes': durationMinutes},
        options: Options(headers: {'Authorization': 'Bearer $token'}),
      );
      return res.data as Map<String, dynamic>;
    } on DioException {
      return null;
    }
  }

  static Future<Map<String, dynamic>?> getActiveLock() async {
    try {
      final token = await AuthStorage.getToken();
      if (token == null) return null;
      final res = await _dio.get(
        '/focus/lock/active',
        options: Options(headers: {'Authorization': 'Bearer $token'}),
      );
      return res.data as Map<String, dynamic>?;
    } on DioException {
      return null;
    }
  }

  static Future<void> unlockEarly({String? reason}) async {
    try {
      final token = await AuthStorage.getToken();
      if (token == null) return;
      await _dio.delete(
        '/focus/lock/active',
        data: {'reason': reason},
        options: Options(headers: {'Authorization': 'Bearer $token'}),
      );
    } on DioException {/* silent */}
  }

  // ─── Subscriptions ──────────────────────────────────────────────────────────

  static Future<Map<String, dynamic>?> getMySubscription() async {
    try {
      final token = await AuthStorage.getToken();
      if (token == null) return null;
      final res = await _dio.get(
        '/subscriptions/me',
        options: Options(headers: {'Authorization': 'Bearer $token'}),
      );
      return res.data as Map<String, dynamic>;
    } on DioException {
      return null;
    }
  }

  static Future<List<dynamic>?> getPlans() async {
    try {
      final res = await _dio.get('/subscriptions/plans');
      return res.data as List<dynamic>;
    } on DioException {
      return null;
    }
  }

  static Future<Map<String, dynamic>?> subscribe(
    String planType, {
    String? paymentProvider,
    String? paymentProviderId,
  }) async {
    try {
      final token = await AuthStorage.getToken();
      if (token == null) return null;
      final res = await _dio.post(
        '/subscriptions/subscribe',
        data: {
          'plan_type': planType,
          if (paymentProvider != null) 'payment_provider': paymentProvider,
          if (paymentProviderId != null) 'payment_provider_id': paymentProviderId,
        },
        options: Options(headers: {'Authorization': 'Bearer $token'}),
      );
      return res.data as Map<String, dynamic>;
    } on DioException {
      return null;
    }
  }

  static Future<Map<String, dynamic>?> cancelSubscription() async {
    try {
      final token = await AuthStorage.getToken();
      if (token == null) return null;
      final res = await _dio.post(
        '/subscriptions/cancel',
        data: <String, dynamic>{},
        options: Options(headers: {'Authorization': 'Bearer $token'}),
      );
      return res.data as Map<String, dynamic>;
    } on DioException {
      return null;
    }
  }

  // ─── User ───────────────────────────────────────────────────────────────────

  static Future<Map<String, dynamic>?> getMe() async {
    try {
      final token = await AuthStorage.getToken();
      if (token == null) return null;
      final res = await _dio.get(
        '/users/me',
        options: Options(headers: {'Authorization': 'Bearer $token'}),
      );
      return res.data as Map<String, dynamic>;
    } on DioException {
      return null;
    }
  }

  static Future<Map<String, dynamic>?> updateUser(
    Map<String, dynamic> data,
  ) async {
    try {
      final token = await AuthStorage.getToken();
      if (token == null) return null;
      final res = await _dio.patch(
        '/users/me',
        data: data,
        options: Options(headers: {'Authorization': 'Bearer $token'}),
      );
      return res.data as Map<String, dynamic>;
    } on DioException {
      return null;
    }
  }

  // ─── Progress ───────────────────────────────────────────────────────────────

  static Future<Map<String, dynamic>?> getProgressSummary() async {
    try {
      final token = await AuthStorage.getToken();
      if (token == null) return null;
      final res = await _dio.get(
        '/progress/summary',
        options: Options(headers: {'Authorization': 'Bearer $token'}),
      );
      return res.data as Map<String, dynamic>;
    } on DioException {
      return null;
    }
  }

  // ─── Habits ─────────────────────────────────────────────────────────────────

  static Future<List<dynamic>?> getHabitsToday() async {
    try {
      final token = await AuthStorage.getToken();
      if (token == null) return null;
      final res = await _dio.get(
        '/habits/today',
        options: Options(headers: {'Authorization': 'Bearer $token'}),
      );
      return res.data as List<dynamic>;
    } on DioException {
      return null;
    }
  }

  static Future<Map<String, dynamic>?> completeHabit(String habitId) async {
    try {
      final token = await AuthStorage.getToken();
      if (token == null) return null;
      final res = await _dio.post(
        '/habits/$habitId/complete',
        options: Options(headers: {'Authorization': 'Bearer $token'}),
      );
      return res.data as Map<String, dynamic>;
    } on DioException {
      return null;
    }
  }

  // ─── Focus Sessions ─────────────────────────────────────────────────────────

  static Future<Map<String, dynamic>?> startFocusSession(
    int plannedDuration,
  ) async {
    try {
      final token = await AuthStorage.getToken();
      if (token == null) return null;
      final res = await _dio.post(
        '/sessions/start',
        data: {'planned_duration': plannedDuration},
        options: Options(headers: {'Authorization': 'Bearer $token'}),
      );
      return res.data as Map<String, dynamic>;
    } on DioException {
      return null;
    }
  }

  static Future<Map<String, dynamic>?> endFocusSession(
    String sessionId,
    String status,
  ) async {
    try {
      final token = await AuthStorage.getToken();
      if (token == null) return null;
      final res = await _dio.post(
        '/sessions/$sessionId/end',
        data: {'status': status},
        options: Options(headers: {'Authorization': 'Bearer $token'}),
      );
      return res.data as Map<String, dynamic>;
    } on DioException {
      return null;
    }
  }

  static Future<Map<String, dynamic>?> logDistraction(String sessionId) async {
    try {
      final token = await AuthStorage.getToken();
      if (token == null) return null;
      final res = await _dio.post(
        '/sessions/$sessionId/distraction',
        options: Options(headers: {'Authorization': 'Bearer $token'}),
      );
      return res.data as Map<String, dynamic>;
    } on DioException {
      return null;
    }
  }

  // ─── Reflection ─────────────────────────────────────────────────────────────

  static Future<Map<String, dynamic>?> createReflection(
    Map<String, dynamic> data,
  ) async {
    try {
      final token = await AuthStorage.getToken();
      if (token == null) return null;
      final res = await _dio.post(
        '/reflections',
        data: data,
        options: Options(headers: {'Authorization': 'Bearer $token'}),
      );
      return res.data as Map<String, dynamic>;
    } on DioException {
      return null;
    }
  }

  // ─── Coach / Conversations ───────────────────────────────────────────────────

  static Future<Map<String, dynamic>?> getConversation(String id) async {
    try {
      final token = await AuthStorage.getToken();
      if (token == null) return null;
      final res = await _dio.get(
        '/conversations/$id',
        options: Options(headers: {'Authorization': 'Bearer $token'}),
      );
      return res.data as Map<String, dynamic>;
    } on DioException {
      return null;
    }
  }

  /// Server-Sent Events streaming chat.
  /// Yields partial text chunks as they arrive.
  static Stream<String> streamChat(
    String message,
    List<Map<String, String>> history, {
    String? conversationId,
  }) async* {
    final token = await AuthStorage.getToken();
    final controller = StreamController<String>();

    final cancelToken = CancelToken();

    final body = <String, dynamic>{
      'message': message,
      'history': history,
      if (conversationId != null) 'conversation_id': conversationId,
    };

    _dio
        .post(
      '/coach/chat/stream',
      data: body,
      options: Options(
        headers: {
          if (token != null) 'Authorization': 'Bearer $token',
          'Accept': 'text/event-stream',
        },
        responseType: ResponseType.stream,
      ),
      cancelToken: cancelToken,
    )
        .then((response) {
      final stream = response.data as ResponseBody;
      final buffer = StringBuffer();

      stream.stream.listen(
        (chunk) {
          final text = utf8.decode(chunk);
          buffer.write(text);
          final lines = buffer.toString().split('\n');
          buffer.clear();

          for (int i = 0; i < lines.length - 1; i++) {
            final line = lines[i].trim();
            if (line.startsWith('data: ')) {
              final data = line.substring(6).trim();
              if (data == '[DONE]') {
                controller.close();
                return;
              }
              try {
                final json = jsonDecode(data) as Map<String, dynamic>;
                final delta = json['delta'] as String? ?? json['text'] as String? ?? '';
                if (delta.isNotEmpty) {
                  controller.add(delta);
                }
              } catch (_) {
                // Non-JSON SSE line — skip
              }
            }
          }

          if (lines.isNotEmpty) {
            buffer.write(lines.last);
          }
        },
        onDone: () {
          if (!controller.isClosed) controller.close();
        },
        onError: (e) {
          if (!controller.isClosed) controller.addError(e);
          controller.close();
        },
      );
    }).catchError((e) {
      if (!controller.isClosed) {
        controller.addError(e);
        controller.close();
      }
    });

    yield* controller.stream;
  }
}
