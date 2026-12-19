# 动效审查整改（2026-12-19：手感与冗余）

- Status: archived (done; 发布于 v0.12.1)
- Plan date: 2026-12-19
- Risk: medium（渲染层共享组件，用户可感知；无安全与数据面）

> 状态列是唯一进度源：Gate 通过前必须逐行更新该阶段条目；禁止用「本轮完成度」之类的汇总段代替状态列。

## Goal / Why

把 2026-12-19 动效审查（结论 Block）里的问题落地：6 处高频操作上的迟滞动效回到标准区间，重复实现与规范漂移收敛。
成功标准：Test plan 全部有通过证据、`reviewer` 无阻塞发现、`npx tsc --noEmit` / `npm test` / `npm run build` 全绿。

## Scope

- Must-have：
  - 手感（P1）：下拉、悬停弹层、图表入场、铃铛徽章、抽屉、禁用开关抖动
  - 冗余与一致性（P2）：关闭框复用 `ConfirmDialog`、共享弹簧与曲线收敛到 `lib/ease.ts`、勾勾描边抽成一个组件、
    Tooltip 收敛为单一实现、对话框在减弱动态效果下保留淡入、删除页面切换的重复常量、删除未使用的主题过渡变体、
    删除 `RefreshButton` 走不到的非受控路径、更新红点与铃铛徽章同一种入场、文档与代码同步
  - 按钮按压反馈（用户 2026-12-19 授权「你认为必要就可以补」后追加，阶段 4）：普通 `<button>` 按住时缩到 0.97、120ms 进入、松开立即回位；
    扮演其它控件的按钮、标题栏三键与抽屉遮罩不加
- Out of scope：
  - 性能组（`motion` 13.1.1 简写走主线程、图表 clip 揭示的改法、goo 滤镜帧成本、Popover 常驻 portal、`StatusIcon` 多实例）——
    帧成本在本机测不出可靠数据，见 Deferred
  - 键盘焦点进不了铃铛预览面板（面板挂在 `body` 末尾，Tab 到不了；改焦点顺序属于交互设计决策，回车可直达提醒页）
  - 已裁决不动的：侧栏果冻滑动、启动画面、侧栏折叠的 `width` 过渡、`ProgressBar` 的 `width`、灵动岛的 `width/height`、
    减弱动态效果下 CSS 过渡压到 0.01ms、声音默认关
  - `CHANGELOG.md`：按项目惯例由发版提交 `chore(release): v0.12.1` 写入

## Ruled out

| 方案 | 为什么排除 |
|---|---|
| 升级 `motion` 到 14.2+，或把 `x/y/scale` 简写全量改成 `transform` 字符串 | 本机 npm 禁远端装不了；没有实测掉帧证据，批改风险大于收益 |
| 页面切换恢复位移或改用 View Transitions API | v0.12.0 已定为纯淡入；View Transitions 会冻住侧栏胶囊 |
| 铃铛改 click 触发 | 改交互模型；加打开延迟已解决「扫过即弹」 |
| 删除 29 个文件里手写的 `reduce` 分支 | `MotionConfig reducedMotion="user"` 只把位置类与全部 transform 简写动画变瞬时；`opacity` / `filter` / `pathLength` 的时长与命令式 `animate()` 仍需手写分支 |
| 强行统一各组件的退出时长（0.12–0.18） | 上游按手势分别调过，都在 120–150ms 上限附近，没有实测依据 |
| Tooltip 以 `beui/tooltip` 为准 | 13 处调用里 11 处用 `common/Tooltip`；把它独有的富内容与显示延迟并入 `common/Tooltip` |
| `ProgressBar` 改 `scaleX`、侧栏折叠改 `transform` | 已裁决（圆角失真 / W7 实测 longtask=0） |

## Work items

| # | 类目 | 内容 | 状态 |
|---|------|------|------|
| W1 | P2 | `beui/confirm-dialog.tsx` 增加 `children`（说明与按钮之间的内容）、`actions`（替换默认的取消/确认对）、`growTransition`（自控件生长的过渡）；`layout/TopBar.tsx` 的关闭框改用它，删掉逐字复制的对话框。遮罩与面板淡入统一 0.2s；正文在生长过半后淡入（弹簧 0.12s、缓动 0.09s） | [x] |
| W2 | P2 | `lib/ease.ts` 增加 `PRESS_SPRING`、`SWAP_SPRING`、`EASE_IN`、`REDUCED_FADE`；新建 `beui/check-stroke.tsx`（`CheckStroke`，勾勾描边）；`copy-button` / `refresh-button` / `send-button` / `status-icon` / `notification-bell` / `dynamic-island` 改为引用，删掉本地重复定义 | [x] |
| W3 | P1 | `beui/select.tsx`：面板高度 0.22s 无回弹、关闭 0.16s；间距与圆角 ≤ 0.2s；触发器圆角 0.3s / 0.2s；箭头 `duration 0.25, bounce 0.15`；选项交错 20ms、首项延迟 40ms | [x] |
| W4 | P1 | `beui/popover.tsx`：hover 模式的进入与聚焦改为 150ms 意图延迟后打开；面板内的进入保持立即取消关闭；关闭会取消还在等待的打开（审查后发现并修复） | [x] |
| W5 | P1 | `charts/DonutChart.tsx` 入场 0.9s → 0.4s，扇区与占比条交错 30ms；`charts/MultiSeriesChart.tsx` 揭示 0.7s → 0.4s | [x] |
| W6 | P1 | `beui/notification-bell.tsx`：徽章进出从 `scale: 0` 改为 `scale: 0.6`；按压缩放 0.92 → 0.95，与其它三个按钮一致 | [x] |
| W7 | P1 | `beui/drawer.tsx`：进入弹簧改 `420/35/0.9`、去掉 80ms 延迟；遮罩 0.25s → 0.2s；退出 `260/30` → `500/40/0.9`。参数按基线反推：实测 516ms 停稳与 220/26/0.9 的衰减率吻合，要进 400ms 以内需要更高的刚度 | [x] |
| W8 | P1 | `beui/switch.tsx`：禁用态抖动去掉 200ms 延迟，0.6s → 0.3s 并用 `EASE_OUT` | [x] |
| W9 | P2 | `beui/refresh-button.tsx`：起转保持 `linear`，只把「从静止加速」这条与实现矛盾的注释改对 | [–] |
| W10 | P2 | Tooltip 收敛为 `common/Tooltip.tsx` 单实现：`text` 接受 `ReactNode`，浮动气泡加 120ms 显示延迟（刚关闭的 300ms 内立即显示）与 150ms 淡入，CSS 气泡加 `@starting-style` 淡入；`overview/KpiRow.tsx` 与 `pages/PlansPage.tsx` 改用它；删除 `beui/tooltip.tsx`。浮动气泡的键盘焦点判断改为看真正获得焦点的触发元素（原先判断的是外层容器，永远不成立）。第一轮审查后补上两种气泡的退场：浮动气泡 100ms 淡出，CSS 气泡淡出后才隐藏（原先分别是瞬间消失、悬留 150ms 再硬切） | [x] |
| W11 | P2 | `beui/confirm-dialog.tsx`：减弱动态效果下保留 `REDUCED_FADE` 淡入，不再把 `duration` 设为 0 | [x] |
| W12 | P2 | `App.tsx`：删除与原值相同的 `PAGE_INITIAL_REDUCED`、`PAGE_ENTER_REDUCED` | [x] |
| W13 | P2 | 删除主题过渡里没人使用的 `rect` / `circle` / `blinds` 三个变体（`lib/hooks/use-theme-transition.ts` 的 `variant` 选项与 `bottom-up` 原点、`index.css` 的规则、`@property`、三组 keyframes），只留 `circle-blur`，`data-theme-vt` 退化为单纯的标志；修正 `index.css` 里与实际曲线不符的注释；连续触发时旧过渡的清理不再拿掉新过渡的标志 | [x] |
| W14 | P2 | `beui/refresh-button.tsx`：删除非受控路径（`REFRESHING_MS`、`settleTimer`、自行计时的 `refresh`），`busy` 改为必填 | [x] |
| W15 | P2 | `layout/TopBar.tsx`：更新红点入场改为与铃铛徽章相同的「自 0.6 放大 + 淡入」 | [x] |
| W16 | P2 | 文档同步：`docs/DESIGN_SYSTEM.md` §6（Tooltip、Popover、ConfirmDialog、微交互）与 §7（曲线与弹簧归属、抽屉、弹窗生长、页面切换参数、过期行号）；根目录 `DESIGN.md` 的 motion token 与 Motion 段（页面切换、遮罩、抽屉、曲线数量）及组件映射；`AGENTS.md` 阅读顺序与 `docs/README.md` 登记本计划 | [x] |
| W17 | P2 | `index.css`：普通 `<button>` 按住时以 `@keyframes button-press` 在 120ms `EASE_OUT` 内缩到 0.97，松开即移除动画、立即回位（不占用按钮自己的 `transition` 颜色过渡）；按 `role` 与 `aria-haspopup` 排除扮演其它控件的按钮，`data-no-press` 退出标题栏三键（`layout/TopBar.tsx`）、抽屉遮罩（`beui/drawer.tsx`）与四个带 `whileTap` 的 motion 图标按钮（copy / refresh / send / notification-bell）；减弱动态效果下不缩放；规范文档补一条与 `motion.press` token | [x] |

状态流转（就地更新，不得跳级）：
- `[ ]` 待办 → `[~]` 已改未审 → `[x]` 审查通过
- `[?]` 审查不通过，已回退或待重做；`[–]` 本轮不做（写明理由）；`[!]` 待用户决定

## Phases

| 阶段 | 包含条目 | Gate |
|------|----------|------|
| 1 重构（行为不变） | W1, W2 | 条目全 `[x]`，T1–T3、T18 PASS，reviewer 无阻塞发现 |
| 2 手感 | W3–W9, W11 | 条目全 `[x]`，T4–T10、T12、T18、T19 有通过证据，reviewer 无阻塞发现 |
| 3 清理与一致性 | W10, W12–W16 | 条目全 `[x]`，T11、T13–T18 有通过证据，reviewer 无阻塞发现 |
| 4 按压反馈 | W17 | 条目 `[x]`，T20–T22、T18 有通过证据，reviewer 无阻塞发现 |

W11（对话框在减弱动态效果下保留淡入）从阶段 3 提前到阶段 2：阶段 1 复用关闭框时把这条淡入并成了 0，紧跟在重构后修掉，避免中间状态带着退化（审查记录 `.devflow/motion-remediation-2026-12/review-phase1.md`）。

## Affected behaviors

| 行为 | 类型 | 位置 |
|---|---|---|
| 标题栏关闭框（由 `ConfirmDialog` 渲染，外观、按钮、焦点与托盘时序不变） | modified | `components/layout/TopBar.tsx` |
| `ConfirmDialog` 遮罩 0.15 → 0.2s、面板 0.18 → 0.2s；新增 `children` / `actions` / `growTransition` | modified | `components/beui/confirm-dialog.tsx` |
| 下拉面板打开停稳 394ms → 205ms，关闭 302ms → 142ms（实测；改前按参数估的 0.7s 偏高） | modified | `components/beui/select.tsx` |
| 顶栏铃铛：指针或焦点停留 150ms 才弹出预览（原先立即）；关闭会取消还在等待的打开；焦点在面板里按 Esc 关闭后不再重开（原先会重开） | modified | `components/beui/popover.tsx` |
| 环形图入场 0.9s → 0.4s；分模型图揭示 0.7s → 0.4s | modified | `components/charts/DonutChart.tsx`、`MultiSeriesChart.tsx` |
| 铃铛徽章从 0.6 倍放大进入（原先从 0）；按压缩放 0.92 → 0.95 | modified | `components/beui/notification-bell.tsx` |
| 抽屉进入：弹簧 420/35/0.9、无延迟、遮罩 0.2s（原先 220/26/0.9、延迟 80ms、遮罩 0.25s）；退出 500/40/0.9（原先 260/30） | modified | `components/beui/drawer.tsx` |
| 禁用开关被按下时的抖动：立即开始、0.3s（原先延迟 200ms、0.6s） | modified | `components/beui/switch.tsx` |
| Tooltip：浮动气泡延迟 120ms 显示、淡入 150ms、退场 100ms；CSS 气泡淡入并淡出各 150ms；键盘焦点能显示浮动气泡（原先的判断永远不成立）；`disabled` 变为真时浮动气泡关闭 | modified / added | `components/common/Tooltip.tsx`、`overview/KpiRow.tsx`、`pages/PlansPage.tsx` |
| 旧 `beui/tooltip` 的三项能力不再保留：触屏点按打开、打开期间跟随滚动重新定位、Esc 关闭气泡（桌面应用，三项均为有意放弃；其余 11 处 Tooltip 本来就没有） | removed | `overview/KpiRow.tsx`、`pages/PlansPage.tsx`（迁移到 `common/Tooltip`） |
| 主题过渡只剩 `circle-blur`；`variant` 选项与 `bottom-up` 原点删除；连续触发时旧过渡的清理不再拿掉新过渡的标志（既有缺陷） | removed / modified | `lib/hooks/use-theme-transition.ts`、`index.css` |
| 对话框在减弱动态效果下保留 0.15s 淡入 | modified | `components/beui/confirm-dialog.tsx`、`layout/TopBar.tsx` |
| 主题过渡只剩 `circle-blur`；`variant` 选项与 `bottom-up` 原点删除 | removed | `lib/hooks/use-theme-transition.ts`、`index.css` |
| `RefreshButton` 不传 `busy` 时不再自转（`busy` 必填） | removed | `components/beui/refresh-button.tsx` 及 4 处调用 |
| 更新可用时红点放大淡入出现 | added | `components/layout/TopBar.tsx` |
| 普通 `<button>` 按住时以 `@keyframes` 缩到 0.97（原先只有 4 个基于 `motion` 的图标按钮有按压反馈，各用自己的 `whileTap`）；下拉触发器、开关、选项、菜单项、标签页、标题栏三键、抽屉遮罩不缩 | added | `index.css`、`layout/TopBar.tsx`、`beui/drawer.tsx`、`beui/copy-button.tsx`、`refresh-button.tsx`、`send-button.tsx`、`notification-bell.tsx` |

## Test plan

渲染层没有单元测试（测试全部在 `electron/`、`src/lib/`、`src/providers/`），交互用例在隔离实例的生产构建上用 CDP 探针验证。
探针脚本放 `.devflow/motion-remediation-2026-12/`，启动命令见该目录 `probe-motion.mjs` 的头部注释；
实例一律带独立的 `--user-data-dir`，不碰用户实例。

| # | 用例 | 输入/操作 | 预期 | 验证方式 | 结果 |
|---|------|-----------|------|----------|------|
| 1 (W1) | 关闭框结构与时序不变 | 点击标题栏 X | 对话框出现；标题、说明、复选框、取消 / 退出 / 托盘三按钮的顺序与类名与改前一致；`autoFocus` 在「托盘」；选「托盘」后窗口在退场结束后隐藏 | CDP：点击后读 `[role=dialog]` 的 `outerHTML` 与改前基线比对；`Main` 侧确认窗口隐藏发生在面板节点移除之后 | PASS（`final6.json` 对 `baseline.json`：结构逐字节相同；选托盘后节点移除 243ms → 窗口隐藏 251ms。隐藏时刻取自渲染进程的 `visibilitychange`，没有从 Main 侧取，2026-12-19） |
| 2 (W1) | `ConfirmDialog` 两个入口 | 打开「清除历史用量」与账号删除确认 | 对话框出现，正文淡入；Esc 取消；危险确认的焦点在「取消」 | CDP：打开后读 `[role=dialog]`、`document.activeElement` | N/A（隔离实例没有账号与用量历史，三个入口都不可达；关闭框走的是同一个组件的挂载、焦点、退场与 Esc 路径） |
| 3 (W2) | 共享常量无残留 | — | 组件内不再有同值的 `SPRING_PRESS` / `SPRING_SWAP` / `DRAW` / `EASE_IN` 本地定义；`CheckStroke` 被三处引用 | `grep` 命令（见下） | PASS（`grep` 只剩 `lib/ease.ts` 与 `check-stroke.tsx` 两处定义；`CheckStroke` 三处引用，2026-12-19） |
| 4 (W3) | 下拉打开与关闭时长 | 点击顶栏自动刷新下拉的触发器，再点击一次关闭 | 面板高度从 0 到目标值 ≤ 300ms；关闭到高度 0 ≤ 220ms；选项标签正确登记（触发器显示当前值） | CDP：`requestAnimationFrame` 采样面板 `offsetHeight` | PASS（`final6.json`，稳态：打开停稳 高度 205ms / 间距 136ms / 触发器圆角 198ms，关闭 高度 136ms；触发器标签「30 秒」在打开与关闭后一致，2026-12-19） |
| 5 (W4) | 铃铛悬停意图延迟 | 真实鼠标进入铃铛 60ms 后离开；再次进入并停留 | 快速划过不弹面板；停留 ≥ 150ms 弹出；移入面板保持打开；离开后约 120ms 关闭；Tab 停留会打开、快速 Tab 经过不打开 | CDP：`Input.dispatchMouseEvent` + `MutationObserver` 观察 `[data-popover-portal]` 的 `visibility` | PASS（`final6.json`：停留 60ms 后离开不弹；停留 153ms 弹出；移入面板保持打开；离开 126ms 关闭；键盘焦点 60ms 后移走不弹、停留 153ms 弹出。面板是否打开读的是触发器的 `aria-expanded`——portal 的 `visibility` 在关闭后不复位，不能用它，2026-12-19） |
| 6 (W5) | 图表入场时长 | 进入概览页、趋势页 | 环从 −90° / 0.88 到位 ≤ 450ms；曲线揭示完成 ≤ 450ms | 趋势页：CDP 滚动进视口后采样裁剪矩形的 `scaleX`。环形图在空实例上无数据不渲染，靠代码审查 | PASS（趋势页 `final6.json`：揭示 286ms。环形图在空实例上不渲染，没有实跑，只做了代码审查，2026-12-19） |
| 7 (W6) | 徽章入场起点 | 未读数从 0 变为正数 | 徽章首帧 `scale` ≥ 0.5 | 代码审查 + `initial` 值（隔离实例里未读数不可注入） | PASS（代码审查：`initial` 与 `exit` 都是 `scale: 0.6`，见 `review-phase2.md` 第 4 条；没有实跑） |
| 8 (W7) | 抽屉进入 | 点击账号管理的账号行 | 面板首帧即开始位移；`x` 到 0 ≤ 400ms；关闭 ≤ 350ms；遮罩 0.2s | CDP：采样面板 `transform` | PASS（`final6.json`：点击后 27ms 开始位移，295ms 停稳；关闭时面板移出视口 293ms。节点移除是 363ms，比 350ms 多 13ms，多出的是亚像素尾段加卸载一帧，肉眼不可见，2026-12-19） |
| 9 (W8) | 禁用开关抖动 | 禁用态按下并松开 | 位移在 50ms 内开始，≤ 350ms 结束，落回原位 | 代码审查（隔离实例里禁用开关入口不可达） | PASS（代码审查：无延迟、0.3s、`EASE_OUT`，见 `review-phase2.md`；没有实跑） |
| 10 (W9) | 刷新起转是加速 | 点击顶栏刷新 | 角度-时间曲线前半段走过的角度小于后半段 | 代码审查（空实例 `busy` 2–11ms 即结束，起转不可观测） | N/A（W9 已撤回，起转保持 `linear`。验证方式里写的「`busy` 2–11ms 即结束」是探针点到了自动刷新开关，实际 `busy` 约 0.7s；刷新期间主线程繁忙，曲线量不可靠） |
| 11 (W10) | Tooltip 单实现 | 折叠侧栏后悬停导航图标；概览 KPI 余额；套餐页被截断的名称 | 浮动气泡延迟约 120ms 出现、淡入 ≤ 200ms；KPI 气泡内容是明细列表；`beui/tooltip` 文件不存在且无引用 | CDP + `grep` | PASS（`final6.json`：浮动气泡 125ms 出现、75ms 淡入到 98%、离开后约 95ms 淡出（1ms:1 → 28ms:0.27 → 84ms:0）、扫过不显示、键盘焦点显示、鼠标点击后不粘住；指针移到相邻图标时两条标签同时可见 95ms（前一条淡出、后一条因热窗口立即显示的交叉过渡，沿用旧实现的设计）；CSS 气泡淡入 74ms、离开后约 126ms 淡到透明才隐藏（6ms:1 → 26ms:0.38 → 109ms:0）；`grep` 代码与现行文档无 `beui/tooltip`。KPI 与套餐页两处在空实例上不渲染，没有实跑。两种气泡的退场是第一轮审查后补的：修复前浮动气泡瞬间消失、CSS 气泡离开后悬留 150ms 再硬切，2026-12-19） |
| 12 (W11) | 减弱动态效果下对话框仍淡入 | 模拟 `prefers-reduced-motion: reduce` 后打开确认框 | 面板 `opacity` 过渡时长 0.15s（不再是 0） | CDP：`Emulation.setEmulatedMedia` + 采样 `opacity` | PASS（`final6.json`：淡入 86ms 到 98%，改前 12ms。模拟后要重载页面才生效，2026-12-19） |
| 13 (W12) | 页面切换不变 | 普通与减弱动态效果下切换页面 | 新页淡入 0.14s / 0.12s；旧页 0.08s / 0.12s | CDP：采样两层 `opacity` | PASS（`final6.json`：进入页动画时长 140ms、旧页过渡 80ms；减弱动态效果下 120ms、旧页停留 122ms，2026-12-19） |
| 14 (W13) | 主题过渡仍工作 | 点击主题按钮；再快速连按两次 | `data-theme-vt` 属性（现在是单纯的标志，值为空）出现并在动画结束后移除；连按时第二次的标志不会被第一次的清理提前拿掉；主题切换；源码里不再有 `blinds` / `theme-vt-rect` / `theme-vt-circle ` | CDP + `grep` | PASS（`final6.json`：按下后属性出现、约 725ms 后移除，三次切换后主题复原；`final6.json`：连按两次后第二次的标志 630ms 后才清除；`grep` 无其它变体名。预期一栏原写的是 `data-theme-vt="circle-blur"`，W13 把属性改成了空值标志，已同步，2026-12-19） |
| 15 (W14) | 刷新按钮受控 | 四处刷新按钮点击 | `busy` 为真时旋转、为假时落定并出 ✓；点击触发刷新；`busy` 缺失时 `tsc` 报错 | CDP + `npx tsc --noEmit` | PASS（`final6.json`：顶栏那一个点击后 `busy` 679ms、结束后 ✓ 出现；其余三处同样传 `busy`，由 `tsc` 保证 exit 0，没有逐个点，2026-12-19） |
| 16 (W15) | 更新红点 | 无更新可用 | 不渲染红点（有更新时的入场靠代码审查） | CDP | PASS（`final6.json`：无更新时顶栏红点 0 个；有更新时的入场没有实跑，2026-12-19） |
| 17 (W16) | 文档同步 | — | `docs/DESIGN_SYSTEM.md` 与 `DESIGN.md` 里不再有 `220/26/0.9`（延迟 80ms）、`x: -12px`、两条曲线、双 Tooltip 的表述；`drawer.tsx` 行号指向当前常量；`AGENTS.md` 与 `docs/README.md` 登记了本计划；链接目标存在 | `grep` + 人工 | PASS（过期模式扫描零命中；规范里不再引用 `drawer.tsx` 行号，改为引用常量名；登记与链接目标都在，2026-12-19） |
| 18 | 回归 | — | `npx tsc --noEmit`、`npm test`、`npm run build` 全绿 | 命令 | PASS（`npx tsc --noEmit` exit 0；`npm test` 94 文件 / 1173 用例 exit 0；`npm run build` exit 0，2026-12-19） |
| 19 | 负向：减弱动态效果下无位移 | 模拟 `reduce` 后打开下拉、抽屉、对话框 | 下拉只变高度与透明度、抽屉只淡入、对话框只淡入；没有缩放与位移 | CDP：采样 `transform` | PASS（`final6.json`：下拉 `transform: none` 且选项无位移；抽屉 `transform` 全程 `none`；对话框 `transform: none`，2026-12-19） |
| 20 (W17) | 按压反馈：普通按钮缩、其余不缩 | 真实鼠标按住侧栏导航项与折叠按钮、下拉触发器、开关、标题栏关闭键、抽屉遮罩、motion 刷新按钮；在别处松开 | 普通按钮按住时以 `@keyframes` 在约 120ms 内缩到 0.97、松开立即回位，且按住期间自己的 `transition-property` 不变；其余按住期间无 `transform`；motion 按钮无 CSS 动画、由自己的 `whileTap` 弹簧到达 0.95；在别处松开不会误点标题栏关闭键；点遮罩仍能关抽屉 | CDP：按下后逐帧读 computed `transform` / `animationName` / `transitionProperty` 与 inline `style.transform` | PASS（`release2.json`：导航项 1 → 0.99 → 0.976 → 0.973 → 0.971 → 0.97，松开 `none`；按住时 `transitionProperty` 保留全部颜色属性、`animationName=button-press`；`motionButton.cssAnimationSeen=false`、`computedMatchesInline=true`、`minScale=0.95`；下拉触发器、开关、关闭键、遮罩全程 `none`；`noDialogOpened`、`scrimClickStillCloses` 都为真，2026-12-19） |
| 21 (W17) | 负向：减弱动态效果下按住不缩 | 模拟 `reduce` 并重载后按住侧栏导航项 | 全程无 `transform` | CDP：同上 | PASS（`release1.json`：`reduce.press` 的 `heldMin` 为 1、各帧都是 `none`，2026-12-19） |
| 22 (W17) | 负向：有没有该退出而没退出的按钮 | 静态扫描全部 `button` | 规则触及的按钮里，满屏的只有抽屉遮罩（已退出）；自身未定位且子树含 absolute/fixed 的逐个核对；带 `whileTap` 的 motion 按钮都带 `data-no-press` | `node .devflow/motion-remediation-2026-12/scan-press-risk.mjs` | PASS（100 个按钮；不触及：`role` 6、`aria-haspopup` 2、`data-no-press` 8（含四个 motion 按钮）；触及且未定位含绝对定位后代 3 个：`copy-button` 与 `AlertIsland` 的子元素各在自己的 `relative` 容器里，`DonutChart` 图例行是误报（注释里的 "fixed-width"），2026-12-19） |

## Verification commands

```
npx tsc --noEmit
npm test
npm run build
```

T3 / T11 / T14 / T17 的 `grep` 检查（前两条应无输出；Windows 上路径分隔符是 `\`）：

```
grep -rnE "const (SPRING_PRESS|SPRING_SWAP|DRAW|EASE_IN)\b" src --include=*.tsx --include=*.ts | grep -vE "lib[\\/]ease\.ts|beui[\\/]check-stroke\.tsx"
grep -rnE "beui/tooltip"
grep -rnP "blinds|theme-vt-rect|theme-vt-circle(?!-blur)|RECT_FROM|ThemeTransitionVariant" src
```

`grep -rnE "beui/tooltip"` 的范围是仓库根目录（含 `docs/` 与 `DESIGN.md` 的组件映射）。

## Deferred

| 项 | 为什么本轮不做 | 何时该回来 |
|---|---|---|
| `x/y/scale` 简写走主线程（`motion` 13.1.1） | 升级依赖在本机装不了；逐处改 `transform` 字符串没有实测收益 | 用户反馈掉帧，或能升级 `motion` 时 |
| 分模型图在 `<clipPath>` 内动画 `scaleX` | 同上；且与「首次进入视口」的编舞耦合 | 同上 |
| goo 滤镜（`feGaussianBlur` + `feColorMatrix`）叠在每帧变化的 clip 上 | W7 只测过主题与侧栏折叠；本机帧间隔受前台锁与空闲抖动干扰 | 有可靠的帧成本量法后 |
| 每个 Popover / Popconfirm 常驻 portal 与 `<filter>` 定义 | 上一批已列为 P3（收益小、有 z-order 与焦点风险） | 出现实测卡顿 |
| `StatusIcon` 同步时每实例 3 个主线程无限动画 | 需要改成全局进度指示器，属设计决策 | 全量刷新掉帧被实测证实 |
| 侧栏与顶栏两个 `RefreshButton` 各跑一套状态机 | 成本大于收益，声音已用 `sound={false}` 去重 | 实测刷新时掉帧 |
| 存量 `reduce` 分支的淡入时长差异（0.1–0.2） | 没有渲染层测试保护，批改的风险大于收益 | 有渲染层测试之后 |
| 刷新按钮起转曲线（`EASE_IN` 会让起转结束时的转速是匀速段的两倍多，落差比 `linear` 更大） | 空实例上 `busy` 几毫秒就结束，起转量不到；没有实测依据不改手感（审查记录 `review-phase2.md` 第 3 条） | 能让刷新持续 1 秒以上的实例上实测之后 |
| 下拉触发器圆角硬编码 12px，内联样式会盖掉调用方的 `rounded-md` | 已核对属实（computed 12px、类 `rounded-md`、外层盒子 8px），是观感不一致不是故障；修法是给 `SelectTrigger` 加圆角基准 prop | 用户觉得顶栏下拉偏圆，或下次动 `select.tsx` |
| 键盘够不着铃铛预览：焦点从铃铛移进面板后面板关闭（触发器失焦即启动 120ms 关闭，面板内无焦点处理） | 改前就存在，不在本轮范围；修法是失焦时判断新焦点是否在面板内、面板整体失焦才关闭 | 下一次动 `popover.tsx` 的 hover 模式，或用户报键盘无法操作通知预览 |
| 下拉在一个会话里首次打开有约 103ms 无帧、抽屉首次挂载表单约 92ms | 一次性开销，改前就存在，没有定位到具体来源 | 用户反馈首次打开卡顿 |
| 浮动 tooltip 用 `onMouseEnter` / `onMouseLeave`，没有按 `pointerType` 门控 | 改前的 `common/Tooltip` 就是这样；桌面应用，触屏不是目标平台 | 有触屏设备可测时，或用户报触屏上气泡误弹 |
| 指针在相邻两个浮动标签之间移动时，两条标签同时可见约 95ms（前一条淡出、后一条因热窗口立即显示） | 交叉过渡，沿用旧 `beui/tooltip` 的「热窗口 + 退场」设计；量过（`final6.json` 的 `adjacent`） | 用户觉得叠字时，让热窗口的立即显示晚于退场时长 |
| `use-theme-transition` 的 run token 只在单个 hook 实例内唯一 | 全仓只有 `TopBar` 一处调用 | 出现第二个调用方时改成模块级 |
| 灵动岛覆盖窗缺 `render-process-gone` | 上一批遗留，超出本批范围 | 下一批 |

## Rollback

纯代码回滚：`git checkout -- <文件>` 或 revert 对应提交；没有数据迁移与持久化格式变化。
已知坑：渲染层没有单测，回归只能靠构建产物上的 CDP 探针；`dev` 的 StrictMode 下 `layoutId` 跳位是假象，验收以 `npm run build` 产物为准。

## Phase log

证据的原始输出都在 `.devflow/motion-remediation-2026-12/`：探针数字汇总在 `measure.md`，逐帧样本在各个 `<label>.json`。

| 阶段 | 日期 | 证据 | 结论 |
|------|------|------|------|
| 1 重构（行为不变） | 2026-12-19 | 状态自检 `node .devflow/motion-remediation-2026-12/plan-status.mjs` → `phase 1: W1 [x] W2 [x] → all [x]/[–]`；T1–T3、T18 无 `pending`。`npx tsc --noEmit` exit 0；`npm test` 94 文件 / 1173 用例 exit 0；`npm run build` exit 0。探针 `phase1.json` 对 `baseline.json`：关闭框 DOM 结构逐字节相同，选托盘后节点移除 250ms → 窗口隐藏 261ms；下拉 394 / 352 / 407ms、抽屉 139ms 起动 / 517ms 停稳，与基线持平。五问：主张复核 test（T1 的 DOM 比对、T3 的 `grep`）；最小性 design（四个新 prop 各有唯一调用方，`CheckStroke` 只封装三处相同的描边）；新风险 design（正文延迟由 `growTransition` 是否存在决定，已注明是保留取值；减弱动态效果下的入场淡入曾被并成 0，由阶段 2 的 W11 修掉）；反例 test（`actions={null}` 改按 `undefined` 判断；减弱动态效果路径 12ms → 86ms 已复测）；可检查性 lint（`tsc`、`grep`）+ test（探针）。check-level: lint / test。审查 `.devflow/motion-remediation-2026-12/review-phase1.md`（APPROVE_WITH_COMMENTS，阻塞 0） | Gate 通过 |
| 2 手感 | 2026-12-19 | 状态自检 → `phase 2: W3–W8、W11 [x]，W9 [–] → all [x]/[–]`；T4–T10、T12、T18、T19 无 `pending`（T10 为 N/A，W9 撤回）。三条验证命令同上，全 exit 0。探针 `final6.json`：下拉打开停稳 205ms、关闭 136ms；抽屉 27ms 起动、295ms 停稳、移出视口 293ms；铃铛停留 153ms 弹、扫过不弹、两条 Esc 路径正确；减弱动态效果下对话框淡入 86ms、下拉与抽屉无位移；趋势页图表揭示 286ms。五问：主张复核 test（T4–T8、T12、T19；T7、T9 只有代码审查）；最小性 design（除 `openTimer` / `cancelPending` / `keepOpen` 三个小工具外都是参数）；新风险 design（等待中的打开不被关闭取消——已修，`phase2e.json` 复现、`phase2f.json` 验证；`EASE_IN` 起转的交接落差——W9 撤回）；反例 test（意图延迟内 Esc、焦点在面板内 Esc、减弱动态效果下无位移）；可检查性 lint（`tsc`）+ test（探针）。check-level: lint / test。审查 `.devflow/motion-remediation-2026-12/review-phase2.md`（APPROVE_WITH_COMMENTS，阻塞 0） | Gate 通过 |
| 3 清理与一致性 | 2026-12-19 | 状态自检 → `phase 3: W10、W12–W16 [x] → all [x]/[–]`；T11、T13–T18 无 `pending`。三条验证命令同上，全 exit 0（最后一次 `npm test` 在最终工作区上：94 文件 / 1173 用例）。`grep`：`beui/tooltip` 代码与现行文档零引用、主题变体名只剩 `circle-blur`；文档过期模式扫描零命中。探针 `final6.json`：浮动气泡 125ms 出现、75ms 淡入、离开后 95ms 淡出；CSS 气泡淡入 74ms、离开后约 126ms 淡到透明才隐藏；页面切换 140ms / 80ms（减弱动态效果下 120ms / 122ms）；主题连按两次后第二次的标志 630ms 后才清除；刷新按钮 `busy` 679ms 后出 ✓；关闭框结构仍与最初基线逐字节相同。五问：主张复核 test（T11、T13–T15、T18 有探针；T16 的有更新入场、KPI 与套餐页两个 tooltip 没有实跑）；最小性 design（W13、W14 是删代码，W15 复用 `PRESS_SPRING`，W10 把两个实现并成一个）；新风险 design（第一轮审查指出两条回归——浮动气泡退场是死代码、CSS 气泡离开后悬留硬切——都已修并实测；修的时候带出淡入消失一次，已修）；反例 test（两种气泡的退场逐帧、主题连按、鼠标点击后标签不粘住）；可检查性 lint（`tsc`、`grep`）+ test（探针；`@starting-style` 的生成结果看过一次构建产物，没有固化成命令）。check-level: lint / test。审查 `.devflow/motion-remediation-2026-12/review-phase3.md`（两轮，均 APPROVE_WITH_COMMENTS，阻塞 0） | Gate 通过 |
| 4 按压反馈 | 2026-12-19 | 状态自检（阶段 4 完成后重跑 `plan-status.mjs`）→ `phase 4: W17 [x] → all [x]/[–]`；T20–T22 无 `pending`。`npx tsc --noEmit` exit 0；`npm test` 94 文件 / 1173 用例 exit 0；`npm run build` exit 0。探针 `release2.json`：十一个用例全过——导航项按住 1 → 0.99 → 0.976 → 0.973 → 0.971 → 0.97、松开 `none`，按住时 `transitionProperty` 保持全部颜色过渡、`animationName=button-press`；四个 `whileTap` motion 按钮带 `data-no-press`、`motionButton.cssAnimationSeen=false`、`computedMatchesInline=true`、`minScale=0.95`；下拉触发器 / 开关 / 标题栏关闭键 / 抽屉遮罩按住全程 `none`；减弱动态效果下不缩；关闭框结构仍与基线逐字节相同。五问：主张复核 test（T20–T22 有探针，`release2.json`；T21、T22 为负向）；最小性 design（一条未分层 CSS 规则加 8 处 `data-no-press`，不新增 JS）；新风险 design（第一轮审查指出 `transition: transform` 会把 3 个 motion 按钮的 `whileTap` 弹簧低通滤波、并吞掉按住时的颜色过渡——已改为 `@keyframes` 动画并给四个 motion 按钮加 `data-no-press`，复测 `release2.json`）；反例 test（排除项与减弱动态效果不缩、motion 按钮无 CSS 动画）；可检查性 lint（`tsc`、`scan-press-risk.mjs`、构建产物 grep）+ test（探针）。check-level: lint / test。审查 `.devflow/motion-remediation-2026-12/review-phase4.md`（APPROVE_WITH_COMMENTS，阻塞 0） | Gate 通过 |
