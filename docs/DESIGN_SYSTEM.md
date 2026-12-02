# Lumi Board 视觉系统与交互动效工程规范 (v2.0 · Shipping Grade)

> **设计准则**：拒绝廉价的 AI 糖果插画风、拒绝满屏高饱和渐变与浮夸撒花特效。  
> 以 **Apple macOS / Linear / Things 3 的光学克制与排版密度（94% 无彩色结构层）** 为骨架，以 **Meta Muse 硬件级灵动伴侣舱（6% 焦点情绪层 · 藤原千花书记原型 Lumi）** 为灵魂，打造真正具备上线商业产品水准的个人 AI 看板。

---

## 1. 设计诊断与核心原则 (Design Principles)

为什么绝大多数“AI 看板”看起来廉价、业余、无法长期使用？
1. **色彩噪音过载**：给四列刷上紫、蓝、橙、绿高饱和底色，导致最重要的**任务标题**与**端到端实机截图**被背景吞没。
2. **信息层级扁平**：四个阶段的任务采用完全同质化的卡片布局，无法一眼区分“随手记的脑洞”、“正在跑的终端”与“待肉眼验收的画面”。
3. **动效滥用与失真**：使用生硬的 CSS `linear`/`ease` 或过度回弹的果冻弹簧，在高频操作中造成眩晕与拖沓感。

### Lumi Board 三大工业设计铁律

| 铁律 | 专业实现方式 | 对标标杆 |
| :--- | :--- | :--- |
| **1. 无彩色画廊法则 (94% Achromatic Canvas)** | 画布、泳道、卡片、正文全部收敛于感知均匀的 **OKLCH 微暖/冷灰阶梯**；全屏有彩色面积严格控制在 **6% 以内**（仅用于 6px 状态呼吸点、Agent 微徽章与 Lumi 灵动舱）。 | Apple Photos · Linear · Things 3 |
| **2. 阴影代替粗描边 (Optical Hairline & Rim Light)** | 浅色模式用 `0.5px` 半透明外轮廓配合双层环境投影塑造纸张悬浮感；深色模式摒弃发灰描边，采用顶边 `inset 0 1px 0 rgba(255,255,255,0.06)` **光学高光切边（Specular Rim）**。 | macOS Sequoia · Raycast |
| **3. 伴侣舱收束情绪 (Contained Playfulness)** | 不在每张卡片上堆砌二次元装饰；将藤原千花原型的 **Lumi（露米）** 精密封装在顶栏右侧类 **Dynamic Island × Meta Muse Charm** 的圆角视窗舱（**Lumi Pod**）中——工具区极度冷静专业，伴侣舱鲜活灵动。 | Meta Muse Charm · Dynamic Island |

---

## 2. 光学色彩与材质 Token 系统 (OKLCH Surface & Ink System)

采用感知亮度线性的 **OKLCH** 色彩空间定义双主题，确保浅色温润不刺眼、深色通透不死黑，正文字体对比度严格满足 **APCA $L_c \ge 75$（WCAG AAA 级可读性）**。

### 2.1 表面层级阶梯 (Surface Elevation Ladder)

| Semantic Token | Light Mode (`Studio Alabaster`) | Dark Mode (`Obsidian Zinc`) | 光学角色与物理层级 |
| :--- | :--- | :--- | :--- |
| `--surface-canvas` | `#F6F5F3` · `oklch(0.970 0.003 85)` | `#0B0C0E` · `oklch(0.148 0.005 265)` | `Z=0` 底层画布，消除纯白眩光 |
| `--surface-well` | `rgba(235, 233, 228, 0.55)` | `rgba(20, 22, 27, 0.72)` | `Z=-1` 四列凹陷泳道槽（配 `inset 0 1px 2px rgba(0,0,0,0.025)`） |
| `--surface-card` | `#FFFFFF` | `#16181D` · `oklch(0.208 0.007 265)` | `Z=1` 标准卡片实体表面 |
| `--surface-card-hover` | `#FFFFFF`（投影抬升） | `#1C1F26` · `oklch(0.232 0.008 265)` | `Z=2` 指针悬停微抬升态 |
| `--surface-glass` | `rgba(255, 255, 255, 0.78)` | `rgba(22, 24, 29, 0.76)` | `Z=10` 顶栏、Lumi Pod、`⌘K` 浮层（`backdrop-filter: blur(20px) saturate(160%)`） |

### 2.2 墨色与边框层级 (Ink & Optical Hairlines)

| Token | Light Mode | Dark Mode | 排版用途 |
| :--- | :--- | :--- | :--- |
| `--ink-primary` | `#111318` | `#F3F4F6` | 卡片主标题、核心数值、列标题 |
| `--ink-secondary` | `#525866` | `#9CA3AF` | 方案摘要、验收说明、次级按钮 |
| `--ink-tertiary` | `#8A909E` | `#636A78` | 时间戳、单号 `LUMI-12`、快捷键提示 |
| `--shadow-card` | `0 0 0 0.5px rgba(17,19,24,0.07), 0 1px 2px rgba(17,19,24,0.04), 0 6px 16px -4px rgba(17,19,24,0.04)` | `inset 0 1px 0 0 rgba(255,255,255,0.06), 0 0 0 1px rgba(0,0,0,0.65), 0 8px 20px -6px rgba(0,0,0,0.55)` | **核心质感秘诀**：用亚像素阴影框替代生硬 CSS `border` |

### 2.3 6% 微信号色 (Micro-Signal Accents)

- **`--signal-building`** (`#2563EB` / Dark `#3B82F6`)：Agent 正在施工的 `6px` 呼吸圆点与 2px 进度细线。
- **`--signal-blocked`** (`#D97706` / Dark `#F59E0B`)：Agent 等待人工输入/授权的琥珀色警示点。
- **`--signal-verify`** (`#7C3AED` / Dark `#A78BFA`)：`待检验` 端到端断言通过标记。
- **`--signal-done`** (`#059669` / Dark `#10B981`)：已验证入库状态标。
- **`--signal-lumi`** (`#EC4899` / Soft Tint `rgba(236,72,153,0.09)`)：仅限 Lumi 灵动舱边缘微光与交互高亮。

---

## 3. 空间栅格、排版尺度与四列异构卡片解剖 (Typography & Card Anatomy)

### 3.1 4px 严格栅格与排版尺度 (Typographic Scale)

- **字体栈**：
  - 无衬线 UI：`"Inter", -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif`（启用 `cv02, cv03, cv04, cv11` OpenType 特性与 `tabular-nums` 等宽数字）。
  - 工程等宽：`"JetBrains Mono", "SF Mono", "Geist Mono", monospace`（用于分支名、卡号、Herdr 终端地址 `t7`、视频帧时间码 `00:04.12`）。
- **字号阶梯**：
  - **Window / View Title**：`15px` / `600` / `-0.015em`
  - **Column Header**：`12.5px` / `600` / `-0.01em`（配 `11px` 等宽浅灰计数胶囊）
  - **Card Title**：`13.5px` / `500` / `line-height: 1.42` / `-0.008em`（最多两行截断，保证高扫视效率）
  - **Card Body / Spec Excerpt**：`12px` / `400` / `line-height: 1.5` / `--ink-secondary`
  - **Micro Metadata / Chips**：`11px` / `500` / `monospace`
- **同心圆角公式**：泳道外框 `R = 14px`（内边距 `8px`） $\rightarrow$ 卡片 `R = 10px`（内边距 `12px`） $\rightarrow$ 内嵌媒体视窗 `R = 6px`。克制利落，绝不使用臃肿的 `28px+` 气泡圆角。

### 3.2 四列异构卡片设计（Form Follows Workflow Stage）

四列绝不使用同一个简陋模板，而是根据认知焦点定制卡片解剖结构：

1. **第一列 · `想法` (Spark Note — 极轻便签态)**
   - **设计意图**：降低记录心理压力。无繁杂单号与分支信息，仅展示清晰标题、1–2 行原始灵感速记与来源标签（如 `from OpenClaw`）。
   - **悬停微操作**：卡片右下角浮现单颗高质感幽灵胶囊按钮 `Draft Spec ↗`，点击即召唤 Agent 补齐方案并平滑飞入第二列。
2. **第二列 · `TODO` (Engineering Spec Card — 高密度仪表态)**
   - **顶栏元数据**：左侧等宽单号 `LUMI-104`，右侧三态微指示器：
     - `○ Ready`（静默灰点）
     - `● Building`（电光蓝呼吸圆点 + Agent 身份胶囊如 `Codex` / `AGY`）
     - `▲ Blocked`（琥珀色高亮胶囊 + 阻塞原因单行摘要）
   - **中段主体**：任务标题 + 极细 `2px` 分段式步骤进度条（如 `3/4 steps`）。
   - **底栏上下文锚点**：等宽分支标签 `⎇ feat/herdr-sync` + Herdr 实时终端直达键 `⌘ t7`（点击直接聚焦对应终端）。
3. **第三列 · `待检验` (E2E Viewport Card — 16:10 视觉审阅态)**
   - **破格重头戏**：卡片顶部内嵌标准 `16:10` 无黑边实机画面视窗（圆角 `6px`，带 `0.5px` 内阴影框），右上角悬浮半透明毛玻璃时间码胶囊 `▶ 0:12 · E2E`。
   - **悬停时间轴刮擦（Hover Scrubbing）**：指针在缩略图上水平移动时，底部浮现 `2px` 光学进度游标，实时预览关键帧截图序列，无需点开弹窗即可完成 80% 的快速目视检查！
   - **底栏双控**：断言徽章 `✓ 3 checks` + 紧凑双按钮：`[批注打回]` 与主色微高光 `[验收通过]`。
4. **第四列 · `已完成` (Shipped Edition Plaque — 典藏铭牌态)**
   - **去俗套荣誉感**：摒弃浮夸的大金杯贴图，参考 **Apple Wallet 钛金卡 × Linear Release Notes** 设计成精致的「交付铭牌」：
   - 紧凑 `2.2:1` 裁切的高光实机封面 + 右上角等宽收藏编号 `#024`；指针划过卡片表面时呈现极其克制的 **6% 不透明度线性高光折射（Pointer Specular Sheen）**，底部记录交付日期、总耗时 `42m` 与协同智能体署名。

---

## 4. 角色还原与 Lumi Pod（露米灵动舱）规范

### 4.1 严格遵循藤原千花（Chika Fujiwara）经典人设

彻底摒弃魔改礼服与廉价水晶装饰，100% 回归《辉夜大小姐想让我告白》藤原书记最具辨识度的经典符号：

- **发型与发色**：清透柔和的**浅樱花粉发色**（带微弱银粉光泽），长度及胸锁骨下方的顺直中长发，发尾自然微内扣；前额为标志性的**平直齐刘海**与两侧修饰脸型的垂落鬓发。
- **核心锚点（黑蝴蝶结）**：**纯正哑光墨黑色丝带蝴蝶结**（无任何宝石、金边或杂色装饰），**严格居中佩戴在齐刘海正中央**。
- **秀知院学园女制服**：**纯黑长袖连衣裙式学园制服**，搭配覆盖双肩的**宽大纯白水手领**（边缘仅有一道极细黑线勾勒），白衬衫领口下方系**纯黑细领绳**。干净、经典、一眼即识。
- **四列标志性小道具（忠于原作名场面）**：
  1. `想法`：清澈蓝瞳闪烁星芒，食指轻点脸颊的灵光一现表情。
  2. `TODO`：头戴经典**棕格纹福尔摩斯猎鹿侦探帽**（齐刘海正中央黑蝴蝶结依然清晰可见！），手持放大镜化身「千花侦探」巡视 Agent 施工。
  3. `待检验`：手持原作灵魂道具 **白色吐槽纸折扇（ハリセン）**，眯起一只蓝眼睛认真审视截图质量——谁敢不带端到端截图提测就一扇子拍回去！
  4. `已完成`：幸福眯眼灿烂大笑、比出元气剪刀手，身旁放着最爱的**浓汤叉烧拉面**庆祝通关。

### 4.2 Lumi Pod（顶栏灵动伴侣舱）交互结构

模仿 **Meta Muse Charm** 小巧精致的圆角视窗硬件感，Lumi 居住在全局顶栏右侧的胶囊舱内：
- **常态（Compact Pill · 高 `36px`）**：左侧 `28×28px` 圆角视窗实时渲染当前焦点列对应的千花状态头像（带轻微呼吸浮动），右侧单行 `12px` 播报当前最关键的看板动态（例如：`“t7 Codex 施工中 · 1 项待你检验”`）。
- **展开态（Expanded Muse Card · `280px` 浮层）**：点击或当拦截违规提测时平滑展开（共享 `layoutId` 形态过渡），展示高精半身立绘、当前活跃 Agent 队列摘要与快捷过滤入口。

---

## 5. 专业物理动效工程规范 (120Hz Motion Engineering Spec)

所有动画仅允许驱动 GPU 合成属性（`transform`, `opacity`, `clip-path`），严禁直接过渡 `width/height/top/left` 引发重排（Layout Thrashing），全面使用基于物理微分方程的弹簧求解器（`motion/react`），并完整兼容 `prefers-reduced-motion` 无障碍降级。

### 5.1 四级物理弹簧矩阵 (The Four Spring Regimes)

| 动效令牌 | 物理参数 (`stiffness / damping / mass`) | 阻尼比 $\zeta$ | 等效体感时长 | 严格适用场景 |
| :--- | :--- | :---: | :---: | :--- |
| **`spring.snappy`** | `{ stiffness: 600, damping: 44, mass: 0.8 }` | $\zeta \approx 1.01$（临界阻尼，**零回弹**） | `~130ms` | 按钮按压（`scale: 0.98`）、悬停抬升、Tab 切换指示块滑动、键盘焦点框跃迁。干脆利落如机械快门。 |
| **`spring.spatial`** | `{ stiffness: 420, damping: 34, mass: 0.9 }` | $\zeta \approx 0.88$（极微欠阻尼，丝滑落位） | `~260ms` | 卡片跨列流转（FLIP `layoutId`）、`待检验` 抽屉展开、`⌘K` 面板呼出。 |
| **`spring.detent`** | `{ stiffness: 720, damping: 26, mass: 0.7 }` | $\zeta \approx 0.58$（清脆触觉顿挫） | `~220ms` | **无图提测门禁回弹拦截**、复选框勾选完成瞬间的微脉冲。 |
| **`spring.muse`** | `{ stiffness: 280, damping: 22, mass: 1.0 }` | $\zeta \approx 0.66$（灵动生命感） | `~380ms` | **仅限 Lumi Pod 内部**：千花切换侦探帽/折扇/拉面立绘时的微弹跳入场。 |

### 5.2 三大标志性交互编排 (Signature Choreographies)

1. **速度感知拖拽倾角（Velocity-Coupled Card Drag）**
   - 拖拽卡片跨列移动时，读取指针水平瞬时速度 $v_x$（px/s），实时映射微倾角：
     $$\theta = \operatorname{clamp}(v_x \times 0.006,\ -3^\circ,\ +3^\circ)$$
   - 松手瞬间继承释放初速度并交由 `spring.spatial` 归零落槽，消除传统 DOM 拖拽“僵硬瞬移”的割裂感。
2. **门禁阻尼墙反馈（Proof-of-Work Tactile Rejection）**
   - 当用户或 Agent 试图将 `evidence.length === 0` 的 `TODO` 卡片推入 `待检验` 列时：
     1. 卡片触发 `spring.detent` 水平微幅阻尼回弹（`x: [0, -6, 5, -3, 0]`，`180ms`）；
     2. 顶栏 **Lumi Pod** 自动切出「手持白折扇的千花督察态」，展开单行精准操作提示：`“缺少实机截图或录屏 · 拖入媒体后即可提测”`，克制且直指问题核心。
3. **共享几何体审阅剧场（Shared-Element Verification Sheet）**
   - 点击第三列任意 `待检验` 卡片时，缩略图视窗通过共享 `layoutId="media-{card.id}"` 无缝放大衔接至右侧滑出的 **高精审阅面板（Verification Sheet）**：左侧为 1:1 高清实机画面与时间码帧锚点，右侧为 Spec 逐项核对清单与「带帧打回 / 验收归档」键盘双控（`R` 打回 / `⏎` 通过）。
   - 按下 `⏎` 通过后，画面平滑收拢降维至第四列顶部的 **Edition Plaque**，序号自增，不放全屏廉价礼花，用极致的几何连贯性提供高级成就感。
