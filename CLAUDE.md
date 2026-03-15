# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Zen Focus is a **native mobile app** for iOS and Android — a focus/meditation productivity tool with gamified progression, AI coaching, app blocking, and distraction tracking. Built with React Native + Expo (file-based routing via Expo Router), with native modules in Java/Kotlin (Android) and Swift (iOS).

> **Important:** All product code lives in `mobile/`. There is no web application. Do not write or modify any web/browser-based code (no React SPA, no Vite, no browser APIs). Every feature must be implemented as native mobile code.

## Commands

```bash
cd mobile
npx expo start          # Start Expo dev server
npx expo run:android    # Build and run on Android device/emulator
npx expo run:ios        # Build and run on iOS simulator/device
npx expo build          # EAS production build
```

## Architecture

```
mobile/
├── app/                        # Expo Router pages (file-based routing)
│   ├── (tabs)/                 # Bottom-tab screens
│   │   ├── index.tsx           # Home / dashboard
│   │   ├── focus.tsx           # Focus session
│   │   ├── coach.tsx           # AI Monk coach
│   │   ├── progress.tsx        # Progress & stats
│   │   └── profile.tsx         # User profile
│   ├── (auth)/login.tsx        # Auth screen
│   ├── _layout.tsx             # Root layout
│   ├── lock.tsx                # Focus Lock screen
│   ├── monk-gate.tsx           # Monk Gate overlay
│   └── reflection.tsx          # Daily reflection
├── src/
│   ├── components/             # Shared React Native components
│   ├── hooks/                  # Custom hooks (use-focus-lock, use-countdown, use-app-state)
│   └── lib/                    # Core logic
│       ├── api.ts              # Fetch wrapper (Bearer auth, EXPO_PUBLIC_API_URL)
│       ├── native-lock.ts      # Bridge to Android/iOS native modules
│       ├── auth-context.tsx    # Supabase auth
│       ├── discipline-context.tsx
│       ├── background-tasks.ts
│       ├── notifications.ts
│       └── storage.ts
├── android/app/src/main/java/com/zenfocus/
│   ├── ZenFocusAccessibilityService.java   # Detects foreground app changes; counts social media opens
│   ├── AccessibilityServiceModule.java     # RN bridge: lock control, distraction count
│   ├── AccessibilityServicePackage.java
│   └── MonkGateService.java                # Full-screen overlay when locked app opened
└── ios/ZenFocus/
    ├── FamilyControlsModule.swift          # RN bridge: FamilyControls, distraction count
    ├── FamilyControlsModule.m              # ObjC bridge header
    ├── DeviceActivityMonitorExtension.swift # Fires on lock expiry
    └── ShieldActionExtension.swift         # Counts shield hits as distraction attempts
```

## Native Modules

### Android (`AccessibilityServiceModule`)
Exposed to React Native via `NativeModules.AccessibilityServiceModule`:
- `isAccessibilityEnabled()` → check service status
- `openAccessibilitySettings()` → prompt user
- `canDrawOverlays()` / `openOverlaySettings()` → overlay permission
- `setActiveLock(apps, endsAtMs)` → activate blocking
- `clearLock()` → deactivate blocking
- `getDistractionCount()` → today's social media open count (auto-resets at midnight)
- `resetDistractionCount()` → reset to zero

### iOS (`FamilyControlsModule`)
Exposed via `NativeModules.FamilyControlsModule`:
- `requestAuthorization()` / `getAuthorizationStatus()`
- `lockApps(appIds)` / `clearLock()`
- `startMonitoring(endsAtISO)` / `stopMonitoring()`
- `getDistractionCount()` → today's shield-hit count (auto-resets at midnight)
- `resetDistractionCount()` → reset to zero

### Bridge layer (`src/lib/native-lock.ts`)
Platform-agnostic TypeScript wrappers — always use these, never call `NativeModules` directly:
`activateNativeLock`, `deactivateNativeLock`, `isAccessibilityEnabled`, `openAccessibilitySettings`, `canDrawOverlays`, `openOverlaySettings`, `requestFamilyControlsAuth`, `getFamilyControlsStatus`, `getDistractionCount`, `resetDistractionCount`

## Distraction Tracking

- **Android**: `ZenFocusAccessibilityService` detects every foreground app switch. Any time Instagram, YouTube, TikTok, Twitter, Reddit, Facebook, Snapchat, or LinkedIn comes to foreground, it increments a daily counter in `SharedPreferences`. No lock required — all social media opens are counted.
- **iOS**: `ShieldActionExtension` fires when the user taps the shield on a locked app. Each shield hit = 1 distraction. Requires a FocusLock to be active.
- Storage keys: `distraction_count` (int) + `distraction_date` (yyyy-MM-dd string) in `SharedPreferences` (Android) / `UserDefaults(suiteName: "group.com.zenfocus.app")` (iOS).
- The home screen reads this on mount and on every `AppState "active"` transition.

## Backend API

Base URL: `process.env.EXPO_PUBLIC_API_URL` (default `http://localhost:8001`)

Key endpoints:
- `POST /focus/lock` — create lock `{ apps, duration_minutes }`
- `GET /focus/lock/active` — get active lock
- `DELETE /focus/lock/active` — unlock early `{ reason }`
- `POST /focus/lock/validate-unlock` — AI coach evaluates unlock reason
- `GET /focus/lock/history` — lock history
- `POST /usage/report` — report screen time (platform, apps, window_minutes)
- `GET /ai/nudge?app=&minutes=&count=` — AI nudge message

## Design System

- **Fonts:** DM Serif Display (headings), DM Sans (body) — loaded via `@expo-google-fonts`
- **Colors:** Dark theme — `#0F0F1A` background, `#1E1F35` card, `#2A2B45` border, `#6B6B8A` muted text, `#E8A838` accent/gold
- **Styling:** NativeWind (Tailwind for React Native) — use `className` props
- **Animations:** React Native Reanimated / Moti

## Key Conventions

- All new screens go in `mobile/app/` using Expo Router file conventions
- All new shared components go in `mobile/src/components/`
- Use `src/lib/native-lock.ts` for all native module calls — never `NativeModules` directly
- Use `src/lib/api.ts` for all backend calls
- Shared UserDefaults suite name for iOS cross-extension state: `group.com.zenfocus.app`
- Android SharedPreferences name: `ZenFocusPrefs`
- Never add web-only APIs (`localStorage`, `window`, `document`, browser `fetch` polyfills, etc.)
