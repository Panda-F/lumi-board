<div align="center">

<img src="./assets/mascot/lumi-avatar.png" alt="Lumi (Chika Fujiwara Reference)" width="156" />

# Lumi Board

**AI 时代的个人创意与交付工作台 · Personal AI Engineering Studio**

*94% Apple / Linear 级无彩色光学克制 × 6% Meta Muse 灵动伴侣舱（藤原千花原型 · Lumi）*  
*原生打通 Codex · Claude Code · Antigravity (AGY) · OpenClaw · Multica · Herdr GPUI*

[![Release](https://img.shields.io/badge/Release-v1.0.0-111318.svg)](https://github.com/Panda-F/lumi-board/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-525866.svg)](./LICENSE)
[![Agent Protocol](https://img.shields.io/badge/Protocol-MCP_%2B_CLI_%2B_Skill-2563EB.svg)](./packages/mcp/src/index.ts)
[![Herdr Mod](https://img.shields.io/badge/Herdr-Native_GPUI_Mod-059669.svg)](./integrations/herdr/RECIPE.md)

[简体中文](./README.md) · [English](./README.en.md) · [技术架构白皮书](./docs/TECHNICAL_ARCHITECTURE.md) · [视觉与物理动效规范](./docs/DESIGN_SYSTEM.md)

<br />

<img src="./assets/mascot/lumi-board-hero.png" alt="Lumi Board Light Mode Live Capture" width="100%" />
<br />
<img src="./assets/mascot/lumi-board-dark.png" alt="Lumi Board Obsidian Dark Mode Live Capture" width="100%" />

</div>

---

## 1. 快速上手 (Quick Start)

```bash
# 1. 克隆并安装依赖（基于 Bun 单体工作区）
git clone https://github.com/Panda-F/lumi-board.git
cd lumi-board
bun install

# 2. 构建前端并一键启动本地守护进程 + WebSocket 服务 (默认 http://127.0.0.1:43210)
bun run build
bun run start

# 3. 一键注册 MCP 与通用 Skill 到 Codex / Antigravity / OpenClaw，并安装 Herdr 原生插件
bun run lumi setup
bun run lumi herdr install
```

### 常用 `lumi` CLI 命令

```bash
lumi ls                                                    # 终端查看四列实时状态与统计
lumi idea "支持自动截取失败测试帧" --summary "..."          # 秒记灵感进第一列 (~/.lumi/cards/*.md)
lumi spec LUMI-107 --spec "..." --agent codex --branch feat/x  # 补充技术方案晋升至 TODO
lumi progress LUMI-107 --state building --pane t4          # 同步施工状态与 Herdr 终端 ID
lumi verify LUMI-107 --media ./e2e-demo.mp4 --caption "实机录屏" # 强制归档视觉证据并进入待检验
lumi approve LUMI-107                                      # 人类终审盖章，铸造编号铭牌入驻荣誉墙
```

---

## 2. 核心四列闭环与协议守卫

| 泳道 | 卡片形态与交互重心 | 协议级硬性守卫 (`@lumi-board/schema`) |
| :--- | :--- | :--- |
| **1. 想法 (`Idea`)** | 极轻便签态（快捷键 `N` 秒记，悬停一键 `孵化方案 ↗`，废弃灵感移入 `冰封舱`）。 | 未补充技术方案（Spec）禁止直接进入施工列 (`SPEC_REQUIRED`)。 |
| **2. TODO (`Spec & Active`)** | 工程仪表态（`Ready` / `Building` / `Blocked` 三态切换、2px 进度细线、点击 `⌘ t4` 直达 Herdr 终端或一键派单）。 | 与 Herdr OSC 7501 状态对齐，支持拖拽图片/视频直传提测。 |
| **3. 待检验 (`E2E Verify`)** | `16:10` 实机视窗（基于 `HTTP 206 Range` 支持指针横向逐帧刮擦 `<video>`，支持锚定时间码 `带帧打回`）。 | **Proof-of-Work 硬门禁**：无实机截图或视频直接 422 拦截 (`E2E_VISUAL_PROOF_REQUIRED`)。 |
| **4. 已完成 (`Hall of Fame`)** | 典藏交付铭牌 `Edition Plaque`（自动编号 `#001`、耗时统计、6% 钛金指针微高光与 Bento 荣誉展柜）。 | **人类终审权**：禁止 Agent 自行通关 (`HUMAN_SIGNOFF_REQUIRED`)。 |

---

## 3. Lumi（藤原千花原型）伴侣舱与四态图集

严格还原秀知院学生会书记设定，内嵌于顶栏右侧 **Lumi Pod** 胶囊视窗中，随工作流切换四种状态：

<div align="center">
  <img src="./assets/mascot/lumi-states-sheet.png" alt="Lumi Canonical Chika States" width="700" />
</div>

---

## 4. 全栈包结构 (Monorepo Architecture)

```text
lumi-board/
├── apps/
│   └── web/                  # @lumi-board/web：React 19 + Tailwind v4 + Motion 120Hz 实时交互前端
├── packages/
│   ├── schema/               # @lumi-board/schema：Zod 数据契约与四列流转守卫
│   ├── core/                 # @lumi-board/core：Markdown Frontmatter 事实源 + 媒体库 + SQLite WAL/FTS5
│   ├── server/               # @lumi-board/server：本地 HTTP/206 Range/WS 守护进程 + Herdr/Multica 桥接器
│   ├── mcp/                  # @lumi-board/mcp：官方标准 stdio MCP Server（6 大智能体工具）
│   └── cli/                  # @lumi-board/cli：全局 `lumi` 命令行与生态一键安装器
├── integrations/
│   ├── herdr/                # Herdr 原生 Rust GPUI (`gpui-kit`) 四列插件、分屏布局与审阅弹窗
│   └── skills/lumi-board/    # 跨平台通用 SKILL.md
└── docs/                     # 技术架构白皮书与工业视觉/动效规范
```

## 📄 License

[MIT License](./LICENSE)
