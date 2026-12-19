---
version: alpha
name: Coding Usage
description: A calm, dense, trustworthy desktop dashboard for monitoring AI provider usage, balances and plan quotas across many vendors. Single indigo accent on cool neutral greys; hierarchy comes from weight and whitespace, never from colour blocks.
colors:
  background: "#eef0f5"
  foreground: "#16161f"
  card: "#ffffff"
  muted: "#e7e8ef"
  muted-foreground: "#6b6b80"
  subtle: "#a3a3b8"
  border: "#dcdce8"
  border-strong: "#c9c9da"
  ring: "#6366f1"
  primary: "#16161f"
  primary-foreground: "#f6f6f9"
  popover: "#ffffff"
  popover-foreground: "#16161f"
  accent: "#6366f1"
  accent-strong: "#4f52e0"
  accent-soft: "#eef0fe"
  accent-text: "#4f52e0"
  success: "#22c55e"
  online: "#22c55e"
  online-text: "#15803d"
  warning: "#f59e0b"
  warning-text: "#b45309"
  danger: "#ef4444"
  danger-text: "#b91c1c"
  destructive: "#ef4444"
  destructive-foreground: "#ffffff"
  offline: "#a3a3b8"
  island: "#0b0b12"
  island-foreground: "#f4f4f8"
  chart-1: "#6366f1"
  chart-2: "#14b8a6"
  chart-3: "#f59e0b"
  chart-4: "#ec4899"
  chart-5: "#8b5cf6"
  chart-6: "#0ea5e9"
  chart-7: "#84cc16"
  chart-8: "#f97316"
  stack-cache: "#a5a9f0"
  stack-input: "#6f73e6"
  stack-output: "#4346d8"
  # Dark theme: the same tokens re-valued for <html class="dark">. Values that
  # are not listed here (accent, success, warning, danger, ring, island, …)
  # are shared by both themes on purpose.
  dark-background: "#17181c"
  dark-foreground: "#f2f3f5"
  dark-card: "#1f2126"
  dark-muted: "#262930"
  dark-muted-foreground: "#a1a6b3"
  dark-subtle: "#6c7080"
  dark-border: "#30333b"
  dark-border-strong: "#40444e"
  dark-primary: "#f2f3f5"
  dark-primary-foreground: "#17181c"
  dark-popover: "#23262d"
  dark-popover-foreground: "#f2f3f5"
  dark-accent-soft: "rgba(99, 102, 241, 0.18)"
  dark-accent-text: "#a5b4fc"
  dark-online-text: "#4ade80"
  dark-warning-text: "#fbbf24"
  dark-danger-text: "#f87171"
  dark-offline: "#6c7080"
  dark-chart-1: "#818cf8"
  dark-chart-2: "#2dd4bf"
  dark-chart-3: "#fbbf24"
  dark-chart-4: "#f472b6"
  dark-chart-5: "#a78bfa"
  dark-chart-6: "#38bdf8"
  dark-chart-7: "#a3e635"
  dark-chart-8: "#fb923c"
  dark-stack-cache: "#3d4189"
  dark-stack-input: "#767ae4"
  dark-stack-output: "#b0b3ff"
typography:
  display-sm:
    fontFamily: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", Helvetica, Arial, sans-serif
    fontSize: 28px
    fontWeight: 600
    lineHeight: 1.2
    fontFeature: tnum
  title-lg:
    fontFamily: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", Helvetica, Arial, sans-serif
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.4
  title-sm:
    fontFamily: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", Helvetica, Arial, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.4
  body-md:
    fontFamily: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", Helvetica, Arial, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
  body-xs:
    fontFamily: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", Helvetica, Arial, sans-serif
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.5
  label-xs:
    fontFamily: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", Helvetica, Arial, sans-serif
    fontSize: 11px
    fontWeight: 500
    lineHeight: 1.3
  mono-sm:
    fontFamily: ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: tnum
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 20px
  xl: 24px
  section: 20px
  page-x: 16px
  page-x-wide: 24px
  page-y: 24px
rounded:
  md: 6px
  lg: 8px
  xl: 12px
  2xl: 16px
  full: 9999px
motion:
  fade-fast:
    duration: 120ms
    timingFunction: cubic-bezier(0.16, 1, 0.3, 1)
  fade-base:
    duration: 150ms
    timingFunction: cubic-bezier(0.16, 1, 0.3, 1)
  grow:
    duration: 180ms
    timingFunction: cubic-bezier(0.16, 1, 0.3, 1)
  reveal-after-grow:
    duration: 120ms
    delay: 90ms
    timingFunction: cubic-bezier(0.16, 1, 0.3, 1)
  page-enter:
    duration: 140ms
    timingFunction: cubic-bezier(0.16, 1, 0.3, 1)
  page-exit:
    duration: 80ms
    timingFunction: cubic-bezier(0.16, 1, 0.3, 1)
  backdrop-in:
    duration: 200ms
    timingFunction: cubic-bezier(0.16, 1, 0.3, 1)
  press:
    duration: 120ms
    timingFunction: cubic-bezier(0.16, 1, 0.3, 1)
  reduced-fade:
    duration: 150ms
    timingFunction: ease-out
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    typography: "{typography.body-xs}"
    rounded: "{rounded.lg}"
    padding: 6px 12px
    height: 28px
  button-primary-hover:
    backgroundColor: "{colors.muted}"
  button-accent:
    backgroundColor: "{colors.accent}"
    textColor: "#ffffff"
    typography: "{typography.body-xs}"
    rounded: "{rounded.lg}"
    padding: 6px 12px
    height: 28px
  button-accent-hover:
    backgroundColor: "{colors.accent-strong}"
  button-secondary:
    backgroundColor: "{colors.card}"
    textColor: "{colors.muted-foreground}"
    typography: "{typography.body-xs}"
    rounded: "{rounded.lg}"
    padding: 6px 12px
    height: 28px
  button-secondary-hover:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.foreground}"
  button-ghost:
    textColor: "{colors.muted-foreground}"
    rounded: "{rounded.lg}"
    padding: 8px
    size: 32px
  button-ghost-hover:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.foreground}"
  button-danger:
    backgroundColor: "{colors.card}"
    textColor: "{colors.danger-text}"
    typography: "{typography.body-xs}"
    rounded: "{rounded.lg}"
    padding: 6px 12px
    height: 28px
  button-danger-hover:
    backgroundColor: "{colors.muted}"
  card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.2xl}"
    padding: 20px
  card-title:
    typography: "{typography.title-sm}"
    textColor: "{colors.foreground}"
  card-caption:
    typography: "{typography.body-xs}"
    textColor: "{colors.muted-foreground}"
  stat-card-title:
    typography: "{typography.body-xs}"
    textColor: "{colors.muted-foreground}"
  stat-card-value:
    typography: "{typography.display-sm}"
    textColor: "{colors.foreground}"
  badge-neutral:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.muted-foreground}"
    typography: "{typography.label-xs}"
    rounded: "{rounded.full}"
    padding: 2px 8px
  text-link:
    textColor: "{colors.accent-text}"
    typography: "{typography.body-xs}"
  # Status badges are a 10% tint of the surface colour under the -text variant;
  # the values below are that tint composited on the light card. Dark theme
  # re-tints on its own card colour.
  badge-success:
    backgroundColor: "#e9f9ef"
    textColor: "{colors.online-text}"
    typography: "{typography.label-xs}"
    rounded: "{rounded.full}"
    padding: 2px 8px
  badge-warning:
    backgroundColor: "#fef5e1"
    textColor: "{colors.warning-text}"
    typography: "{typography.label-xs}"
    rounded: "{rounded.full}"
    padding: 2px 8px
  badge-danger:
    backgroundColor: "#feecec"
    textColor: "{colors.danger-text}"
    typography: "{typography.label-xs}"
    rounded: "{rounded.full}"
    padding: 2px 8px
  status-dot-online:
    backgroundColor: "{colors.online}"
    size: 8px
    rounded: "{rounded.full}"
  status-dot-offline:
    backgroundColor: "{colors.offline}"
    size: 8px
    rounded: "{rounded.full}"
  chart-series-1:
    backgroundColor: "{colors.chart-1}"
  chart-series-2:
    backgroundColor: "{colors.chart-2}"
  chart-series-3:
    backgroundColor: "{colors.chart-3}"
  chart-series-4:
    backgroundColor: "{colors.chart-4}"
  chart-series-5:
    backgroundColor: "{colors.chart-5}"
  chart-series-6:
    backgroundColor: "{colors.chart-6}"
  chart-series-7:
    backgroundColor: "{colors.chart-7}"
  chart-series-8:
    backgroundColor: "{colors.chart-8}"
  chart-stack-cache:
    backgroundColor: "{colors.stack-cache}"
  chart-stack-input:
    backgroundColor: "{colors.stack-input}"
  chart-stack-output:
    backgroundColor: "{colors.stack-output}"
  input:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    typography: "{typography.body-xs}"
    rounded: "{rounded.lg}"
    padding: 6px 12px
    height: 28px
  input-placeholder:
    textColor: "{colors.subtle}"
  tab-pill-label:
    textColor: "{colors.foreground}"
    typography: "{typography.body-xs}"
  tab-label:
    textColor: "{colors.muted-foreground}"
    typography: "{typography.body-xs}"
  popover-panel:
    backgroundColor: "{colors.popover}"
    textColor: "{colors.popover-foreground}"
    typography: "{typography.body-xs}"
    rounded: "{rounded.xl}"
    padding: 16px
  dialog-panel:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    typography: "{typography.body-xs}"
    rounded: "{rounded.2xl}"
    padding: 20px
    width: 416px
  dialog-title:
    typography: "{typography.title-sm}"
    textColor: "{colors.foreground}"
  drawer-panel:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    width: 560px
  drawer-title:
    typography: "{typography.title-lg}"
    textColor: "{colors.foreground}"
  segmented-pill:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.full}"
    padding: 6px 12px
  segmented-control:
    backgroundColor: "{colors.muted}"
    rounded: "{rounded.full}"
    padding: 4px
  icon-slot:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.accent}"
    rounded: "{rounded.lg}"
    size: 32px
  progress-track:
    backgroundColor: "{colors.muted}"
    rounded: "{rounded.full}"
    height: 6px
  progress-fill:
    backgroundColor: "{colors.accent}"
    rounded: "{rounded.full}"
  progress-fill-warning:
    backgroundColor: "{colors.warning}"
  progress-fill-danger:
    backgroundColor: "{colors.danger}"
  island-surface:
    backgroundColor: "{colors.island}"
    textColor: "{colors.island-foreground}"
  page-title:
    typography: "{typography.title-lg}"
    textColor: "{colors.foreground}"
  page-description:
    typography: "{typography.body-xs}"
    textColor: "{colors.muted-foreground}"
---

## Overview

Coding Usage 是给个人开发者在桌面端长时间监控多家 AI 供应商用量、余额与套餐额度的仪表盘。气质三词：**冷静、精确、克制**。

- 冷静：低饱和冷灰底，全站只有一种品牌强调色（indigo `accent`），没有渐变横幅、没有营销式动效。
- 精确：数字一律等宽（tabular），卡片高密度，单位与口径写在数字旁边。
- 克制：阴影只用于浮层分层，页面与卡片靠边框和底色差分层；装饰插画只出现在下文「Decor」列出的两处。

四条设计原则，代理生成任何界面前先过一遍：

1. **层级靠字重与留白，不靠颜色。** 单个视图内彩色强调不超过两处（主强调 + 状态色）；标题不加彩色底块。
2. **状态色只表达状态。** `accent` 是品牌与主操作；`success` / `warning` / `danger` 是状态语义；破坏性操作不用品牌色。
3. **密度优先于装饰。** 数据页用高密卡片（内边距 `spacing.lg` 起），空位用信息补足，不用装饰元素填充。
4. **动效只做转场反馈，不承载信息。** 关键状态变化必须有静态视觉（颜色 + 文案或图标）兜底；`prefers-reduced-motion` 下一切动效退为淡入淡出或静止。

Source of truth 仍是源码：token 在 `src/index.css` 的 `@theme` 块，组件在 `src/components/**`。本文件是它们的机器可读映射；冲突时以源码为准并回更新本文件。完整规范（含组件状态表、审计台账、改版流程）见 `@docs/DESIGN_SYSTEM.md`。

## Colors

调色板是「一组冷中性色 + 一个 indigo 强调 + 四个状态色相」。每个颜色在两套主题里是**同名 token 的两个值**（暗色主题的值以上面的 `dark-*` 前缀列出，由 `<html class="dark">` 重定义同名 CSS 变量生效；未列出的 token 两套主题同值）：主题切换只发生在这一层，组件零改动。

- **background / foreground / card**：页面底、正文、卡片底。背景全站唯一，不逐页换色。
- **muted / muted-foreground / subtle**：次级底（进度条轨道、徽章底、选中行）、辅助文字、占位与刻度。`subtle` 只用于「看」的弱信息（刻度、占位符、离线点），不要拿它写需要阅读的文字。
- **border / border-strong**：分隔线与需要明确边界的控件。页面与卡片**没有阴影**，分层靠它们。
- **primary / primary-foreground**：主按钮，随主题反转（浅色主题是深底白字，暗色主题是浅底深字）。
- **accent / accent-strong / accent-soft / accent-text**：品牌强调、悬停态、柔底、文字级。前三个是**面色**（白字可压在上面），`accent-text` 是「读」的 indigo（链接、百分比、选中文字）。
- **success / online / warning / danger / offline** 与对应的 `*-text`：面色给圆点、轨道、按钮底；`-text` 变体给小字——原令牌作小字时在白卡上不达 4.5:1，凡是「读」的状态色一律用 `-text`。
- **island / island-foreground**：告警灵动岛的表面，两套主题恒定深色（它悬在页面之上，模仿硬件遮蔽区，不跟主题翻成浅色）。
- **chart-1..8 / stack-cache / stack-input / stack-output**：图表系列色板与堆叠柱的同色相三级，暗色主题整体提亮。

用量水位梯（全站统一，`ProgressBar` 是唯一实现）：低于 70 用 `accent`，70–99 用 `warning`，达到 100 用 `danger`。阈值变更只改那一处。

灰度测试：错误 / 成功 / 选中除颜色外必须有图标或文字佐证——表单错误是红字加文案，不只是变红。

## Typography

系统字体栈（中文优先 PingFang / 微软雅黑），不引入 Web 字体。字阶只有上面七档，不发明新字号：

| token | 用途 |
|---|---|
| `display-sm` 28px semibold | 指标卡数值（`StatCard`），等宽数字 |
| `title-lg` 18px semibold | 页面标题（`PageHeader`）、抽屉标题 |
| `title-sm` 14px semibold | 卡片标题、弹窗标题、菜单项强调 |
| `body-md` 14px | 正文、控件 |
| `body-xs` 12px | 辅助说明、卡片 footer、按钮与输入框文字、表格主体 |
| `label-xs` 11px medium | 徽章、微标签、图表刻度 |
| `mono-sm` 12px 等宽 | API key 片段、金额、图表 tooltip、加载器 |

字重只用三档：regular / medium / semibold。正文行高 1.4–1.6，`leading-tight` 只给大数字。数字与代码一律 `tabular-nums` 或 `font-mono`，让列对齐、刷新时不抖。截断策略：单行 `truncate`，长标签配 `max-width` 加全文入口。

## Layout

间距全部取自上面的 `spacing`（Tailwind 默认 4px 刻度）：卡片内边距 `lg`（20px），section 之间 `section`（20px，`space-y-5`），元素之间 `sm` / `md`（`gap-2` / `gap-3`），页面左右 `page-x`（`sm` 以上 `page-x-wide`），纵向 `page-y`。section 间距必须大于 section 内元素间距。

桌面壳（`AppShell`）：滚动区从顶栏下方开始但横跨窗口全宽；侧栏与顶栏是盖在滚动区上的固定层，页面滚动时不动；内容列 `max-width: 1280px` 居中，按侧栏宽度让位（展开 232px / 收起 64px，同一 200ms 过渡）。顶栏高度 56px。页面只写布局（栅格、间距、排列），不写视觉。

概览页首行（指标卡簇 + 趋势卡）与底部三卡从视口 1240px 起并排，以下堆叠为单列——默认窗口 1280 的页面视口可能差几像素，不要用 Tailwind 的 `xl`（1280）做这一行的断点。

层叠约束：外壳根是唯一的层叠上下文，侧栏与顶栏是定位层，这样页面里弹出的抽屉、确认框才能盖住它们。**页面不得把 Drawer / ConfirmDialog 渲染在自身是层叠上下文的卡片里**（`relative z-0`、`isolate`），否则其遮罩会被困住。

页面原型：概览 / 趋势 / 成本分析 = Dashboard（指标卡 → 主图表 → 明细）；服务商 / 账户 / 智能体 = List（统一条目高度，操作位固定）；设置 / 告警 = Settings（分类 section + 分组表单，危险操作独立分区并二次确认）。全页主操作不超过一个，次要操作降档为 secondary / ghost。

## Elevation & Depth

页面与卡片无阴影，靠 `border` 与底色差分层。阴影只给浮层，三档：

- tooltip：`shadow-md`
- Select / Popover / Popconfirm 面板：`shadow-lg`
- Drawer：`0 30px 60px -15px rgba(0,0,0,.25)`（暗色 `.6`）；确认框：`shadow-xl`

不新增一次性自定义阴影。浮层不透明，不透出底层文字。

## Shapes

圆角按语义分档，同语义同档，不混用：

| token | 用于 |
|---|---|
| `md` 6px | 微标签、供应商 logo 槽 |
| `lg` 8px | 按钮、输入框、图标槽、菜单选项 |
| `xl` 12px | Select 触发器、Popover / Popconfirm 面板 |
| `2xl` 16px | 数据卡片、section、确认框、抽屉内的块 |
| `full` | 徽章、进度条、Switch、分段控件与选中胶囊 |

## Motion & Micro-interaction

缓动来自 `src/lib/ease.ts`，组件不得自行定义：`EASE_OUT` `cubic-bezier(0.16, 1, 0.3, 1)`（进入、面板类）、`EASE_IN_OUT` `cubic-bezier(0.45, 0, 0.55, 1)`（加载器节奏）与 `EASE_IN` `cubic-bezier(0.4, 0, 1, 1)`（只用于需要先稳住再消失的退场淡出，不用于入场）。上面的 `motion` token 是时长与延迟的基准档：淡出 120ms、基础淡入 150ms、控件生长 180ms（正文 90ms 后跟进）、页面进入 140ms（不位移、无延迟）、页面退出 80ms、遮罩 200ms。桌面端时长取移动端的三分之二；键盘触发再缩短。

跨组件共用的弹簧也在 `ease.ts`：按压反馈 `PRESS_SPRING`（500 / 30 / 0.6）、图标交换 `SWAP_SPRING`（460 / 30 / 0.55）。其余弹簧不进 token，就近声明在使用它的手势组件里：侧栏导航胶囊 `stiffness 360 / damping 27 / mass 0.9`，带速度拉伸（果冻质感）；趋势页分段胶囊复用同一组参数只做 FLIP；抽屉进入 `420 / 35 / 0.9`（点击即动，约 300ms 停稳）、退出 `500 / 40 / 0.9`，面板以点击行的竖直中心为 transform-origin 并叠 `scaleY 0.92→1`；下拉面板高度 `duration 0.22 / bounce 0`，只有箭头带 `0.25 / 0.15` 的回弹；菜单高亮 `visualDuration 0.2 / bounce 0.1`；列表重排 `0.22` 无回弹。

规则：
- 运动只用 `transform` 与 `opacity`；不给 `width` / `height` / `top` / `margin` 做动画。
- 按钮按压反馈：普通 `<button>` 按住时以 `@keyframes` 在 120ms 内缩到 0.97、松开即回（`motion.press`）；扮演其它控件的按钮（带 `role` 或 `aria-haspopup`）、标题栏三键、抽屉遮罩、整行按钮与带 `whileTap` 的 motion 图标按钮（`data-no-press`）不加缩放，整行按钮用 `active:bg-muted` 底色回应。
- 退出中或运动中的元素层级高于相邻元素，落位后恢复。
- 被拖拽或拖动的卡片跟手缩小到 0.82，松手继承速度。
- 页面切换：纯淡入淡出、不位移（滚动偏移跨页保留）——旧页 80ms 淡出，新页 140ms 淡入；**不用 View Transitions API**，它会截取整个视口、把侧栏胶囊的实时滑动冻在快照后面。
- 所有动效读 `useReducedMotion()`；根级 `MotionConfig reducedMotion="user"` 是兜底线——系统减弱动态效果时位移、缩放、layout 动画直接落位，只保留 150ms 淡入淡出。
- 微交互（复制 / 刷新 / 发送 / 通知铃）只接「完成」反馈，不接每次点击；界面音效默认关闭，同样只接四个完成事件。

## Voice & Content Strategy

- 直接、不卖萌、不铺垫；先给结论再给细节。报错按「失败位置、原因、修复」陈述。
- 所有用户文案走 `src/i18n/dict.*.ts`，`zh-CN` 是源，`en-US` 结构必须完全一致；组件不内含文案，由调用方传入。
- 确认按钮写结果，不写「确定 / 取消」：「删除」「永久删除」「断开」「保留历史」「继续编辑」。
- 就地确认（Popconfirm）标题写成问句，说明只写一句后果，按钮用短动词；三处文字不互相重复。
- 能撤销的删除不二次确认；永久删除、扣费、离开未保存的表单必须确认。
- 对外文案不写镜像域名；金额跟随用户设置的显示币种；估算值不常驻。
- 几秒就消失的操作结果用就地状态文字（`role=status`），没有全局 Toast；常驻提醒写成卡片内的文字，不用弹层。

## Components

共享组件的规格、状态表与「什么时候用哪个反馈组件」见 `@docs/DESIGN_SYSTEM.md` 第 6 节；实现源码：

- **按钮** → `@src/components/beui/send-button.tsx`、`@src/components/beui/refresh-button.tsx`、`@src/components/beui/copy-button.tsx` — `button-primary`, `button-accent`, `button-secondary`, `button-ghost`, `button-danger`，以及带完成反馈的 `button-send`, `button-refresh`, `button-copy`
- **卡片** → `@src/components/common/StatCard.tsx`、`@src/components/common/CardWatermark.tsx` — `card`, `stat-card`, `card-watermark`
- **徽章与进度** → `@src/components/common/Badge.tsx`、`@src/components/common/ProgressBar.tsx` — `badge`, `badge-success`, `badge-warning`, `badge-danger`, `progress-track`, `progress-fill`
- **表单** → `@src/components/beui/select.tsx`、`@src/components/beui/switch.tsx` — `input`, `input-focus`, `select-trigger`, `select-panel`, `switch`
- **浮层** → `@src/components/beui/popover.tsx`、`@src/components/beui/popconfirm.tsx`、`@src/components/beui/confirm-dialog.tsx`、`@src/components/beui/drawer.tsx`、`@src/components/common/Tooltip.tsx` — `popover-panel`, `dialog-panel`, `drawer-panel`, `tooltip`
- **导航** → `@src/components/layout/Sidebar.tsx`、`@src/components/layout/TopBar.tsx`、`@src/pages/TrendsPage.tsx` — `sidebar-rail`, `topbar`, `segmented-control`, `segmented-pill`
- **图表** → `@src/components/charts/LineChart.tsx`、`@src/components/charts/DonutChart.tsx`、`@src/components/charts/MultiSeriesChart.tsx`、`@src/components/charts/StackedBarLineChart.tsx` — 自研 SVG，系列色用 `chart-1..8`，堆叠柱用 `stack-*`
- **反馈与状态** → `@src/components/common/EmptyState.tsx`、`@src/components/beui/loader.tsx`、`@src/components/beui/status-icon.tsx` — `empty-state`, `loader`, `status-icon`
- **叠加层** → `@src/components/beui/dynamic-island.tsx`、`@src/components/layout/AlertIsland.tsx` — `island-surface`

Decor（仅有的彩色装饰，均为纯视觉层，`aria-hidden` + `pointer-events-none`）：概览指标卡右下角的插画、每页页尾的波浪与概览右下角的吉祥物；其余空白只用 `CardWatermark` 的品牌单色字形（6% 前景色）。

## Do's and Don'ts

**Do**
- 新视觉需求先回 token 与组件层：顺序固定为 语义 token → 组件 → 页面。
- 页面只写布局；颜色、字号、圆角、阴影一律取自上面的 token 与组件。
- 用「面色」画点、轨道、按钮底，用「`-text` 变体」写需要阅读的状态色。
- 数字用等宽；单位与口径写在数字旁边；状态变化同时给颜色和文字或图标。
- 阴影只给浮层；卡片靠边框分层。
- 动效只做转场，读 `useReducedMotion()`，并保证静止状态本身完整可读。
- 确认类文案写结果与后果；破坏性操作放在独立分区并二次确认。

**Don't**
- 不要在单个视图里用第三种彩色强调，不要给标题加彩色底块。
- 不要用品牌 `accent` 表达危险、错误或警告；不要只用颜色表达状态。
- 不要新增一次性颜色、字号、圆角或阴影值；局部值被复制第二次就收回 token 或共享组件。
- 不要给 `width` / `height` / `top` / `margin` 做动画；不要用 View Transitions API 做页面切换。
- 不要把 Drawer / ConfirmDialog 渲染在 `relative z-0` / `isolate` 的卡片里。
- 不要写「确定 / 取消」按钮文案，不要在标题、说明、按钮里重复同一句话。
- 不要新增装饰插画、渐变横幅或营销式动效；供应商品牌渐变只允许出现在品牌识别位。
