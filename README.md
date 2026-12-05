<div align="center">

<img src="./assets/mascot/lumi-avatar.png" alt="Lumi (Chika Fujiwara Desktop Pet)" width="148" />

# Lumi Board & Chika Desktop Pet

**独立千花书记 macOS 透明穿透桌宠 × Herdr 原生 Rust GPUI 四列个人看板**

*桌面常驻灵动伴侣（`LumiPet.app`） + 终端工作流内的 120fps 原生看板插件（`mods/lumi-board`）*  
*共享 `~/.lumi/` 双模事实源 · 原生打通 Codex · Claude Code · Antigravity (AGY) · OpenClaw · Multica*

[![Release](https://img.shields.io/badge/Release-v1.2.0-111318.svg)](https://github.com/Panda-F/lumi-board/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-525866.svg)](./LICENSE)
[![macOS Pet](https://img.shields.io/badge/macOS_Pet-Swift_AppKit_%2B_Liquid_Glass-FF375F.svg)](./apps/pet/macos/LumiPetHost.swift)
[![Herdr Plugin](https://img.shields.io/badge/Herdr-Native_GPUI_Plugin-059669.svg)](./integrations/herdr/RECIPE.md)
[![Agent Protocol](https://img.shields.io/badge/Protocol-MCP_%2B_CLI_%2B_Skill-2563EB.svg)](./packages/mcp/src/index.ts)

[简体中文](./README.md) · [English](./README.en.md) · [技术架构白皮书](./docs/TECHNICAL_ARCHITECTURE.md) · [视觉与物理动效规范](./docs/DESIGN_SYSTEM.md) · [Herdr 插件说明](./integrations/herdr/RECIPE.md)

<br />

<img src="./assets/mascot/herdr-kanban-shot.png" alt="Herdr Native GPUI 4-Column Kanban Live Capture" width="100%" />

<br /><br />

<img src="./assets/mascot/lumi-pet-shot.png" alt="Standalone macOS Chika Fujiwara Desktop Pet" width="420" />

</div>

---

## 1. 双核产品形态：独立桌宠 + Herdr 原生看板插件

1. **独立藤原千花 macOS 桌宠（`apps/pet` -> `LumiPet.app`）**
   - **真像素级鼠标穿透**：基于 Swift 6 `NSPanel (.nonactivatingPanel)` + 30Hz 全局命中矩阵检测，透明背景 100% 穿透不挡代码编辑器，鼠标移至千花身上瞬间弹出 **iOS 26 Liquid Glass 六宫格悬浮舱**。
   - **有灵魂的社区级桌宠玩法**：顶部菜单栏 `🎀` 驻留、任意拖拽记忆坐标、摸头杀（上 38% 区域加好感 ♡）与戳一戳互动、**书记舞 (`Chika Dance`)**、`Lv. / ♡ 好感 / 🍜 拉面币` 养成投喂、猜拳小游戏、**25 分钟卡片伴读番茄钟**、1 秒气泡记灵感，以及看板通关撒花播报。
2. **零服务依赖的 Herdr 原生 GPUI 四列插件（`integrations/herdr/mods/lumi-board`）**
   - 直接通过 `watchFolder("~/.lumi/cards")` + `lumi ls --json` 毫秒级读写本地 Markdown/SQLite，无需后台常驻 Web 服务即可独立运行。
   - 原生支持顶部快速记灵感、立项 Spec 弹窗并一键 `tab.new` 拉起 **Claude Code / Codex / Antigravity** 终端、`pane.focus` 瞬移阻塞终端、`pickFiles` 实机截图归档、GPUI `image()` 原生缩略图与大图审阅打回/盖章通关。

---

## 2. 快速上手 (Quick Start)

```bash
# 1. 克隆并安装依赖（基于 Bun 单体工作区）
git clone https://github.com/Panda-F/lumi-board.git
cd lumi-board
bun install

# 2. 编译并启动独立 macOS 千花桌宠 (LumiPet.app)
bun run build:pet
bun run pet

# 3. 一键安装 Herdr 原生 GPUI 看板插件 + 注册 Codex / AGY / OpenClaw MCP & Skill
bun run lumi setup
bun run lumi herdr install
bun run lumi herdr open
```

### 常用 `lumi` CLI 命令

```bash
lumi pet                                                    # 启动独立 macOS 千花桌宠 (LumiPet.app)
lumi herdr open                                             # 在 Herdr 中打开或聚焦「Lumi 看板」标签页
lumi ls                                                     # 终端查看四列实时状态与统计 (--json 输出结构化数据)
lumi idea "支持自动截取失败测试帧" --source "千花桌宠"       # 秒记灵感进第一列 (~/.lumi/cards/*.md)
lumi spec LUMI-107 --spec "..." --agent codex               # 补充技术方案晋升至 TODO
lumi progress LUMI-107 --state building --pane t4           # 同步施工状态与 Herdr 终端 ID
lumi verify LUMI-107 --media ./e2e-shot.png --caption "..." # 强制归档视觉证据并进入待检验
lumi approve LUMI-107                                       # 人类终审盖章，铸造编号铭牌入驻荣誉墙（桌宠同步奖励拉面币！）
```

---

## 3. 核心四列闭环与协议守卫

| 泳道 | 卡片形态与交互重心 | 协议级硬性守卫 (`@lumi-board/schema`) |
| :--- | :--- | :--- |
| **1. 想法 (`Idea`)** | 极简标题 + 标签（支持桌宠 💡 气泡秒记、Herdr 顶栏秒记，点击 `立项 →` 呼出 Spec 孵化弹窗）。 | 未补充技术方案（Spec）禁止直接进入施工列 (`SPEC_REQUIRED`)。 |
| **2. TODO (`Spec & Active`)** | 实时对齐 Herdr `agents()` OSC 7501 状态染色（`待开工` / `施工中` / `待确认`），点击 `⌘ t4` 直跳终端或 `▶ 派单终端`。 | 支持 `pickFiles` 选图直传提测；终端阻塞时桌宠千花主动提醒。 |
| **3. 待检验 (`E2E Verify`)** | 原生展示端到端实机截图 / 视频 QuickLook 封面帧，支持大图 Lightbox 审阅与填写原因一键打回返工。 | **Proof-of-Work 硬门禁**：无实机截图或录屏直接拦截 (`E2E_VISUAL_PROOF_REQUIRED`)。 |
| **4. 已完成 (`Hall of Fame`)** | 典藏交付铭牌 `EDITION #001`（自动编号、耗时统计、封面快照），触发千花桌宠礼花与 `+2 🍜` 拉面币奖励。 | **人类终审权**：禁止 Agent 自行通关 (`HUMAN_SIGNOFF_REQUIRED`)。 |

---

## 4. 藤原千花（Lumi）五态立绘设定集

严格遵从秀知院学园学生会书记设定（浅樱粉色 `#FADCE6` 齐刘海长直发、正中哑光黑蝴蝶结、黑白水手服制服），无闪烁 RGBA 预解码切换：

<div align="center">
  <img src="./assets/mascot/lumi-states-sheet.png" alt="Lumi Canonical Chika States" width="700" />
</div>

---

## 5. 全栈包结构 (Monorepo Architecture)

```text
lumi-board/
├── apps/
│   ├── pet/                  # @lumi-board/pet：Swift 6 AppKit 透明穿透宿主 + Liquid Glass 独立千花桌宠 (LumiPet.app)
│   └── web/                  # @lumi-board/web：可选独立 Web Studio 画布（支持 HTTP 206 视频逐帧刮擦）
├── integrations/
│   ├── herdr/                # 主力看板界面：Herdr 原生 Rust GPUI (`gpui-kit`) 四列看板插件与分屏布局
│   └── skills/lumi-board/    # 跨平台通用 SKILL.md（Codex / Claude Code / AGY / OpenClaw）
├── packages/
│   ├── schema/               # @lumi-board/schema：Zod 数据契约与四列流转守卫
│   ├── core/                 # @lumi-board/core：~/.lumi/cards/*.md 事实源 + 媒体库 + SQLite WAL/FTS5
│   ├── cli/                  # @lumi-board/cli：全局 `lumi` 命令行（桌宠启动、Herdr 安装与卡片全生命周期）
│   ├── mcp/                  # @lumi-board/mcp：官方标准 stdio MCP Server（6 大智能体工具）
│   └── server/               # @lumi-board/server：可选本地 HTTP/WS 守护进程与 Multica 双向同步桥
└── docs/                     # 技术架构白皮书与工业视觉/动效规范
```

## 📄 License

[MIT License](./LICENSE)
