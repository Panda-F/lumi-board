<div align="center">

<img src="./assets/mascot/lumi-avatar.png" alt="Lumi (Chika Fujiwara Desktop Pet)" width="148" />

# Lumi Board & Chika Desktop Pet

**Standalone macOS Chika Fujiwara Desktop Pet (`LumiPet.app`) × Native Herdr GPUI 4-Column Kanban Plugin**

*120Hz Damped-Spring Floating Companion + Zero-Daemon Rust GPUI Kanban inside Herdr (`mods/lumi-board`)*  
*Local-First `~/.lumi/` Markdown & SQLite Vault · Native MCP & Skill Bridge for Codex · Claude Code · Antigravity (AGY) · OpenClaw · Multica*

[![Release](https://img.shields.io/badge/Release-v1.3.0-111318.svg)](https://github.com/Panda-F/lumi-board/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-525866.svg)](./LICENSE)
[![macOS Pet](https://img.shields.io/badge/macOS_Pet-Swift_6_AppKit_%2B_120Hz_Springs-FF375F.svg)](./apps/pet/macos/LumiPetHost.swift)
[![Herdr Plugin](https://img.shields.io/badge/Herdr-Native_Rust_GPUI_Plugin-059669.svg)](./integrations/herdr/RECIPE.md)
[![Agent Protocol](https://img.shields.io/badge/Protocol-MCP_%2B_CLI_%2B_Skill-2563EB.svg)](./packages/mcp/src/index.ts)

**English** · [简体中文](./README.zh-CN.md) · [Herdr Plugin Guide](./integrations/herdr/RECIPE.md) · [Architecture Spec (中文)](./docs/TECHNICAL_ARCHITECTURE.md) · [Design System (中文)](./docs/DESIGN_SYSTEM.md)

<br />

<img src="./assets/mascot/herdr-kanban-shot.png" alt="Herdr Native Rust GPUI 4-Column Kanban Live Capture" width="100%" />

<br /><br />

<img src="./assets/mascot/lumi-pet-shot.png" alt="Standalone macOS Chika Fujiwara Desktop Pet" width="420" />

</div>

---

## 1. Dual-Core Architecture

**Lumi Board** separates personal AI task orchestration into two lightweight, native surfaces sharing a single local-first `~/.lumi/` source of truth — with **built-in bilingual UI (`English` default + one-click switch to `简体中文`)**:

1. **🎀 Standalone Chika Fujiwara macOS Desktop Pet (`apps/pet` -> `LumiPet.app`)**
   - **Pixel-Accurate Click-Through Transparency**: Built on Swift 6 `NSPanel (.nonactivatingPanel)` with a 30Hz global `NSEvent.mouseLocation` hit-box engine. Transparent pixels pass 100% of clicks through to your IDE; hovering Chika smoothly blooms an **iOS 26 Liquid Glass 6-action radial dock**.
   - **120Hz Continuous Damped-Spring Physics**: Zero DOM-remount animation snaps. Features dual-harmonic breathing, cursor gaze/lean parallax, pendulum inertia when dragged across your screen, soft landing bounce, 5-pose smooth cross-dissolve, **Chika Dance**, headpat affinity (`♡`), Ramen Coin (`🍜`) feeding, Rock-Paper-Scissors mini-game, card-linked **25m Pomodoro timer**, and a 1-second floating Idea capture bubble.
2. **📋 Zero-Daemon Native Herdr GPUI Kanban Plugin (`integrations/herdr/mods/lumi-board`)**
   - Runs natively inside [Herdr](https://herdr.dev)'s Rust **GPUI** engine (`gpui-kit`) with zero background web server required (`watchFolder("~/.lumi/cards")` + `lumi` CLI).
   - **Real Live Agent Discovery**: Automatically detects live coding agents (`agents()` OSC 7501 status for **Claude Code**, **Codex**, **Antigravity**) running in your Herdr terminals — click to focus (`pane.focus`) or `+ Track` to bind any live terminal session directly into `TODO`.
   - **Native GPUI Springs & E2E Visual Gate**: Sliding iOS segmented filter pill (`.spring("left")`), focus-expanding quick idea input, native GPUI screenshot thumbnails (`image()`), lightbox inspection, and one-click `中文 / EN` language toggle.

---

## 2. Quick Start

```bash
# 1. Clone and install dependencies (Bun workspace)
git clone https://github.com/Panda-F/lumi-board.git
cd lumi-board
bun install

# 2. Build & launch the standalone macOS Chika Desktop Pet (LumiPet.app)
bun run build:pet
bun run pet

# 3. Install the native Herdr GPUI Kanban plugin + register MCP & Skills for Codex / AGY / OpenClaw
bun run lumi setup
bun run lumi herdr install
bun run lumi herdr open
```

### `lumi` CLI Reference

```bash
lumi pet                                                     # Launch standalone macOS Chika Desktop Pet
lumi herdr open                                              # Open or focus Lumi Board tab inside Herdr
lumi lang [en|zh|toggle]                                     # Switch UI language between English (default) & 简体中文
lumi ls                                                      # List real cards across all 4 columns (--json supported)
lumi idea "Add Homebrew Cask release workflow"               # Capture an idea into Column 1 (~/.lumi/cards/*.md)
lumi spec LUMI-101 --spec "..." --agent codex --pane t1      # Add technical spec & promote to TODO
lumi progress LUMI-101 --state building --pane t1            # Sync live agent state & Herdr terminal ID
lumi verify LUMI-101 --media ./e2e-shot.png --caption "..."  # Archive real E2E screenshot/video & move to Verify
lumi approve LUMI-101                                        # Human sign-off -> Done (rewards Chika with Ramen Coins!)
lumi rm LUMI-101                                             # Delete a card (or `lumi clear --yes` to empty board)
```

---

## 3. Sacred Four-Column Lifecycle & Protocol Guards

| Column | Purpose & Native Interaction | Schema-Enforced Guard (`@lumi-board/schema`) |
| :--- | :--- | :--- |
| **1. `Idea`** | Frictionless spark capture from Herdr's top bar, Chika Pet's `💡` bubble, or MCP (`lumi_capture_idea`). Click `Spec →` to draft a plan & launch an agent terminal. | Cannot jump to `TODO` without a technical spec (`SPEC_REQUIRED`). |
| **2. `TODO`** | Live specs & active Herdr agent sessions (`Ready` / `Active` / `Blocked`) colored by real-time OSC 7501 status. Click `⌘ t1` to focus the live terminal pane. | Supports native `pickFiles` E2E upload; blocked terminals trigger gentle Chika Pet nudges. |
| **3. `Verify`** | Displays real E2E screenshots (or macOS QuickLook video cover frames) natively in GPUI. Open the lightbox to inspect or send back with rework notes. | **Visual Proof-of-Work Gate**: Rejects transitions without real image/video evidence (`E2E_VISUAL_PROOF_REQUIRED`). |
| **4. `Done`** | Verified Hall of Fame `EDITION #001` plaques. Approving a card triggers confetti + `+50 XP / +2 🍜` Ramen Coins on your desktop Chika Pet. | **Human Sign-off Only**: Agents cannot self-approve into `Done` (`HUMAN_SIGNOFF_REQUIRED`). |

---

## 4. Canonical Chika Fujiwara 5-State Sprite Sheet

Faithfully modeled after Chika Fujiwara (`#FADCE6` pale sakura hair, centered matte black ribbon bow, Shuchiin sailor uniform) with pre-decoded zero-flicker RGBA layers:

<div align="center">
  <img src="./assets/mascot/lumi-states-sheet.png" alt="Chika Fujiwara 5-State Canonical Art" width="700" />
</div>

---

## 5. Monorepo Structure

```text
lumi-board/
├── apps/
│   └── pet/                  # @lumi-board/pet: Swift 6 AppKit click-through host + 120Hz spring Chika Pet (LumiPet.app)
├── integrations/
│   ├── herdr/                # Native Herdr Rust GPUI (`gpui-kit`) 4-column Kanban plugin & split layout
│   └── skills/lumi-board/    # Portable SKILL.md for Codex, Claude Code, Antigravity (AGY), and OpenClaw
├── packages/
│   ├── schema/               # @lumi-board/schema: Zod contracts & 4-column PoW transition guards
│   ├── core/                 # @lumi-board/core: ~/.lumi/cards/*.md source of truth + Media Vault + SQLite WAL/FTS5
│   ├── cli/                  # @lumi-board/cli: Global `lumi` CLI (Pet launcher, Herdr installer, i18n, lifecycle)
│   ├── mcp/                  # @lumi-board/mcp: Official stdio MCP Server (6 agent tools)
│   └── server/               # @lumi-board/server: Optional headless REST/WS daemon & Multica bidirectional sync
└── docs/                     # Architecture whitepaper & Apple × Meta Muse motion design specification
```

## 📄 License

Released under the [MIT License](./LICENSE).
