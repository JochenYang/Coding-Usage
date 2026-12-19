# Coding Usage — Design System 规范（DS）

> 独立样式开发遵循文档。Source of truth 永远是源码：`src/index.css`（Token）
> 与 `src/components/**`（组件实现）。本文档是其可读映射，发现与源码不一致时以源码为准，
> 并回更新本文档。
> 根目录 [DESIGN.md](../DESIGN.md) 是同一套 token 的机器可读镜像（design.md 规范：颜色含暗色、字阶、
> 间距、圆角、动效时长、组件映射），供编码代理与 `designmd lint` / `export` 使用；改 §2 的 token 或组件
> 配色时两处同步。
> 定位：为个人开发者在桌面端长时间监控多家 AI 供应商用量时，提供冷静、高密度、可信的数据仪表盘。
>
> 状态：current · 更新触发：视觉方向、Token、组件规格或动效约定变化时。

## 0. Discovery Notes（系统现状快照）

- 系统现状：**有成体系系统**。Tailwind v4 `@theme` 语义 Token 被全站消费（`bg-card` / `text-muted-foreground`
  等），`.dark` 类切换主题，共享组件集中在 `common/`、`beui/`、`charts/`、`layout/`。
- Source of Truth：`src/index.css` 的 `@theme` 块（全部颜色 Token + 明暗两套映射，`.dark` 覆盖）；
  动效的缓动权威是 `src/lib/ease.ts`，弹簧按手势就近声明（见 §7）。
- 图表分类色板（`src/lib/overview.ts` 的 `DIST_COLORS` / `DIST_OTHER_COLOR`）已并入 Token 层：
  消费 `--color-chart-1..8` 与 `subtle` 的 CSS 变量引用，随 `.dark` 重排（见 §12）。
- 冲突记录：已解决。动效曾分裂为 `motion-presets.ts` / `ease.ts` / `drawer.tsx` 三套；
  现已合并至 `ease.ts`（`motion-presets.ts` 删除，6 处引用改道；`EASE_OUT` 两处值原本相同，
  零运行时变化），`AGENTS.md` 动效段已同步修订。

## 1. 视觉方向（反向沉淀：从既有系统提炼）

- 定位一句话：为个人开发者在桌面端专注场景下提供多供应商用量监控，气质上要冷静、精确、可信。
- 方向关键词：冷静（低饱和冷灰底 + 单一 indigo 强调色）／精确（等宽数字、高密度数据卡）／克制
  （无营销动效；阴影只用于浮层分层；装饰插画只在 §1.2 列明的两处）。
- Design Principles：
  1. 层级靠字重与留白，不靠颜色——单视图内彩色强调不超过两处（主强调 + 状态色）；因此标题不加彩色底块。
  2. 状态色只表达状态——`accent` 表品牌/主操作，`success/warning/danger` 表状态语义；因此破坏性操作不用品牌主色。
  3. 密度优先于装饰——数据页用高密卡片（`p-5` 起），空位用信息补足而不用装饰元素填充。
     例外见 §1.1。
  4. 动效只用于转场反馈，不得承载信息——关键状态变化必须有静态视觉（颜色 + 文案/图标）兜底；
     因此 `prefers-reduced-motion` 下一切动效降级为透明度脉冲或静止（各组件已实现，见 §7）。

### 1.1 例外：拉伸卡片的装饰底线（`CardWatermark`）

套餐 / 订阅卡按行对齐，矮卡会被拉到与同行最高的卡等高，于是留下一块空白。可补的信息先补（例如只有余额
的卡写供应商 tagline，见 `PlanGridCard`），剩下的空白用品牌的**单色字形**压一枚极淡水印：

- 用 `@lobehub/icons` 的 `Mono`（即组件默认导出，`var Icons = Mono`）——它走 `currentColor`、无内联尺寸；
- `128px`、`text-foreground` + `opacity-[0.06]`（两套主题共用一颗 token，无需 filter）；
- 右下角越界裁切，裁切边框来自水印自己的 `overflow-hidden rounded-2xl` 层，卡片本身保持
  `overflow: visible`（避免以后卡内的焦点环 / 浮层被裁）；
- `aria-hidden` + `pointer-events-none`，不承载语义；
- 层级：卡片 `z-0` 建堆叠上下文，水印 `-z-10`，即“卡底之上、正文之下”。

为何不用彩色品牌图：`.Color` 是多色插画（白色部件在浅色卡上消失），`.Avatar` 自带圆形瓦片且宽高写在内联
style 里（CSS 改不动，尺寸只能靠 `size` 参数给），两者都需要逐品牌例外；单色字形只需一组尺寸/颜色规则即可覆盖全部品牌。

新增卡片沿用 `src/components/common/CardWatermark.tsx`，传裸品牌组件（如 `<Codex />`）；供应商卡用
`providerWatermarkIcon()`（见 `ProviderLogo.tsx`）取同一套字形。

### 1.2 例外：概览页的品牌插画与页脚波浪（2026-11 按设计稿引入）

全站只有两处彩色装饰，都是纯视觉层（`aria-hidden` + `pointer-events-none`）：

- **指标卡插画**：概览顶部四张 KPI 卡的右下空白带（卡片与趋势卡等高而留出的那一块）各放一张
  （`StatCard` 的 `illustration` 槽）。裁切边框属于插画自己的 `overflow-hidden rounded-2xl` 层，卡片
  本身保持 overflow visible（同 §1.1）。插画高度 68px，完全落在 footer 行之下——不与任何数字相交，
  这一点在预览里按盒子坐标断言。< `sm` 不显示（渐进增强），卡片也不留那块高度。
- **页脚波浪 + 吉祥物**：波浪是每一页内容的最后一段（不是固定在窗口上的装饰），滚到页尾才出现，
  横贯窗口全宽、从透明的侧栏下方穿过；暗色主题降到 30% 不透明度。熊猫吉祥物贴在概览页的右下角
  （右 0、下 0）。

素材都在 `src/assets/dashboard/`：波浪是矢量 `bottom-wave.svg`；其余（四张指标卡插画、告警中心的空状态
铃铛、概览「近期活动」的空状态铃铛、熊猫）是从设计稿素材表 `assets/images/dashborad.png` 上裁下的
透明背景 PNG，像素约为显示尺寸的两倍（高分屏不糊）；素材表原图随仓库保留作备份。空状态插画走
`EmptyState` 的 `illustration` 槽（替代线性图标框），仅用于「没有告警」这一类本来就有空白的场景。

## 2. Token 规范

命名沿用项目既有小写 kebab（Tailwind `@theme` 原生形态：`--color-*`），不另起第二套。
引用方向只允许 Primitive → Semantic → Component/页面；**页面禁止直引 Primitive**（本项目 Primitive
即 `@theme` 原始值，页面只消费语义类名）。

### 2.1 Semantic Token 全表（`src/index.css`）

| Token | Light | Dark | 用途 |
|---|---|---|---|
| `background` | `#eef0f5` | `#17181c` | 页面底色（全站唯一，不逐页换色） |
| `foreground` | `#16161f` | `#f2f3f5` | 正文 |
| `card` | `#ffffff` | `#1f2126` | 卡片/浮层底 |
| `muted` | `#e7e8ef` | `#262930` | 次级底（进度条轨道、徽章底、选中行） |
| `muted-foreground` | `#6b6b80` | `#a1a6b3` | 辅助说明文字 |
| `subtle` | `#a3a3b8` | `#6c7080` | 占位/刻度/次弱信息 |
| `border` / `border-strong` | `#dcdce8` / `#c9c9da` | `#30333b` / `#40444e` | 分隔线 / 需明确边界的控件 |
| `ring` | `#6366f1` | （同左，不参与主题） | 焦点环 |
| `primary` / `primary-foreground` | `#16161f` / `#f6f6f9` | `#f2f3f5` / `#17181c` | 主按钮（随主题反转） |
| `popover` / `popover-foreground` | `#ffffff` / `#16161f` | `#23262d` / `#f2f3f5` | 浮层 |
| `accent` / `accent-strong` / `accent-soft` | `#6366f1` / `#4f52e0` / `#eef0fe` | 同左 / 同左 / `rgba(99,102,241,.18)` | 品牌强调/悬停/柔底（主题恒定 indigo，暗色只调柔底透明度）；三者都是**面色**（白字可以压在上面） |
| `accent-text` / `online-text` / `warning-text` / `danger-text` | `#4f52e0` / `#15803d` / `#b45309` / `#b91c1c` | `#a5b4fc` / `#4ade80` / `#fbbf24` / `#f87171` | 同四个色相的**文字级**变体：在 `card` 上两套主题都 ≥ 4.5:1。原令牌作小字时为 4.5 / 2.3 / 2.2 / 3.8，不达 AA——凡是「读」的颜色（百分比、链接、状态标签）用 `-text`，「看」的颜色（圆点、轨道、按钮底）仍用原令牌 |
| `success` / `online` | `#22c55e` | 同左 | 成功 / 在线（同值不同语义） |
| `warning` | `#f59e0b` | 同左 | 预警 |
| `danger` / `destructive` | `#ef4444` | 同左 | 危险/错误；`destructive-foreground`恒 `#ffffff` |
| `offline` | `#a3a3b8` | `#6c7080` | 离线/静默 |
| `island` / `island-foreground` | `#0b0b12` / `#f4f4f8` | 同左 | 系统叠加层（告警灵动岛）的表面：两套主题恒定深色 |

### 2.2 新增 Token 判定（满足任一才新增）

1. 真实复用 ≥2 处（“以后可能用”不算）；2. 表达新语义（如新增 warning 级别）；
3. 需随主题/品牌变化且挂不上现有 token。一次性场景保持局部值。

### 2.3 主题切换策略

- 机制：`<html class="dark">` 重定义同名变量（`src/index.css:50-65`，Tailwind `dark:` 按 class 策略，
  见 `:4`）。切换只发生在 Semantic 层，组件零改动。
- 暗色不止反色：`accent-soft` 改用透明度表达（阴影在暗底失效）；`offline` 在暗底加深保证可见。
- 例外（恒定值，注明不参与主题）：`accent` / `success` / `warning` / `danger` 两套主题同值；
  `island` / `island-foreground` 恒深色（它悬在页面之上，模仿硬件遮蔽区，不能跟着主题翻成浅色）。

## 3. 色彩语义

- 主操作链：`bg-accent` → 悬停 `bg-accent-strong`；柔底图标槽 `bg-accent-soft` + `text-accent`
  （`StatCard` 标准形态）。
- 用量水位梯（`ProgressBar:15-19`，全站统一阈值）：`<70` 用 `accent`，`70–99` 用 `warning`，
  `≥100` 用 `danger`。阈值变更只改这一处。
- 状态徽章（`Badge` 四档，底色一律 `/10` 透明度 + 同色文字）：`success→online` / `warning` /
  `danger` / `neutral→muted底 + muted-foreground字`。
- 在线表达：`online` 双层圆点（halo + core，`src/components/layout/Sidebar.tsx:135`）；离线为单层无 halo 的 `offline` 圆点（`src/pages/ProvidersPage.tsx:95`）——“静默就该看起来静默”。
- 灰度测试：错误/成功/选中除颜色外必须有图标或文字佐证（表单错误 = 红字 + 文案，不只变红）。

## 4. Typography / Spacing / Radius / Elevation / Icon

- 字体：系统栈（`-apple-system…PingFang SC…Microsoft YaHei`，`index.css:42-44`）；数字与代码用等宽
  （`tabular-nums` / `font-mono`，图表 tooltip、加载器、金额一律 tabular）。
- 字阶（只用这几档，不发明新字号）：`11px` 徽章/微标签 · `xs` 辅助/卡片标题 · `sm` 正文/控件 ·
  `base font-semibold` 空态标题 · `lg font-semibold` 页标题（`PageHeader`）· `28px semibold` 指标值
  （`StatCard`）。字重 ≤3 档（regular / medium / semibold）。
- 正文行高 1.4–1.6（`leading-tight` 仅用于大数字）；截断策略：单行 `truncate`，长标签配 `max-w-*` + 全文入口。
- Spacing：一切内外边距取自 Tailwind 默认 scale；卡片 `p-5`、section 间距 `space-y-5`、
  元素间距 `gap-2/3` 为基准档。页面边距 `px-4 sm:px-6`、纵向 `py-6`（`AppShell`）。
- Radius 语言：`rounded-2xl` 数据卡片/section · `rounded-xl` 输入/Select 触发器/浮层面 ·
  `rounded-lg` 按钮/图标槽/选项 · `rounded-md` 微标签/ProviderLogo ·
  `rounded-full` 徽章/进度条/胶囊/Switch。同语义同档，不混用。
- Elevation：页面与卡片**无阴影**（靠 `border-border` + 底色差分层）；阴影只给浮层三档：
  tooltip `shadow-md`、Select/Popover 面板 `shadow-lg`、Drawer 定制大阴影（浅色 `0 30px 60px -15px rgba(0,0,0,.25)`，
  暗色 `.6`）。不新增一次性自定义阴影。
- Icon：线性图标统一 `lucide-react`（卡片图标 `h-4 w-4` 配 `h-8 w-8 rounded-lg` 柔底槽）；
  供应商品牌用 lobehub CDN slug（白底白 logo 配 `logoDarkInvert`，见 `types.ts:57`），缺失时字母兜底；
  SiliconFlow 类例外用内联 SVG。描边/尺寸同页一致，不混两套风格。

## 5. 布局与页面组合

- 壳：`AppShell` = 滚动区 + 盖在它上面的侧栏与 TopBar + 页脚波浪。滚动区从 TopBar 下方开始
  （滚动条位置不变）但横跨窗口全宽；侧栏（无底色、无边线）和 TopBar（不透明）是固定层，页面滚动时
  不动；页面列按侧栏宽度让位（64 / 展开 232，随侧栏同一 200ms 过渡），内容列 `max-w-[1280px]` 居中。
  概览首行（KPI 簇 + 趋势卡）与底部三卡从视口 **1240px** 起并排（趋势卡固定 360px，底部三列等宽），而不是
  Tailwind 的 `xl`（1280）：默认窗口 1280 的页面视口可能差几像素，`xl` 会让它落回堆叠布局并把等比缩放的
  趋势图拉到全宽；1240 以下两行都保持单列堆叠，不会出现「上横排、下堆叠」的半截状态。
  波浪是每页内容的最后一段（页尾才出现），高度 `--footer-wave-h = clamp(6rem,12vw,12rem)`，页面列在
  其上方留 `波高 − 24px`。侧栏宽度、顶栏高度、波浪高度各只定义一次（外壳根上的 `--rail-w` /
  `--topbar-h` / `--footer-wave-h`）。背景全站唯一 `bg-background`；页面只写布局（栅格/间距/排列），
  不写视觉。
  **层叠约束**：外壳根是唯一的层叠上下文，侧栏/顶栏是带 z-index（仅侧栏）或不带的定位层——这样
  页面里弹出的 Drawer / ConfirmDialog（z-40 / 50 / 999）才能盖住它们。因此**页面不得把 Drawer /
  ConfirmDialog 渲染在自身是层叠上下文的卡片里**（`relative z-0`、`isolate`），否则其 fixed 遮罩会被
  困住、落到侧栏与顶栏之下。
- Sidebar 可收缩：应用图标（`build/app-icon.png`，与启动画面同一张；安装包与任务栏用同源裁掉透明留白的 `build/app-icon-tile.png`）即切换按钮（ZCode 式）——
  32px 居中放在 36px 按钮里（作品自带 squircle 底与约 8% 留白，可见约 27px，不再垫柔底槽）；
  展开/收起两态都是常态显示它、悬停时它淡出而收缩/展开图标淡入（150ms）；收起后为 64px 图标态（即窄屏形态：
  只留图标，导航项由右侧浮动 tooltip 补标签）。选择存 localStorage，
  `transition-[width]` 200ms 过渡（`Sidebar.tsx`）。
- Sidebar 导航高亮是**滑动**的：悬停与选中各一个共享的运动层（`useMotionValue` 驱动，
  不经 React 状态——悬停不重渲染侧栏），在菜单项之间滑动；弹簧 `stiffness 360 /
  damping 27 / mass 0.9`（过冲约 8px 后落定，再多会串到下一项），并按速度拉伸
  （纵向最长 1.4 倍、横向相应收窄，从拖尾一侧拉长），即果冻质感。首次落位、侧栏
  收放与尺寸变化时原地出现；`prefers-reduced-motion` 下只保留淡入淡出。
- Header 模式：`PageHeader`（`text-lg` 标题 + `sm` 描述 + 右侧 actions 槽）；全页 primary ≤1 个，
  次要操作降档 `secondary/ghost`。
- 本项目的 archetype 映射：Overview/Trends/CostAnalysis = Dashboard（指标卡 → 主图表 → 明细）；
  Providers/Accounts/Agents = List（统一条目高度，操作位固定）；Settings/Alerts = Settings
  （分类 section + 分组表单，危险操作独立分区 + 二次确认）；空数据页 = Empty State（见下）。
- Section 节奏：卡片/section 间距全站 `space-y-5`（或 `gap-4/5` 网格）；Section 间距 > Section 内元素间距。
- 状态必须件：Loading 用 `Loader`（按钮内/局部）或骨架占位（整区），不整页 spinner；
  Empty 用共享 `EmptyState`（图标槽 `h-14 w-14 rounded-2xl` + 标题 + 描述 + 一个主行动）；
  Error 用户语言 + 可恢复操作（重试保留输入），局部错误局部提示。

## 6. 组件规格（共享组件十节精简版）

新共享组件准入三问：复用 ≥2 处？现有组合表达不了？语义不重叠？全过才新建；同语义只允许一个实现。

| 组件 | Variants / Sizes | States（●必需） | 关键规则 |
|---|---|---|---|
| StatCard | 图标槽或 `iconSlot`（品牌 logo）；可选 `illustration`（§1.2） | Default · Loading（上层骨架） · Empty（`—` 占位，图表同理） | 标题 `xs muted`、值 `28px semibold tabular`、footer `xs`；容器 `rounded-2xl border bg-card p-5`；带插画时 `sm:pb-[74px]` 给右下插画留高 |
| Badge | `success/warning/danger/neutral` | Default（静态展示） | `rounded-full px-2 py-0.5 11px medium`；文案由调用方传入（i18n 在外） |
| ProgressBar | `sm(h-1.5)/md(h-2)` | Default · Empty（零值只留轨道） | 水位梯见 §3；`role=progressbar` + `aria-valuenow`；值钳制 0–100 |
| EmptyState | — | Empty-首次/无结果/权限不足（三类文案区分） | 不用 Error 视觉渲染正常空态；action 槽调用方决定按钮/链接 |
| PageHeader | — | Default | 左标题右 actions；`actions` 内 `gap-2` |
| Drawer | `left/right` | Open · Closed · Esc 关闭 · 页面滚动容器锁定 | 面板 `max-w-[min(560px,50vw)] sm:min-w-[440px]`，`bg-card`；backdrop `bg-black/40 + backdrop-blur-sm`；滚动锁加在页面滚动容器 `<main data-page-scroll>` 上（引用计数 + 滚动条宽度补偿），不是 `body`；抽屉里叠着的弹层（Select / Popover / Popconfirm / ConfirmDialog）打开时，Esc 只关**最后打开**的那一层（各层经 `claimDismissScope` 登记，只在 `open` 翻转时登记一次）；Tooltip 与告警岛不登记层，有层打开时让位；退场副本 `pointer-events: none` |
| Switch | — | Default · Disabled（果冻抖动提示） · Pressed（挤压） | 轨道 `bg-accent` 开 / `bg-muted` 关，拇指纯白（跨主题恒定，显式例外）；焦点环 `ring-ring` |
| Loader | 1 种 `variant`（`dots`） | Loading · reduced-motion（透明度脉冲） | `role=status` + `sr-only` 标签；`size/speed` 受控；全仓仅 `dots` 在用，其余 16 种动画变体已删除 |
| Select | Trigger/Content/Item 组合 | Default · Hover · Focus-visible · Open（果冻圆角 morph）· Disabled · Selected（√标记） | 面板绝对定位于 field 内；多 Select 叠放时由布局层控单开；`inert` 关闭态 |
| Popover | `click/hover` · `top/bottom` · 对齐三档 | Default · Open（gooey 形变）· Esc/外部关闭（焦点回触发器） | 面板 `max-w-[min(92vw,20rem)] p-4`；hover 模式下指针或焦点停留 150ms 才打开（扫过或 Tab 经过不弹），离开后 120ms 关闭，指针移入面板则立即取消关闭；触屏上 tap 同样可开 |
| Popconfirm | 基于 Popover（click 触发）；`align` 三档（默认 `end`）· `side top/bottom` | Default · Open（焦点落在「取消」）· Esc / 点击外部取消 | 小而明确的就地确认：清除派生数据、删除列表行、断开可重连的授权。面板 `w-72 p-3.5`，左侧警示图标（危险动作为红色三角），右侧「问句标题 + 一句后果」两行，按钮用短动词（删除 / 清除 / 断开）——标题、说明、按钮三处不重复同一句话，也不写「确定」；触发器上挂着 Tooltip 时，确认打开期间传 `disabled` 让 Tooltip 休息 |
| ConfirmDialog | 默认的取消 / 确认对，或调用方自带的 `actions`；可选 `children`（说明与按钮之间的内容）、`originRef`、`growTransition` | Default · Focus（危险确认） | 重要决策与离开确认：带范围的永久删除、放弃未保存的修改。按钮写结果不写「确定 / 取消」（「永久删除 / 保留历史」「放弃修改 / 继续编辑」）；就地的小操作改用 Popconfirm。标题栏的「托盘或退出」关闭框也是它：`actions` 放取消 / 退出 / 托盘，`children` 放「本次运行不再询问」 |
| LineChart / DonutChart | 自研 SVG（无图表库依赖；DonutChart 的联动模型移植自 beui.dev/charts/donut-chart）；DonutChart 图例默认「数值 占比」两列对齐，`legendValue={false}` 只留百分比 | LineChart：Default · Hover（十字线 + HTML tooltip）· Empty（`<2` 点显示 `—`）。DonutChart：Default · Focus（hover 环上的段或图例行：该段沿环心 `scale 1.05` 弹出、其余淡到 0.3、中心读数切到该段的值与名字、图例行 `bg-muted`）· Empty（`border` 轨道环） | 网格 `border` 虚线、刻度 `subtle 10px`、线/面 `accent`；tooltip 固定字号 HTML 渲染；x 标签 thinning ≤7。DonutChart：环在 200×200 viewBox 内按 `size` 缩放，圆头弧、段间 2.5°；首次进入视口环从 −90° 转入、各段顺时针依次淡入；hover 命中区是静态加宽的透明弧（弹出的段不会滑出指针）；图例行是 roving tabindex 的按钮（一个 tab 停靠点，方向键切换）；中心 caption 在 focus 态只显示名字（环孔放不下「名字 · 占比」，占比在图例高亮行）；图例行下有 share bar |
| StackedBarLineChart / MultiSeriesChart / ModelCompareChart | 趋势页三图（自研 SVG）：堆叠柱 缓存读取（含写入）→ 输入 → 输出 + 右轴速度线；分模型多线（动画层移植自 beui.dev/charts/line-chart）；横向条形排名 | Default · Hover（十字线 + HTML tooltip，含今天或未满周期的末列带「部分周期」）· Empty（`—`） | 轴按计数总量取最大，不从柱高推；速度线在没有可用时长的列**断开**（不画 0），每段一条 path、孤立点画圆点；分模型图例的点击是筛选模型，提示里写明；chip 超过 24 个时在筛选卡片里说明、曲线超过 8 条时在图下说明截断。MultiSeriesChart：每个数据点是一对弹簧 `motionValue`，切范围/筛选时曲线形变而非重绘；首次进入视口曲线从左向右扫入（clip-path）；hover 的十字线是两端渐隐的竖线 + 各系列 halo 圆点，十字线右侧曲线后退（mask 变暗到 0.55）；x 轴上被 hover 的日期滚入黑 pill，挡到的邻标签让位；tooltip 仍是现有 `ChartTooltip`（静态定位）；图例、键盘导航、`sr-only` 播报、8 条截断说明不变 |
| 微交互（`beui/copy-button` `status-icon` `refresh-button` `notification-bell` `send-button`） | 移植自 beui.dev/micro-interactions；只接「完成」反馈，不接每个点击；触屏门控用 `useHoverCapable` | CopyButton：Default · Copied（✓ 描边 1.6 s）；StatusIcon：`syncing / success / error`；RefreshButton：Default · Busy（必填的受控 `busy`，wind-up → 旋转 → 完成 ✓；✓ 期间可再次点击立即重转）；NotificationBell：受控 `count`，数量上升时摆动 + 徽标 pop；SendButton：受控 `state` `idle / sending / sent`（纸飞机飞出 → 三点 → ✓ 回场） | 接入点：TopBar 刷新与铃铛、侧栏与本地用量卡刷新、集成页复制与发送测试（含微信渠道）、Agent 配置页重新读取与连通性状态；颜色只用项目 token（`success / online-text / warning / danger`）；按压与图标交换的弹簧取自 `lib/ease.ts`（`PRESS_SPRING` / `SWAP_SPRING`），某个手势独有的弹簧就近声明；全部读 `useReducedMotion`；图标按钮的 accessible name 由接入点的 `aria-label` 提供，`StatusIcon` 在 `decorative` 时 `aria-hidden`；铃铛 16 px 时徽标 14 px 顶右露出（beui 默认 18 px 是给 24 px 图标的）。基础件 `beui/digit-swap`（逐位滚动）供 DonutChart 中心与铃铛徽标复用 |
| 界面音效（`lib/sound`） | 移植自 beui.dev/sounds 的 Web Audio 合成引擎（`engine.ts` + `audio-context.ts`），四个配方：`copySound` / `refreshSound` / `successSound` / `notifySound` | Off（默认，`settings.uiSounds=false`）· On | 只接四个「完成」事件：复制成功（CopyButton）、刷新完成（RefreshButton 的 ✓）、测试推送成功（SendButton 的 sent）、新告警到达（AlertIsland 的一批）；不接点击、切换、导航。开关在设置页「外观」区，关着时 `getAudioContext()` 返回 null、不创建 AudioContext；三个按钮的 `onClick` 在手势内先 `getAudioContext()` 解锁再异步播放。设置项默认关、备份导入保留本机值（与 `desktopIsland` 同类，是设备偏好不是账号数据） |
| ProviderLogo | lobehub slug / 内联 SVG / 字母兜底 | Default · 加载失败（字母兜底） | `rounded-md` 槽；`logoDarkInvert` 处理白底白 logo |
| CardWatermark | — | Default（纯装饰） | 拉伸卡片的空白填充：品牌单色字形 6% 前景色水印，`-z-10` 在正文之下；卡片需 `z-0`，见 §1.1 |
| 表单输入（各页内联） | — | Default · Focus-visible | 边框 `border`，聚焦 `focus:border-accent`；数字类配 `font-mono tabular-nums`；placeholder 用 `subtle` |
| AppShell/Sidebar/TopBar | 桌面壳（导航 + 视图路由 hash） | Active（当前项高亮）· Default | 导航是全站共享组件，页面不自造第二套 |

**反馈组件选型**——先问「只是让用户看到，还是必须让用户做决定？」前者用轻提示，后者才用弹层。

| 要做的事 | 用哪个 | 本仓库对应 |
|---|---|---|
| 悬停补充解释 | Tooltip | `common/Tooltip`（唯一实现）：默认是纯 CSS 气泡（无 JS 计时，首帧 150ms 淡入）；`floating` 把气泡 portal 到 `body`，指针或键盘焦点停留 120ms 后显示（刚关闭的 300ms 内下一个立即显示）、150ms 自触发器一侧淡入，可放多行内容（概览 KPI 的余额明细、套餐页被截断的名称、侧栏折叠后的导航标签） |
| 几秒消失的操作结果 | Toast 轻提示 | 没有全局 Toast：结果用就地状态文字（`role=status`，如设置页清除快照后的「已清除账户配额快照」停留 4 秒）；行消失、状态翻转本身就是结果时不再提示 |
| 常驻提醒 | Alert 警告条 | 卡片内的常驻文字（`text-danger` / `text-warning`），不用弹层 |
| 就地确认一个小操作 | Popconfirm | `beui/popconfirm` |
| 重要决策、离开未保存的表单 | Modal | `beui/confirm-dialog` |
| 对照原页面编辑 | Drawer | `beui/drawer` |
| 复杂、独立的完整流程 | 新页面 | hash 路由页面 |

- 能撤销的删除不二次确认：直接做，再给可撤销的提示；永久删除、扣费必须确认。
- 确认按钮写结果（「删除」「永久删除」「断开」），不写「确定」；离开表单时取消按钮写去向（「继续编辑」）。就地确认的标题写成问句，说明只写后果，三处文字不互相重复。
- 有未保存内容的表单不要点遮罩就关：离开确认（现状）或自动存草稿。

Accessibility 五条（组件评审 + 实现后各走查一次）：焦点可见（对比 ≥3:1，不被 overflow 裁切）；
纯键盘走完核心任务且顺序正确；语义角色与名称正确（纯图标必有可访问名）；状态变化可被感知
（属性/播报，不只靠颜色）；色彩不作唯一载体。触控热区 ≥44px 量级（含透明区）。

## 7. Motion 语言

- 缓动权威：`src/lib/ease.ts`（`EASE_OUT` / `EASE_IN_OUT` / `EASE_IN`），另有跨组件共用的 `PRESS_SPRING`、`SWAP_SPRING` 与减弱动态效果下的 `REDUCED_FADE`。组件只从 `@/lib/ease` 引用这些曲线与共用弹簧，不重复定义；只属于某一个手势的曲线与弹簧（如 `status-icon` 的 `COAST_EASE` 与 `CLOSE`、抽屉的进出弹簧）就近声明并写明理由。
- 曲线：`EASE_OUT [0.16,1,0.3,1]`（进入/面板类），`EASE_IN_OUT [0.45,0,0.55,1]`（Loader 节奏），`EASE_IN [0.4,0,1,1]`（只用于需要先稳住再消失的退场淡出，如灵动岛收起时的文字——不用于入场，也不用于起转）。
- 弹簧：Drawer 进入 `420/35/0.9`（点击即动、无延迟，约 300ms 停稳；backdrop 200ms 淡入）、退出 `500/40/0.9`（`drawer.tsx` 的 `PANEL_SPRING` / `EXIT_SPRING`），面板以点击行的竖直中心为 `transform-origin`（`originY`，由页面把行元素传到 Shell 换算）并叠 `scaleY 0.92→1`，关闭时缩回该行；Switch 的滑块持有自己的弹簧；下拉（`beui/select.tsx`）的面板高度是 `duration 0.22 / bounce 0` 的弹簧、关闭 160ms，间距与圆角不超过 200ms，只有箭头带回弹（`0.25 / 0.15`），选项按 20ms 交错；Sidebar 导航高亮的滑动 `360/27/0.9`（`Sidebar.tsx` 的 `NAV_GLIDE`），拉伸由同一运动的velocity 派生；趋势页两组分段控件（`TrendsPage.tsx` 的 `SegmentedPill`）的选中胶囊是共享 `layoutId` 的色块，以同一组 `360/27/0.9` 在选项间滑动（只做 FLIP，不做侧栏那种速度拉伸）。
- 按钮按压反馈：普通 `<button>` 按住时以 `@keyframes` 在 120ms `EASE_OUT` 内缩到 0.97，松开即回位（不用 `transition`，所以按钮自己的颜色过渡与悬停淡入照常播放）。规则在 `src/index.css`：按 `role` 与 `aria-haspopup` 排除扮演其它控件的按钮（开关、下拉选项、菜单项、标签页、下拉与弹层的触发器），标题栏三键（原生标题栏只用颜色回应按压）与抽屉遮罩（满屏元素缩放会露出边缘）用 `data-no-press` 退出；基于 `motion` 的四个图标按钮（`whileTap`）也带 `data-no-press`，保留自己的弹簧；整行 / 整卡头的按钮（提醒行、近期活动行、服务商卡头与账号行、环形图图例行、模型对比行）同样退出缩放，改用 `active:bg-muted` 底色回应按压。减弱动态效果下不缩放。
- 铁律：所有动效读 `useReducedMotion()`，降级为透明度脉冲或静止；`src/index.css` 另有全站 `prefers-reduced-motion` 兜底（transition/animation 时长压到 0.01ms），覆盖不经过 motion 的 CSS 过渡（侧栏宽度、内容区内边距、进度条 width、启动画面的揭开交叉淡入等）；骨架屏与 spinner 不在同一区块混用；
  状态切换预留空间防布局跳动。根级 `MotionConfig reducedMotion="user"`（`main.tsx`）是兜底线：系统开启减弱动态
  效果时所有 motion 的位移、缩放与 layout 动画直接落位，透明度动画保留；组件自己的降级仍更细（抽屉改为 200ms 淡入、
  菜单去掉 scaleY 与交错、页面切换去掉位移）。
- 页面切换（`App.tsx` 的 `PageLayer`）：纯淡入淡出、不位移（滚动偏移跨页保留，位移会把滚动容器
  的中部露出来；整页平移在大面积上放大迟滞感）——旧页停留 80ms 淡出，新页 opacity 0→1 用 140ms
  `EASE_OUT`、无延迟；减弱动态效果时各 120ms。commit 本身等下一页块就绪（`startTransition`），
  所以旧页不会淡到空白。不用 View Transitions API：它截取整个视口，会把侧栏胶囊的实时滑动冻在快照后面。
- 页面层是**两个固定槽位**，不是 `AnimatePresence`：新页进空闲槽，被替换的页留在自己的槽里淡出（同一 DOM
  节点与 key，实例不重建；退场副本带 `pointer-events: none` + `inert` + `aria-hidden`），新导航到来时直接丢掉
  还在淡出的旧副本。实测（5 次连点、间隔 100ms）：`popLayout` 会让 5 个页面包装器同时存活、退场全部拖到停止
  点击后同一帧才结束（末次点击后 689ms 才稳定，被打断的页面最高只到 0.36–0.88 透明度）；两槽位下并存数封顶 2、
  210ms 稳定、每个页面都在被替换前达到满透明度。`mode="wait"` 也能封顶（并存 1），但每次导航要多等 120ms
  退场，单击变慢，故不取。
- 添加账号菜单（`AddAccountMenu.tsx`，账户管理与套餐计划共用）：两列网格、面板 448px 宽、条目单行截断——注册表
  超过二十项后单列会超出窗口高度。面板自触发按钮底边 `scaleY 0.85→1` + opacity 生长（220ms `EASE_OUT`，origin 在按钮
  一侧），退出 150ms 缩回；条目在面板展开 60ms 后按行（每行两项）以 30ms 交错淡入下浮 4px；高亮是一个共享 `layoutId`
  的色块随指针或键盘焦点在条目间滑动（spring `visualDuration 0.2 / bounce 0.1`），条目按钮 `isolate` 让高亮压在文字之下。
  减弱动态效果：面板与条目只做 150ms 淡入淡出，无 scaleY 与位移。刻意不用 Popover（goo 光晕）。
  注意：dev 的 StrictMode 下 `layoutId` 不做 FLIP、直接跳位，生产构建正常——验收以构建产物为准。
- 弹窗自触发控件生长（`beui/confirm-dialog.tsx`，标题栏的「托盘或退出」关闭框也由它渲染：`actions` 放三个
  选择、`children` 放「不再询问」）：传入触发元素 `originRef` 时，面板挂载后先量自身与控件矩形，由
  `use-grow-from.ts` 以 translate + scale 从控件位置展开到居中位置，关闭时缩回控件；`motion` 面板此时只管
  opacity，transform 归 hook，两者不混用。默认生长是 180ms `EASE_OUT`、正文 90ms 后淡入；关闭框传
  `growTransition`（弹簧 `240/26/0.9`，约 260ms）、正文 120ms 后淡入，遮罩与面板淡入都是 200ms。没传触发元素、
  或减弱动态效果时，保持居中 `scale 0.96 + y 8` / 纯淡入淡出（`REDUCED_FADE`）。
- 列表重排（账户管理的账号行，`AccountsPage.tsx`）：行的 React key 用条目自身字段的哈希（条目没有 id；用 index 做
  key 时删中间行会让 React 复用该节点改内容、卸载最后一行，根本没有位移可动）。删除时被删行 `AnimatePresence
  mode="popLayout"` 淡出 150ms 并脱离文档流，其余行以 `layout="position"`（spring 0.22，无回弹，与 SortableGrid 一致）
  平滑上移；减弱动态效果时 layout 关闭、只剩淡出。
- **启动画面**（仅冷启动——本进程第一个窗口——显示，之后重建的窗口不出画面；`index.html` 内联样式，首帧即生效、
  不依赖 bundle；时序在 `src/lib/splash.ts`）：72px 应用图标
  （`build/app-icon.png`）+ 20px/600 字标「Coding Usage」+ 13px muted slogan（词典 `app.splashSlogan`）。入场顺序：
  字标 0.35s 淡入上浮 → logo 延迟 0.45s 后 0.5s 淡入缩放 → slogan 延迟 0.7s 淡入；logo 之后 1.2s 呼吸
  （scale 1 → 1.03），字标持续 beui text-shimmer（2s 线性，muted-foreground → foreground → muted-foreground）。
  揭开：`html.app-ready` 后 0.4s 交叉淡入（app 上浮 6px 归位，画面放大 1.02 淡出），减少动态效果时入场动画全关、
  位移与缩放归零，揭开过渡由 `src/index.css` 的全局兜底压到 0.01ms（等同硬切，不再是 0.2s 淡入）。
  颜色只取 `--color-background` / `--color-foreground` / `--color-muted-foreground`，随主题；
  窗口底色由主进程按同一主题设 `backgroundColor`（`docs/ARCHITECTURE.md` §3 第 7 条）。

## 8. 品牌点缀（Provider accent）

供应商卡片允许的**唯一例外**：`ProviderDef.accent` 存 Tailwind 渐变片段
（如 `from-cyan-500 to-blue-600`）作品牌残留。仅用于品牌识别位，不许扩散为功能色；
功能语义（水位/状态/操作）一律走 §2–§3 token。

## 9. 文案与 i18n（遵循，不展开）

- 所有用户文案走 `src/i18n/dict.*.ts`，`useT()` 消费；`zh-CN` 为 source of truth，
  `en-US` 结构必须完全一致（`Dict` 类型强制）。
- 例外：`<input placeholder>` 可硬编码（须注释说明原因）；`EmptyState/Badge` 等组件不内含文案，
  由调用方传入。

## 10. 审计结论与例外台账（本轮已修复）

硬编码复扫：`src/` 内 `stone-/slate-` 零命中（opencode 的 `from-zinc-300 to-slate-500` 属 §8
品牌点缀例外，保留）；hex 命中只剩 `index.css` Token 定义。

| # | 发现 | 级别 | 处理结果 |
|---|---|---|---|
| 1 | 动效权威曾分裂三套 | Major | ✅ 已合并至 `src/lib/ease.ts`，`motion-presets.ts` 删除，6 处引用改道；`AGENTS.md` 已同步 |
| 2 | `Switch` 用 `stone/slate` 硬编码；另有 6 处 `focus:border-stone-900`、1 处 `hover:border-stone-300`、`text-stone-600`、`text-slate-400` | Major | ✅ 已收敛：轨道 `accent/muted`、输入聚焦 `focus:border-accent`、悬停 `border-strong`、弱文本 `subtle/muted-foreground` |
| 3 | 图表分类色板非主题感知；前三档与 `accent/warning/danger` 值重复 | Minor | ✅ 已修复：`DIST_COLORS` 改为 `--color-chart-1..8`、`DIST_OTHER_COLOR` 改为 `subtle` 的 CSS 变量引用，donut 随 `.dark` 重排；当初「SVG `stroke` 属性无法消费 CSS 变量」的理由被 `DonutChart` / `StackedBarLineChart` 的既有用法推翻 |
| 4 | `dynamic-island.tsx:235` 一次性任意值（`min-h-[37px] min-w-[126px]`） | Minor | ✅ 注释理由：镜像 iPhone pill 物理尺寸，不进 spacing scale |
| 5 | `AGENTS.md` 动效段与 `ease.ts` 现实不符 | Minor | ✅ 已修订：`ease.ts` 只保留缓动曲线（`EASE_OUT`/`EASE_IN_OUT`），弹簧改为在各手势旁声明；`SPRING_PRESS` 等 6 个无人引用的弹簧已删除 |

## 11. 改版与新增流程（红线）

1. 顺序固定：语义 Token → 组件 → 页面。禁止先改页面后补 token。
2. 新视觉需求先回 Token/组件层评审；页面只写布局，不发明颜色/字号/圆角/阴影。
3. 局部样式被复制第二次时回收进共享组件，或显式记录为例外（含理由与位置）。
4. 提交前：`npx tsc --noEmit` 零错误；复扫硬编码（新增命中 = 0）；UI 改动附截图
   （空态 / 单卡 / 抽屉 / 暗色 / 375px）。

## 12. 样式工程约定

- **Token 入口**：所有颜色用 `var(--color-*)`，经 Tailwind `@theme` 注入；新增 token 先写
  `src/index.css`，再在组件用语义类名。主题切换靠 `:root.dark` 重定义同一批变量，组件里不得用
  `dark:` 硬编码颜色值。
- **组件类名合并**：用 `cn()`（`src/lib/cn.ts`，clsx + tailwind-merge）合并与消解冲突，条件类名走 clsx 语法。
- **图表色板**：`--color-chart-1..8` 是系列色板；`--color-stack-cache` / `-input` / `-output` 是
  堆叠柱的同一色相三级。槽位由 `src/lib/trend-analysis.ts` 的 `modelSlots()` 分配（一模型一槽），
  保证筛选 chip、拆分图例与对比行颜色一致，未筛选时一屏最多八条曲线不撞色；槽位按**未筛选**的输出前 8 名
  计算，筛选不重排——按筛选后的名单重算，单独选中的模型会跳到 0 号槽而变色。筛选集合内部撞色时（选了前 8 名
  以外的多个模型），`distinctSlots()` 只把累计排名靠后的模型换到集合内没人用的槽位，图上的曲线因此互不同色；
  超过 8 个模型时撞色不可避免。Overview 的 donut 分类色板
  （`src/lib/overview.ts` 的 `DIST_COLORS`）按同一序位消费这组令牌；折叠的「其他」切片用 `subtle`。
- **动效实现**：统一用 `motion/react`；自建组件在 `src/components/beui/`。缓动与跨组件共用的弹簧、淡入只从
  `@/lib/ease` 取（`EASE_OUT` / `EASE_IN_OUT` / `EASE_IN`、`PRESS_SPRING` / `SWAP_SPRING`、`REDUCED_FADE`），
  只属于某一个手势的弹簧写在那个组件里；纯 CSS 的淡入淡出（如 Tooltip 的 CSS 气泡）用
  `@starting-style` 配合离散的 `display` 过渡，时长与 §7 的曲线一致；所有动效必须读 `useReducedMotion()`
  并降级为透明度脉冲或静止。
