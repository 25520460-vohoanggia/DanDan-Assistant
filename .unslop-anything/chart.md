# Chart

Stack: React 18.3, Vite 6.0, Framer Motion 11, Lucide React, Express 4 + Supabase PostgreSQL
Platforms: web (desktop 1440x900 & mobile 390x844)
Visits: on

## Top tasks
1. Summon DanDan (`Ctrl+K` / `AiCommandOverlay`) to parse multi-intent Vietnamese schedules, expenses, and notes with conflict detection.
2. Scan suspicious messages and links on-device (`<30ms`) with Scam Shield (`FinanceView -> ScamShieldPanel`).
3. Review and batch-sync extracted calendar/bill actions in Email Autopilot (`InboxNotesView -> EmailTriageSection`).
4. Check daily schedule, weekly budget, and pinned deadlines in Today Hub (`TodayHub`).
5. Read or listen to Morning Brief (`MorningBriefView`) and run Local Vector RAG over personal notes (`InboxNotesView`).

## Users and context
MoMo Tech Contest 2026 judges and everyday Vietnamese users managing daily schedules, finances, scam checks, and inbox triage across desktop browsers and one-handed mobile screens (`390x844`).

## Brand
- Color: Two refined light themes — `Sứ` (Precision Ceramic, `#F5F6F5` canvas, `#FFFFFF` surface, `#141619` obsidian CTA) and `Phấn` (Editorial Blush). Dark obsidian portal (`#060813` + cyan/cobalt/violet/orchid liquid plasma) strictly scoped to `AiCommandOverlay.jsx`, `AiOrb.jsx`, and exclusive brand icon `web/public/icons/dandan-icon.svg`.
- Type: `Be Vietnam Pro` (UI), `Lora` (editorial headings), `JetBrains Mono` (`tabular-nums` figures & timestamps).
- Keep: Signature dark luminous obsidian modal + 3D WebGL GLSL Crystal-Liquid Orb strictly scoped to `AiOrb.jsx`, `AiCommandOverlay.jsx`, and `.orb-*` CSS rules in `web/src/index.css`; plus exclusive DanDan vector/PNG PWA brand icon suite (`web/public/icons/dandan-icon.svg`, `dandan-maskable.svg`, `dandan-favicon.svg`) and discreet install dialog (`PwaInstallSheet.jsx`).
- Style: none

## Accepted
- `slop-gradient` & `glow-shadow` in `web/src/components/AiOrb.jsx` (lines 319, 342, 359, 399) and `.orb-*` portal styles in `web/src/index.css`: Intentional DanDan 3D Crystal-Liquid WebGL Orb & obsidian summoning portal identity (Team NoPainNoGain, 2026-12-02).

## Off limits
- `mobile/`: Excluded from web unslop scope.
- Backend API routes, Supabase/SQLite store, `<16ms` Optimistic UI (`WorkspaceContext.jsx`), In-Browser Edge AI Web Worker (`@huggingface/transformers`), WebGL shader math (`AiOrb.jsx`), and Apple Sound Engine (`soundEngine.js`).
