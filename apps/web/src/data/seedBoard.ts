import type { AgentProvider, LumiColumn, TodoMicroState } from "@lumi-board/schema";

export interface PreviewFrame {
  timecode: string;
  label: string;
  scene: "herdr-gpui" | "multica-sync" | "mcp-gate" | "bento-trophy";
  assertion: string;
}

export interface StudioCard {
  id: string;
  code: string;
  title: string;
  summary: string;
  column: LumiColumn;
  todoState?: TodoMicroState;
  agent?: {
    provider: AgentProvider;
    name: string;
  };
  sourceNote?: string;
  branch?: string;
  herdrPane?: string;
  stepsDone?: number;
  stepsTotal?: number;
  blockedReason?: string;
  specBullets?: string[];
  durationLabel?: string;
  checksPassed?: number;
  frames?: PreviewFrame[];
  editionNumber?: string;
  shippedDate?: string;
  cycleMinutes?: number;
}

export const INITIAL_CARDS: StudioCard[] = [
  // Column 1: 想法 (Raw Sparks)
  {
    id: "c-idea-1",
    code: "LUMI-109",
    title: "支持语音随口提想法并由 OpenClaw 自动归档进第一列",
    summary:
      "散步或打游戏时在 Telegram 跟 Lumi 随口说一句脑洞，自动去重、提取标签落盘到 ~/.lumi/cards/。",
    column: "idea",
    sourceNote: "via OpenClaw · 12m ago",
  },
  {
    id: "c-idea-2",
    code: "LUMI-110",
    title: "每周日晚 21:00 自动汇总荣誉墙生成 Bento 交付周报长图",
    summary:
      "聚合本周通关的 Edition 卡片封面、总耗时与各 Agent 贡献占比，一键导出高精 Retina PNG。",
    column: "idea",
    sourceNote: "Shortcut ⌘N · 2h ago",
  },
  {
    id: "c-idea-3",
    code: "LUMI-111",
    title: "Playwright 失败用例自动截取最后一帧挂入 TODO 阻塞说明",
    summary: "免去手动翻找 test-results 目录，直接在卡片内定位视觉回归位置。",
    column: "idea",
    sourceNote: "via AGY · Yesterday",
  },

  // Column 2: TODO (Approved Specs & Live Execution)
  {
    id: "c-todo-1",
    code: "LUMI-106",
    title: "实现 Multica Issue 状态流与本地 SQLite 增量双向镜像",
    summary:
      "监听 Multica WebSocket /ws 事件，将指派 Issue 自动映射为 TODO，提测打回时同步附带截图评论。",
    column: "todo",
    todoState: "building",
    agent: { provider: "codex", name: "Codex 6.2" },
    branch: "feat/multica-ws-bridge",
    herdrPane: "t4",
    stepsDone: 3,
    stepsTotal: 4,
    specBullets: [
      "实现 WebSocket 断线指数退避重连与游标持久化",
      "第一列想法默认本地隔离，仅 TODO 及之后双向同步",
      "E2E 验证：模拟远端状态变更在 150ms 内刷新看板",
    ],
  },
  {
    id: "c-todo-2",
    code: "LUMI-107",
    title: "为 MCP Server 增加大体积 .mp4 录屏流式分片归档",
    summary:
      "避免 Base64 撑爆上下文窗口，直接通过本地文件路径引用计算 BLAKE3 哈希入库并抽帧生成封面。",
    column: "todo",
    todoState: "blocked",
    agent: { provider: "claude", name: "Claude Code" },
    branch: "feat/media-content-hash",
    herdrPane: "t7",
    stepsDone: 2,
    stepsTotal: 3,
    blockedReason: "需确认视频转码默认优先保留原始 MP4 还是统一压缩为 WebM",
    specBullets: [
      "支持零拷贝硬链接归档本地 Playwright 视频产物",
      "首帧与 50% 进度帧自动提取高宽比元数据",
    ],
  },
  {
    id: "c-todo-3",
    code: "LUMI-108",
    title: "Git Worktree 自动清理守卫：进入荣誉墙 7 天后回收临时目录",
    summary: "检测未合并提交，安全释放 ~/.herdr/worktrees 磁盘空间。",
    column: "todo",
    todoState: "ready",
    branch: "chore/worktree-gc",
    stepsDone: 0,
    stepsTotal: 3,
    specBullets: [
      "校验 git status --porcelain 确保零未提交改动",
      "在卡片详情保留 Commit SHA 永久溯源链接",
    ],
  },

  // Column 3: 待检验 (Mandatory E2E Visual Proof)
  {
    id: "c-verify-1",
    code: "LUMI-104",
    title: "Herdr 原生 GPUI 分屏看板与 OSC 7501 终端一键聚焦",
    summary:
      "已完成 gpui-kit 四列渲染与守护进程轮询，实机验证点击卡片可在 1 帧内聚焦对应 Agent 终端窗格。",
    column: "verify",
    agent: { provider: "agy", name: "Antigravity" },
    branch: "feat/herdr-gpui-mod",
    herdrPane: "t2",
    durationLabel: "0:14 · 60fps",
    checksPassed: 4,
    specBullets: [
      "herdr-app check 零警告零报错通过",
      "窗口最小化时自动挂起轮询保护电池续航",
      "OSC 7501 blocked 状态实时高亮卡片边框",
      "单击卡片调用 pane.focus 直达目标终端",
    ],
    frames: [
      {
        timecode: "00:02.1",
        label: "Layout Split · GPUI 120Hz",
        scene: "herdr-gpui",
        assertion: "✓ 左侧四列看板与右侧活动终端并排渲染正常",
      },
      {
        timecode: "00:07.8",
        label: "OSC 7501 Blocked Signal",
        scene: "mcp-gate",
        assertion: "✓ 终端 t7 触发等待授权时卡片实时切换琥珀色微光",
      },
      {
        timecode: "00:12.4",
        label: "Instant Pane Focus",
        scene: "herdr-gpui",
        assertion: "✓ 点击卡片瞬间将键盘焦点切换至对应 Agent 窗格",
      },
    ],
  },
  {
    id: "c-verify-2",
    code: "LUMI-105",
    title: "无图提测硬性门禁拦截与带帧批注打回闭环",
    summary:
      "Schema 层拒绝无视觉产物的 verify 流转请求；支持审阅面板定格时间码一键喂回原会话返工。",
    column: "verify",
    agent: { provider: "codex", name: "Codex 6.2" },
    branch: "feat/pow-visual-gate",
    herdrPane: "t5",
    durationLabel: "0:09 · E2E",
    checksPassed: 3,
    specBullets: [
      "缺少 image/video 证据时返回 E2E_VISUAL_PROOF_REQUIRED",
      "触发阻尼回弹并在 Lumi Pod 弹出补测引导",
      "打回时自动回退至 TODO Building 并写入时间码批注",
    ],
    frames: [
      {
        timecode: "00:01.5",
        label: "MCP Gate Rejection",
        scene: "mcp-gate",
        assertion: "✓ 空证据提测请求被 422 状态码精准拦截",
      },
      {
        timecode: "00:05.2",
        label: "Frame Pin Annotation",
        scene: "multica-sync",
        assertion: "✓ 定格 00:05.2 写入圆角间距修正批注",
      },
      {
        timecode: "00:08.9",
        label: "Re-submitted & Clean",
        scene: "bento-trophy",
        assertion: "✓ 补传截图后校验通过进入待检验队列",
      },
    ],
  },

  // Column 4: 已完成 (Hall of Fame Edition Plaques)
  {
    id: "c-done-1",
    code: "LUMI-103",
    title: "双模本地存储引擎：Markdown Frontmatter + SQLite WAL 索引",
    summary: "兼顾 Git 纯文本永久可读性与毫秒级全文检索、多端实时推送。",
    column: "done",
    agent: { provider: "claude", name: "Claude Code" },
    editionNumber: "#024",
    shippedDate: "12.02",
    cycleMinutes: 38,
    frames: [
      {
        timecode: "Verified",
        label: "0.8ms FTS5 Query",
        scene: "multica-sync",
        assertion: "✓ 1,000 张本地卡片全量索引冷启动仅 19ms",
      },
    ],
  },
  {
    id: "c-done-2",
    code: "LUMI-102",
    title: "跨平台 Portable Skill 规范适配 Codex · Claude · AGY · OpenClaw",
    summary: "统一四列状态契约，零侵入挂载任意主流编码智能体。",
    column: "done",
    agent: { provider: "agy", name: "Antigravity" },
    editionNumber: "#023",
    shippedDate: "12.01",
    cycleMinutes: 26,
    frames: [
      {
        timecode: "Verified",
        label: "4-Agent Handshake",
        scene: "bento-trophy",
        assertion: "✓ 四大主流智能体实测读写零协议偏差",
      },
    ],
  },
];
