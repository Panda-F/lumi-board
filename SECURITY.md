# Security Policy

## Local-First Security Architecture

Lumi Board is designed around **local-first data sovereignty**:

- By default, the Lumi daemon binds strictly to `127.0.0.1` (`localhost`) and never exposes your local filesystem, screenshots, or terminal sessions to external networks.
- Markdown cards (`.lumi/cards/*.md`) and E2E media artifacts remain on your machine unless you explicitly configure an external sync connector (such as `@lumi-board/bridge-multica` or Git push).
- Agent transitions into `done` (Hall of Fame) require explicit human authorization by default.

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 0.1.x   | :white_check_mark: |

## Reporting a Vulnerability

Please **do not** report security vulnerabilities through public GitHub issues.
Instead, use **GitHub Private Vulnerability Reporting** on this repository (`Security` -> `Report a vulnerability`) so we can coordinate a fix and disclosure responsibly.
