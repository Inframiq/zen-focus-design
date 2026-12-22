> **Outdated:** parts of this document describe the old web app, which has been removed. See [README.md](README.md) for the current setup.

# Zen Focus — App Documentation

> Version: 1.0 (Dev)
> Stack: React 18 + TypeScript · FastAPI · Supabase · Anthropic Claude
> Last updated: March 2026

---

## Table of Contents

1. [Product Overview](#1-product-overview)
2. [Architecture](#2-architecture)
3. [Authentication & User Flow](#3-authentication--user-flow)
4. [Onboarding](#4-onboarding)
5. [Home Dashboard](#5-home-dashboard)
6. [Attention Ladder System](#6-attention-ladder-system)
7. [Focus Sessions](#7-focus-sessions)
8. [Focus Lock](#8-focus-lock)
9. [Screen Guard & Nudge System](#9-screen-guard--nudge-system)
10. [Discipline Mode](#10-discipline-mode)
11. [AI Monk Coach](#11-ai-monk-coach)
12. [Habit Tracker](#12-habit-tracker)
13. [Progress & Analytics](#13-progress--analytics)
14. [Daily Reflection](#14-daily-reflection)
15. [Profile & Settings](#15-profile--settings)
16. [Backend API Reference](#16-backend-api-reference)
17. [Database Schema](#17-database-schema)
18. [Scoring & Attention Score](#18-scoring--attention-score)
19. [Environment Variables](#19-environment-variables)
20. [Running Locally](#20-running-locally)

---

## 1. Product Overview

Zen Focus is a mobile-first productivity app that helps users build deep focus through gamified habit formation, AI coaching, and escalating social media interventions. The core philosophy is grounded in science (Phillippa Lally's 66-day habit formation research) and delivered through a calm, monk-like persona.

**Key capabilities:**
- **Attention Ladder** — 5 daily focus tasks that grow in duration compound-daily toward the user's goal
- **Focus Sessions** — timed sessions saved to backend, contributing to daily score
- **Focus Lock** — voluntary app blocker with an AI-gated early-unlock mechanism
- **Screen Guard** — escalating notification nudges while using social media
- **AI Monk Coach** — 1-on-1 streaming chat with a grounded, practical AI coach
- **Discipline Mode** — user controls intervention intensity (Gentle / Balanced / Strict)
- **Attention Score** — 0–100 daily score based on focus, habits, and distractions

---

## 2. Architecture

```
┌─────────────────────────────────────────┐
│              React Frontend             │
│  Vite · TypeScript · Tailwind · Framer  │
│  shadcn/ui · React Router v6            │
└──────────────────┬──────────────────────┘
                   │ HTTP / SSE
┌──────────────────▼──────────────────────┐
│           FastAPI Backend               │
│  Python 3.11 · Uvicorn · httpx          │
│  Anthropic Claude Haiku/Sonnet          │
└──────────────────┬──────────────────────┘
                   │ REST / Auth
┌──────────────────▼──────────────────────┐
│              Supabase                   │
│  PostgreSQL · Auth · Row-Level Security │
└─────────────────────────────────────────┘
```

### Frontend structure

```
src/
├── pages/          # Route-level components
├── components/     # Feature & UI components
├── hooks/          # Shared React hooks
├── lib/            # Contexts, Supabase client, utilities
└── App.tsx         # Route definitions, context providers
```

### Context provider tree

```
AuthProvider
  └── DisciplineProvider          ← discipline mode + change limit
        └── ScreenTimeProvider    ← screen guard + nudge scheduling
              └── Routes / Pages
```

---

## 3. Authentication & User Flow

### Sign Up
1. User visits `/auth`, switches to "Sign Up" tab
2. Enters name, email, password
3. Supabase `auth.signUp()` creates auth record
4. Frontend navigates to `/onboarding`

### Sign In
1. User enters email + password
2. Supabase `auth.signInWithPassword()` returns session with JWT
3. Frontend navigates to `/` (home)
4. Home checks `onboarding_complete` — redirects back to `/onboarding` if false

### Token usage
- Every API call sends `Authorization: Bearer <access_token>`
- Backend validates token against `SUPABASE_URL/auth/v1/user`
- On first `GET /users/me`, backend auto-creates the user row + seeds habits + subscription

### Forgot password
- "Forgot password?" link on sign-in form
- Sends reset email via Supabase with redirect to `/reset-password`

---

## 4. Onboarding

4-step slide flow, progress indicator at top.

| Step | Field | Options / Format |
|------|-------|-----------------|
| 1 | Age | 13–99 (number input) |
| 1 | Gender | Male / Female / Other / Prefer not to say |
| 2 | Occupation | Free text |
| 3 | Work start time | HH:MM |
| 3 | Work end time | HH:MM |
| 4 | Daily focus goal | 1–6 hours (slider) |

On final step, calls `PUT /users/me` with `onboarding_complete: true`.

**Side effects at first login (`GET /users/me`):**
- Creates 4 default habits: Reading, Exercise, Meditation, Journaling
- Creates notification preferences (morning: on, evening: on, focus: off)
- Creates free subscription record

---

## 5. Home Dashboard

**Route:** `/`
**File:** `src/pages/Index.tsx`

Assembled from these components (top to bottom):

| Component | Purpose |
|-----------|---------|
| `GreetingHeader` | Time-based greeting + user name |
| `FocusLockBanner` | Shown only when lock is active — countdown + "Unlock" |
| `ProgressIndicators` | Attention score, streak, level, habits done |
| `FocusMissionCard` | Today's active ladder task with "Begin Session" |
| `AttentionLadder` | All 5 tasks: done / active / locked states |
| `MonkThought` | AI-generated daily wisdom (refreshes daily) |
| `SocialMediaGuard` | Screen guard start/stop card |
| `DisciplineTracker` | Current mode + streak display |
| `QuickFocusFAB` | Floating button: quick focus (10/25/45 min) + "Lock Apps" |

Stats are fetched from `GET /users/stats` on mount and on every navigation back to home (via `location.key`).

---

## 6. Attention Ladder System

### Concept
5 focus tasks per day, ordered by difficulty. Based on Phillippa Lally's habit formation research (avg 66 days to build a habit). Duration grows compound-daily so the user naturally reaches their focus goal without feeling overwhelmed.

### Daily task generation (`compute_ladder`)

```python
TARGET_DAYS = 66
goal_secs = max(1800, daily_focus_goal_hours × 3600)
seeds = [30, 60, 120, 180, 300]          # starting durations (sec)
weights = [0.04, 0.08, 0.17, 0.25, 0.46] # share of goal_secs each task aims for

# For each task:
target = max(seed, goal_secs × weight)
growth = (target / seed) ^ (streak_days / 66)
duration = seed × growth   # capped at target
```

Durations are rounded to sensible increments (<60s → nearest 10s, <300s → nearest 15s, else nearest 30s).

### Task labels (auto-formatted)
1. `30 sec breathing warmup`
2. `1 min light focus`
3. `2 min reading`
4. `3 min sustained focus`
5. `5 min deep focus`

### Streak definition
A streak day requires **≥ 5 completed focus sessions** (all 5 ladder tasks done). Partial completion does not count.

### Level thresholds (total sessions all-time)

| Level | Sessions required |
|-------|-----------------|
| 1 | 0 |
| 2 | 1 |
| 3 | 3 |
| 4 | 10 |
| 5 | 25 |

### UI states
- **Done** (✓ green) — task index < `tasks_done_today`
- **Active** (indigo gradient) — task index == `tasks_done_today`
- **Locked** (🔒 grey) — task index > `tasks_done_today`

`FocusMissionCard` always shows the active task (index = `tasks_done_today`) and navigates to `/focus` with `{ duration, title }` in router state.

---

## 7. Focus Sessions

**Route:** `/focus`
**File:** `src/pages/FocusSession.tsx`

### Timer features
- Receives `duration` (seconds) and `title` via `location.state`
- Default: 25 minutes if no state passed
- Circular SVG progress ring
- Pause / Resume / Finish Early / +5 min extend
- Ambient breathing animation (radial gradient, 6s loop)

### Session save
On timer completion or manual finish, calls `POST /focus/sessions`:
```json
{
  "planned_duration": 1500,
  "actual_duration": 1380,
  "distraction_count": 0
}
```

Backend then:
1. Inserts focus_session row
2. Queries all today's sessions for score calculation
3. Calculates attention score
4. Upserts into `attention_scores` (one row per user per day, merge-duplicates)

After returning to home, `location.key` change triggers stats refetch.

---

## 8. Focus Lock

**Route:** `/lock`
**Files:** `src/pages/FocusLock.tsx`, `src/components/FocusLockBanner.tsx`, `src/components/UnlockGate.tsx`, `src/hooks/use-focus-lock.ts`

### Creating a lock
1. User opens `/lock` (via FAB "Lock Apps" shortcut)
2. Selects 1+ apps from grid (Instagram, YouTube, Twitter, TikTok, Reddit, Facebook, Snapchat, LinkedIn)
3. Selects duration: 30 min / 1 hr / 2 hr / 4 hr / 8 hr
4. Taps "Lock for X" → `POST /focus/lock`
5. Redirected to home, banner appears

### Active lock banner
Shown on home page when `GET /focus/lock/active` returns a lock:
- Warm amber-brown gradient
- Countdown timer (live, updates every second)
- Locked app chips with emoji icons
- "Unlock" button

The banner polls every 30 seconds. Lock auto-expires when `ends_at` passes.

### Early unlock gate (`UnlockGate`)
Full-screen overlay triggered by "Unlock" button:

```
Step 1: Monk intro message
        "You locked Instagram with intention. What is drawing you back?"

Step 2: User taps "Tell the monk" → textarea appears

Step 3: User types reason → sends to POST /focus/lock/validate-unlock

Step 4a (Approved): Green "Unlock Now" button → DELETE /focus/lock/active
Step 4b (Declined): Monk response + "Share a different reason" button
```

### AI unlock validation logic

**Approve if:** genuine emergency, urgent work/study need, family or health situation, legitimate learning purpose, clear self-awareness.

**Decline if:** boredom, habit, FOMO, "just checking", vague curiosity, no real reason.

Response format from Claude:
```json
{"approved": true, "message": "Warm 1-2 sentence response"}
```

---

## 9. Screen Guard & Nudge System

**Files:** `src/lib/screen-time-context.tsx`, `src/components/SocialMediaGuard.tsx`, `src/components/NudgeBanner.tsx`

### Purpose
Helps users notice autopilot scrolling with escalating nudges while using social media apps.

### How it works

**Start tracking:**
1. User expands Screen Guard card on home page
2. Picks app (Instagram, YouTube, etc.) and initial nudge interval (15 / 20 / 25 / 30 min)
3. Taps "Start guarding Instagram"
4. Timer starts, session saved to `localStorage`

**Escalation schedule** (built from initial interval + discipline mode):

| Discipline | Decay | Floor | Example (20 min start) |
|-----------|-------|-------|----------------------|
| Gentle | 70% | 3 min | 20 → 14 → 10 → 7 → 5 → 3 → 3 → 3… |
| Balanced | 62% | 2 min | 20 → 12 → 7 → 4 → 2 → 2 → 2… |
| Strict | 50% | 1 min | 20 → 10 → 5 → 2 → 1 → 1 → 1… |

After the floor is reached, nudges repeat at floor interval indefinitely.

**When a nudge fires:**
1. Calls `GET /ai/nudge?app=Instagram&minutes=22&count=2`
2. Claude Haiku generates message based on urgency level
3. Shows **Web Notification** (if browser permission granted — works with tab in background)
4. Shows **in-app banner** sliding from top of screen

**Nudge urgency levels:**

| Count | Tone | Instruction |
|-------|------|-------------|
| 1 | Gentle | Soft, curious observation, no judgment |
| 2 | Direct | Names autopilot scrolling, still warm |
| 3 | Firm | Ask if this time is well-spent |
| 4+ | Urgent | Short, powerful, cuts through |

**Lock suggestion appears from nudge #2:**
- "Lock Instagram" button appears in banner
- Tapping opens inline duration picker (30 min / 1 hr / 2 hr / 4 hr)
- Selecting a duration calls `POST /focus/lock` and stops tracking

**Session persistence:**
- Start time, app name, nudge count stored in `localStorage` under key `zen_screen_guard`
- Survives page navigation and refresh
- Max session: 6 hours (auto-clears after)

---

## 10. Discipline Mode

**Files:** `src/lib/discipline-context.tsx`, `src/pages/Profile.tsx`

Controls how aggressively the Screen Guard escalates nudges.

| Mode | Decay | Floor | Color |
|------|-------|-------|-------|
| Gentle | 70% | 3 min | Green |
| Balanced (default) | 62% | 2 min | Indigo |
| Strict | 50% | 1 min | Amber/Red |

### Change limit
- Maximum **2 mode changes per day**
- Tracked in `localStorage` (`zen_discipline` key with `{ mode, date, changes }`)
- Date compared to today's date — resets automatically at midnight
- Profile page shows remaining changes ("2 changes left today" / "Locked until tomorrow")
- Attempting a 3rd change shows a toast error

### Integration
- `DisciplineProvider` wraps the entire app
- `ScreenTimeProvider` reads `disciplineMode` via `useDiscipline()` to compute nudge intervals
- `SocialMediaGuard` shows active mode badge and live interval preview
- `Profile.tsx` renders mode selector with active/disabled states

---

## 11. AI Monk Coach

**Route:** `/coach`
**File:** `src/pages/AiMonkCoach.tsx`

### Character
The monk speaks from quiet, lived experience. Not mystical — grounded and practical. Each response does exactly one thing: asks a direct question, suggests a small experiment, or points out a pattern.

**Never:** lists, frameworks, affirmations, filler phrases ("I understand", "great question").

### Technical flow

```
User types message
  → POST /ai/chat  (with full conversation history)
  → SSE stream: {chunk: string, done: false}  × N
  → SSE stream: {chunk: "", done: true}
  → Frontend reassembles chunks with 16ms typewriter animation
```

### Conversation persistence
- Stored in `localStorage` under key `monk_chat_history`
- Loaded on mount, saved whenever streaming completes
- Last 10 message pairs sent with each request (memory window)
- Clear button (trash icon) resets state + removes localStorage entry

### Suggested starter prompts
Shown on first open (no conversation):
- "Help me focus better"
- "Why do I keep getting distracted?"
- "I struggle with procrastination"

---

## 12. Habit Tracker

**Route:** `/habits`
**File:** `src/pages/HabitTracker.tsx`

4 default habits (seeded at first login):

| Habit | Icon | Description |
|-------|------|-------------|
| Reading | 📚 | Read for 20+ minutes |
| Exercise | 💪 | Physical movement |
| Meditation | 🧠 | Mindfulness practice |
| Journaling | ✍️ | Reflect on the day |

- Tap to toggle completion
- Shows praise card when all 4 are done
- Habit completion count flows into attention score calculation (up to 30 pts)

> **Note:** Currently tracked in local state only — not yet synced to backend `habit_logs` table.

---

## 13. Progress & Analytics

**Route:** `/progress`
**File:** `src/pages/Progress.tsx`

Data source: `GET /users/progress`

### Charts
- **Daily** — last 30 days of attention scores (0–100), gaps filled with 0
- **Weekly** — last 12 weeks, averaged attention score per week
- Toggle between daily and weekly views

### Stats cards
- Focus time this week (minutes)
- Current streak (days)
- Current level (1–5)

### Attention Ladder section
Shows the 5 levels with progression state (unlocked / active / locked).

---

## 14. Daily Reflection

**Route:** `/reflection`
**File:** `src/pages/DailyReflection.tsx`

Evening check-in — "What distracted you most today?"

| Option | Icon |
|--------|------|
| Boredom | 😴 |
| Stress | 😰 |
| Habit | 🔄 |
| Social Media | 📱 |

Selecting an option shows a gratitude/awareness response. User can reflect again. No bottom nav shown on this page.

> **Note:** Response is not yet POSTed to backend — reflection data not persisted.

---

## 15. Profile & Settings

**Route:** `/profile`
**File:** `src/pages/Profile.tsx`

| Section | Contents |
|---------|---------|
| User card | Avatar initials, display name, email → taps to AccountDetails |
| Subscription | Free / Pro plan, AI message usage (X of 3 today) |
| Discipline Mode | Gentle / Balanced / Strict selector, 2/day change limit |
| Notifications | Morning reminder, evening reminder, focus alerts toggles |
| Privacy | Data collection note |
| Sign out | Clears session, redirects to `/auth` |

**Account Details** (`/account`): Edit display name, saved via `PUT /users/me`.

---

## 16. Backend API Reference

Base URL: `http://localhost:8000` (dev)
All endpoints require: `Authorization: Bearer <supabase_jwt>`

---

### AI Endpoints

#### `POST /ai/chat`
Stream an AI Monk coaching response.

**Request:**
```json
{
  "message": "Why do I keep procrastinating?",
  "history": [
    {"role": "user", "text": "..."},
    {"role": "ai", "text": "..."}
  ]
}
```

**Response:** `text/event-stream`
```
data: {"chunk": "Notice ", "done": false}
data: {"chunk": "when you ", "done": false}
data: {"chunk": "", "done": true}
```

---

#### `GET /ai/nudge`
Generate a contextual screen-time nudge message.

**Query params:** `app`, `minutes`, `count`

**Response:**
```json
{
  "message": "You've been scrolling for 22 minutes. Is this intentional?",
  "suggest_lock": true,
  "nudge_count": 2
}
```

---

#### `GET /ai/thought`
Generate a fresh daily discipline thought.

**Response:**
```json
{
  "quote": "Every minute of real focus compounds into hours of mastery.",
  "author": "AI Monk",
  "read": "15 sec",
  "ai": true
}
```

---

### Focus Sessions

#### `POST /focus/sessions`
Save a completed focus session and recalculate today's attention score.

**Request:**
```json
{
  "planned_duration": 1500,
  "actual_duration": 1380,
  "distraction_count": 0
}
```

**Response:**
```json
{"status": "saved", "score": 74, "focus_minutes": 23}
```

---

### Focus Lock

#### `POST /focus/lock`
Create a new focus lock.

**Request:**
```json
{"apps": ["instagram", "youtube"], "duration_minutes": 60}
```

**Response:**
```json
{
  "id": "dev-lock-id",
  "locked_apps": ["instagram", "youtube"],
  "duration_minutes": 60,
  "started_at": "2026-03-14T10:00:00",
  "ends_at": "2026-03-14T11:00:00",
  "is_active": true,
  "time_remaining_seconds": 3600,
  "unlocked_early": false,
  "unlock_reason": null
}
```

#### `GET /focus/lock/active`
Get the currently active lock (null if none / expired).

#### `DELETE /focus/lock/active`
Unlock early.

**Request:** `{"reason": "Needed to check a work message"}`

#### `POST /focus/lock/validate-unlock`
AI validation of early unlock reason.

**Request:**
```json
{
  "reason": "I'm bored and just want to check",
  "locked_apps": ["instagram"],
  "minutes_elapsed": 12,
  "duration_minutes": 60
}
```

**Response:**
```json
{
  "approved": false,
  "message": "You set this lock knowing distraction would come. Sit with it for a little longer — this discomfort is exactly where the growth is."
}
```

---

### User

#### `GET /users/me`
Get (or create) current user profile.

#### `PUT /users/me`
Update profile. Allowed fields: `display_name`, `age`, `gender`, `occupation`, `work_start_time`, `work_end_time`, `daily_focus_goal`, `onboarding_complete`.

#### `DELETE /users/me`
Delete account and all associated data.

#### `GET /users/stats`
Home page stats.

**Response:**
```json
{
  "attention_score": 68,
  "score_delta": 5,
  "streak": 3,
  "focus_sessions_today": 2,
  "daily_focus_goal": 2,
  "habits_done_today": 3,
  "total_habits": 4,
  "current_level": 2,
  "ladder_tasks": [
    {"level": 1, "duration": 30, "label": "30 sec breathing warmup"},
    {"level": 2, "duration": 60, "label": "1 min light focus"},
    {"level": 3, "duration": 120, "label": "2 min reading"},
    {"level": 4, "duration": 180, "label": "3 min sustained focus"},
    {"level": 5, "duration": 300, "label": "5 min deep focus"}
  ],
  "tasks_done_today": 2,
  "ladder_complete_today": false
}
```

#### `GET /users/progress`
Progress page data (last 30 days daily + last 12 weeks weekly).

---

### Misc

#### `POST /usage/report`
Report mobile app screen time for AI intervention decision.

**Request:**
```json
{
  "platform": "android",
  "window_minutes": 5,
  "discipline_mode": "balanced",
  "apps": [
    {"package_name": "com.instagram.android", "app_label": "Instagram", "foreground_minutes": 12.5, "is_social": true}
  ]
}
```

**Response:**
```json
{
  "report_id": "dev-test-id",
  "intervention": {
    "should_intervene": true,
    "urgency": "medium",
    "notification_title": "...",
    "notification_body": "...",
    "coach_preload_message": "...",
    "lock_suggestion": {
      "ask": true,
      "suggested_duration_minutes": 30,
      "apps": ["com.instagram.android"],
      "ask_message": "..."
    }
  }
}
```

#### `GET /health`
`{"status": "ok", "model": "claude-sonnet-4-5"}`

---

## 17. Database Schema

### `users`
| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | Matches Supabase Auth UID |
| email | text unique | |
| display_name | text | |
| age | int | |
| gender | text | |
| occupation | text | |
| work_start_time | text | HH:MM |
| work_end_time | text | HH:MM |
| daily_focus_goal | numeric | Hours (e.g. 2.0) |
| timezone | text | |
| discipline_mode | text | gentle/balanced/strict |
| onboarding_complete | boolean | false until step 4 |
| fcm_token | text nullable | Firebase Cloud Messaging |
| created_at | timestamptz | |
| updated_at | timestamptz | |

### `focus_sessions`
| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| user_id | UUID FK → users | Cascade delete |
| planned_duration | int | Seconds |
| actual_duration | int | Seconds |
| distraction_count | int | |
| status | text | "in_progress" / "completed" |
| started_at | timestamptz | |
| created_at | timestamptz | |

### `habits`
| Column | Type |
|--------|------|
| id | UUID PK |
| user_id | UUID FK → users (cascade) |
| name | text |
| description | text |
| icon | text |
| is_active | boolean |
| created_at / updated_at | timestamptz |

### `habit_logs`
| Column | Type |
|--------|------|
| id | UUID PK |
| user_id | UUID FK → users (cascade) |
| habit_id | UUID FK → habits |
| completed_at | timestamptz |
| created_at | timestamptz |

### `attention_scores`
| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| user_id | UUID FK → users (cascade) | |
| calculation_date | date | Unique per user per day |
| total_score | numeric | 0–100 |
| focus_component | numeric | Max 60 |
| habit_component | numeric | Max 30 |
| distraction_component | numeric | Max 20 (penalty) |
| focus_minutes | int | |
| habits_completed | int | |
| habits_total | int | |
| distraction_count | int | |
| calculated_at | timestamptz | |

Unique constraint: `(user_id, calculation_date)` — upserted with `resolution=merge-duplicates`.

### `focus_locks`
| Column | Type |
|--------|------|
| id | UUID PK |
| user_id | UUID FK → users (cascade) |
| locked_apps | text (JSON array) |
| duration_minutes | int |
| started_at | timestamptz |
| ends_at | timestamptz |
| unlocked_early | boolean |
| unlock_reason | text nullable |
| created_at | timestamptz |

### `subscriptions`
| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| user_id | UUID FK → users (cascade) | |
| plan_type | text | "free" / "pro" |
| status | text | "active" / "canceled" |

### `notification_preferences`
| Column | Type |
|--------|------|
| user_id | UUID FK (cascade) |
| morning_nudge | boolean |
| evening_nudge | boolean |
| focus_alerts | boolean |

### `daily_reflections`
| Column | Type |
|--------|------|
| id | UUID PK |
| user_id | UUID FK (cascade) |
| distraction_type | text |
| reflection_date | date |

---

## 18. Scoring & Attention Score

Calculated on every `POST /focus/sessions`:

```
focus_pts     = min(focus_minutes_today × 2, 60)   → max 60 pts
habit_pts     = (habits_done_today / total_habits) × 30  → max 30 pts (0 if no habits)
distract_pen  = min(distraction_count_today × 3, 20)  → max -20 pts

attention_score = max(0, min(100, round(focus_pts + habit_pts - distract_pen)))
```

`score_delta` = today's score − yesterday's score (shown as ↑ or ↓ on home).

---

## 19. Environment Variables

### Frontend (`frontend/.env` or `.env.local`)
```bash
VITE_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJ...
VITE_API_URL=http://localhost:8000
```

### Backend (`backend/.env`)
```bash
SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJ...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJ...
SUPABASE_JWT_SECRET=your-jwt-secret
ANTHROPIC_API_KEY=sk-ant-...
AI_PROVIDER=anthropic
CORS_ORIGINS=["http://localhost:8080","http://localhost:3000"]
DATABASE_URL=postgresql+asyncpg://postgres:PASSWORD@db.xxxx.supabase.co:5432/postgres
```

---

## 20. Running Locally

### Prerequisites
- Node.js 18+ / Bun
- Python 3.11+
- Supabase project (with tables created via `backend/supabase_schema.sql`, then `backend/rls_policies.sql`)
- Anthropic API key

### Backend
```bash
cd backend
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # fill in keys
uvicorn main:app --port 8000 --reload   # needs Redis running
# Runs on http://localhost:8000
```

### Frontend
```bash
# From project root
cp .env.example .env.local  # fill in Supabase keys + VITE_API_URL
npm install                  # or: bun install
npm run dev                  # or: bun run dev
# Runs on http://localhost:8080
```

### Available npm scripts
```bash
npm run dev      # Dev server (HMR)
npm run build    # Production build → dist/
npm run preview  # Preview production build
npm run lint     # ESLint
npm run test     # Vitest unit tests
npm run test:watch  # Watch mode
```

### First-time setup
1. Create a Supabase project
2. In the Supabase SQL Editor, run `backend/supabase_schema.sql` (tables), then `backend/rls_policies.sql` (access rules)
3. Copy your Supabase URL, anon key, service role key, and JWT secret into both `.env` files
4. Add your Anthropic API key to `backend/.env`
5. Start both servers
6. Sign up → complete onboarding → app is live

---

## Pending / Not Yet Implemented

| Feature | Status | Notes |
|---------|--------|-------|
| Billing / RevenueCat | Not wired | Subscription endpoints exist, UI shows mock data |
| Habit sync to backend | Partial | `habit_logs` table exists, UI uses local state only |
| Daily reflection POST | Not wired | UI collects data, doesn't save to backend |
| Push notifications (FCM) | Skeleton only | `fcm_token` column exists, no send logic |
| Production deployment | Not done | Backend → Railway/Render, Frontend → Vercel/Netlify |
| RLS policies | Need to run | `backend/rls_policies.sql` must be run in Supabase |
| Credential rotation | Recommended | Rotate Supabase keys + Anthropic key before launch |
