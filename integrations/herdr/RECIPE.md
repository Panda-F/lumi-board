# Lumi Board for Herdr

A native GPUI-kit 4-column AI Kanban board (`想法` · `TODO` · `待检验` · `已完成`) accompanied by Lumi (露米 🎀), linking your personal task lifecycle directly to live Herdr agent terminals.

![Lumi Board](../../../assets/mascot/lumi-board-hero.png)

## What you see

- **Top Lumi Companion Capsule**: Shows Lumi's avatar (`mods/lumi-board/assets/lumi-avatar.png`), daemon sync indicator (`● Live` vs `○ Local Markdown`), and dynamic commentary reflecting active agent conditions.
- **Filter Strip**: Quick pills (`四列全览`, `💡 想法`, `🛠️ TODO`, `🔍 待检验`, `👑 已完成`) to view all four vertical lanes side-by-side or focus a single column in narrow side-panel mode.
- **Four Vertical Kanban Columns**:
  1. `💡 想法` — Raw ideas waiting for spec refinement.
  2. `🛠️ TODO` — Ready specs & live agent runs colored by real-time OSC 7501 status.
  3. `🔍 待检验` — Tasks with mandatory E2E visual proof triggers (`🎬 查看端到端截图/验证证据`).
  4. `👑 已完成` — Verified Hall of Fame cards.
- **Right Live Agent Stage (`layouts/lumi-board.json`)**: Keeps the active terminal tab split alongside the 4-column board with frosted macOS window blur (`window_blur: true`).

## How it behaves

- **Live Agent Status Sync**: Matches each card's `workspace.herdrTerminalId` against `agents()`. `blocked` borders highlight in `theme().blocked` and switch Lumi's capsule quote to an urgent alert; `working` cards highlight in `theme().working`; `done` cards glow in `theme().done`.
- **Click to Jump or Dispatch**: Clicking a card bound to a Herdr terminal runs `pane.focus { terminal }` immediately. Clicking an unassigned `ready` card in `TODO` runs `tab.new` to launch a coding agent with the card's task context.
- **Gentle Background Polling**: Polls `http://127.0.0.1:43210/api/v1/cards` every 4000ms using `cx.timer.every` and pauses automatically while `window()?.visible === false`.

## Built from

- Layout `layouts/lumi-board.json`: `row` root (`window_blur: true`) combining `lumi-board` (`weight: 3`) with shipped `tabs` (`32px`) and active `tab` panes (`weight: 2`).
- Mod `mods/lumi-board/main.js` & `mod.json`: Built with `gpui-kit` (`View`, `div`, `image`), `gpui-base` (`v_flex`, `h_flex`), and `herdr` (`agents`, `checking`, `openOverlay`, `run`, `theme`, `window`).
- Art: `mods/lumi-board/assets/lumi-avatar.png`.

## Watch out

- `init()` guards network timers with `if (checking()) return;` so `herdr-app check` exits cleanly without dangling fetches.
- Copy `assets/mascot/lumi-avatar.png` into `~/.config/herdr-app/mods/lumi-board/assets/lumi-avatar.png` when installing so GPUI resolves the relative home asset path.
- Herdr GPUI mods cannot play `.mp4` videos inline; clicking E2E video cards opens full media verification in Lumi Studio Web/Desktop (`http://127.0.0.1:43210`).

## Done when

- `herdr-app check ~/.config/herdr-app/mods/lumi-board` passes with exit code 0.
- Switching layout via `herdr-app do layout.switch '{"name":"lumi-board"}'` renders Lumi's capsule, the 4 columns, and live terminal pane side by side without `layout.error`.
