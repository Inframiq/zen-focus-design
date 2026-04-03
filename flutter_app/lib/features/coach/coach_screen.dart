import 'dart:async';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../core/theme.dart';
import '../../core/api_service.dart';
import '../focus_lock/focus_lock_service.dart';
import '../focus_lock/focus_lock_models.dart';

class _Message {
  final int id;
  final bool isUser;
  final String text;
  // When set, shows lock action buttons below this message
  final LockSuggestion? lockSuggestion = null;
  bool lockSuggestionDismissed = false;

  _Message({
    required this.id,
    required this.isUser,
    required this.text,
  });
}

class CoachScreen extends StatefulWidget {
  final String? conversationId;
  final bool interventionMode;

  const CoachScreen({
    super.key,
    this.conversationId,
    this.interventionMode = false,
  });

  @override
  State<CoachScreen> createState() => _CoachScreenState();
}

class _CoachScreenState extends State<CoachScreen> with TickerProviderStateMixin {
  final _textController = TextEditingController();
  final _scrollController = ScrollController();
  final _focusNode = FocusNode();

  List<_Message> _messages = [];
  bool _isThinking = false;
  bool _isStreaming = false;
  String _streamBuffer = '';
  Timer? _typewriterTimer;

  // Dot pulse animation for "thinking" state
  late final AnimationController _dotController;

  // Orb breathing animation
  late final AnimationController _orbController;
  late final Animation<double> _orbAnim;

  // Prompt suggestions visibility
  bool _showSuggestions = true;

  static const _suggestedPrompts = [
    ('Help me focus', Icons.track_changes_outlined),
    ('Why am I distracted?', Icons.help_outline_rounded),
    ('Plan my day', Icons.calendar_today_outlined),
  ];

  static final _initialMessage = _Message(
    id: 0,
    isUser: false,
    text:
        'Welcome back. I notice you\'ve been consistent this week. How are you feeling about your focus today?',
  );

  static final _interventionMessage = _Message(
    id: 0,
    isUser: false,
    text:
        'I see you\'ve been spending time on distracting apps. Let\'s redirect that energy. What are you avoiding right now?',
  );

  @override
  void initState() {
    super.initState();

    _dotController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 600),
    )..repeat(reverse: true);

    _orbController = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 4),
    )..repeat(reverse: true);

    _orbAnim = Tween<double>(begin: 0.6, end: 1.0).animate(
      CurvedAnimation(parent: _orbController, curve: Curves.easeInOut),
    );

    _messages = [
      widget.interventionMode ? _interventionMessage : _initialMessage,
    ];

    if (widget.interventionMode && widget.conversationId != null) {
      _loadConversation(widget.conversationId!);
    }
  }

  @override
  void dispose() {
    _textController.dispose();
    _scrollController.dispose();
    _focusNode.dispose();
    _dotController.dispose();
    _orbController.dispose();
    _typewriterTimer?.cancel();
    super.dispose();
  }

  Future<void> _loadConversation(String id) async {
    final data = await ApiService.getConversation(id);
    if (data == null || !mounted) return;

    final messages = data['messages'] as List<dynamic>? ?? [];
    setState(() {
      _messages = messages.map<_Message>((m) {
        final map = m as Map<String, dynamic>;
        return _Message(
          id: _messages.length + messages.indexOf(m),
          isUser: (map['role'] as String?) == 'user',
          text: (map['content'] as String?) ?? '',
        );
      }).toList();
    });

    _scrollToBottom();
  }

  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scrollController.hasClients) {
        _scrollController.animateTo(
          _scrollController.position.maxScrollExtent + 120,
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeOut,
        );
      }
    });
  }

  Future<void> _sendMessage(String text) async {
    if (text.trim().isEmpty || _isStreaming) return;

    final userMsg = _Message(
      id: DateTime.now().millisecondsSinceEpoch,
      isUser: true,
      text: text.trim(),
    );

    final history = _messages
        .map((m) => {'role': m.isUser ? 'user' : 'assistant', 'content': m.text})
        .toList();

    setState(() {
      _messages = [..._messages, userMsg];
      _textController.clear();
      _isThinking = true;
      _isStreaming = false;
      _showSuggestions = false;
    });

    _scrollToBottom();

    // Placeholder AI message that will be filled via typewriter
    final aiMsgId = DateTime.now().millisecondsSinceEpoch + 1;

    try {
      final stream = ApiService.streamChat(
        text.trim(),
        history,
        conversationId: widget.conversationId,
      );

      bool firstChunk = true;

      await for (final chunk in stream) {
        if (!mounted) return;

        if (firstChunk) {
          firstChunk = false;
          setState(() {
            _isThinking = false;
            _isStreaming = true;
            _messages = [
              ..._messages,
              _Message(id: aiMsgId, isUser: false, text: ''),
            ];
          });
        }

        // Accumulate in buffer for typewriter drain
        _streamBuffer += chunk;
        _startTypewriter(aiMsgId);
      }

      // Drain remaining buffer
      await _drainBuffer(aiMsgId);
    } catch (_) {
      // Network unavailable — fall back to canned responses
      if (!mounted) return;
      await Future.delayed(const Duration(milliseconds: 1200));

      final canned = [
        'You seem distracted today. Would you like a short focus session?',
        'Let\'s start with a 10-minute reading session to ease into focus.',
        'Take a deep breath. Discipline is built one moment at a time.',
        'Your attention score has been improving. Keep going.',
      ];
      final response = canned[DateTime.now().millisecondsSinceEpoch % canned.length];

      if (!mounted) return;
      setState(() {
        _isThinking = false;
        _isStreaming = false;
        _messages = [
          ..._messages,
          _Message(id: aiMsgId, isUser: false, text: response),
        ];
      });
    }

    if (mounted) {
      setState(() {
        _isThinking = false;
        _isStreaming = false;
      });
    }

    _scrollToBottom();
  }

  void _startTypewriter(int msgId) {
    if (_typewriterTimer?.isActive ?? false) return;

    _typewriterTimer = Timer.periodic(const Duration(milliseconds: 18), (_) {
      if (_streamBuffer.isEmpty) {
        _typewriterTimer?.cancel();
        return;
      }

      final char = _streamBuffer[0];
      _streamBuffer = _streamBuffer.substring(1);

      if (!mounted) {
        _typewriterTimer?.cancel();
        return;
      }

      setState(() {
        _messages = _messages.map((m) {
          if (m.id == msgId) {
            return _Message(id: m.id, isUser: m.isUser, text: m.text + char);
          }
          return m;
        }).toList();
      });

      _scrollToBottom();
    });
  }

  Future<void> _drainBuffer(int msgId) async {
    while (_streamBuffer.isNotEmpty && mounted) {
      await Future.delayed(const Duration(milliseconds: 18));
      if (!mounted || _streamBuffer.isEmpty) break;

      final char = _streamBuffer[0];
      _streamBuffer = _streamBuffer.substring(1);

      setState(() {
        _messages = _messages.map((m) {
          if (m.id == msgId) {
            return _Message(id: m.id, isUser: m.isUser, text: m.text + char);
          }
          return m;
        }).toList();
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      body: SafeArea(
        child: Column(
          children: [
            _CoachHeader(orbAnim: _orbAnim, isThinking: _isThinking || _isStreaming),
            Expanded(child: _MessagesList(
              messages: _messages,
              isThinking: _isThinking,
              dotController: _dotController,
              scrollController: _scrollController,
            )),
            AnimatedOpacity(
              opacity: _showSuggestions ? 1.0 : 0.0,
              duration: const Duration(milliseconds: 300),
              child: _showSuggestions
                  ? _SuggestedPrompts(
                      prompts: _suggestedPrompts,
                      onTap: _sendMessage,
                    )
                  : const SizedBox(height: 0),
            ),
            _InputBar(
              controller: _textController,
              focusNode: _focusNode,
              isStreaming: _isStreaming || _isThinking,
              onSend: _sendMessage,
            ),
          ],
        ),
      ),
    );
  }
}

// ─── Coach Header ────────────────────────────────────────────────────────────

class _CoachHeader extends StatelessWidget {
  final Animation<double> orbAnim;
  final bool isThinking;

  const _CoachHeader({required this.orbAnim, required this.isThinking});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.centerLeft,
          end: Alignment.centerRight,
          colors: [AppColors.darkCardStart, AppColors.darkCardMid],
        ),
      ),
      child: Row(
        children: [
          // Orb with breathing rings
          AnimatedBuilder(
            animation: orbAnim,
            builder: (context, _) {
              return SizedBox(
                width: 40,
                height: 40,
                child: Stack(
                  alignment: Alignment.center,
                  children: [
                    // Outer ring pulse
                    Container(
                      width: 40 * orbAnim.value,
                      height: 40 * orbAnim.value,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        border: Border.all(
                          color: AppColors.primary.withValues(alpha: 0.3 * orbAnim.value),
                          width: 1,
                        ),
                      ),
                    ),
                    // Inner orb
                    Container(
                      width: 28,
                      height: 28,
                      decoration: const BoxDecoration(
                        shape: BoxShape.circle,
                        gradient: LinearGradient(
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                          colors: [AppColors.primary, AppColors.primaryVariant],
                        ),
                      ),
                      child: const Icon(
                        Icons.auto_awesome_rounded,
                        size: 14,
                        color: Colors.white,
                      ),
                    ),
                  ],
                ),
              );
            },
          ),
          const SizedBox(width: 12),

          // Title + status
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'AI Monk',
                style: GoogleFonts.dmSerifDisplay(
                  fontSize: 18,
                  color: Colors.white,
                ),
              ),
              Row(
                children: [
                  Container(
                    width: 6,
                    height: 6,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: isThinking
                          ? Colors.amberAccent
                          : const Color(0xFF4ADE80),
                    ),
                  ),
                  const SizedBox(width: 5),
                  Text(
                    isThinking ? 'Reflecting\u2026' : 'Present',
                    style: GoogleFonts.dmSans(
                      fontSize: 11,
                      color: Colors.white.withValues(alpha: 0.65),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ],
      ),
    );
  }
}

// ─── Messages List ───────────────────────────────────────────────────────────

class _MessagesList extends StatefulWidget {
  final List<_Message> messages;
  final bool isThinking;
  final AnimationController dotController;
  final ScrollController scrollController;

  const _MessagesList({
    required this.messages,
    required this.isThinking,
    required this.dotController,
    required this.scrollController,
  });

  @override
  State<_MessagesList> createState() => _MessagesListState();
}

class _MessagesListState extends State<_MessagesList> {
  @override
  Widget build(BuildContext context) {
    return ListView.builder(
      controller: widget.scrollController,
      padding: const EdgeInsets.fromLTRB(20, 16, 20, 8),
      itemCount: widget.messages.length + (widget.isThinking ? 1 : 0),
      itemBuilder: (context, index) {
        // Thinking indicator
        if (widget.isThinking && index == widget.messages.length) {
          return Padding(
            padding: const EdgeInsets.only(bottom: 16),
            child: Row(
              children: [
                _AiAvatar(),
                const SizedBox(width: 10),
                _ThinkingDots(controller: widget.dotController),
              ],
            ),
          );
        }

        final msg = widget.messages[index];

        // Initial AI message: centered quote style (no bubble)
        if (!msg.isUser && index == 0 && widget.messages.length == 1) {
          return Padding(
            padding: const EdgeInsets.symmetric(vertical: 32, horizontal: 8),
            child: Center(
              child: Text(
                msg.text,
                textAlign: TextAlign.center,
                style: GoogleFonts.dmSerifDisplay(
                  fontSize: 18,
                  color: AppColors.foreground,
                  height: 1.5,
                ),
              ),
            ),
          );
        }

        return Padding(
          padding: const EdgeInsets.only(bottom: 16),
          child: msg.isUser
              ? _UserBubble(text: msg.text)
              : Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _AiBubble(text: msg.text),
                    // Lock action buttons — shown when AI suggests locking
                    if (msg.lockSuggestion != null &&
                        msg.lockSuggestion!.ask &&
                        !msg.lockSuggestionDismissed)
                      _LockActionButtons(
                        suggestion: msg.lockSuggestion!,
                        onTap: (durationMinutes) async {
                          setState(() => msg.lockSuggestionDismissed = true);
                          final lock = await FocusLockService.activateLock(
                            apps: msg.lockSuggestion!.apps,
                            durationMinutes: durationMinutes,
                          );
                          if (lock != null && mounted) {
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(
                                content: Text(
                                  'Locked for $durationMinutes minutes.',
                                  style: GoogleFonts.dmSans(),
                                ),
                                backgroundColor: AppColors.primary,
                                behavior: SnackBarBehavior.floating,
                              ),
                            );
                          }
                        },
                        onDismiss: () =>
                            setState(() => msg.lockSuggestionDismissed = true),
                      ),
                  ],
                ),
        );
      },
    );
  }
}

class _AiAvatar extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    return Container(
      width: 28,
      height: 28,
      decoration: const BoxDecoration(
        shape: BoxShape.circle,
        gradient: LinearGradient(
          colors: [AppColors.primary, AppColors.primaryVariant],
        ),
      ),
      child: const Center(
        child: Text(
          '✦',
          style: TextStyle(fontSize: 12, color: Colors.white),
        ),
      ),
    );
  }
}

class _AiBubble extends StatelessWidget {
  final String text;
  const _AiBubble({required this.text});

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _AiAvatar(),
        const SizedBox(width: 10),
        Flexible(
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: const BorderRadius.only(
                topLeft: Radius.circular(4),
                topRight: Radius.circular(16),
                bottomLeft: Radius.circular(16),
                bottomRight: Radius.circular(16),
              ),
              border: const Border(
                left: BorderSide(color: AppColors.accent, width: 3),
              ),
              boxShadow: [
                BoxShadow(
                  color: Color(0xFF2D3570).withValues(alpha: 0.06),
                  blurRadius: 10,
                  offset: const Offset(0, 2),
                ),
              ],
            ),
            child: Text(
              text,
              style: GoogleFonts.dmSerifDisplay(
                fontSize: 15,
                color: AppColors.foreground,
                height: 1.55,
              ),
            ),
          ),
        ),
        const SizedBox(width: 32),
      ],
    );
  }
}

class _UserBubble extends StatelessWidget {
  final String text;
  const _UserBubble({required this.text});

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.end,
      children: [
        const SizedBox(width: 48),
        Flexible(
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            decoration: const BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [AppColors.primary, AppColors.primaryVariant],
              ),
              borderRadius: BorderRadius.only(
                topLeft: Radius.circular(16),
                topRight: Radius.circular(4),
                bottomLeft: Radius.circular(16),
                bottomRight: Radius.circular(16),
              ),
            ),
            child: Text(
              text,
              style: GoogleFonts.dmSans(
                fontSize: 14,
                color: Colors.white,
                height: 1.5,
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _ThinkingDots extends StatelessWidget {
  final AnimationController controller;
  const _ThinkingDots({required this.controller});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: const Border(
          left: BorderSide(color: AppColors.accent, width: 3),
        ),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: List.generate(3, (i) {
          return AnimatedBuilder(
            animation: controller,
            builder: (context, _) {
              final delay = i * 0.2;
              final t = ((controller.value - delay) / 0.6).clamp(0.0, 1.0);
              return Container(
                width: 6,
                height: 6,
                margin: EdgeInsets.only(right: i < 2 ? 5 : 0),
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: AppColors.primary.withValues(alpha: 0.3 + 0.7 * t),
                ),
              );
            },
          );
        }),
      ),
    );
  }
}

// ─── Suggested Prompts ───────────────────────────────────────────────────────

class _SuggestedPrompts extends StatelessWidget {
  final List<(String, IconData)> prompts;
  final void Function(String) onTap;

  const _SuggestedPrompts({required this.prompts, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 52,
      child: ListView.separated(
        padding: const EdgeInsets.symmetric(horizontal: 20),
        scrollDirection: Axis.horizontal,
        itemCount: prompts.length,
        separatorBuilder: (_, __) => const SizedBox(width: 8),
        itemBuilder: (context, i) {
          final (label, icon) = prompts[i];
          return GestureDetector(
            onTap: () => onTap(label),
            child: Container(
              padding:
                  const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(20),
                border: Border.all(color: AppColors.border),
                boxShadow: [
                  BoxShadow(
                    color: Color(0xFF2D3570).withValues(alpha: 0.05),
                    blurRadius: 8,
                    offset: const Offset(0, 2),
                  ),
                ],
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(icon, size: 14, color: AppColors.mutedForeground),
                  const SizedBox(width: 6),
                  Text(
                    label,
                    style: GoogleFonts.dmSans(
                      fontSize: 12,
                      color: AppColors.foreground,
                    ),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}

// ─── Input Bar ───────────────────────────────────────────────────────────────

class _InputBar extends StatefulWidget {
  final TextEditingController controller;
  final FocusNode focusNode;
  final bool isStreaming;
  final void Function(String) onSend;

  const _InputBar({
    required this.controller,
    required this.focusNode,
    required this.isStreaming,
    required this.onSend,
  });

  @override
  State<_InputBar> createState() => _InputBarState();
}

class _InputBarState extends State<_InputBar> {
  bool _hasText = false;

  @override
  void initState() {
    super.initState();
    widget.controller.addListener(_onTextChanged);
  }

  @override
  void dispose() {
    widget.controller.removeListener(_onTextChanged);
    super.dispose();
  }

  void _onTextChanged() {
    final hasText = widget.controller.text.trim().isNotEmpty;
    if (hasText != _hasText) {
      setState(() => _hasText = hasText);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.fromLTRB(16, 8, 16, 16),
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(28),
        boxShadow: [
          BoxShadow(
            color: Color(0xFF2D3570).withValues(alpha: 0.1),
            blurRadius: 20,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Row(
        children: [
          Expanded(
            child: TextField(
              controller: widget.controller,
              focusNode: widget.focusNode,
              maxLines: 4,
              minLines: 1,
              textInputAction: TextInputAction.send,
              onSubmitted: _hasText ? widget.onSend : null,
              style: GoogleFonts.dmSans(
                fontSize: 14,
                color: AppColors.foreground,
              ),
              decoration: InputDecoration(
                hintText: 'Ask your mentor\u2026',
                hintStyle: GoogleFonts.dmSans(
                  fontSize: 14,
                  color: AppColors.mutedForeground,
                ),
                border: InputBorder.none,
                enabledBorder: InputBorder.none,
                focusedBorder: InputBorder.none,
                contentPadding: const EdgeInsets.symmetric(vertical: 8),
                isDense: true,
                filled: false,
              ),
            ),
          ),
          const SizedBox(width: 8),
          GestureDetector(
            onTap: widget.isStreaming
                ? null
                : () {
                    if (_hasText) widget.onSend(widget.controller.text);
                  },
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 200),
              width: 40,
              height: 40,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: _hasText && !widget.isStreaming
                    ? const LinearGradient(
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight,
                        colors: [AppColors.primary, AppColors.primaryVariant],
                      )
                    : null,
                color: _hasText && !widget.isStreaming
                    ? null
                    : AppColors.muted,
              ),
              child: widget.isStreaming
                  ? const Center(
                      child: SizedBox(
                        width: 16,
                        height: 16,
                        child: CircularProgressIndicator(
                          color: AppColors.mutedForeground,
                          strokeWidth: 2,
                        ),
                      ),
                    )
                  : Icon(
                      Icons.send_rounded,
                      size: 18,
                      color: _hasText
                          ? Colors.white
                          : AppColors.mutedForeground,
                    ),
            ),
          ),
        ],
      ),
    );
  }
}

// ── Lock action buttons ───────────────────────────────────────────────────────

class _LockActionButtons extends StatelessWidget {
  final LockSuggestion suggestion;
  final Function(int durationMinutes) onTap;
  final VoidCallback onDismiss;

  const _LockActionButtons({
    required this.suggestion,
    required this.onTap,
    required this.onDismiss,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(left: 38, top: 10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Ask message
          if (suggestion.askMessage.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Text(
                suggestion.askMessage,
                style: GoogleFonts.dmSans(
                  fontSize: 13,
                  color: AppColors.mutedForeground,
                  fontStyle: FontStyle.italic,
                ),
              ),
            ),
          // Action buttons row
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              _LockBtn(
                label: "Lock ${suggestion.suggestedDurationMinutes} min",
                isPrimary: true,
                onTap: () => onTap(suggestion.suggestedDurationMinutes),
              ),
              _LockBtn(
                label: "Lock 1 hour",
                isPrimary: false,
                onTap: () => onTap(60),
              ),
              _LockBtn(
                label: "Not now",
                isPrimary: false,
                isDestructive: false,
                isDismiss: true,
                onTap: onDismiss,
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _LockBtn extends StatelessWidget {
  final String label;
  final bool isPrimary;
  final bool isDestructive;
  final bool isDismiss;
  final VoidCallback onTap;

  const _LockBtn({
    required this.label,
    required this.isPrimary,
    this.isDestructive = false,
    this.isDismiss = false,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 9),
        decoration: BoxDecoration(
          gradient: isPrimary
              ? const LinearGradient(
                  colors: [Color(0xFF1F2860), Color(0xFF3A3590)],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                )
              : null,
          color: isPrimary ? null : AppColors.card,
          borderRadius: BorderRadius.circular(20),
          border: isPrimary
              ? null
              : Border.all(color: AppColors.border),
        ),
        child: Text(
          label,
          style: GoogleFonts.dmSans(
            fontSize: 12,
            fontWeight: FontWeight.w600,
            color: isPrimary
                ? Colors.white
                : isDismiss
                    ? AppColors.mutedForeground
                    : AppColors.foreground,
          ),
        ),
      ),
    );
  }
}
