# Lumi Board 技术架构与产品方案白皮书 (v1.2 双核终局架构)

> **核心架构范式**：**独立藤原千花 macOS 桌面宠物 (`LumiPet.app`) × Herdr 原生 Rust GPUI 四列看板插件 (`mods/lumi-board`)** —— 两者围绕统一的本地优先 `~/.lumi/` 双模事实源（Markdown Frontmatter + SQLite WAL/FTS5 + Media Vault）毫秒级双向联动，并通过 **MCP + CLI + Portable Skill** 无侵入打通 **Codex / Claude Code / Antigravity (AGY) / OpenClaw** 与 **Multica**。

---

## 1. 竞品与生态技术方案深度调研

围绕“人类开发者 × 并行 AI Coding Agents”的任务编排与可视化，目前业界主要演化出五种技术流派。我们对它们进行了底层架构拆解（含本机已安装的 **Herdr** 实机运行时分析）：

### 1.1 五大主流方案横向对比

| 维度 | **Multica** (`multica-ai/multica`) | **Herdr 看板生态** (`herdr.dev` / `herdr-board`) | **Vibe Kanban** (本地运行器流派) | **Linear + MCP** (现代云端看板) | **Obsidian Kanban / 本地 Markdown** |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **核心定位** | 团队级人机协同 Issue 平台 | Agent 原生终端复用器 + GPU 面板 | 本地多分支 Agent 任务启动器 | 现代研发团队项目管理标杆 | 个人知识库与纯文本卡片 |
| **技术栈** | Go (`chi` + `sqlc`) + PostgreSQL (`pgvector`) + WebSockets + Next.js / Electron + `multica` CLI Daemon | Rust **GPUI** 原生渲染 + `herdr-core (hc)` 守护进程 + `gpui-kit` JS Mod（**无 DOM/WebView**） | Node/Rust 本地服务 + Git Worktree + 内嵌 Web 终端 | 云端专有后端 + GraphQL + Sync Engine + 官方 MCP | 本地 `.md` 文件 + 前端插件解析 |
| **Agent 接入方式** | `multica daemon` 拉起 CLI + `multica-cli` Skill | OSC 7501 终端状态协议（`working/blocked/done/idle`）+ `hc` CLI / Socket | 由看板自身负责 `spawn` 各家 CLI | MCP Server 被动暴露 Issue 读写工具 | 无原生协议，依赖 Agent 直接改文件 |
| **多媒体与端到端验证** | 普通评论附件，无强制端到端视觉门禁 | 仅支持静态图片（`image()`）与原生属性动画，**不支持 HTML5 视频流与复杂画布批注** | 侧重 Git Diff 代码审查，缺少 UI/E2E 视频门禁 | 支持上传截图/视频，但无针对 Agent 提测的硬性门禁 | 仅本地静态图片引用 |
| **部署复杂度与心智负担** | **重**（需 Docker Compose、PostgreSQL、服务端常驻） | **极轻**（单机原生 GPU 窗口，毫秒级热更新） | **中轻**（`npx` 本地启动，但强绑定其终端托管模式） | **轻但封闭**（SaaS 订阅、无本地优先文件主权） | **极轻**（零服务，但缺乏结构化状态机） |

### 1.2 核心架构洞察（决定技术选型的关键事实）

1. **为什么不能直接照搬 Multica 的重后端？**
   Multica 为多人多机共享设计了 `Go + PostgreSQL + Daemon` 架构，对于**个人看板**而言过重；更重要的是，Multica 的核心模型是严肃的“工单（Issue）”，缺少从个人灵光一现（想法）到端到端视觉验收（待检验）再到个人成就沉淀（荣誉墙）的情绪闭环。但 Multica 的 **Unified Agent Event Taxonomy** 与 **CLI + Skill 双驱模式**非常值得借鉴，且我们应将其作为“团队任务上游/下游源”实现双向同步。
2. **Herdr 集成的关键技术真相（基于 `herdr-app` GPUI 规范）：**
   Herdr 并非 Electron 应用，而是基于 Rust **GPUI** 构建的原生 GPU 界面。其插件系统（`~/.config/herdr-app/mods/` 与 `layouts/`）使用 `gpui-kit` JS 描述原生弹性布局（`div()`, `v_flex()`, `h_flex()`），**不支持 `<iframe>`、HTML、CSS 或 WebView**，但原生支持 `fetch()`、`exec()`、`watchFolder()`、`image()` 以及与终端窗格联动的 `agents()` / `run("pane.focus")`。
   - **结论**：如果把 Lumi Board 做成纯前后端耦合的单体 Web 应用，就**永远无法优雅进入 Herdr**！必须采用 **“本地核心引擎（`lumi-core`）与多端视图层解耦”** 架构：Web/桌面端负责极致视听交互（E2E 视频逐帧批注、粒子庆典、Lumi 高精交互），Herdr Mod 负责终端工作流内的原生 120fps 实时态势感知与一键跳转终端窗格。
3. **Agent 接入必须“推拉结合（Non-Intrusive First）”：**
   开发者有时希望在看板里点击卡片直接拉起 Codex / Claude Code；更多时候开发者**已经在** Antigravity (AGY)、Codex、Claude Code 或 OpenClaw 会话中聊天写代码，希望顺手把新点子记入看板、或让当前 Agent 把做完的结果连同截图推上“待检验”。因此不能像 Vibe Kanban 那样强迫所有 Agent 都由看板启动，而必须提供 **MCP + CLI + Portable Skill** 三位一体的无侵入接入协议。

---

## 2. 完善原始想法：六大关键盲区与补齐设计

你的原始四列模型（`想法` $\rightarrow$ `TODO` $\rightarrow$ `待检验` $\rightarrow$ `已完成`）非常符合 AI 时代“人类抓两头（创意与验收），AI 干中间（方案与实现）”的本质！但在真实高频使用中会出现 6 个断层，我们将其精准补齐，同时**严格保持四列极简视觉骨架不变**：

### 2.1 盲区一：`TODO` 列内“静态待办”与“动态施工”混杂
- **痛点**：已经有技术方案但还没开工的任务，与 3 个 Agent 正在并行狂飙的任务混在同一列，加上 Agent 卡住需要人工授权（Blocked）时缺乏醒目区分，容易造成调度盲区。
- **完善方案（保持四列，引入胶囊微状态 + 呼吸光环）**：
  `TODO` 列内部不拆新列，而是为卡片赋予三态微胶囊（并与 Herdr 的 OSC 7501 状态对齐）：
  - `📋 Ready（待开工）`：技术方案与验收标准已就绪，随时可指派给任意 Agent。
  - `⚡ Building（施工中）`：显示当前主责 Agent 徽章（Codex / Claude / AGY / OpenClaw）、实时子步骤进度条、关联 Git 分支及 Herdr 终端地址（如 `t7`）。
  - `🚨 Needs You（求救阻塞）`：Agent 遇到权限审批、设计分歧或报错阻塞，卡片泛起柔和琥珀色脉冲，Lumi 切换为“举旗提醒”姿态。

### 2.2 盲区二：`想法` $\rightarrow$ `TODO` 缺少“方案孵化仪式”
- **痛点**：一句话灵感（如“给博客加个丝滑的阅读进度指示器”）如果直接拖进 `TODO`，由于缺少技术边界和验收定义，Agent 极易自由发挥跑偏。
- **完善方案（Spec 孵化器 / Lumi 追问模式）**：
  在 `想法` 卡片上提供 **「让 Lumi 梳理方案 (Draft Spec)」** 动作（可调用本地 CLI 或由当前连接的 Agent 执行 MCP 工具 `lumi_propose_spec`），自动生成轻量三段式结构：
  1. **技术路径（Approach）**
  2. **影响范围（Scope & Repo）**
  3. **端到端检验清单（E2E Verification Plan）** —— 明确约定稍后进入第三列必须提供什么截图或录屏。

### 2.3 盲区三：`待检验` 缺少“无图无真相硬门禁”与“打回返工闭环”
- **痛点**：AI Agent 经常自信宣布“已修复并通过测试”，但实际页面样式崩坏或交互失效；此外，人类验收发现小瑕疵时，手动去终端贴图描述非常割裂。
- **完善方案（Proof-of-Work 协议门禁 + 视频帧批注打回）**：
  1. **硬性提测门禁（Schema Gate）**：Agent 调用 `lumi_submit_for_verification` 将卡片移入 `待检验` 时，**协议层强制校验 `evidence[]` 非空**（至少包含一张 `.png/.webp` 实机截图、一段 `.mp4/.webm` E2E 录屏，或 Playwright Trace 包 + 预览地址/复现命令）。缺少视觉证据的提测会被 Lumi 当场拦截并要求补测！
  2. **一键圈选打回（Reject & Rework Loop）**：在 `待检验` 列预览截图或暂停视频某帧时，支持直接框选/写下一句批注并点击 **「打回微调」**：卡片自动弹回 `TODO (Building)`，并将带批注的帧路径与修改意见通过 Herdr `hc send` / Multica Comment / MCP 待办队列精准喂回原 Agent！
  3. **人类终审权（Human-Only Sign-off）**：默认禁止任何 Agent 自行将卡片从 `待检验` 移入 `已完成`——第四列神圣不可侵犯，必须由你亲自盖章通过。

### 2.4 盲区四：多 Agent 并行写同一仓库时的代码冲突
- **痛点**：两个 `TODO` 任务同时改一个仓库，文件互相覆盖。
- **完善方案（原生 Worktree 与会话寻址绑定）**：
  卡片元数据原生内建 `workspace` 绑定（`repoPath`、`branch`、`worktreePath`、`herdrSpaceId`、`herdrTerminalId`、`agentSessionId`），天然兼容 Herdr 的 `~/.herdr/worktrees` 与 Codex `--worktree` 隔离机制。

### 2.5 盲区五：`已完成` 荣誉墙随时间膨胀后的视觉疲劳
- **痛点**：半年攒下 300 张完成卡片后，第四列如果只是普通列表，会变成毫无荣誉感的“历史垃圾桶”。
- **完善方案（盲盒级成就卡铸造 + 赛季陈列架）**：
  - **盖章铸造仪式（Minting Ritual）**：点击「验收通过」瞬间，Lumi 盖下专属火漆/全息印章（`🎀 Lumi Verified`），自动提取 `待检验` 中最惊艳的封面截图/动图，浓缩生成一张**拍立得/毛玻璃质感成就卡（Trophy Card）**，记录协同的 Agent 阵容、耗时、代码增量与提炼出的可复用 Skill。
  - **近期高光 + 荣誉展柜（Bento Hall of Fame）**：第四列默认展示本周/本月闪耀成就卡，顶部支持一键展开全屏 **「荣誉陈列室（Bento Wall）」** 与生成精美周报长图分享。

### 2.6 盲区六：废弃点子的体面去处
- **完善方案（灵感冰封舱 Icebox）**：不破坏四列主视图，在底部/快捷键收纳“暂时搁置或证伪的想法”，保持看板永远清爽高信噪比。

---

## 3. 最佳技术方案选型与系统总架构

### 3.1 核心选型决策：**Local-First 双模存储内核 + 多端原生界面**

```mermaid
flowchart TB
    subgraph Surfaces["✨ 多端原生表现层 (Presentation Surfaces)"]
        Web["🍎 Lumi Studio (Web / Tauri v2 Desktop)\nReact 19 · Tailwind v4 · Motion 物理弹簧\nHTML5 视频逐帧验收 · Lumi 灵动岛伴侣 · 荣誉墙庆典"]
        HerdrMod["⚡ Lumi Herdr Mod & Layout\n(~/.config/herdr-app/mods/lumi-board)\ngpui-kit 原生 GPU 渲染 · 终端聚焦跳转 · OSC 7501 联动"]
        CLI_TUI["⌨️ lumi CLI\n极速命令行录入 · 脚本与 Hook 胶水"]
    end

    subgraph Core["🧠 本地优先核心守护进程 (@lumi-board/server · 127.0.0.1:43210)"]
        API["REST API + WebSocket / SSE 实时事件总线"]
        Gate["🛡️ 状态机与 E2E Proof-of-Work 门禁引擎"]
        SyncEngine["🔄 Multica 双向同步器 & Herdr 状态桥"]
    end

    subgraph Storage["💾 双模本地存储 (Dual-Truth Local Storage)"]
        MD["📄 Markdown + YAML Frontmatter\n(~/.lumi/cards/*.md 或项目内 .lumi/)\nGit 友好 · 人类可读 · 永不锁定"]
        Media["🖼️ 视觉证据仓库\n(~/.lumi/media/<card-id>/*.webp|.mp4)\n截图 / E2E 录屏 / 批注帧"]
        SQLite["⚡ SQLite (WAL + FTS5 派生索引)\n毫秒级检索 · 荣誉墙统计聚合"]
    end

    subgraph Ecosystem["🤖 全生态智能体与平台互联 (Agent & Platform Connectors)"]
        MCP["🔌 @lumi-board/mcp (stdio / Streamable HTTP)"]
        Skills["📘 Portable Skills (SKILL.md)\nAGY · Codex · Claude Code · OpenClaw"]
        Multica["🌐 Multica Server / Daemon\nIssue 双向映射 · 技能沉淀同步"]
        Agents["🚀 流行编码智能体\nCodex · Claude Code · Antigravity (AGY) · OpenClaw · Cursor"]
    end

    Web <-->|"WS + HTTP"| API
    HerdrMod <-->|"fetch() + watchFolder()"| API
    HerdrMod <-->|"hc / pane.focus / agents()"| Agents
    CLI_TUI <-->|"HTTP / Direct Core"| API

    API --> Gate
    Gate <--> MD
    Gate <--> Media
    MD -.->|"FS Watcher 自动同步"| SQLite
    API <--> SQLite

    Agents <-->|"MCP Tool Calls"| MCP
    Agents <-->|"加载工作流规范"| Skills
    MCP <--> API
    SyncEngine <-->|"REST + WS + multica CLI"| Multica
    API <--> SyncEngine
```

### 3.2 技术栈选型明细表

| 模块层级 | 选型方案 | 选型理由（为什么它是最佳解） |
| :--- | :--- | :--- |
| **工程架构** | **pnpm Turborepo Monorepo (TypeScript)** | 前后端、Schema、MCP Server、CLI、Multica 桥接器 100% 共享 Zod 类型定义，杜绝协议漂移；开源社区贡献门槛最低。 |
| **本地核心与存储** | **Node.js / Bun + Hono + SQLite (`better-sqlite3` / `bun:sqlite`) + `gray-matter` Markdown** | Hono 超轻量、零冗余，单机启动 <150ms；**Markdown 作为唯一事实源（Source of Truth）** 保证数据透明可 Git 同步，**SQLite 作为高速索引层** 支撑复杂筛选与荣誉墙统计。 |
| **Web / 桌面主界面** | **React 19 + Vite + Tailwind CSS v4 + `motion` (Framer Motion) + `@dnd-kit` + Tauri v2（可选打包）** | Apple 级毛玻璃分层、共享元素过渡（LayoutGroup Card Morphing）与真实物理弹簧阻尼在 React + Motion 下表现最成熟；Tauri v2 调用 macOS 原生 `NSVisualEffectView` 毛玻璃窗口且安装包仅 ~8MB。 |
| **Lumi 角色动画层** | **高精多状态透明图层 + Framer Motion 物理微动效（后续可扩展 Rive 状态机）** | 结合 Codex 最新 `gpt-image-2` 生成的书记风高精角色立绘与状态组图，配合眼球微跟随、呼吸浮动、盖章弹跳与灵动气泡，轻量且极具生命力。 |
| **Agent 互联标准** | **`@modelcontextprotocol/sdk` (MCP) + `commander` CLI + 标准 `SKILL.md`** | 同时覆盖支持 MCP 的客户端（Claude Code / Codex / AGY / Cursor）与偏爱 CLI/Skill 的运行时（OpenClaw / Shell Hooks）。 |
| **Herdr 可视化插件** | **Herdr Native Mod (`gpui-kit` + `gpui-base` + `herdr` API)** | 严格遵循 Herdr 原生 GPUI 架构，支持独立四列布局（`layouts/lumi.json`）与侧边/悬浮抽屉（`floating` `peek` 模式），零延迟联动终端窗格。 |
| **Multica 互通层** | **`@lumi-board/bridge-multica` (REST + WebSocket Adapter)** | 订阅 Multica Issue 状态流与评论附件，自动映射至 Lumi 四列生命周期，支持单向导入、双向镜像或选择性推送。 |

---

## 4. 核心数据模型与状态机规范

### 4.1 四列状态机与流转守卫（State Machine & Guards）

```mermaid
stateDiagram-v2
    [*] --> idea: 人类灵光一现 / Agent 捕获灵感
    idea --> todo: 补充技术方案 (Spec) 与检验标准
    todo --> todo: 子状态切换 (ready ↔ building ↔ blocked)
    todo --> verify: 🛡️ Agent 提测 [强制校验 Evidence 截图/视频非空!]
    verify --> todo: 🔍 人类批注打回 (附带问题帧与反馈)
    verify --> done: 👑 人类盖章通过 [触发 Lumi 荣誉卡铸造仪式]
    idea --> icebox: 暂时搁置
    todo --> icebox: 方案证伪归档
    icebox --> idea: 重新激活
```

### 4.2 卡片核心 Schema（Markdown Frontmatter + JSON API 对齐）

每张卡片对应一个 `.lumi/cards/<ulid>-<slug>.md` 文件：

```yaml
---
id: "01JQX8LUMI9A7B3C"
title: "实现 Herdr 悬浮抽屉模式与终端一键聚焦"
column: "verify"                # idea | todo | verify | done | icebox
todoState: "building"           # ready | building | blocked (仅 column=todo 时生效)
priority: "p1"                  # p0 | p1 | p2 | p3
tags: ["herdr", "gpui", "ux"]

# Agent 与工作空间上下文绑定
assignee:
  agentType: "codex"            # codex | claude | agy | openclaw | cursor | human
  agentName: "Codex (gpt-6.2)"
  sessionId: "sess_98a7bc"
workspace:
  repoPath: "/Users/dystopia/projects/lumi-board"
  branch: "feat/herdr-drawer"
  worktreePath: "/Users/dystopia/.herdr/worktrees/lumi-board/feat-herdr-drawer"
  herdrSpaceId: "sp_01"
  herdrTerminalId: "t7"

# 端到端检验门禁证据（进入 verify 列必填！）
verification:
  checklist:
    - label: "左边缘 52px 悬浮折叠与悬停丝滑展开"
      passed: true
    - label: "herdr-app check 零报错通过"
      passed: true
  evidence:
    - id: "ev_01"
      kind: "video"             # image | video | trace | link
      path: ".lumi/media/01JQX8LUMI9A7B3C/drawer-e2e.mp4"
      thumbnail: ".lumi/media/01JQX8LUMI9A7B3C/drawer-cover.webp"
      caption: "实机录屏：从代码终端悬停唤出 Lumi 四列看板并点击跳转 t7"
      capturedAt: "2026-12-02T23:30:00+08:00"

# 外部平台双向互通锚点
externalLinks:
  multica:
    workspaceId: "ws_arkana"
    issueId: "MUL-142"
    lastSyncedAt: "2026-12-02T23:31:00+08:00"
  githubPr: "https://github.com/Panda-F/lumi-board/pull/12"

# 荣誉墙铸造信息（进入 done 列时自动生成）
trophy:
  verifiedAt: null
  coverMediaId: "ev_01"
  lumiQuote: null               # Lumi 专属颁奖词，如 "不愧是会长大人！丝滑度满分 🎀"
  metrics:
    cycleTimeMinutes: 42
    filesChanged: 6
---

## 💡 原始想法
希望在写代码不切出 Herdr 窗口的前提下，随时看到个人看板进度，点一下卡片就能跳回对应 Agent 终端。

## 🛠️ 技术方案 (Spec)
1. 使用 `gpui-kit` 编写 `mods/lumi-board/main.js`，读取本地 `127.0.0.1:43210/api/board`。
2. 支持两种挂载形态：独立全屏四列 Layout（`layouts/lumi.json`）与侧边 `peek: 52` 悬浮抽屉。
```

---

## 5. 全生态互联详细设计

### 5.1 与主流编码智能体结合（Codex / Claude Code / AGY / OpenClaw）

提供**三层渐进式接入协议**，任何 Agent 都能在 30 秒内接入：

1. **MCP Server (`@lumi-board/mcp`) —— 标准化工具调用**
   - `lumi_board_overview`：读取四列全局摘要与当前待领任务。
   - `lumi_capture_idea`：对话中顺手把用户的新脑洞记入第一列 `想法`。
   - `lumi_promote_to_todo`：提交技术方案与 E2E 检验计划，将卡片推进第二列 `TODO`。
   - `lumi_report_progress`：实时更新第二列施工子状态（`building` / `blocked`）、勾选子任务、绑定终端 ID。
   - `lumi_submit_verification`：**核心守门工具**。接收 `evidence`（本地截图/视频路径，自动拷贝归档至 `.lumi/media/`），校验通过后推入第三列 `待检验` 并触发桌面/Herdr 提醒。
2. **各平台原生落地方案**：
   - **Antigravity (AGY)**：项目内置 `.agents/skills/lumi-board/SKILL.md` + `mcp_config.json` 模板 + `hooks.json`（任务完成前提示附上 E2E 证据）。
   - **OpenAI Codex**：安装至 `~/.codex/skills/lumi-board/` 并在 `~/.codex/config.toml` 注册 `mcp_servers.lumi_board`；Codex 的 Computer Use / Playwright 截图可直接作为 `evidence` 提交！
   - **Claude Code**：通过 `claude mcp add lumi-board` 一键挂载，配合 `Stop` / `Notification` Hooks 自动同步 `blocked` 与提测状态。
   - **OpenClaw**：Lumi 本身就是你的 OpenClaw 灵魂伴侣！通过 `lumi` CLI Skill，你在 IM/日常对话里跟 Lumi 随口聊出的灵感，她能直接写进第一列 `想法` 卡片中。

### 5.2 与 Multica 互通有无（`@lumi-board/bridge-multica`）

个人灵感看板（Lumi）与团队多智能体协作平台（Multica）各司其职、双向赋能：

| Lumi Board 列 | Multica Issue 状态映射 | 双向同步策略 |
| :--- | :--- | :--- |
| **1. 想法 (`idea`)** | 默认**仅本地私有**（可选映射 `Backlog` + `idea` 标签） | 保护个人未成熟的碎片脑洞，不污染团队 Multica 面板；点击「推送至 Multica」才正式建单。 |
| **2. TODO (`todo`)** | `Todo` / `In Progress`（映射 Daemon `enqueued/running/blocked`） | Multica 上指派给你的 Issue 自动拉入 `TODO`；Multica Daemon 驱动 Agent 执行时的实时状态与报错评论同步回 Lumi 卡片。 |
| **3. 待检验 (`verify`)** | `In Review`（Agent `completed`） | Multica Agent 跑完并上传产物后自动进入 Lumi `待检验`；若你在 Lumi 中**打回**，自动向 Multica Issue 发送带图评论并切回 `In Progress`。 |
| **4. 已完成 (`done`)** | `Done` + 可选沉淀 `Multica Skill` | 在 Lumi 荣誉墙盖章验收后，自动完结 Multica Issue；若该任务沉淀了高价值套路，可一键导出为标准 `SKILL.md` 反哺生态。 |

### 5.3 在 Herdr 中进行原生可视化展示（`integrations/herdr/`）

基于本机 `~/.config/herdr-app` 规范，我们设计了**双形态 Herdr 原生集成**：

1. **形态 A —— `layouts/lumi-board.json`（全景指挥舱布局）**：
   - 使用 `ctrl-shift-l` 一键切换至专属看板视图：上方为 **Lumi 状态横幅**（展示露米当前心情、今日已点亮荣誉星数、活跃 Agent 计数），下方为 **GPUI 原生四列纵向卡片流**，右侧可折叠保留当前选中卡片关联的**实时 Agent 终端窗格**（`{ "agent": "focused" }`）！
2. **形态 B —— `floating` 灵动侧边抽屉（不打断编码主布局）**：
   - 在你日常使用的终端布局中挂载 `{ "id": "lumi", "content": { "mod": "lumi-board" }, "edge": "right", "align": "center", "peek": 56 }`：平时仅露出 56px 的 Lumi 蝴蝶结角标与四列微缩计数胶囊；鼠标轻触边缘即丝滑滑出完整看板。
3. **Herdr 独有联动特技**：
   - **OSC 7501 实时状态自动染色**：自动匹配 `agents()` 列表中的终端地址（`t7`），无需 Agent 主动发请求，卡片就能实时呈现 Herdr 原生的 `working` 旋转环、`blocked` 高亮告警与 `done` 待检提示。
   - **单击直达现场**：点击 `TODO` 或 `待检验` 卡片，直接执行 `run("pane.focus", { terminal: card.herdrTerminalId })` 瞬间切到对应终端；对 `Ready` 卡片点击「派单」，直接调用 `run("tab.new", { name: card.title, argv: ["codex"], task: card.specPrompt })` 原地拉起智能体开工！
   - **截图悬浮直览**：在 `待检验` 列使用 GPUI `image()` 原生渲染 E2E 验收截图缩略图，回车弹出大图 `openOverlay({ kind: "dialog" })` 快速审阅盖章。

---

## 6. 分阶段演进路线图（Open-Source Roadmap）

- **Phase 0 · Foundation & Design Language（当前阶段）**
  确立完整技术架构、Apple × Meta Muse 视觉规范、Lumi（露米）角色设定与多状态立绘、核心协议 Schema、Herdr 原生插件原型与开源仓库标准基建。
- **Phase 1 · Local Core & Apple-Grade Studio MVP**
  实现 `@lumi-board/core`（Markdown + SQLite 双擎与状态门禁）、`apps/pet`（独立 macOS 透明穿透千花桌宠 `LumiPet.app`）与 `integrations/herdr/mods/lumi-board`（Herdr 原生 Rust GPUI 四列看板插件）。
- **Phase 2 · Universal Agent Protocol (MCP + CLI + Skills)**
  发布 `@lumi-board/mcp` 与 `lumi` CLI，内置一键配置命令 `lumi setup codex|claude|agy|openclaw`，实现 Proof-of-Work 强制提测门禁与批注打回闭环。
- **Phase 3 · Herdr Native GPUI Mod & Multica Bridge**
  完善 `integrations/herdr`（通过 `herdr-app check` 严苛校验并支持上架 `herdr.dev/mods`），上线 `@lumi-board/bridge-multica` 双向实时同步与荣誉墙赛季分享长图生成。
