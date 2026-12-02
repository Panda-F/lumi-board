# Contributing to Lumi Board 🎀

Thank you for your interest in building **Lumi Board** — the AI-era personal creative & verification Kanban studio!

## Core Design & Engineering Tenets

Before opening an issue or pull request, please keep our three product invariants in mind:

1. **Four-Column Clarity (`想法` · `TODO` · `待检验` · `已完成`)**
   Never add extra top-level workflow columns by default. Execution nuances belong in Column 2 micro-states (`ready` / `building` / `blocked`), and shelved ideas belong in the `icebox` drawer.
2. **Proof-of-Work Before Verification**
   Any feature or UI change submitted to `待检验` (or as a Pull Request!) must include **end-to-end visual evidence** (a screenshot or screen recording) demonstrating the real user flow.
3. **Apple Precision × Meta Muse Warmth**
   Keep surfaces calm, translucent, and readable (90% Apple spatial glass), channeling personality and playful feedback through **Lumi (露米)** and spring-physics micro-interactions (10% Meta Muse soul).

## Repository Layout

```text
lumi-board/
├── apps/                  # Web & optional Tauri v2 desktop studio (Phase 1)
├── packages/
│   └── schema/            # Shared Zod schemas, state machine & PoW transition guards
├── integrations/
│   ├── herdr/             # Native Herdr GPUI-kit mod, layout & RECIPE.md
│   └── skills/            # Portable SKILL.md for Codex, Claude Code, AGY & OpenClaw
├── assets/
│   └── mascot/            # Lumi character cutouts, 4-state expression sheet & hero art
└── docs/                  # Architecture & Design System specifications
```

## Development Workflow

1. **Fork & Branch**: Create a descriptive branch (`feat/mcp-server`, `fix/herdr-focus`, `docs/multica-sync`).
2. **Validate Schema & Types**:
   ```bash
   pnpm install
   pnpm typecheck
   ```
3. **Validate Herdr Mod** *(if touching `integrations/herdr`)*:
   ```bash
   herdr-app check integrations/herdr/mods/lumi-board
   ```
4. **Commit Style**: Follow [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `design:`, `chore:`).
5. **Pull Request**: Attach E2E screenshots or short recordings in the PR description — Lumi inspects every visual change! 🔍
