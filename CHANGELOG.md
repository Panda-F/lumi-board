# Changelog

All notable changes to **Lumi Board** will be documented in this file.

## [1.0.0] - 2026-12-03

### Added
- **`@lumi-board/core` Dual-Truth Local Engine**: Persistent `~/.lumi/cards/*.md` YAML Frontmatter + Markdown storage, SHA-256 content-addressed `~/.lumi/media/` E2E vault, and automatic SQLite WAL + FTS5 full-text search indexing.
- **`@lumi-board/server` Local Daemon & Bridges**: Real-time WebSocket (`/ws`) + filesystem watcher sync, `HTTP 206 Partial Content` video range streaming, live Herdr terminal focus/dispatch bridge (`/api/v1/herdr/*`), and bi-directional Multica sync engine (`/api/v1/multica/*`).
- **`@lumi-board/mcp` Universal Agent Server**: Standard `stdio` MCP server exposing `lumi_board_overview`, `lumi_get_card`, `lumi_capture_idea`, `lumi_draft_spec`, `lumi_report_progress`, and `lumi_submit_for_verification`.
- **`@lumi-board/cli` (`lumi` Global Toolkit)**: Full terminal workflow (`lumi start`, `lumi ls`, `lumi idea`, `lumi spec`, `lumi progress`, `lumi verify`, `lumi approve`, `lumi herdr install`, `lumi setup`).
- **`@lumi-board/web` Shipping Studio v1.0**: Live full-stack React 19 + Tailwind v4 + `motion` studio with drag-and-drop screenshot/video E2E uploads, interactive video hover-scrubbing, frame-pinned rework loop, Spec Incubator modal, Multica config modal, Icebox drawer, and Hall of Fame Bento gallery.
- **Interactive Herdr Native GPUI Mod**: Upgraded `mods/lumi-board/main.js` with native GPUI inspection dialog and one-click human approval right inside Herdr.
