# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Zen Focus Design is a mobile-first React + TypeScript SPA for focus/meditation productivity with gamified progression. Built on Vite + shadcn/ui + Tailwind CSS + Framer Motion.

## Commands

```bash
bun run dev        # Start dev server (localhost:8080)
bun run build      # Production build
bun run lint       # ESLint checks
bun run preview    # Preview production build
bun run test       # Run unit tests (Vitest)
bun run test:watch # Watch mode testing
```

## Architecture

### Routing (React Router v6)
All routes are defined in `src/App.tsx`. `AppLayout` wraps pages and conditionally shows `BottomNav` — the reflection page hides it via `hideNavRoutes`.

```
/            → src/pages/Index.tsx       (dashboard)
/focus       → src/pages/FocusSession.tsx
/coach       → src/pages/AiMonkCoach.tsx
/progress    → src/pages/Progress.tsx
/habits      → src/pages/HabitTracker.tsx
/profile     → src/pages/Profile.tsx
/reflection  → src/pages/DailyReflection.tsx (no bottom nav)
```

### Component Structure
- `src/components/ui/` — shadcn/ui Radix-based primitives (don't modify directly)
- `src/components/` — feature components composed from UI primitives and used by pages
- `src/pages/` — page-level components that assemble feature components
- `src/hooks/` — shared hooks (`use-mobile`, `use-toast`)
- `src/lib/utils.ts` — exports `cn()` for Tailwind class merging

### State
Local `useState` throughout; no global store. `@tanstack/react-query` is configured but not actively used yet.

## Design System

- **Layout:** Mobile-optimized, max-width 448px centered
- **Fonts:** DM Serif Display (headings), DM Sans (body) — loaded via Google Fonts in `index.html`
- **Colors:** Custom palette in `tailwind.config.ts` — gold, indigo, beige, warm-gray
- **CSS variables:** Defined in `src/index.css` under `:root`
- **Gradients:** `gradient-primary`, `gradient-surface`, `gradient-gold` custom Tailwind utilities
- **Animations:** Framer Motion with spring physics; `AnimatePresence` for exit animations
- **Icons:** Lucide React

## Key Conventions

- Use `cn()` from `src/lib/utils.ts` for all className composition
- Path alias `@/*` → `src/*`
- shadcn/ui components are the base UI layer — extend via wrapper components, not direct edits
- All new pages must be added to both `src/App.tsx` routes and `BottomNav` if they need navigation
