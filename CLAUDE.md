# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Zen Monk is a **native mobile app** for iOS and Android — a focus/meditation productivity tool with gamified progression, AI coaching, app blocking, and distraction tracking. Built with React Native + Expo (file-based routing via Expo Router), with native modules in Java/Kotlin (Android) and Swift (iOS).

> **Important:** All product code lives in `mobile/`. There is no web product. Do not write or modify any web/browser-based code (no React SPA, no Vite, no browser APIs). Every feature must be implemented as native mobile code.
>
> **Exception (dev only):** The Expo web target (`npm run web`, `react-native-web`, the `web` block in `app.json`) exists solely for quick browser testing during development. It is never shipped. Small `Platform.OS === "web"` guards that keep it running are fine (e.g. `processLock` in `src/lib/supabase.ts`), but do not build web-only features or let web support change native behavior.

## Commands

```bash
cd mobile
npx expo start          # Start Expo dev server
npx expo run:android    # Build and run on Android device/emulator
npx expo run:ios        # Build and run on iOS simulator/device
npm run web             # Dev-only browser testing (not a shipped target)
npm run build:android   # EAS production build
npm run typecheck       # TypeScript
npm run lint            # ESLint
npm test                # Jest (runs in Asia/Kolkata to catch UTC-date bugs)
```

## Architecture

```
mobile/
├── app/                        # Expo Router pages (file-based routing)
│   ├── (tabs)/                 # Bottom-tab screens (Home, Focus, Coach, Habits, Progress, Profile)
│   │   ├── _layout.tsx         # Tab navigator (6 tabs)
│   │   ├── index.tsx           # Home / dashboard + distraction count
│   │   ├── focus.tsx           # Pomodoro timer: rounds, breaks, pause, extend
│   │   ├── coach.tsx           # AI Monk coach (persistent chat history)
│   │   ├── habits.tsx          # Habit tracker (CRUD, calendar sync, nudge notifications)
│   │   ├── progress.tsx        # Stats cards + 7-day habit history grid
│   │   └── profile.tsx         # Discipline mode + account link + sign out
│   ├── (auth)/
│   │   ├── login.tsx           # Sign in / sign up + forgot password link
│   │   └── forgot-password.tsx # Password reset with an emailed code (src/lib/password-reset.ts)
│   ├── _layout.tsx             # Root layout (auth guard, onboarding check, notification tap handler)
│   ├── account.tsx             # Account settings (edit name, change password, delete account)
│   ├── lock.tsx                # Focus Lock screen
│   ├── monk-gate.tsx           # Monk Gate overlay
│   ├── onboarding.tsx          # 4-step onboarding wizard (age, occupation, work hours, focus goal)
│   └── reflection.tsx          # Daily reflection
├── src/
│   ├── components/             # Shared React Native components
│   │   ├── AppStateGuard.tsx
│   │   └── TomatoDial.tsx      # The kitchen timer dial: wind to set, unwinds while running
│   ├── hooks/                  # Custom hooks (use-focus-lock, use-countdown, use-app-state)
│   └── lib/                    # Core logic
│       ├── api.ts              # Fetch wrapper (Bearer auth, EXPO_PUBLIC_API_URL)
│       ├── native-lock.ts      # Bridge to Android/iOS native modules
│       ├── auth-context.tsx    # Supabase auth (session, user, signOut)
│       ├── discipline-context.tsx
│       ├── background-tasks.ts
│       ├── notifications.ts
│       ├── focus-timer.ts      # Clock-based countdown (start, pause, extend)
│       ├── pomodoro.ts         # Rounds and breaks on top of focus-timer, and their alerts
│       ├── focus-sync.ts       # Keeps finished focus sessions until the server has them
│       ├── app-names.ts        # The lockable apps and their names (screens use useSocialApps() for the installed ones)
│       ├── storage.ts          # AsyncStorage wrapper + STORAGE_KEYS
│       └── habits-storage.ts   # Habit state, daily reset, history snapshot, nudge scheduling
├── android/app/src/main/java/com/zenfocus/
│   ├── ZenFocusAccessibilityService.java   # Detects foreground app changes; counts social media opens
│   ├── AccessibilityServiceModule.java     # RN bridge: lock control, distraction count
│   ├── AccessibilityServicePackage.java
│   ├── HomeWatcher.java                    # Sees a locked app opening from the home screen (Usage access)
│   ├── MonkGateOverlay.java                # Shows and hides the full-screen gate over a locked app
│   ├── GateColors.java                     # Each app's satin colors; red is the default
│   ├── MonkGateView.java                   # The gate's layout, text and countdown
│   └── GateSilkView.java                   # Its moving background (res/raw/gate_silk.agsl; a still before Android 13)
└── ios/ZenFocus/
    ├── FamilyControlsModule.swift          # RN bridge: FamilyControls, distraction count
    ├── FamilyControlsModule.m              # ObjC bridge header
    ├── DeviceActivityMonitorExtension.swift # Fires on lock expiry
    └── ShieldActionExtension.swift         # Counts shield hits as distraction attempts
```

## Native Modules

### Android (`AccessibilityServiceModule`)
Exposed to React Native via `NativeModules.AccessibilityServiceModule`:
- `isAccessibilityEnabled()` → service is on **and** the user agreed to it in the app; `isAccessibilityServiceOn()` → on in settings only
- `setAccessibilityConsent(agreed)` → the answer to `AccessibilityConsent.tsx`. The service ignores every event until it is yes
- `openAccessibilitySettings()` → prompt user
- `hasUsageAccess()` / `openUsageAccessSettings()` → optional, covers locked apps faster
- `setActiveLock(apps, endsAtMs)` → activate blocking
- `clearLock()` → deactivate blocking
- `getInstalledSocialApps()` → the social apps on this phone, `[{ id, icon }]`; the list is in `SocialApps.java`, the names in `src/lib/app-names.ts`
- `getDistractionCount()` → today's social media open count (auto-resets at midnight)
- `resetDistractionCount()` → reset to zero
- `setAlarmClock(notificationId, atMs)` → make a scheduled notification fire on time

### iOS (`FamilyControlsModule`)
Exposed via `NativeModules.FamilyControlsModule`:
- `requestAuthorization()` / `getAuthorizationStatus()`
- `lockApps(appIds)` / `clearLock()`
- `startMonitoring(endsAtISO)` / `stopMonitoring()`
- `getDistractionCount()` → today's shield-hit count (auto-resets at midnight)
- `resetDistractionCount()` → reset to zero

### Bridge layer (`src/lib/native-lock.ts`)
Platform-agnostic TypeScript wrappers — always use these, never call `NativeModules` directly:
`activateNativeLock`, `deactivateNativeLock`, `isAccessibilityEnabled`, `openAccessibilitySettings`, `hasUsageAccess`, `openUsageAccessSettings`, `isAccessibilityServiceOn`, `setAccessibilityConsent`, `requestFamilyControlsAuth`, `getFamilyControlsStatus`, `getDistractionCount`, `resetDistractionCount`, `ringLikeAlarmClock`, `getInstalledSocialApps`

### Android gate behavior
- `MonkGateOverlay` is a `TYPE_ACCESSIBILITY_OVERLAY` window. Only the Accessibility permission is required.
- Window events can arrive late, from the app just left. `ZenFocusAccessibilityService` ignores them for `SETTLE_MS`, except for locked apps; without this the gate disappears and the locked app opens.
- An app only reports that it opened once its own main thread is free, up to 2 s late. So while a lock is on and the home screen is in front, `HomeWatcher` asks Android every 100 ms which app is opening (needs Usage access, optional). The service also hears taps on icons, but ColorOS's home screen never reports them.
- Floating windows from packages hidden from us (screenshot tools, side panels) must not lift the gate; call screens must.
- "Leave" goes to the home screen, and the gate stays up until another screen is in front.

## Distraction Tracking

- **Android**: `ZenFocusAccessibilityService` detects every foreground app switch. Any time Instagram, YouTube, TikTok, Twitter, Reddit, Facebook, Snapchat, or LinkedIn comes to foreground, it increments a daily counter in `SharedPreferences`. No lock required — all social media opens are counted, once the user has agreed (`AccessibilityConsent.tsx`).
- **iOS**: `ShieldActionExtension` fires when the user taps the shield on a locked app. Each shield hit = 1 distraction. Requires a FocusLock to be active.
- Storage keys: `distraction_count` (int) + `distraction_date` (yyyy-MM-dd string) in `SharedPreferences` (Android) / `UserDefaults(suiteName: "group.com.zenfocus.app")` (iOS).
- The home screen reads this on mount and on every `AppState "active"` transition.

## Habits System (`src/lib/habits-storage.ts`)

- `Habit` type: `{ id, name, emoji, scheduledTime (HH:MM), nudgeBefore (10|15), duration (minutes), status, nudgeSent, answeredViaPopup, manualChangeUsed, calendarSync, calendarEventId, notificationId }`
- Status lifecycle: `pending → active → asking → done | missed` — driven by 30s interval + AppState listener in `habits.tsx`
- Daily reset: `loadHabits()` resets all statuses to `pending` on a new day
- History: `saveHabits()` snapshots up to 30 days of `{ date → { habitId → done } }` in `HABITS_HISTORY`
- Calendar sync: `expo-calendar` — creates/updates/deletes recurring daily events on the device calendar (works for both Apple Calendar and Google Calendar accounts synced to the device, no OAuth required)
- Nudge notifications: `scheduleHabitNudge()` schedules a `DAILY` trigger (`CALENDAR` doesn't exist on Android) notification `nudgeBefore` minutes before `scheduledTime`
- Storage keys: `HABITS` (`zen_habits_v1`), `HABITS_HISTORY` (`zen_habits_history_v1`)

## Focus Timer (`src/lib/pomodoro.ts`)

- 25 min focus (the dial sets 1–60), 5 min break, then a 15 min break after the last round. The user picks 1–8 rounds (4 by default)
- A break starts by itself, counted from when the round ended, even if the app was closed. The next round waits for a tap, so focus time is never counted while nobody is there
- Only finished focus rounds count: never breaks, or rounds ended early
- Sessions started from Home (`focus-signal.ts`) are `single`: no break, and the set carries on afterwards. The challenge ladder needs their exact length
- `setTimerAlerts()` in `reminders.ts` schedules the round's end and the break's end together, as the app may be closed for both. On Android `ringLikeAlarmClock()` then turns them into clock alarms (needs `USE_EXACT_ALARM`): ColorOS delivered ordinary exact alarms up to 45 s late for a 1 min round
- They ring with `timer_ring.wav` through the `timer-ring` channel (`android/app/src/main/res/raw`, and `assets/sounds` for iOS). To change the sound, use a new channel id
- The dial's pan starts at 4 px so it wins over the tab swipe (18 px); keep it lower

## Backend API

Base URL: `process.env.EXPO_PUBLIC_API_URL` (local: `http://localhost:8000`). The only server is `backend/main.py` (`uvicorn main:app --port 8000`, needs Redis).

AI calls go through `app/agents/base_agent.py`. Its Claude model rejects a custom `temperature` and always thinks, so `max_tokens` includes `THINKING_ROOM`, and replies must be read from the text blocks.

### Hosting (Render)
- `render.yaml` (Blueprint) defines `zen-monk-api` (Docker, from `backend/`) and `zen-monk-redis`, both on the free plan. Live at `https://zen-monk-api.onrender.com`.
- Pushing backend changes to `main` deploys them, so run the backend tests first.
- Secrets are set in the Render dashboard, never in the repo. A new required setting must be added there before the code that needs it is pushed.
- The free server sleeps after 15 idle minutes; an outside cron job opens `/health` every 10. Free Redis loses its data on restart.

### Standalone Android build
- Release builds read `mobile/.env.production` (git-ignored), where `EXPO_PUBLIC_API_URL` is the Render address. `.env` stays on `localhost` for development.
- Build with `./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a` in `mobile/android`. The APK is unsigned unless the `ZENFOCUS_UPLOAD_*` properties are set.
- The Play bundle is `./gradlew bundleRelease`. Version name and code come from `app.json`; the other native settings there are not applied, so change `android/` directly and never run `expo prebuild`.
- An update must be signed with the same key as the installed app. Uninstalling instead erases the user's data on the phone.

Key endpoints:
- `POST /focus/lock` — create lock `{ apps, duration_minutes }`
- `GET /focus/lock/active` — get active lock
- `DELETE /focus/lock/active` — unlock early `{ reason }`
- `POST /focus/lock/validate-unlock` — AI coach evaluates unlock reason
- `GET /focus/lock/history` — lock history
- `POST /focus/sessions` — log completed focus session `{ duration_minutes, ended_at? }`; repeats with the same `ended_at` are ignored (use `src/lib/focus-sync.ts`)
- `POST /usage/report` — report screen time (platform, apps, window_minutes)
- `POST /ai/coach` — `{ message, history }` → `{ message, ai_messages_used_today, ai_messages_limit }`; 429 `DAILY_LIMIT_REACHED` on the free plan
- `POST /ai/report` — a user reports an AI reply `{ source, reason, content }`, saved in `ai_reports` (`src/components/ReportReply.tsx`)
- `POST /client-errors` — errors from release builds, written to the server log (`src/lib/error-reports.ts`). No sign-in, never personal data
- `GET /privacy`, `GET /delete-account` — public web pages Google Play requires (`app/api/legal.py`)
- `PUT /habits/sync` — full habit list with today's completions (idempotent; use `src/lib/habits-sync.ts`)
- `PUT /progress/distractions` — today's social app opens `{ count }`
- `GET /subscriptions/me` — plan and AI message usage
- `GET /progress/summary` — scores, `score_delta` (vs yesterday; `has_yesterday` says if there was one), streak and focus minutes
- `PUT /users/me` — update profile `{ full_name, age, gender, occupation, work_start_time, work_end_time, daily_focus_goal, onboarding_complete }`
- `DELETE /users/me` — delete account

## Onboarding

- `onboarding.tsx` — 4-step wizard shown once after first sign-up
- Steps: About You (age + gender), Occupation, Work Hours (time pickers), Daily Focus Goal (1–6h grid)
- Completion saves `ONBOARDING_DONE = true` to AsyncStorage and calls `PUT /users/me`
- `_layout.tsx` checks `ONBOARDING_DONE` after auth and redirects to `/onboarding` if not set

## Storage Keys (`src/lib/storage.ts` → `STORAGE_KEYS`)

| Key | Purpose |
|-----|---------|
| `ONBOARDING_DONE` | Boolean — onboarding completed |
| `HABITS` | `zen_habits_v1` — current habits state |
| `HABITS_HISTORY` | `zen_habits_history_v1` — 30-day completion history |
| `COACH_HISTORY` | `zen_coach_history` — last 60 AI coach messages |
| `HOME_STATS` | `zen_home_stats` — last server stats, shown until it answers |
| `PENDING_SESSIONS` | `zen_pending_sessions` — finished focus sessions not yet sent |

## Design System

- No fixed style rules: any theme (light or dark), colors, fonts and type styles are allowed
- **Fonts in use today:** Marcellus and Hanken Grotesk (`@expo-google-fonts/marcellus`, `@expo-google-fonts/hanken-grotesk`)
- **Colors in use today:** `#F8F6F3` bg, `#F5F0E8` card, `#EAE3DA` muted fill, `#E3DAD0` border, `#171534` text, `#6D6B80` muted text, `#221B6B` indigo, `#C59B35` gold. The Android gate is satin on near-black in the locked app's own color (`GateColors.java`)
- **Styling:** NativeWind (Tailwind for React Native) — use `className` props
- **Animations:** React Native Reanimated

## Google Play rules

- The accessibility disclosure (`AccessibilityConsent.tsx`), the privacy policy (`backend/app/api/legal.py`) and `store/README.md` must all describe what the app really does. Change them together whenever the app collects, sends or stores something new
- Every place that shows an AI reply needs `ReportReply`
- Don't show prices or upgrades until Google Play Billing works
- Don't add permissions the app doesn't use

## Key Conventions

- All new screens go in `mobile/app/` using Expo Router file conventions
- All new shared components go in `mobile/src/components/`
- Use `src/lib/native-lock.ts` for all native module calls — never `NativeModules` directly
- Use `src/lib/api.ts` for all backend calls
- Use `src/lib/habits-storage.ts` for all habit persistence — never access `HABITS`/`HABITS_HISTORY` keys directly
- Shared UserDefaults suite name for iOS cross-extension state: `group.com.zenfocus.app`
- Android SharedPreferences name: `ZenFocusPrefs`
- Never add web-only APIs (`localStorage`, `window`, `document`, browser `fetch` polyfills, etc.) — the only exception is a `Platform.OS === "web"` guard needed to keep the dev-only web target running
- Switch tabs with `openTab()` from `src/lib/tab-focus.ts`; `router.navigate` can't move the pager in `(tabs)/_layout.tsx`
- `MainActivity.kt` holds the splash on every open (Expo does so only once per process, and the lock service keeps ours alive), so `_layout.tsx` must call `hideAsync()` each time it mounts
- Never run `npm audit fix`: it pulls in a second, incompatible copy of Expo and the Android build fails
- Pages with text fields need `KeyboardAvoidingView`: with edge-to-edge, Android doesn't shrink the screen for the keyboard
- Icon-only buttons need an `accessibilityLabel`
- Lock times from the server go through `parseLock()`, which moves `ends_at` to the phone's clock
- Days are local dates: use `localDateStr()` from `src/lib/dates.ts`, never `toISOString()`
- `useFocusLock()` reads one shared state from `FocusLockProvider`; an API error never means the lock ended. `createLock()` blocks on the phone first, then tells the server, and undoes the lock if the server refuses or can't be reached
- New AsyncStorage keys go in `STORAGE_KEYS` and start with `zen_`, so `clearLocalData()` removes them
- iOS app blocking isn't set up: `isAppBlockingSupported()` is false there, and the app must not claim a lock
- Delete account uses a custom in-app `Modal` confirmation — never `window.confirm` or `Alert.alert` for destructive actions
