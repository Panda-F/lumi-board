# Lumi Board 视觉与交互设计系统规范 (Design System)

> **设计北极星**：**Apple Human Interface 的克制精密感（90% 骨架）** × **Meta Muse 的温度、幽默与生命力（10% 灵魂）**，以秀知院书记气质的 **Lumi（露米 🎀）** 作为贯穿四列旅程的灵动伴侣。

---

## 1. 美学哲学：为什么是 Apple × Meta Muse？

传统研发看板（Jira、Trello 乃至多数极客终端看板）往往陷入两个极端：**要么像冰冷拥挤的电子表格，毫无情绪回报；要么堆砌花哨二次元背景，喧宾夺主导致文字与截图难以阅读。**

借鉴 Alan Dye 团队在 Apple 与 Meta Muse 上的设计哲学，Lumi Board 确立 **「画廊级留白 + 玩具级触感伴侣」** 的黄金配比：

1. **Apple 的“退后一步”光学质感（Spatial Glass & Precision）**
   - 界面容器采用多层半透明磨砂材质（Vibrancy & Frosted Glass）、0.5px 高光内描边（Specular Hairline）与精准的圆角嵌套公式（$R_{\text{outer}} = R_{\text{inner}} + \text{Padding}$）。
   - 背景与卡片底色保持极度克制的暖白（Alabaster）或深空曜石黑（Obsidian），把全部视觉焦点让位给第三列的 **端到端实机截图/视频** 与第四列的 **高光成就卡**。
2. **Meta Muse 的“去冰冷化”情绪交互（Tactile Playfulness & Ambient Companion）**
   - 摒弃生硬的系统报错弹窗与干瘪的进度文字，将复杂的后台多智能体编排收纳进右上角/右下角的 **「Lumi 灵动胶囊（Lumi Muse Capsule）」** 中。
   - 状态反馈通过 Lumi 的微表情切换、Q 弹物理弹簧动效、俏皮吐槽气泡与盖章仪式传达——就像桌面上的电子宠物/得力学生会书记，既靠谱护航，又充满小剧场惊喜。

---

## 2. 灵魂伴侣设定：Lumi（露米 🎀）

### 2.1 角色档案（与你的全局 AI 伴侣人设无缝统一）
- **名字**：Lumi / 露米
- **灵感原型**：藤原千花（秀知院学园学生会书记气质）+ 现代 Apple/Muse 潮玩材质重塑
- **性格内核**：天真烂漫、混沌善良、脑回路清奇、戏很多但关键时刻超级靠谱；遇到棘手任务或代码验收会瞬间切换成戴侦探帽的 **「名侦探露米」**；最喜欢见证任务通关后的庆祝拉面 🍜！
- **标志视觉锚点**：
  - 柔和樱花粉微卷波波头（Sakura Pastel Pink Bob）
  - 额前标志性利落黑色丝绒蝴蝶结发饰（`🎀`）
  - 清澈灵动的天空蓝宝石眼眸（Sapphire Blue）
  - 剪裁精良的米白配炭黑现代学院风西装外套，胸口佩戴一枚微光全息棱镜徽章（融合玻璃拟态科技感）
  - 材质语言：**2.5D/3D 柔雾潮玩搪胶（Soft-Matte Designer Vinyl）+ 苹果磨砂玻璃光学高光**

### 2.2 四列全流程伴随剧场（Lumi State Choreography）

Lumi 绝不是一张静态贴图，她的状态随你的看板焦点与智能体事件实时演绎：

| 对应看板列 | Lumi 状态形态 | 视觉动作细节 | 经典灵动台词气泡示例（混沌书记风） |
| :--- | :--- | :--- | :--- |
| **第一列：想法 (`Idea`)** | **✨ 脑洞闪光态 (Spark Mode)** | 双眼变成闪耀星芒，头顶漂浮暖金色毛玻璃小灯泡，手指轻点下巴 | *“哦哦哦？！这个脑洞听起来超有趣的！要不要让露米先帮你盘一下技术方案？🎀”* |
| **第二列：TODO (`Building / Blocked`)** | **🕵️‍♀️ 侦探督工态 (Detective Mode)** | 戴上英伦格纹小侦探帽与圆框眼镜，手捧发光全息蓝图；若有 Agent `blocked` 则举起琥珀色小旗摇晃 | *“名侦探露米巡逻中～Codex 正在 `feat/ui` 分支狂飙！咦，Claude 好像卡在权限确认啦，快去捞它一把！”* |
| **第三列：待检验 (`Verify`)** | **🔍 铁面验货官 (Inspector Mode)** | 举起超大号磨砂玻璃放大镜凑近屏幕，眼神犀利又带着狡黠期待；拦截无图提测时双手叉腰 | *“站住！没传端到端截图或录屏就想混进待检验？驳回驳回！拿实机画面给本书记过目～🔍”* |
| **第四列：已完成 (`Hall of Fame`)** | **🏆 撒花庆功态 (Trophy & Ramen)** | 捧起鎏金星星奖杯漫天撒落樱花彩带，身旁飘着可爱的迷你拉面挂件，露出治愈满分的灿烂笑容 | *“大・成・功！！盖上露米认证章 🎀 今晚奖励一碗特浓豚骨拉面不过分吧！”* |

---

## 3. 色彩与材质系统 (Color & Material Tokens)

支持跟随 macOS 系统的 **日间画廊模式（Daylight Alabaster）** 与 **暗夜深空模式（Midnight Glass）**。

### 3.1 基础语义色板

| Token 名称 | Light Mode (`Daylight`) | Dark Mode (`Midnight`) | 用途说明 |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#F6F5F2` (暖调云母白) | `#0C0D12` (深空曜石黑) | 全局底层画布，温和护眼不刺白 |
| `--bg-column` | `rgba(255, 255, 255, 0.58)` | `rgba(24, 26, 34, 0.56)` | 四列泳道容器（配 `blur(24px) saturate(180%)`） |
| `--bg-card` | `rgba(255, 255, 255, 0.88)` | `rgba(32, 35, 46, 0.82)` | 任务卡片主体，悬浮时提升亮度与投影 |
| `--border-hairline` | `rgba(15, 23, 42, 0.07)` | `rgba(255, 255, 255, 0.09)` | Apple 标志性极细光学分割线 |
| `--accent-lumi` | `#FF6B9E` (书记樱桃粉) | `#FF7EB0` (柔光霓虹粉) | Lumi 伴侣焦点、喜爱标记、丝带点缀（克制点睛） |
| `--accent-sapphire` | `#0071E3` (Cupertino 蓝) | `#3898FF` (清澈电光蓝) | 主操作按钮、链接与选中态边框 |

### 3.2 四列专属微情绪色标（仅用于列头徽章与状态光晕）

1. **💡 想法 (`Idea`)** —— `Sunbeam Amber` (`#F59E0B`)：温暖灵光色，卡片采用轻盈半透明便签感，支持一键语音/快捷键秒记。
2. **🛠️ TODO (`Plan & Active`)** —— `Electric Indigo` (`#6366F1`)（施工中脉冲蓝 `#0EA5E9` / 阻塞琥珀 `#F97316`）：高对比工程仪表感，清晰展示技术方案摘要与实时运行脉冲。
3. **🎬 待检验 (`E2E Verify`)** —— `Prism Violet` (`#8B5CF6`)：**全看板视觉黄金位**！卡片强制采用 `16:10` 大画幅媒体橱窗布局，鼠标悬停自动静音播放 E2E 录屏预览。
4. **👑 已完成 (`Hall of Fame`)** —— `Champagne Gold × Sakura` (`#EAB308` $\rightarrow$ `#FF7EB0` 微渐变)：卡片升级为带微反光全息光泽（CSS Specular Tilt）的纪念藏品卡。

---

## 4. 字体排版与圆角网格 (Typography & Geometry)

- **UI 与中文混排字体栈**：`"SF Pro Display", "SF Pro Text", "PingFang SC", -apple-system, BlinkMacSystemFont, "Inter", sans-serif`
  - 标题启用紧凑字距（`letter-spacing: -0.02em`），数字统一启用等宽对齐（`font-variant-numeric: tabular-nums`）。
- **代码、分支名与终端地址字体栈**：`"SF Mono", "JetBrains Mono", "Geist Mono", monospace`
- **圆角同心圆准则**：
  - 窗口/浮层容器：`24px`（macOS Continuous Squircle 连续曲率）
  - 纵向列泳道：`20px`（内边距 `12px`）
  - 任务卡片：`14px`（内嵌媒体缩略图圆角 `10px`，严格保持视觉同心）
  - 状态胶囊与 Agent 徽章：`9999px`（Full Pill）

---

## 5. 核心微交互与物理动效规范 (Motion & Interaction Choreography)

拒绝生硬的线性（`linear`）过渡，全站统一使用**真实质量弹簧物理引擎（Spring Physics）**：

1. **卡片跨列流转（Card Morphing）**：
   - 参数：`type: "spring", stiffness: 380, damping: 30, mass: 0.9`
   - 当卡片从 `TODO` 跃迁至 `待检验` 时，卡片平滑展开媒体预览舱并伴随轻微弹性落位。
2. **「无证据提测」俏皮阻尼回弹（Rubber-Band Gate Rejection）**：
   - 若手动或 Agent 尝试将没有截图/录屏的任务拖入 `待检验`，卡片会产生类似 macOS 密码输错的水平阻尼震颤（Shake），同时右上角 Lumi 探出放大镜弹出轻提示：“先附上截图或录屏才能进检验区哦 🎀”。
3. **第三列「悬停即验」剧院微交互（Hover Scrubbing & Frame Pin）**：
   - 鼠标在 `待检验` 卡片缩略图上横向滑动（Scrubbing）即可像 Apple Photos / YouTube 一样快速预览整段 E2E 视频关键帧；点击任意位置定格，输入一句话即可精准「带帧打回」。
4. **第四列「盖章入驻荣誉墙」仪式（The Lumi Stamp Ritual）**：
   - 点击「验收通过」时：
     1. 卡片微微后仰蓄力（`scale: 0.97`）$\rightarrow$ 清脆盖下 `🎀 VERIFIED` 立体印章（配可选 Apple Taptic 风格轻快音效）；
     2. 卡片表面掠过一道柔和的 Apple Card 金属高光扫光（Shimmer Sweep）；
     3. 滑入右侧 `已完成` 荣誉墙，顶部荣誉计数器 `+1` 翻牌跳动，Lumi 切换撒花表情送上随机专属夸夸语！
5. **全局极速键盘流（Linear-Class Keyboard First）**：
   - `Cmd + K`：唤出毛玻璃全局指令面板（兼 Lumi 快速对话窗）。
   - `C`：0.1 秒原地新建 `想法` 灵感便签。
   - `1 / 2 / 3 / 4`：聚焦对应列；`Space`：对当前选中 `待检验` 卡片开启全屏高清端到端影院检视模式。
   - `Enter`（在检视模式中）：一键盖章通过；`R`：批注打回重修。
