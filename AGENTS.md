# AGENTS.md — Instructions for Coding Agents

Welcome to **Lumi Board** (`lumi-board`)! Whether you are running inside **Codex**, **Claude Code**, **Antigravity (AGY)**, **OpenClaw**, **Cursor**, or **Herdr**, follow these repository rules:

1. **Read the Architecture & Design Docs First**
   - Technical Architecture & Protocol Spec: `docs/TECHNICAL_ARCHITECTURE.md`
   - Visual & Motion Design System (Apple × Meta Muse + Lumi): `docs/DESIGN_SYSTEM.md`
   - Core State Machine & Zod Schemas: `packages/schema/src/index.ts`

2. **Respect Platform Constraints**
   - **macOS Desktop Pet (`apps/pet/`)**: Use Swift 6 AppKit (`NSPanel` click-through overlay) + React 19, Tailwind CSS v4, and continuous damped-spring physics. Never use harsh linear transitions or DOM-remount animation snaps.
   - **Herdr (`integrations/herdr/`)**: Herdr mods run on Rust **GPUI** via `gpui-kit` (`div()`, `v_flex()`, `h_flex()`). **Do NOT use HTML, CSS, DOM APIs, `WebView`, or `setTimeout`** inside `integrations/herdr/`. Always guard startup side effects with `if (checking()) return;` and verify changes with `herdr-app check`.

3. **Honor the Four-Column Invariant**
   - Keep the 4 columns (`idea` · `todo` · `verify` · `done`) sacred.
   - Never bypass `validateColumnTransition` in `@lumi-board/schema`: moving a task to `verify` (`待检验`) **requires** real visual E2E proof (`image` or `video`).
