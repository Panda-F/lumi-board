<div align="center">

<img src="./assets/mascot/lumi-avatar.png" alt="Lumi Mascot" width="180" />

# Lumi Board 🎀

**AI 时代的个人创意与交付看板 · Your Ambient AI Companion Kanban**

*Apple 级空间毛玻璃精密质感 × Meta Muse 级灵动治愈伴侣（露米 Lumi）*  
*无缝连接 Codex · Claude Code · Antigravity (AGY) · OpenClaw · Multica · Herdr*

[![License: MIT](https://img.shields.io/badge/License-MIT-FF6B9E.svg)](./LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-0071E3.svg)](./CONTRIBUTING.md)
[![Protocol: MCP + CLI](https://img.shields.io/badge/Agent_Protocol-MCP_%2B_CLI_%2B_Skill-8B5CF6.svg)](./docs/TECHNICAL_ARCHITECTURE.md)
[![Herdr: Native GPUI Mod](https://img.shields.io/badge/Herdr-GPUI_Native_Mod-10B981.svg)](./integrations/herdr/RECIPE.md)

[简体中文](./README.md) · [English](./README.en.md) · [技术架构白皮书](./docs/TECHNICAL_ARCHITECTURE.md) · [视觉与动效设计系统](./docs/DESIGN_SYSTEM.md)

<br />

<img src="./assets/mascot/lumi-board-hero.png" alt="Lumi Board Showcase" width="100%" />

</div>

---

## ✨ 为什么做 Lumi Board？

进入多智能体并行编码时代，个人开发者的瓶颈早已不再是“手写每一行代码”，而是**注意力碎片化**与**虚假完成幻觉**：
- 散落在无数对话窗口里的灵光一现，转头就忘；
- 3 个终端同时跑着 Codex、Claude Code 和 AGY，分不清谁在狂飙、谁卡在权限确认；
- Agent 自信满满汇报“全部测试通过”，打开页面却发现样式错位、交互没通；
- 完成了几十个酷炫特性，却只剩下一堆冰冷关闭的终端标签页，毫无正反馈。

**Lumi Board** 重新定义了“人机协同”的个人工作台：**人类只抓最性感的「源头创意」与「终端视觉验收」，把中间繁琐的方案拆解与编码执行交给 AI 军团，并由秀知院书记气质的看板娘 Lumi（露米 🎀）全程陪伴督工与撒花庆典。**

---

## 🏛️ 核心四列工作流哲学（纵向极简，内藏乾坤）

| 列序 | 泳道名称 | 核心职责与协议守卫（Invariants & Guards） |
| :---: | :--- | :--- |
| **第一列** | **💡 想法 (`Idea`)** | **零摩擦灵感捕手**。随时通过快捷键、语音或对话中的 Agent 顺手记录最原始的脑洞；支持一键唤醒 **「Lumi 方案孵化」** 补齐技术路径与验收标准。 |
| **第二列** | **🛠️ TODO (`Spec & Active`)** | **方案就绪与实时施工舱**。承载已有技术方案（Spec）的任务，内建三态微胶囊与呼吸光环：<br>• `📋 Ready`：方案就绪待认领<br>• `⚡ Building`：Agent 正在施工（联动 Git Worktree 与 Herdr 终端窗格）<br>• `🚨 Blocked`：Agent 阻塞求救，Lumi 举旗提醒 |
| **第三列** | **🔍 待检验 (`E2E Verify`)** | **铁面无私的端到端视觉门禁（Proof-of-Work Gate）**。Agent 提测移入本列时，**协议层强制要求附带实机截图（`.png/.webp`）或端到端录屏（`.mp4/.webm`）**，无图无真相直接拦截！支持视频悬停逐帧预览与**圈选带帧打回**。 |
| **第四列** | **👑 已完成 (`Hall of Fame`)** | **专属于你的荣耀陈列墙**。仅限人类主理人亲自盖章通关！通过瞬间触发 **Lumi 火漆盖章仪式**，自动将实机高光画面铸造为全息纪念成就卡（附带协同 Agent 阵容、耗时与拉面贺词 🍜）。 |

---

## 🎀 认识你的看板伴侣：Lumi（露米）

> *“没传实机截图就想溜进「待检验」？被名侦探露米当场抓获啦！🔍🎀”*

Lumi Board 摒弃了传统项目管理工具冰冷的电子表格感，将 **90% Apple Human Interface 的毛玻璃克制留白** 与 **10% Meta Muse 式的触感潮玩生命力** 融为一体。露米会随四列流转实时切换剧场形态：

<div align="center">
  <img src="./assets/mascot/lumi-states-sheet.png" alt="Lumi 4 Workflow States" width="760" />
  <p><em>左上：💡 想法闪光态 · 右上：🕵️‍♀️ TODO 侦探督工态 · 左下：🔍 待检验放大镜验货态 · 右下：🏆 荣誉墙奖杯与拉面庆功态</em></p>
</div>

---

## 🔌 全生态智能体与平台互联

Lumi Board 采用 **Local-First 双模存储内核（Markdown 事实源 + SQLite 派生高速索引）**，天然打通你的整套 AI 工具链：

1. **主流编码 Agent 全覆盖（Codex · Claude Code · Antigravity/AGY · OpenClaw · Cursor）**
   - **MCP Server (`@lumi-board/mcp`)**：标准化暴露灵感录入、方案晋升、施工心跳与强制带图提测工具。
   - **Portable Skill ([`SKILL.md`](./integrations/skills/lumi-board/SKILL.md)) + CLI (`lumi`)**：零侵入挂载到各家 Agent 与终端 Hook 中。
2. **与 Multica 双向互通有无（`@lumi-board/bridge-multica`）**
   - 第一列私人脑洞默认本地保密；推进 `TODO` 后可双向镜像至团队 **Multica** Issue 面板调度远端/本地 Runtime；Multica Agent 完工后自动落入 Lumi `待检验` 接受你的视觉终审，通关后可一键沉淀复用 Skill。
3. **Herdr 原生 GPU 可视化集成（[`integrations/herdr`](./integrations/herdr/RECIPE.md)）**
   - 针对 **Herdr** 基于 Rust **GPUI**（无 WebView）的底层特性，专门提供原生 `gpui-kit` 插件与分屏布局：实时映射 OSC 7501 终端状态（`working` / `blocked` / `done`），**点击看板卡片瞬间聚焦对应 Agent 终端窗格**！

---

## 📂 仓库目录结构

```text
lumi-board/
├── assets/mascot/                 # Lumi 原创高精透明立绘、四态表情矩阵与概念主视觉
├── docs/
│   ├── TECHNICAL_ARCHITECTURE.md  # 竞品调研、盲区补齐、Local-First 架构与多端互联规范
│   └── DESIGN_SYSTEM.md           # Apple × Meta Muse 色彩、材质、弹簧物理动效与角色剧场规范
├── packages/
│   └── schema/                    # @lumi-board/schema：核心卡片模型与 Proof-of-Work 门禁校验器
├── integrations/
│   ├── herdr/                     # Herdr 原生 GPUI-kit 看板插件、布局配置与 RECIPE.md
│   └── skills/lumi-board/         # 面向 Codex / Claude / AGY / OpenClaw 的通用 SKILL.md
├── AGENTS.md                      # 仓库智能体协作守则
├── CONTRIBUTING.md                # 开源贡献指南（含视觉证据 PR 规范）
└── LICENSE                        # MIT 开源协议
```

---

## 🗺️ 开源迭代路线图 (Roadmap)

- [x] **Milestone 0 · 产品调研、完整架构规范与 Lumi 视觉体系确立**
  - [x] 五大 AI 看板流派调研与六大工作流断层补齐方案
  - [x] Apple × Meta Muse 设计系统与 Lumi（露米）角色资产生成
  - [x] `@lumi-board/schema` 状态机守卫、通用 Agent Skill 与 Herdr GPUI 原生插件原型
- [ ] **Milestone 1 · Local-First 核心引擎与 Lumi Studio 主应用**
  - [ ] `@lumi-board/core` & `@lumi-board/server`（`.lumi/cards/*.md` + SQLite WAL + WebSocket）
  - [ ] `apps/web` 四列毛玻璃看板、E2E 视频悬停逐帧审阅器、带帧打回与荣誉墙盖章动效
- [ ] **Milestone 2 · 全智能体连接器 (`@lumi-board/mcp` + `lumi` CLI)**
  - [ ] 一键注入配置：`npx lumi-board setup codex|claude|agy|openclaw`
- [ ] **Milestone 3 · Multica 实时桥接器与 Herdr 悬浮抽屉增强**
  - [ ] `@lumi-board/bridge-multica` Issue & Skill 双向同步
  - [ ] 荣誉墙周度/赛季 Bento 陈列架与分享卡片导出

---

## 🤝 参与共建 (Contributing)

欢迎任何对 **AI 原生工作流、Apple 级微交互动效、MCP 智能体生态、Herdr Mod** 感兴趣的朋友提交 Issue 与 PR！请参阅 [CONTRIBUTING.md](./CONTRIBUTING.md) 了解详情。

## 📄 开源协议 (License)

本项目基于 [MIT License](./LICENSE) 协议开源。
