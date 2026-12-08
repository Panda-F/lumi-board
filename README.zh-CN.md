<div align="center">

<img src="./assets/mascot/lumi-avatar.png" alt="Lumi (Chika Fujiwara Desktop Pet)" width="148" />

# Lumi Board & 千花独立桌宠

**独立藤原千花 macOS 透明穿透桌宠 (`LumiPet.app`) × Herdr 原生 Rust GPUI 四列个人看板插件**

*120Hz 连续阻尼弹簧桌面伴侣 + 零后台依赖的 Herdr 原生 GPUI 看板插件（`mods/lumi-board`）*  
*共享 `~/.lumi/` 本地优先事实源 · 原生打通 Codex · Claude Code · Antigravity (AGY) · OpenClaw · Multica*

[![Release](https://img.shields.io/badge/Release-v1.3.0-111318.svg)](https://github.com/Panda-F/lumi-board/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-525866.svg)](./LICENSE)
[![macOS Pet](https://img.shields.io/badge/macOS_Pet-Swift_6_AppKit_%2B_120Hz_Springs-FF375F.svg)](./apps/pet/macos/LumiPetHost.swift)
[![Herdr Plugin](https://img.shields.io/badge/Herdr-Native_Rust_GPUI_Plugin-059669.svg)](./integrations/herdr/RECIPE.md)
[![Agent Protocol](https://img.shields.io/badge/Protocol-MCP_%2B_CLI_%2B_Skill-2563EB.svg)](./packages/mcp/src/index.ts)

[English](./README.md) · **简体中文** · [Herdr 插件说明](./integrations/herdr/RECIPE.md) · [技术架构白皮书](./docs/TECHNICAL_ARCHITECTURE.md) · [视觉与物理动效规范](./docs/DESIGN_SYSTEM.md)

<br />

<img src="./assets/mascot/herdr-kanban-shot.png" alt="Herdr 原生 Rust GPUI 四列看板实机截图" width="100%" />

<br /><br />

<img src="./assets/mascot/lumi-pet-shot.png" alt="独立 macOS 藤原千花透明穿透桌宠" width="420" />

</div>

---

## 1. 双核产品形态（默认英文 · 支持一键切换简体中文）

1. **🎀 独立藤原千花 macOS 桌宠（`apps/pet` -> `LumiPet.app`）**
   - **真像素级鼠标穿透**：基于 Swift 6 `NSPanel (.nonactivatingPanel)` + 30Hz 全局鼠标命中检测，透明区域 100% 穿透不挡编辑器；光标靠近千花自动柔和展开 **iOS 26 Liquid Glass 六宫格悬浮舱**。
   - **120Hz 连续阻尼弹簧物理引擎**：无任何 DOM 重挂载跳帧，支持双谐波呼吸、光标视线偏头跟随、提溜拖拽钟摆惯性、落地软弹缓冲、五态立绘微升交叉溶解、**书记舞 (`Chika Dance`)**、摸头好感度（`♡`）、拉面币（`🍜`）投喂、猜拳小游戏、**25 分钟卡片伴读番茄钟**与 1 秒气泡记灵感。
2. **📋 零服务依赖的 Herdr 原生 GPUI 四列看板插件（`integrations/herdr/mods/lumi-board`）**
   - 直接运行于 Herdr 的 Rust **GPUI** 渲染引擎（`gpui-kit`），通过 `watchFolder("~/.lumi/cards")` + `lumi` CLI 直接读写本地数据，**无任何虚假自动造数**。
   - **真实终端会话自动探测**：通过 `agents()` 实时发现你当前在 Herdr 中真实运行的智能体终端（如 `t1` Antigravity / Claude Code / Codex），支持一键聚焦（`pane.focus`）或点击 `+ Track / + 纳管` 直接绑定进 `TODO` 列。
   - **中英双语实时同步切换**：点击 Herdr 顶栏右侧的 `中文 / EN` 按钮（或 macOS 顶部菜单栏 `🎀 -> Switch to 简体中文`），看板插件与桌面千花将同步切换中英文界面并持久化至 `~/.lumi/settings.json`。

---

## 2. 快速上手 (Quick Start)

```bash
# 1. 克隆并安装依赖（Bun 工作区）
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
lumi herdr open                                             # 在 Herdr 中打开或聚焦看板标签页
lumi lang [en|zh|toggle]                                    # 一键切换语言（默认 en 英文，支持切换 zh 简体中文）
lumi ls                                                     # 查看四列真实卡片与统计 (--json 输出结构化数据)
lumi idea "支持 Homebrew Cask 一键分发"                      # 秒记真实灵感进第一列 (~/.lumi/cards/*.md)
lumi spec LUMI-101 --spec "..." --agent codex --pane t1     # 补充技术方案晋升至 TODO
lumi progress LUMI-101 --state building --pane t1           # 同步施工状态与真实 Herdr 终端 ID
lumi verify LUMI-101 --media ./e2e-shot.png --caption "..." # 强制归档视觉证据并进入待检验
lumi approve LUMI-101                                       # 人类终审盖章入驻荣誉墙（桌宠同步撒花并奖励拉面币！）
lumi rm LUMI-101                                            # 删除单张卡片（或使用 `lumi clear --yes` 清空看板）
```

---

## 3. 核心四列闭环与协议守卫

| 泳道 | 卡片形态与交互重心 | 协议级硬性守卫 (`@lumi-board/schema`) |
| :--- | :--- | :--- |
| **1. 想法 (`Idea`)** | 顶栏输入框或桌宠 `💡` 气泡秒记真实灵感；点击 `立项 →` 弹出技术方案对话框并支持直接拉起新终端开工。 | 未补充技术方案（Spec）禁止进入施工列 (`SPEC_REQUIRED`)。 |
| **2. TODO (`Spec & Active`)** | 自动发现并对齐 Herdr 真实运行中的 `agents()` 终端状态染色，点击 `⌘ t1` 瞬移对应终端，支持 `pickFiles` 选图提测。 | 仅在终端真实存活时展示 `⌘ tN`，彻底杜绝失效假终端标签。 |
| **3. 待检验 (`Verify`)** | GPUI 原生展示真实端到端截图 / 视频 QuickLook 封面帧，支持大图 Lightbox 审阅、打回返工或删除卡片。 | **Proof-of-Work 硬门禁**：无实机截图或录屏直接拦截 (`E2E_VISUAL_PROOF_REQUIRED`)。 |
| **4. 已完成 (`Done`)** | 典藏交付铭牌 `EDITION #001`，人类点击 `✓ 通过` 瞬间触发桌面千花礼花与 `+50 XP / +2 🍜` 奖励。 | **人类终审权**：禁止 Agent 自行通关 (`HUMAN_SIGNOFF_REQUIRED`)。 |

---

## 4. 藤原千花（Lumi）五态立绘设定集

<div align="center">
  <img src="./assets/mascot/lumi-states-sheet.png" alt="Lumi Canonical Chika States" width="700" />
</div>

---

## 5. 全栈包结构 (Monorepo Architecture)

```text
lumi-board/
├── apps/
│   └── pet/                  # @lumi-board/pet：Swift 6 AppKit 透明穿透宿主 + 120Hz 物理弹簧独立千花桌宠 (LumiPet.app)
├── integrations/
│   ├── herdr/                # Herdr 原生 Rust GPUI (`gpui-kit`) 四列看板插件（支持实时终端发现与 EN/中文切换）
│   └── skills/lumi-board/    # 跨平台通用 SKILL.md（Codex / Claude Code / AGY / OpenClaw）
├── packages/
│   ├── schema/               # @lumi-board/schema：Zod 数据契约与四列流转守卫
│   ├── core/                 # @lumi-board/core：~/.lumi/cards/*.md 事实源 + 语言配置 + SQLite WAL/FTS5
│   ├── cli/                  # @lumi-board/cli：全局 `lumi` 命令行（桌宠、Herdr 插件、中英切换、增删改查）
│   ├── mcp/                  # @lumi-board/mcp：官方标准 stdio MCP Server（6 大智能体工具）
│   └── server/               # @lumi-board/server：可选无头 REST/WS 守护进程与 Multica 双向同步桥
└── docs/                     # 技术架构白皮书与工业视觉/动效规范
```

## 📄 License

[MIT License](./LICENSE)
