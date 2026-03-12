# AI Monk — Project History

Full record of everything built in this project, in chronological order.

---

## Session 1 — Backend Architecture

### What was designed
Planned the complete production backend for the AI Monk Flutter app. The React + TypeScript repo existed as a design prototype with hardcoded data and no API calls.

### What was built
**67 backend files** from scratch inside `backend/`.

#### Infrastructure
- `main.py` — FastAPI app with CORS, rate limiting (slowapi), request logging, global error handler
- `Dockerfile` + `docker-compose.yml` — 4 services: api, worker, beat, postgres, redis
- `.env.example` — all environment variables documented
- `requirements.txt` — pinned dependencies

#### Database (PostgreSQL DDL)
`alembic/versions/0001_initial_schema.py` — 9 tables:
- `users` — email, hashed_password, discipline_mode (gentle/balanced/strict), fcm_token
- `focus_sessions` — planned/actual duration, distraction_count, status, partial index on active sessions
- `habits` + `habit_logs` — soft delete, date-unique log constraint
- `attention_scores` — one row per user per day, upserted
- `ai_conversations` + `ai_messages` — conversation history
- `reflections` — one per user per day
- `refresh_tokens` — stored as SHA-256 hash, revoked flag
- `notification_preferences` — morning/evening times, streak alerts

All tables use `gen_random_uuid()` PKs, `updated_at` triggers, and proper FK cascade deletes.

#### API Endpoints (30+)
| Router | Endpoints |
|---|---|
| `/auth` | signup, login, refresh, logout |
| `/users` | GET/PUT me |
| `/focus` | start, end, distraction, active, history |
| `/habits` | CRUD + complete/uncomplete + today |
| `/progress` | summary, attention-history, streak, ladder |
| `/ai` | chat (SSE streaming), conversations CRUD |
| `/reflections` | create, list, get by date |
| `/notifications` | FCM token, preferences |

#### AI Agents
- `base_agent.py` — abstract base supporting both OpenAI (`gpt-4o`) and Anthropic (`claude-sonnet-4-5`) via `AI_PROVIDER` env var
- `behavior_analysis_agent.py` — analyzes 7-day stats, returns structured JSON, temperature 0.2, cached in Redis 1h
- `coaching_agent.py` — AI Monk persona, streaming + non-streaming, temperature 0.75
- `reflection_agent.py` — identifies distraction patterns from reflection history, temperature 0.6
- `planning_agent.py` — generates structured daily plan JSON, temperature 0.4

#### Attention Score Algorithm (`app/utils/scoring.py`)
```
focus_component    = min(focus_minutes / 120 * 40, 40)   # max 40 pts
habit_component    = (habits_completed / habits_total) * 40  # max 40 pts
distraction_component = max(20 - distraction_count * penalty, 0)  # max 20 pts
# penalty: gentle=1, balanced=2, strict=3
```
Plus: `calculate_weekly_rolling_average()`, `calculate_streak()`, `get_ladder_levels()`

#### Celery Workers
- `recalculate_daily_score` — triggered on session end / habit completion
- `nightly_score_recalculation` — 00:05 UTC cron
- `send_morning_notifications` — 07:00 UTC FCM blast
- `send_evening_notifications` — 20:00 UTC FCM blast

#### Tests
`tests/` — 5 test files: auth, focus, habits, scoring (20 unit tests), agents

---

## Session 2 — Agent Testing & Dev Server

### Fixed: CORS_ORIGINS config
Pydantic-settings v2 requires JSON format for list fields. Added `field_validator` to parse comma-separated strings. Updated `.env` to use `["url1","url2"]` format.

### Fixed: Anthropic model ID
`claude-3-5-sonnet-20241022` returned 404. Updated to `claude-sonnet-4-5` in `base_agent.py`.

### Built: dev_server.py
Minimal FastAPI server (no DB, no Redis, no auth) for rapid frontend testing:
- `POST /ai/chat` — full SSE streaming via CoachingAgent
- `GET /health`
- Runs on port 8001

### Tested: All 3 AI agents live against real Anthropic API
Results confirmed working:
- BehaviorAnalysisAgent → structured JSON with focus trends
- CoachingAgent → streaming monk-voice responses
- ReflectionAgent → 3-4 sentence pattern insights

---

## Session 3 — Frontend Polish (React prototype)

### AI Monk Chat Page (`src/pages/AiMonkCoach.tsx`)

**Problem 1: Artificial responses**
Rewrote CoachingAgent system prompt completely. Old prompt was formatting rules ("3 sentences max, no emojis"). New prompt defines character:
- Who the monk IS, not how to format
- Answers questions with quieter questions
- Uses nature metaphors organically
- Varies length naturally
- Temperature raised from 0.75 → 0.9, max_tokens 512 → 300

**Problem 2: Chunky streaming**
Network delivers multiple tokens per `reader.read()` call causing text to appear in bursts. Fixed with typewriter queue:
- SSE chunks pushed into `charQueue` array character by character
- `setInterval` at 18ms/char drains the queue smoothly
- Stream ends → wait for queue to drain → `flushQueue()`

**Problem 3: Input hidden behind bottom nav**
`pb-8` (32px) insufficient. Changed to `pb-24` (96px) to clear the 64px bottom nav.

**Problem 4: Dark header too large**
Redesigned from full-banner (stacked layout, ~220px) to compact horizontal strip (~70px):
- Small 40px orb with 2 pulsing rings on left
- Title + status dot on right
- Same atmospheric gradient, fits naturally

### Home Screen Components

Complete redesign of all 6 home components:

**GreetingHeader** — Larger serif name (2.6rem), time-contextual taglines ("Your mind is clearest now.")

**ProgressIndicators** — Score made hero: 96px gold ring when ≥70, large `text-5xl` number, "+5 from yesterday" trend, 7 animated spring dots for streak

**FocusMissionCard** — Replaced flat navy with 3-stop warm gradient + amber radial glow. Frosted glass button.

**AttentionLadder** — Added 5-segment progress strip. Lock/check icons. Gradient card for active level. "Active" label.

**MonkThought** — Replaced plain beige card with dark atmospheric gradient card (matching mission card family), large faint gold quote mark, amber + indigo dual glow.

**DisciplineTracker** — Replaced icon blobs with animated progress bars. Gold for completed habits.

---

## Session 4 — Making Things Operational

### Focus Mission Card → Focus Session
Wired "Begin Session" button with `useNavigate`:
```tsx
navigate("/focus", { state: { duration: 30, title: "Read today's Monk Reflection" } })
```

Updated `FocusSession.tsx` to:
- Read `location.state` for duration + title
- Display mission title above timer ring
- Show "Back to Home" + "Start Again" on completion
- Hide "+5m" for short missions (< 5 minutes)
- Added "Back" button top-left

---

## Session 5 — Screen Time Intervention Feature (USP)

### Architecture decision
- **Android**: `UsageStatsManager` — reads which apps are open, how long, intervenes in real-time
- **iOS**: Cannot read screen time (Apple restriction). Uses scheduled local notifications at high-risk hours (9pm–midnight) instead
- **One Flutter codebase** — platform-conditional logic, not separate codebases

### Flutter files built (`flutter_app/`)

**Android native (`UsageStatsPlugin.kt`)**
- Kotlin platform channel `com.aimonk.app/usage_stats`
- Methods: `hasPermission`, `requestPermission`, `getUsageDelta(windowMinutes)`
- Hardcoded `SOCIAL_PACKAGES` set (12 apps: Instagram, TikTok, YouTube, etc.)
- Filters apps with < 10s foreground time
- Returns `List<Map>` serializable to Dart

**Flutter Dart**
- `usage_channel.dart` — MethodChannel wrapper, returns null on iOS
- `usage_models.dart` — `AppUsageDelta`, `InterventionDecision` data classes
- `usage_reporter.dart` — WorkManager (15-min background) + Timer (5-min foreground)
- `intervention_handler.dart` — fires local notification on intervention decision
- `local_notification_service.dart` — Android high-priority channel + iOS scheduled reminders

**iOS (`BackgroundFetchHandler.swift`)**
- `BGAppRefreshTask` registration
- Sends heartbeat to backend (no usage data)
- Calls `scheduleNext()` every execution

### Backend additions

**New tables (migration `0002`)**
- `screen_time_reports` — per 5-min poll: platform, total_social_minutes
- `app_usage_entries` — per app per report: package_name, foreground_minutes, is_social

**InterventionAgent (`app/agents/intervention_agent.py`)**
- Temperature 0.3 (analytical, consistent)
- Intervention thresholds by discipline_mode:
  - gentle: 12 min, urgency "gentle"
  - balanced: 8 min, gentle below 12, firm above
  - strict: 6 min, urgency always "firm"
- Returns monk-voiced notification text + coach preload message

**UsageService (`app/services/usage_service.py`)**
Key design: pre-seeds `AIConversation` with monk's opening line BEFORE the user taps the notification. Zero latency at tap time.
1. Persist report + entries
2. Check Redis cooldown (20-min, skip AI call if active)
3. Load rolling 15-min context
4. Call InterventionAgent
5. If intervening: create conversation, seed opening message, set cooldown
6. Return intervention decision with `conversation_id`

**Celery task added**
`aggregate_screen_time_to_attention_score` — hourly cron converts social screen time into `distraction_count` on `AttentionScore`, feeding it into the existing scoring pipeline.

**End-to-end flow**
```
User scrolling Instagram 9 min
→ Flutter Timer fires
→ UsageStatsPlugin reads [instagram: 9.3min]
→ POST /usage/report
→ InterventionAgent: "should_intervene: true"
→ Conversation pre-seeded: "You gave Instagram nine minutes. What were you hoping it would give back?"
→ Redis cooldown set (20 min)
→ Flutter fires local notification: "Nine minutes already."
→ User taps → AI Monk chat opens, monk message already there
```

### Tested live
`test_intervention_live.py` — 5 scenarios:
- Instagram 9 min balanced → ✅ intervene (gentle)
- Instagram 2 min → ⏭ skip
- TikTok 7 min strict → ✅ intervene (firm)
- YouTube 11 min gentle → ✅ intervene (gentle)
- iOS empty heartbeat → ⏭ skip

---

## Session 6 — Full Flutter App

### All 16 screens built

**Base**
- `lib/core/theme.dart` — `ColorScheme`, `TextTheme` (DM Serif Display + DM Sans via GoogleFonts), `CardTheme` (radius 24), `buildTheme()`
- `lib/core/router.dart` — GoRouter with `ShellRoute` for bottom nav, auth redirect, `extra` passing for focus/coach screens
- `lib/core/api_service.dart` — all API methods + `streamChat()` SSE stream
- `lib/providers/auth_provider.dart` — Riverpod login/signup/logout/loadUser
- `lib/providers/habit_provider.dart` — habits list + toggle
- `lib/widgets/bottom_nav.dart` — 5-tab, active indicator line, safe area
- `lib/widgets/monk_card.dart` — reusable dark gradient card

**Screens**
| Screen | Notable implementation |
|---|---|
| `login_screen.dart` | Gradient sign-in button, loading state, token persistence |
| `signup_screen.dart` | Same visual style, creates account + navigates home |
| `home_screen.dart` (1084 lines) | All 6 sections, `CustomPaint` circular ring, staggered animations |
| `focus_screen.dart` | 288px `CustomPaint` ring, ambient breathing animation, spring completion overlay |
| `habits_screen.dart` | Staggered entry, tap-to-toggle gradient icon, praise state |
| `progress_screen.dart` | `fl_chart` LineChart with gradient fill, 6-level ladder |
| `coach_screen.dart` (837 lines) | SSE streaming, 18ms/char typewriter, AI/user bubbles, dark orb header, intervention mode |
| `reflection_screen.dart` | 2×2 distraction grid, spring ✦ response card |
| `profile_screen.dart` | Discipline mode selector (calls API), notification toggles, sign out |

**Dependencies added to `pubspec.yaml`**
- `go_router: ^14.0.0`
- `google_fonts: ^6.2.1`
- `fl_chart: ^0.69.0`

---

## Current State

### What's running locally
- **React prototype**: `http://localhost:8081` (Vite dev server)
- **FastAPI dev server**: `http://localhost:8001` (no DB/Redis, AI + intervention endpoints live)
- **Anthropic API**: connected, `claude-sonnet-4-5`

### Repository structure
```
zen-focus-design/
├── src/                          React prototype (design reference)
├── backend/                      FastAPI production backend
│   ├── main.py
│   ├── dev_server.py             Lightweight dev server (no DB)
│   ├── alembic/                  DB migrations
│   └── app/
│       ├── core/                 config, database, redis, security, limiter
│       ├── api/                  all routers
│       ├── models/               SQLAlchemy ORM
│       ├── schemas/              Pydantic request/response
│       ├── services/             business logic
│       ├── agents/               AI agents
│       ├── utils/                scoring, cache, pagination, timezone
│       └── workers/              Celery tasks
└── flutter_app/                  Production Flutter app
    ├── lib/
    │   ├── core/                 theme, router, api_service, auth_storage
    │   ├── features/             all 9 feature screens
    │   ├── providers/            Riverpod state
    │   ├── widgets/              shared widgets
    │   └── services/             notification service
    └── android/                  Kotlin platform channel (UsageStats)
        └── ios/                  Swift background fetch handler
```

### What's needed to launch
1. **Flutter app polish** — run `flutter pub get`, test on device, fix any runtime issues
2. **Android Usage Access onboarding** — permission request UX before the feature activates
3. **Firebase setup** — add `google-services.json` (Android) and `GoogleService-Info.plist` (iOS)
4. **Production infrastructure** — RDS PostgreSQL, ElastiCache Redis, ECS/Cloud Run
5. **App store accounts** — Apple Developer ($99/yr), Google Play ($25 one-time)
6. **Privacy Policy + Terms of Service** — required by both stores, must disclose screen time data usage
7. **Apple entitlement request** — for any iOS Screen Time API access beyond scheduled notifications

---

## Key Technical Decisions

| Decision | Rationale |
|---|---|
| FastAPI over Django | Async-native, better for SSE streaming, lighter weight |
| Anthropic Claude over OpenAI | Better persona consistency, stronger at character-voice tasks |
| Local notifications over FCM for interventions | Zero latency — no FCM 1-30s delivery variance |
| Pre-seed conversation before notification fires | Monk message visible instantly on tap, no spinner |
| 20-min Redis cooldown | Prevents intervention spam without DB query |
| `flutter_background_service` + WorkManager | WorkManager alone is 15-min minimum; foreground service enables true 5-min polling |
| SHA-256 hash for refresh tokens | Raw token never stored — breach-safe |
| `discipline_mode` controls penalty multiplier | Same algorithm, different intensity — no separate code paths |
