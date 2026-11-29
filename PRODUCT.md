# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

## Users

- Primary users: Vietnamese individuals using a unified personal AI assistant across desktop/mobile web browsers and an Android companion APK.
- Operating situation: Daily personal productivity (scheduling, focus sessions, inbox triage, curated news, local weather), including intermittent offline or 4G mobile usage on Android.

## Product Purpose

Life OS Assistant consolidates daily scheduling, focus sessions, email triage with calendar extraction, AI-summarized Vietnamese news digests, weather guidance, and Google Calendar iCalendar sync into one cohesive workspace synchronized across Web and Android, while staying usable offline on Android.

## Positioning

- Unified Web dashboard + Android APK backed by one backend (Supabase Postgres cloud with offline SQLite/local fallback).
- Android app functions offline-first and auto-syncs queued actions when network/4G returns, plus exposes a native Android Home Screen Widget.
- Focus mode combines an iPhone-style drum countdown picker with a time-synced Ant Nest mini-game (worker ant hauling seeds, sugar, and salt) and a battery-friendly non-wakelock Standby screen surfacing 100 customizable offline English vocabulary words on screen wake.

## Operating Context

- Web app served via Vite/React from the unified Express server (`web/`).
- Android app built with Expo / React Native (`mobile/`) plus native Kotlin widget module (`mobile/android-widget/`).
- Primary UI language: Vietnamese. Typography requirement confirmed by user: Roboto.

## Capabilities and Constraints

- Confirmed functionality: Auth (login, registration, Gmail forgot-password reset, hidden/advanced server config), Overview & Weather, `Lịch hẹn` (Scrollable Wheel Picker for date/time, Priority dropdown defaulting to `Quan trọng & khẩn cấp`, time/priority sorting), `Tập trung` (iPhone-style H/M/S countdown picker, Ant Nest mini-game with seeds/sugar/salt, optional non-wakelock Standby overlay triggered on app/screen wake displaying customizable 100 offline English words), AI News Digest (7-day save retention, 00:00 unsaved cleanup), Email Triage (IMAP + extracted event confirmation), Custom UI color theme selector, Offline queue + 4G auto-sync.
- Technical constraints: Standard Expo managed/prebuild React Native cannot bypass the OS lock-screen PIN/keyguard or hold screen-off hardware wake locks unless granted specialized OS system privileges; Standby mode must explicitly NOT hold screen wake locks (`màn hình sẽ không treo sáng màn hình`) and must activate cleanly upon screen wake/app resume.
- User-confirmed styling constraint: Cute modern Glassmorphism aesthetic paired with `Roboto` font and user-customizable theme colors.

## Accessibility & Inclusion

- High text contrast (>= 4.5:1 body, >= 3:1 large text) dynamically maintained even when users choose custom accent colors.
- Minimum 48x48 dp Android touch targets with >= 8 dp spacing; 44x44 px interactive targets on Web.
- Support Android hardware Back gesture/button to close drawers/modals and honor reduced-motion settings.

## Product Principles

1. Honest platform behavior: never fake OS lockscreen privileges or keep the screen awake against user battery/privacy intent.
2. Offline resilience first: focus words, custom colors, schedules, and countdown state keep working locally without network.
3. Calm clarity over noise: soft frosted surfaces, clear Vietnamese copy, and playful micro-feedback tied directly to real task progress.
4. User ownership: allow personalizing theme color and replacing/expanding the offline vocabulary deck freely.
