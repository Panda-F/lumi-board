<div align="center">

<img src="./assets/mascot/lumi-avatar.png" alt="Lumi (Chika Reference)" width="160" />

# Lumi Board

**AI 时代的个人创意与交付工作台 · Personal AI Engineering Studio**

*94% Apple / Linear 级无彩色光学克制 × 6% Meta Muse 灵动伴侣舱（藤原千花原型 · Lumi）*  
*原生打通 Codex · Claude Code · Antigravity (AGY) · OpenClaw · Multica · Herdr GPUI*

[![License: MIT](https://img.shields.io/badge/License-MIT-111318.svg)](./LICENSE)
[![Agent Protocol](https://img.shields.io/badge/Protocol-MCP_%2B_CLI_%2B_Skill-2563EB.svg)](./docs/TECHNICAL_ARCHITECTURE.md)
[![Herdr Mod](https://img.shields.io/badge/Herdr-Native_GPUI_Mod-059669.svg)](./integrations/herdr/RECIPE.md)

[简体中文](./README.md) · [English](./README.en.md) · [技术架构白皮书](./docs/TECHNICAL_ARCHITECTURE.md) · [视觉与物理动效规范 (v2.0)](./docs/DESIGN_SYSTEM.md)

<br />

<img src="./assets/mascot/lumi-board-hero.png" alt="Lumi Board Light Mode" width="100%" />
<br />
<img src="./assets/mascot/lumi-board-dark.png" alt="Lumi Board Obsidian Dark Mode" width="100%" />

</div>

---

## 1. 核心理念：抓两头，控门禁，去噪音

并行驾驭多个编码智能体（Codex、Claude Code、AGY、OpenClaw）时，个人开发者真正需要的不是臃肿的企业级工单表格，也不是花哨杂乱的玩具面板，而是一套**信噪比极高的四列闭环**：

| 泳道 | 卡片形态与交互重心 | 协议级守卫 (Schema Invariants) |
| :--- | :--- | :--- |
| **1. 想法 (`Idea`)** | **极轻便签态**。快捷键 `N` 或对话顺手秒记原始灵感，零元数据干扰；悬停一键触发 `孵化方案 ↗`。 | 未补充技术路径与验收标准（Spec）前，禁止直接进入施工列。 |
| **2. TODO (`Spec & Active`)** | **工程仪表态**。内建 `Ready` / `Building`（呼吸蓝点 + 2px 分段进度） / `Blocked`（琥珀色阻塞高亮）三态，直连 Git 分支与 Herdr 终端 `⌘ t7`。 | 与 Herdr OSC 7501 终端状态实时联动，消除动静混杂盲区。 |
| **3. 待检验 (`E2E Verify`)** | **16:10 视觉审阅态**。支持**指针横向刮擦（Hover Scrubbing）** 逐帧速览实机录屏，点击展开分屏审阅剧场，支持锚定时间码一键**带帧打回**。 | **Proof-of-Work 硬门禁**：缺少实机截图或录屏的提测请求在协议层直接拦截回弹。 |
| **4. 已完成 (`Hall of Fame`)** | **典藏交付铭牌 (`Edition Plaque`)**。镌刻版本号 `#024`、交付周期与协同智能体，带克制的指针跟随钛金微高光与独立 Bento 展柜视图。 | **人类终审权**：仅限主理人亲自验收归档，禁止 Agent 自行通关。 |

---

## 2. 工业设计与物理动效体系 (v2.0)

详见 [docs/DESIGN_SYSTEM.md](./docs/DESIGN_SYSTEM.md)：

- **OKLCH 感知无彩色阶梯**：提供 `Studio Alabaster`（浅色暖纸 `#F6F5F3`）与 `Obsidian Zinc`（深色曜石 `#0B0C0E`）双主题；浅色采用 `0.5px` 光学阴影框代替生硬粗描边，深色采用顶边 `inset 1px` 高光切边（Specular Rim）。
- **Contained Playfulness（Lumi 伴侣舱）**：严格遵循**藤原千花（秀知院学生会书记）** 经典设计（浅樱花粉顺直中长发、齐刘海正中央纯黑丝带蝴蝶结、黑白水手领秀知院制服），封装于顶栏右侧类 Dynamic Island × Meta Muse Charm 的灵动舱中，随四列状态切换**灵光 / 福尔摩斯侦探帽 / 吐槽纸折扇（ハリセン） / 庆功拉面**四种形态：

<div align="center">
  <img src="./assets/mascot/lumi-states-sheet.png" alt="Lumi Canonical Chika States" width="720" />
</div>

- **120Hz 四级弹簧物理引擎 (`motion/react`)**：区分临界阻尼机械快门（`spring.snappy`, $\zeta \approx 1.01$）、跨列共享几何体投影（`spring.spatial`）、门禁拦截顿挫回弹（`spring.detent`）与伴侣微动效（`spring.muse`）。

---

## 3. 快速本地运行

```bash
# 安装工作区依赖
bun install

# 启动 Lumi Studio 交互界面 (http://127.0.0.1:5173)
bun run dev

# 校验 Herdr 原生 GPUI 插件
herdr-app check integrations/herdr/mods/lumi-board
```

---

## 4. 仓库结构

```text
lumi-board/
├── apps/
│   └── web/                       # Lumi Studio 主界面 (React 19 + Tailwind v4 + Motion 弹簧物理)
├── packages/
│   └── schema/                    # @lumi-board/schema：核心卡片模型与 Proof-of-Work 门禁校验器
├── integrations/
│   ├── herdr/                     # Herdr 原生 GPUI-kit 看板插件、分屏布局与 RECIPE.md
│   └── skills/lumi-board/         # 面向 Codex / Claude / AGY / OpenClaw 的通用 SKILL.md
├── assets/mascot/                 # 藤原千花原型 Lumi 透明立绘、四态图集与实机 Retina 截图
└── docs/                          # 技术架构白皮书与 v2.0 视觉/动效工程规范
```

## 📄 License

[MIT License](./LICENSE)
