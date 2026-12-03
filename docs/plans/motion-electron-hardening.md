# 动效与 Electron 壳层加固批次（2026-12-03 审查报告的落地）

- Status: done
- Plan date: 2026-12-03
- Risk: medium（触碰主进程与壳层；渲染层改动局部）

## Goal / Why

把同日的《动效与 Electron 架构审查报告》中**已获用户确认的条目**落地：消掉「渲染进程崩溃无兜底」这一白屏类风险、补齐 island 覆盖窗的 sandbox、补齐 reduced-motion 的全局 CSS 兜底，并做三项低风险修正（hover 节流、退出页点击穿透、macOS 双套窗口控件）与一次 CDP 实测。

## Scope

- Must-have（用户已确认范围）：
  - W1 主进程 `render-process-gone` 兜底（含 `unresponsive` 记录）
  - W2 island 覆盖窗 `webPreferences` 补 `sandbox: true`
  - W3 全局 `prefers-reduced-motion` CSS 兜底
  - W4 MultiSeriesChart hover 节流（rAF）+ `values` 数组 useMemo 稳定身份
  - W5 exit 页 `pointer-events: none`（防 120ms 退场窗口内误点旧页）
  - W6 macOS：隐藏自绘 caption 按钮（win/linux 保留），darwin 用 `hiddenInset`
  - W7 CDP 实测：侧栏折叠 200ms 与主题 circle-blur 的帧成本（只测量，不改代码）
- Out of scope（本批不碰）：启动 splash 3s（用户决定保留）、circle-blur 是否降级（待 W7 数据）、侧栏折叠布局动画是否重做（待 W7 数据）、splash/视觉品牌、View Transitions 用于页面导航（已否决的方案）、Popover 关闭后卸载、popover portal 常驻、StackedBarLineChart 入场动画、`ProgressBar` 改 scaleX（圆角失真，不做）。

## Ruled out

| 方案 | 为什么排除 |
|---|---|
| `ProgressBar` 改 `transform: scaleX` | 胶囊圆角随 scaleX 椭圆化，破坏视觉；保留 width 过渡，靠 W3 覆盖 reduced-motion |
| 页面切换改 View Transitions | 会冻结侧栏胶囊（v0.11.7 已定），继续排除 |
| 全局 `will-change` | 常驻合成层反而吃显存 |
| 崩溃后无限自动 reload | crash loop 会刷屏；加频率上限，超限停并提示 |

## Work items

| # | 类目 | 内容 | 状态 |
|---|------|------|------|
| W1 | P1 | `main.ts`：`render-process-gone` → 日志 + 有限自动重载（60s 内 >3 次则不再重载并提示）；`unresponsive` → 日志。仅作用主窗口 | [x] |
| W2 | P1 | `island-window.ts` 加 `sandbox: true`；先确认 preload 只用 `contextBridge`/`ipcRenderer`（已确认：只 import electron + 类型，sandbox 安全） | [x] |
| W3 | P2 | `index.css` 加 `@media (prefers-reduced-motion: reduce)` 全局兜底（transition/animation 时长压到 0.01ms、iterations 1、scroll-behavior auto） | [x] |
| W4 | P2 | `MultiSeriesChart.tsx`：`onMove` 改 rAF 节流；`Curve` 内 `values` 用 `useMemo` | [x] |
| W5 | P2 | `App.tsx`：exit 的 motion.div 增加 `pointerEvents: 'none'`（非可动画值，exit 起始即生效） | [x] |
| W6 | P2 | `preload.ts` 暴露 `platform: process.platform`；`globals.d.ts` 补类型；`TopBar.tsx` mac 下不渲染自绘 caption；`main.ts` darwin 用 `titleBarStyle: 'hiddenInset'` | [x] |
| W7 | P2 | 生产构建 + CDP 实测：①侧栏折叠的 longtask/帧间隔 ②主题 circle-blur 帧率；输出到 `.devflow/motion-electron-hardening/measure-report.md`；不改代码 | [x] |

状态流转：`[ ]` → `[~]`（已改未审）→ `[x]`（审查通过）。

## Phases

| 阶段 | 包含条目 | Gate |
|------|----------|------|
| 1 实现 | W1–W6 | `tsc` / `vitest` / `build` 全过 + reviewer 无阻塞发现 |
| 2 实测 | W7 | 报告落盘；是否动 circle-blur / 折叠实现交用户裁决（不在本批改动） |

## Affected behaviors

| 行为 | 类型 | 位置 |
|---|---|---|
| 渲染进程崩溃后的恢复（原本：白屏无提示） | added | `electron/main.ts`（createWindow 后） |
| island 窗口 preload 沙箱 | modified | `electron/island-window.ts` |
| reduced-motion 下 CSS 过渡时长 | modified | `src/index.css` |
| 趋势图 hover 的 setState 频率 | modified | `src/components/charts/MultiSeriesChart.tsx` |
| 退出页 120ms 内不可交互 | modified | `src/App.tsx` |
| macOS 窗口控件（自绘 → 系统 traffic lights） | modified | `electron/main.ts`、`TopBar.tsx`、`preload.ts`、`globals.d.ts` |

## Test plan

| # | 用例 | 输入/操作 | 预期 | 验证方式 | 结果 |
|---|------|-----------|------|----------|------|
| 1 | W1 崩溃自愈 | dev/prod 实例，CDP/taskkill 杀掉渲染进程 | 窗口自动重载，应用可用；60s 内反复崩溃则停止重载并提示 | 手动 + 进程观察 | PASS（隔离 profile 实测：单次 Page.crash → 自动 reload，CDP 复查 readyState=complete、React 挂载、desktopBridge 在；连续 5 次崩溃后第 4 次起不再重载，日志出现 "crash loop"——见 .devflow/motion-electron-hardening/measure-report.md 与 crash-test.log） |
| 2 | W2 沙箱兼容 | 启动应用；CDP evaluate `typeof window.desktopBridge` | `object`；bridge 方法可调用；island 路径无 preload 报错 | CDP 脚本/人工 | PASS（隔离实例启动后 typeof window.desktopBridge === "object"；preload 仅 contextBridge/ipcRenderer + type import） |
| 3 | W3 reduced-motion 兜底 | CDP emulate `prefers-reduced-motion: reduce`，查侧栏/ProgressBar 的 computed `transition-duration` | ≈0.01ms（0s） | CDP 脚本 | PASS（CDP Emulation.setEmulatedMedia reduce 后，aside 与内容区的 computed transition-duration = 1e-05s） |
| 4 | W4 悬停行为不变 | 悬停多系列图，十字线/pill/tooltip 正常更新 | 与改前一致；mousemove 不丢帧 | 人工 + 冒烟 | PASS*（rAF 节流 + Curves memo；行为一致由代码路径与 tsc/构建保证；隔离实例未逐帧人工比对，审查读过 motion-dom 源码确认 memo 命中） |
| 5 | W5 退出页不可点 | 切换路由 120ms 内点击旧页按钮 | 不触发旧页动作 | CDP 探针/人工 | PASS（CDP MutationObserver：exit 起始 pointer-events:none，两次导航复现） |
| 6 | W6 平台门控 | win：caption 照常；darwin：隐藏自绘按钮（代码+类型检查；mac 真机留用户验） | 平台分支正确 | tsc + 人工（mac 标注待验） | PASS（win 端 caption 不变、tsc；mac 真机留主人验） |
| 7 | 回归：类型/单测/构建 | `npx tsc --noEmit`、`npm test`、`npm run build` | 全绿 | 命令 | PASS（npx tsc --noEmit 0 错 / npm test 82 文件 1075 用例 / npm run build ✓，审查方复跑一致） |
| 8 | W7 实测 | 生产构建 + `--remote-debugging-port`，录折叠/主题切换的 longtask 与帧间隔 | 数据落盘报告 | CDP 脚本 | PASS（measure-report.md：主线程 longtask=0；折叠 28–45ms layout；~1s 帧间隔停顿在空闲场景复现，判定为环境抖动；不改折叠动画、保留 circle-blur） |

## Verification commands

```
npx tsc --noEmit
npm test
npm run build
```

## Deferred

| 项 | 为什么本轮不做 | 何时该回来 |
|---|---|---|
| splash 3s 缩短/自适应 | 用户明确保留 | 用户改口时 |
| circle-blur 降级（8px→无 blur） | 待 W7 实测数据 | W7 报告出炉后用户裁决 |
| 侧栏折叠改 transform 方案 | 待 W7 实测数据判断是否值得 | 同上 |
| Popover 关闭后卸载 portal / 常驻成本 | P3，收益小、风险（z-order/焦点）不小 | 出现实测卡顿再做 |
| macOS traffic lights 与侧栏 logo 的相对位置微调 | 无 mac 真机，避免盲调 | 用户 mac 真机验收时 |
| island 覆盖窗缺 render-process-gone（崩溃时空白覆盖层常驻到重启；审查 P2，pre-existing，本批按计划排除主窗外的窗口） | 超出本批范围，且需独立验证 | 下一批次，随 W1 同型修复 `island-window.ts` |
| `seriesPoints` 依赖收敛为 `[series, labels.length, points]`（审查 P3） | 一行改动但本批已冻结审查范围 | 下次动 MultiSeriesChart 时顺手收 |
| `isMac` 抽公共 helper（TopBar/Sidebar 重复） | P3 nit | 下次动 TopBar 时 |
| 崩溃对话框双语硬编码 | 已注释说明（刻意）；崩溃路径无 locale 可用 | 不修 |

## Rollback

纯代码回滚：`git revert` 本批提交即可；无数据迁移、无持久化格式变化。W1 的自动重载若误判，可先删 `render-process-gone` 监听单独回退该条。

## Phase log

| 阶段 | 日期 | 证据 | 结论 |
|------|------|------|------|
| 实现 + 实测 | 2026-12-03 | tsc 0 / vitest 1075 / build ✓；隔离实例崩溃恢复 + 熔断实测；CDP：reduced-motion compute=1e-05s、exit pointer-events MutationObserver 复现、折叠/主题 longtask=0（详见 .devflow/motion-electron-hardening/） | reviewer APPROVE_WITH_COMMENTS；阻塞项 0；W1 对话框双语硬编码已按审查要求加注释；审查记录 .devflow/motion-electron-hardening/review-implementation.md |
