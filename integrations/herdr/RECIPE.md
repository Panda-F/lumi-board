# Lumi Board for Herdr

A standalone, zero-daemon native Rust GPUI 4-column AI Kanban plugin (`想法` · `TODO` · `待检验` · `已完成`) paired with the standalone macOS Chika Fujiwara Desktop Pet (`LumiPet.app`).

![Herdr Native GPUI Kanban](../../assets/mascot/herdr-kanban-shot.png)

## What you see

- **Top Capsule Bar**: Chika badge (`mods/lumi-board/assets/chika-badge.png`), column filter pills (`四列全览`, `想法`, `TODO`, `待检验`, `已完成`), inline `Input` quick-idea capture (`+ 灵感`), and one-click `🎀 召唤千花桌宠` launcher.
- **Four Equal-Width Vertical Kanban Columns**:
  1. `想法` — Concise idea cards with `立项 →` dialog to draft technical specs and immediately dispatch a new agent terminal (`Claude Code`, `Codex`, `Antigravity`).
  2. `TODO` — Active engineering specs synchronized with live Herdr `agents()` OSC 7501 status (`待开工`, `施工中`, `待确认`), `⌘ tN` terminal focus button, and `传图` / `提测` actions.
  3. `待检验` — Native GPUI `image("mods/lumi-board/media/...")` E2E screenshot previews, `审阅 / 打回` lightbox overlay, and `✓ 通过` sign-off.
  4. `已完成` — Verified Hall of Fame `EDITION #001` plaques with cycle time and cover thumbnails.

## How it behaves

- **Zero Web-Server Dependency**: Watches `~/.lumi/cards` natively via `watchFolder()` and executes `lumi` CLI (`ls --json`, `idea`, `spec`, `progress`, `verify`, `reject`, `approve`, `pet`) directly against `~/.lumi/`.
- **Live Terminal Binding**: Matches `workspace.herdrTerminalId` against `agents()` for instant `blocked`/`working` border highlights; clicking a bound `TODO` card calls `run("pane.focus", { terminal })`, while `立项并拉起终端` calls `run("tab.new", { name, argv, task })`.
- **Two-Way Sync with Standalone Desktop Pet (`LumiPet.app`)**: Creating ideas from the desktop pet immediately updates column 1 in Herdr; approving a card in Herdr triggers confetti and `+2 🍜` Ramen Coin rewards on the desktop pet.

## Built from

- Mod `mods/lumi-board/main.js` & `mod.json`: Built strictly with `gpui-kit` (`View`, `div`, `image`), `gpui-base` (`v_flex`, `h_flex`, `Input`, `InputState`), and `herdr` (`agents`, `checking`, `closeOverlay`, `exec`, `home`, `notify`, `openOverlay`, `pickFiles`, `props`, `run`, `theme`, `watchFolder`).
- Layout `layouts/lumi-board.json`: Optional side-by-side split layout (`window_blur: true`) pairing `lumi-board` (`weight: 3`) with live agent terminal panes (`weight: 2`).

## Install & Verify

```bash
bun run lumi herdr install
bun run lumi herdr open
herdr-app check ~/.config/herdr-app/mods/lumi-board
```
