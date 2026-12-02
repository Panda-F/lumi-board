---
name: lumi-board
description: >-
  Synchronize ideas, technical specs, live task progress, and mandatory E2E
  screenshot/video verification evidence with Lumi Board across Codex, Claude
  Code, Antigravity (AGY), OpenClaw, Multica, and Herdr.
---

# Lumi Board Universal Agent Skill

Use this skill whenever the user asks to capture an idea, pick up a task from Lumi Board, update active implementation status, or submit completed work for end-to-end verification.

## The Four-Column Contract

Lumi Board organizes personal AI-era engineering into 4 strict vertical stages:

1. **`idea` (想法)** — Raw sparks and rough product inspirations. Do NOT start heavy coding directly from `idea`; help refine a concise technical spec first.
2. **`todo` (TODO)** — Tasks with an agreed technical spec (`specMarkdown`), split into three live micro-states:
   - `ready`: Spec approved, waiting to start.
   - `building`: Currently being implemented (include your agent provider, branch/worktree, and Herdr terminal ID if running inside Herdr).
   - `blocked`: Waiting on human input, credentials, or design clarification.
3. **`verify` (待检验)** — **Visual Proof-of-Work Gate**. Before moving any card to `verify`, you MUST run end-to-end verification and attach at least one real visual artifact (`image` screenshot `.png`/`.webp` or `video` recording `.mp4`/`.webm`) plus reproduction steps. Submissions without visual media are rejected!
4. **`done` (已完成 · 荣誉墙)** — **Human-Only Sign-Off**. Never move a card into `done` yourself unless explicitly instructed to execute an administrative migration; human review mints the Trophy Card.

## Preferred Integration Paths

1. **MCP Tools (`@lumi-board/mcp`)** *(Preferred when registered)*:
   - `lumi_board_overview` / `lumi_get_card`
   - `lumi_capture_idea`
   - `lumi_promote_to_todo`
   - `lumi_report_progress`
   - `lumi_submit_verification`
2. **CLI (`lumi`)**:
   ```bash
   lumi idea "Add spring physics to trophy card flip"
   lumi progress <card-id> --state building --agent agy
   lumi verify <card-id> --media ./artifacts/e2e-flow.mp4 --caption "Full login + dashboard E2E flow"
   ```
3. **Direct Local-First Markdown Fallback (`.lumi/cards/*.md`)**:
   If the local daemon is offline, edit or create Markdown files under `.lumi/cards/` (or `~/.lumi/cards/`) following `@lumi-board/schema` frontmatter rules, and copy visual proof into `.lumi/media/<card-id>/`.
