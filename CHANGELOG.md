# Changelog

Coding Usage 的版本变更记录。每个版本只记录相对**上一发布版**的增量变更，
与 GitHub Release 的 release notes 保持一致。

发布时把 `[Unreleased]` 改为具体版本号（如 `[v0.1.0]`），打 `v*` tag 推送后
release workflow 会自动构建 Windows 安装包并用本文件生成双语 release notes
（`node scripts/gen-release-notes.mjs v0.1.0` 可本地预览）。

双语条目对齐维护：`### 中文` / `### English` 子节条目一一对应、顺序一致，
新条目加在列表顶部。

## [v0.12.6] - 2026-12-31

### 中文
- 优化：应用资源包缩小约 25 MB（57.4 → 32.6 MB）——图标库只在构建期使用，不再随安装包分发
- 优化：DeepSeek Harness 会话转录改为逐帧解压、逐行解析，扫描期间的内存占用明显降低
- 优化：启动时读取额度缓存、托盘偏好与窗口位置的三个文件改为并行，不再逐个等待

### English
- Improved: the app package shrinks by about 25 MB (57.4 → 32.6 MB) — the icon library is build-time only and no longer ships in the installer
- Improved: DeepSeek Harness session transcripts are now decompressed frame by frame and parsed line by line, noticeably lowering memory use during a scan
- Improved: startup reads the quota cache, tray preferences and window position in parallel instead of one after another

## [v0.12.5] - 2026-12-26

### 中文
- 优化：告警中心的已读告警保留一天后自动从列表移除，列表不再越叠越长；未读告警不受影响，仍在触发中的高用量/低余额告警到期后原地续期，不会中途消失

### English
- Improved: read alerts leave the alerts center a day after they entered it, so the list no longer grows without bound; unread alerts are unaffected, and a high-usage or low-balance alert that is still live is renewed in place instead of disappearing mid-alert

## [v0.12.4] - 2026-12-26

### 中文
- 新增：Nexon 本地用量统计——概览页的 Agent 表格新增 Nexon 一行，读取 `~/.nexon`（或 NEXON_HOME）下每个 profile 的会话记录与回收站，子智能体运行的用量按各自的运行报告计入；旧版 Nexon 没写入模型和供应商的调用，按其自身的用量缓存补齐，补不出的单独标注、不冒充任何供应商

### English
- New: Nexon local usage — the overview's agent table gains a Nexon row, read from every profile under `~/.nexon` (or `NEXON_HOME`), its trash included and sub-agent runs counted from their own reports; calls an older Nexon wrote without a model or provider are filled in from Nexon's own usage cache, and what that cannot fill is marked instead of attributed to a provider

## [v0.12.3] - 2026-12-21

### 中文
- 修复：Antigravity App 额度卡在「有额度」与「未检测到登录」之间来回切换——Antigravity 2.42 起把登录凭据存到了新的系统凭据条目，本应用仍在读旧条目；现在读取新条目（旧版本 Antigravity 仍回退到原条目），App 关闭时也照常刷新
- 修复：Antigravity App 额度卡可能显示一份与 App 自己的面板对不上的「全部模型 100%」——2.42 写入的一处登录在额度服务名下没有套餐，接口对它只返回默认列表；现在这种读数不再采信，卡片改读本机上真正带套餐额度的登录，接口返回什么结构（按周 / 5 小时，或按模型）就显示什么
- 修复：Antigravity 周额度用完时，卡片不再把「5 小时额度」那一行隐藏——此时服务端会给它打上停用标记，Antigravity 面板照常显示，卡片现在与面板一致
- 界面：Antigravity 按模型给出的额度（每个模型的各推理档位各占一条）现在每个模型只占一行，行内列出各档位的剩余百分比，进度条取最紧的档位；此前这些行全部显示成同一条「额度剩余」
- 新增：OpenKodo 供应商额度查询——在账号里填入 API Key（`ok_live_…`）即可显示 5 小时 / 7 天 / 月度套餐额度与重置时间

### English
- Fix: the Antigravity App quota card kept flipping between a reading and "no sign-in found" — Antigravity 2.42 moved its sign-in to a new system credential entry while this app still read the old one; the new entry is read now (older Antigravity builds still fall back to the original), and the card keeps refreshing with the app closed
- Fix: the Antigravity App quota card could show an "all models 100%" list that did not match the app's own panel — one login 2.42 writes carries no plan with the quota service, which answers it with a default list; such a reading is no longer trusted, the card moves on to a login on the machine that does carry the plan, and whatever structure the service returns (weekly / 5-hour pools, or per model) is what it shows
- Fix: the Antigravity card no longer hides the "5-hour limit" row once the weekly limit is used up — the service flags that bucket as switched off, Antigravity's panel still shows it, and so does the card
- UI: Antigravity's per-model allowance (one entry per reasoning tier of a model) now takes one row per model, listing each tier's remaining percentage with the bar set by the tightest tier; these rows all read the same "quota remaining" before
- New: OpenKodo provider quota — paste an API key (`ok_live_…`) in the account and it shows the 5-hour / 7-day / monthly plan quota with reset times

## [v0.12.2] - 2026-12-19

### 中文
- 界面：整行按钮（提醒行、近期活动、服务商卡头与账号行、环形图图例、模型对比行）按下改为底色变化，不再整行缩进
- 界面：铃铛预览面板可接收键盘焦点：焦点移入面板时保持打开，离开后关闭

### English
- UI: full-row buttons (alerts, recent activity, provider card headers and account rows, donut legend, model compare rows) now answer a press with a background change instead of shrinking the whole row
- UI: the bell preview panel can now hold keyboard focus — it stays open while focus is inside it and closes when focus leaves

## [v0.12.1] - 2026-12-19

### 中文
- 界面：下拉打开更快（约 205 ms 停稳，此前约 395 ms），关闭约 136 ms；回弹只留在箭头上
- 界面：铃铛悬停预览停留约 150 ms 才出现，扫过不再弹出；指针移入面板保持打开、离开才关闭，键盘焦点同样
- 界面：抽屉点击即动、约 295 ms 停稳（此前先等 80 ms、约 516 ms 才停稳），关闭更快；遮罩 200 ms 淡入
- 界面：图表入场更快——环形图 0.4 s（此前 0.9 s），分模型曲线揭示 0.4 s（此前 0.7 s）
- 界面：新增全局按钮按压反馈：普通按钮按住时缩到 97%、松开立即回位；标题栏三键、抽屉遮罩、开关/选项/菜单项/标签页/下拉与弹层触发器，以及自带弹簧的四个图标按钮不缩放；减弱动态效果时不缩放
- 界面：Tooltip 合并为一种实现（侧栏折叠标签、工具栏与图标提示）；浮动提示延迟 120 ms 出现并带淡入淡出，纯 CSS 气泡也有淡入淡出
- 界面：铃铛未读角标从 0.6 倍放大出现（此前从 0 出现）；设置齿轮上的更新红点以同样方式出现
- 界面：标题栏关闭确认框改用通用确认对话框，去掉重复实现；减弱动态效果下保留淡入而非瞬切
- 内部：页面切换与主题过渡只保留在用的效果（去掉未使用的三种主题变体），刷新按钮只保留受控路径；共享缓动与弹簧常量收拢，抽出勾勾描边组件

### English
- UI: the dropdown opens faster (settled in ~205 ms, down from ~395 ms) and closes in ~136 ms; bounce stays only on the chevron
- UI: the bell's hover preview waits ~150 ms before showing so sweeping past no longer pops it; moving onto the panel keeps it open and leaving closes it, keyboard focus likewise
- UI: the drawer moves as soon as it is clicked and settles in ~295 ms (previously delayed 80 ms and settled in ~516 ms); closing is quicker; the scrim fades in over 200 ms
- UI: charts enter faster — the donut ring sweeps in over 0.4 s (was 0.9 s) and the per-model curve reveal takes 0.4 s (was 0.7 s)
- UI: global button press feedback: plain buttons ease to 97% while held and snap back on release; the caption buttons, the drawer scrim, switches/options/menu items/tabs/dropdown and popover triggers and the four motion icon buttons with their own spring are excluded; reduced motion does not scale
- UI: tooltips are now one implementation (collapsed sidebar labels, toolbar and icon hints); floating bubbles wait 120 ms before appearing with a fade in and out, and CSS bubbles fade both ways
- UI: the unread badge pops in from 60% scale (was 0); the update dot on the settings gear appears the same way
- UI: the tray-or-quit close confirmation reuses the shared confirm dialog, removing the duplicate implementation; reduced motion keeps a fade instead of an instant cut
- Internal: page switches and the theme transition keep only the effects in use (three unused theme variants removed), and RefreshButton keeps only the controlled path; shared easing and spring constants are gathered and a check-stroke component is extracted

## [v0.12.0] - 2026-12-11

### 中文
- 界面：切页改为纯淡入（去掉整页水平位移），入场 220→140 ms、旧页停留 120→80 ms——点击到内容到位更快
- 界面：关闭确认框改为弹簧生长（约 260 ms，此前 180 ms 线性收尾），遮罩与正文淡入同步放缓，弹出更有重量感
- 性能：下拉面板的尺寸测量不再在每次渲染时强制读取布局并重建 ResizeObserver
- 修复：关闭「桌面灵动岛」后新告警仍会在应用窗口顶部弹出——现在关闭即完全不弹（浏览器模式没有这个开关，仍在窗口内提示）；提醒中心与铃铛角标照常更新
- 修复：Start 菜单与任务栏里的图标比同屏应用小一圈——安装包图标改为把 logo 自带的透明留白裁掉、按 98% 画布铺满（启动画面、favicon 与侧栏角标仍用带留白的原图）

### English
- UI: page switches now fade only (no whole-page horizontal slide), with a 140 ms enter and an 80 ms outgoing hold (down from 220/120 ms), so clicks land sooner
- UI: the close confirmation grows out of the caption X on a spring (~260 ms, previously a 180 ms linear ease), with the scrim and body fade slowed to match
- Performance: the dropdown panel no longer forces a layout read and rebuilds its ResizeObserver on every render
- Fixed: with the desktop island switched off, new alerts still popped inside the app window — off now means no popup at all (the browser build has no such toggle and keeps the in-window island); the alert centre and bell badge still update
- Fixed: the Start menu / taskbar tile read smaller than its neighbours — the installer icon now crops the logo's built-in transparent padding and fills 98% of the canvas (the splash, favicon and sidebar corner mark keep the padded artwork)

## [v0.11.9] - 2026-12-03

### 中文
- 新增：加密迁移包——设置页可把含凭据的完整备份用口令封装后导出、在另一台机器导入（scrypt + AES-256-GCM，加解密都在主进程），换机不必重新添加账号；普通导出仍剥离全部集成凭据，并去掉服务器地址里的 `user:pass@`
- 安全：打包版页面注入 CSP（含 `frame-src 'none'`、`form-action 'none'`）；窗口导航守卫只放行同源导航与重定向；灵动岛与后台窗补上 `setWindowOpenHandler` 拒绝
- 修复：抽屉、下拉、确认框同时打开时 Esc 谁都不响应——改为最后打开的那一层响应；焦点陷阱不再互抢；退场中的副本不可点、不可聚焦
- 新增：扫描失败但有历史数据时，卡片继续显示历史数字并在上方提示数据非新鲜，不再把「失败」显示成「没有数据」；回给界面的失败原因里路径与凭据形状一律脱敏
- 新增：导入备份时若有分组被拒，界面会列出被跳过的分组（此前直接显示成功）；阈值输入框回车只提交一次，清空不再写入下限
- 修复：渲染层已消失（崩溃或重载中）时关闭窗口不再被自绘对话框卡住——窗口直接销毁、应用留在托盘；崩溃提示框改为异步，不再阻塞主进程
- 界面：页面切换改为两个固定槽位（连点时并存数封顶 2、约 210ms 稳定），侧栏高亮在点击时就启动滑动，不再等页面提交
- 界面：深色主题改为中性深灰（底 `#17181c` / 卡 `#1f2126`），此前近黑且带蓝紫调；`offline` 等弱信息色同步提亮
- 界面：本地 Agent 与各额度卡的品牌图标改为填满图标位、不再垫灰底瓦片（无图标的字母兜底仍保留）；OpenDesign 图标在深色主题下反色（此前看不见）
- 界面：品牌标识全面换新——托盘（按屏幕缩放提供 16/24/32px 并裁掉留白）、安装包图标、启动画面、favicon 与侧栏角标统一用新 logo
- 修复：深色主题冷启动会闪一帧浅色启动画面——主题类改由 preload 在首帧之前挂上
- 修复：启动画面的最短停留改为从首帧算起（此前从导航开始算，冷启动会吃掉约 1 秒），并保证 slogan 写入后至少可读 0.8 秒
- 工程：push 与 PR 自动跑类型检查、单元测试与构建；发布工作流加固（action 钉 SHA、凭据按步骤收敛、发布前校验三平台资产）

### English
- Added: an encrypted migration package — Settings can seal a full backup (credentials included) with a passphrase and open it on another machine (scrypt + AES-256-GCM, both in the main process), so moving machines no longer means re-adding accounts; ordinary exports still strip every integration credential and drop `user:pass@` from server URLs
- Security: the packaged page now carries a CSP (including `frame-src 'none'` and `form-action 'none'`); the window navigation guard allows same-origin navigation and redirects only; the island and background windows deny `window.open`
- Fixed: with a drawer, a dropdown and a confirm dialog open at once, Escape answered nothing — the last-opened layer answers now; focus traps no longer fight each other; an exiting copy can neither be clicked nor focused
- Added: when a scan fails but history exists, the card keeps showing the stored figures with a stale-data notice instead of rendering the failure as "no data"; paths and credential-shaped values in failure messages are masked
- Added: importing a backup now lists the groups it had to skip instead of reporting success; a threshold field commits once on Enter and no longer writes the lower bound when cleared
- Fixed: closing the window while the renderer is gone (crashed or reloading) no longer hangs on the in-page dialog — the window is destroyed and the app stays in the tray; the crash notice is async and no longer blocks the main process
- UI: page transitions use two fixed slots (at most two pages alive when clicking through, settling in about 210 ms), and the sidebar highlight starts gliding on click instead of waiting for the page commit
- UI: the dark theme is a neutral dark grey (background `#17181c`, card `#1f2126`) instead of near-black with a blue-violet cast; weak information colours such as `offline` were brightened to match
- UI: brand marks for local agents and quota cards fill their slot and no longer sit on a grey tile (the letter fallback keeps its tile); the OpenDesign icon is inverted on the dark theme, where it used to disappear
- UI: every brand mark now uses the new logo — the tray (16/24/32 px by display scaling, cropped to the artwork), the installer icon, the startup splash, the favicon and the sidebar corner mark
- Fixed: a dark-theme cold launch used to flash one light frame of the splash — the theme class is now applied by the preload, before the first paint
- Fixed: the splash's minimum hold now counts from the first paint (it used to count from navigation start, which a cold start spends loading) and the slogan stays readable for at least 0.8 s
- Engineering: pushes and pull requests run the type check, unit tests and build; the release workflow is hardened (actions pinned by SHA, credentials scoped per step, three-platform asset check before the notes)

## [v0.11.8] - 2026-12-03

### 中文
- 修复：渲染进程崩溃（如 GPU 进程崩溃）后界面白屏无响应——主窗口现在会自动重载恢复；一分钟内连续崩溃超过 3 次则不再重载并弹出提示，避免陷入崩溃-重载循环
- 灵动岛覆盖窗与后台刷新窗一样开启进程沙箱，与主窗口处于同一信任边界
- macOS：窗口改用系统标题栏按钮（不再绘制自绘 caption 按钮），侧栏首行留白让开 traffic lights
- 减少动态效果：系统开启时，所有 CSS 过渡（侧栏宽度、内容区内边距、进度条等）也一并静止——此前只有经过 motion 的动效会降级
- 性能：趋势页「按模型拆分」图的悬停十字线改为每帧最多更新一次，移动指针时 CPU 占用更低；页面切换的退出期间，正在离开的页面不再响应点击

### English
- Fixed: after a renderer crash (e.g. a GPU process crash) the window used to sit blank with no way back — the main window now reloads itself; if it crashes more than three times within a minute it stops reloading and shows a notice instead of looping
- The island overlay window now runs under the same sandbox as the background refresh window, matching the main window's trust boundary
- macOS: the window now uses the system traffic-light buttons (the app no longer draws custom caption buttons), and the sidebar's first row clears them
- Reduced motion: enabling it in the system now also stills every plain-CSS transition (sidebar width, content-area padding, progress bars) — previously only motion/react animations degraded
- Performance: hovering the trends split-by-model chart coalesces pointer updates to one state update per frame, and the outgoing page ignores clicks during a route transition

## [v0.11.7] - 2026-12-02

### 中文
- 界面过渡更连续：切换页面时旧页淡出、新页自侧栏一侧滑入（滚动位置跨页保留）；「添加账号 / 添加套餐计划」下拉改为两列网格，面板自按钮展开、条目按行淡入、高亮随指针在条目间滑动；编辑账号的抽屉从点击的那一行展开、关闭时缩回；趋势页的分段控件用一个滑动的胶囊标记选中项；删除账号后下方的行平滑上移；确认弹窗（关闭窗口的「托盘 / 退出」、清除历史用量）从触发它的按钮展开、关闭时缩回。系统开启「减少动态效果」时以上全部退为淡入淡出
- 修复：关闭窗口选「最小化到托盘」后，从托盘点开主界面时会闪现一帧关闭对话框的残影。原因是窗口在对话框淡出完成前就被隐藏，而隐藏的窗口拿不到动画帧；现在等淡出完成、再等一帧后才隐藏（600 毫秒兜底，异常情况下窗口仍会隐藏）
- 修复：默认 1280 宽的窗口下概览页退回单列、「用量趋势」图被拉到全宽并放大一倍。窗口尺寸改按内容区计算（此前的 1280 是外框，页面实际只有 1277 像素，刚好差 Tailwind 断点 3 像素）；概览首行与底部三卡从 1240 像素起并排，不再出现「上横排、下堆叠」
- 首次启动后几秒内点界面发卡：dsh 转录读取（约 11 万帧 zstd 逐帧解压加逐行解析，此前在主线程同步占住约 5 秒）移到工作线程，主线程在首轮扫描期间的空闲占比从 34–40% 升到 92%；首轮数据到达界面时的一记 294 毫秒长任务也随之消失。统计口径与数字不变——工作线程与主线程两条路径的结果已逐一比对相同；工作线程不可用时自动回退到主线程读取

### English
- More continuous transitions: switching pages fades the old page out while the next slides in from the rail's side (scroll position is kept); the "Add account / Add plan" dropdown is a two-column grid that unfolds from its button with items fading in row by row and one highlight gliding between them; the account drawer grows out of the row that was clicked and shrinks back on close; the trends page segmented controls mark the selection with a gliding pill; deleting an account glides the rows below up; confirm dialogs (the close window "tray / quit" choice, clearing usage history) unfold from the button that opened them and shrink back on close. With the system's reduced-motion setting on, all of this degrades to fades
- Fixed: after closing to the tray, reopening the main window flashed a leftover frame of the close dialog. The window was hidden before the dialog's exit fade finished, and a hidden window gets no animation frames; the hide now waits for the fade plus one more frame (with a 600 ms fallback so the window still hides if the animation is lost)
- Fixed: at the default 1280 px window width the overview fell back to a single column and the usage-trend chart stretched full width at double size. The window size is now measured by its content area (the old 1280 was the OS frame, leaving the page 1277 px — three pixels short of Tailwind's breakpoint); the overview's first row and bottom row go side by side from 1240 px, so a horizontal top row over a stacked bottom row no longer appears
- The UI no longer stalls for the first seconds after launch: the DSH transcript read (about 100k zstd frames decoded one by one plus a line-by-line parse, which used to hold the main thread for ~5 s) runs on a worker thread; the main thread's idle share during the first scan rises from 34–40% to 92%, and the 294 ms long task that hit the UI when the first results arrived is gone. Numbers are unchanged — the worker and main-thread paths were compared and match; the read falls back to the main thread if the worker is unavailable

## [v0.11.6] - 2026-12-01

### 中文
- 渲染层加载更轻：11 个页面改为按需加载（切换页面时保留当前页直到下一页就绪，不闪空白），品牌图标的引入不再把 `@lobehub/ui` 整套（数学排版、Markdown 渲染、第二份动效库）带进入口，渲染层开启压缩；入口脚本从 3.4 MB 未压缩降到约 790 KB，渲染进程启动时常驻内存少约 20 MB
- 主进程内存：首轮扫描峰值从约 760 MB 降到约 400 MB，空闲常驻从约 450 MB 降到约 150 MB。根因是 Cindy 读取器把每个转录文件的头行以字符串切片形式永久缓存，切片钉住了整块 4 MB 的外部字符串（每个文件一块，合计约 140 MB 且 GC 不收）；现在头行存压平副本，整文件走读复用一块读缓冲，dsh 与 Cindy 两个最重的读取器改为串行
- 定价缓存的时效检查只读文件头 4 KB，不再每分钟整文件解析 3.8 MB 的目录只为读一个时间戳
- 关闭到托盘改为隐藏窗口而不是销毁：从托盘点开、或在托盘时再次启动，都即时显示已加载好的界面，不再重载、不再先出现空白窗口；代价是托盘期间常驻内存增加约 110 MB
- 启动画面只在冷启动（本次运行的第一个窗口）出现，之后重建的窗口直接进入界面

### English
- A lighter renderer: the eleven pages now load on demand (the current page stays on screen until the next one is ready, so navigation never flashes blank), brand icons no longer drag the whole `@lobehub/ui` kit (math typesetting, Markdown rendering, a second copy of the motion library) into the entry chunk, and the renderer build is minified; the entry script drops from 3.4 MB unminified to about 790 KB and the renderer process starts with about 20 MB less resident memory
- Main-process memory: the first-scan peak drops from ~760 MB to ~400 MB and the idle resident set from ~450 MB to ~150 MB. The Cindy reader cached every transcript's head line as a string slice, which pinned the whole 4 MB external string it was cut from (one per file, ~140 MB in total, unreachable by GC); the head line is now a flattened copy, the whole-file walk reuses one read buffer, and the two heaviest readers (DSH, Cindy) run one after the other
- The pricing-cache freshness check reads only the first 4 KB of the file instead of parsing the 3.8 MB catalog every minute for one timestamp
- Closing to the tray now hides the window instead of destroying it: reopening from the tray, or launching again while it sits there, shows the already-loaded UI immediately — no reload, no blank window first; the trade is about 110 MB more resident memory while in the tray
- The startup splash only plays on a cold launch (the first window of this run); windows rebuilt later open straight into the UI

## [v0.11.5] - 2026-12-01

### 中文
- 新增启动画面：主窗口首帧即显示应用图标与「Coding Usage」字标（shimmer 微光），下方一句 slogan，页面加载满 3 秒后与界面交叉淡入；slogan 按已保存的语言显示，配色跟随主题，系统「减少动态效果」下为静止
- 修复浅色主题用户启动时先看到深色空窗：主窗口底色此前写死为深色主题的背景，而窗口显示到渲染器画出首帧之间有几百毫秒，这段时间露出的就是它。现在主进程把渲染层推送的主题写到 `tray-prefs.json`，启动时在建窗前读回，主窗口与阿里云登录窗的底色按该主题取值（跟随系统时随系统切换重算）；升级后的第一次启动仍会深色一次，之后不再

### English
- Added a startup splash: the main window's first frame now shows the app icon and the shimmering “Coding Usage” wordmark with a slogan underneath, held until 3 s after page load before crossfading into the UI; the slogan follows the saved language, colours follow the theme, and it is static under reduced motion
- Fixed light-theme users seeing a dark blank window at startup: the main window's background was hard-coded to the dark theme's colour, and the few hundred milliseconds between the window appearing and the renderer's first frame exposed it. The main process now persists the theme the renderer pushes to `tray-prefs.json`, reads it back before creating the window, and paints the main window and the Alibaba sign-in window in that theme (re-resolved when the system theme flips in follow-system mode); the first launch after upgrading still starts dark once, after that it does not

## [v0.11.4] - 2026-11-30

### 中文
- 概览「用量分布」接入 beui 的环形图交互：悬停或键盘聚焦某个扇区（环上或图例）时该段弹出、其余淡出，中心切到该段的数值与名字，图例行高亮并显示占比条；首次进入视口时环形扫入。图例仍是「数值 占比」两列对齐
- 趋势页「按模型拆分」曲线接入 beui 的折线动画：切换范围或筛选模型时曲线平滑形变而非重绘，首次进入视口从左扫入；悬停显示两端渐隐的十字线与各模型光晕点，十字线右侧曲线后退，日期标签滚入底部胶囊
- 五个微交互（beui 移植）：顶栏、侧栏与本地用量卡的刷新按钮改为「回卷 → 旋转 → 滑行停靠 → ✓」，刷新完成后可立即再次点击；顶栏铃铛在新告警到达时摆动、徽标弹跳；集成页复制按钮 ✓ 描边、发送测试按钮纸飞机飞出后回场（微信渠道同步）；Agent 配置页重新读取按钮与连通性测试状态图标。所有动效在系统「减少动态效果」下降级为静止
- 新增「界面音效」开关（设置 → 外观，默认关闭）：开启后复制成功、刷新完成、测试推送成功、新告警到达四个完成时刻播放一声合成提示音（Web Audio，无音频文件）；关闭时不会创建音频上下文，同一刷新有多个按钮时只响一次

### English
- The overview's usage distribution now follows beui's donut interaction: hovering or keyboard-focusing a slice, on the ring or in the legend, pops it out, dims the rest, swaps the centre to that slice's value and name, and highlights its legend row with a share bar; the ring sweeps in the first time it scrolls into view. The legend keeps its "value share" two-column alignment
- The trends page's split-by-model curves take beui's line animation: a new range or filter morphs the curves instead of redrawing them, they draw in from the left on first view, and hovering shows a fading crosshair with haloed dots while everything right of it recedes and the date rolls onto a pill
- Five micro-interactions ported from beui: the top bar, sidebar and local-usage refresh buttons wind up, spin, coast to upright and tick; a refresh in the check phase can be clicked again at once; the top-bar bell swings and its badge pops when an alert arrives; the integrations page copy button draws a check and the test-push button flies a paper plane out and back (the WeChat channel included); the agent page reload button and connectivity status icon follow suit. Everything settles to a still state under reduced motion
- New "Interface sounds" switch (Settings > Appearance, off by default): when on, a short synthesized chime (Web Audio, no audio files) plays on four completion moments — copied, refresh landed, test push sent, a new alert batch; while off no audio context is ever created, and one refresh with several buttons chimes once

## [v0.11.3] - 2026-11-30

### 中文
- Cindy 的本地用量读取改为按文件增量：转录只追加不重写，首轮读过之后每轮只读新增的几 KB，不再把整个会话目录（本机 414 MB）重新读一遍解析。此前扫描周期缩短到 30 秒后，这一步会让主进程每半分钟短暂占满一个核、内存摆动几百 MB，表现为弹出灵动岛或刷新时整机卡一下
- 修复托盘后台窗口在开发模式下无法自行关闭的问题（关窗定时器被 React StrictMode 的双重效应清掉，只能等 90 秒超时）；安装版不受影响

### English
- Cindy's local usage is now read incrementally per file: Pi transcripts are append-only, so after the first read each scan reads only the few new kilobytes instead of re-reading and parsing the whole agent home (414 MB here). With the scan cadence down to 30 s that step used to pin a main-process core and swing memory by hundreds of MB every half minute, felt as a system-wide hitch when the island popped or the page refreshed
- Fixed the tray's background window failing to close itself in development mode (React StrictMode's double effect cleared the close timer, leaving the 90 s guard); installed builds were unaffected

## [v0.11.2] - 2026-11-29

### 中文
- 「本地 Agent 用量」的扫描周期现在与顶栏的自动刷新设置一致：之前主进程缓存扫描结果 5 分钟、界面另有一道 5 分半的节流，设成 30 秒时实际要 5–10 分钟才重新扫一次；现在设多久就扫多久，删除会话后只有最后一个扫描周期内产生的用量来不及归档。关到托盘时按「自动刷新间隔与 1 分钟中的较大值」归档（每轮要开关一个隐藏窗口，不宜更频）
- Trae 的云端同步改为每 5 分钟一次，不再跟着本地扫描的频率走（它是网络请求）；两次同步之间用上次同步的结果
- 模型价格缓存的检查改为每分钟一次，不再在每轮扫描时解析整个缓存文件

### English
- The local agent usage scan now runs at exactly the auto-refresh interval set in the top bar: before, the main process cached scan results for 5 minutes and the renderer throttled for another 5½, so a 30 s setting still rescanned every 5–10 minutes; now deleting a conversation can only lose the usage produced within the last scan interval. Closed to the tray, it archives at the larger of the auto-refresh interval and one minute (each cycle opens and closes a hidden window, so faster is not worth it)
- Trae's cloud sync now runs once every 5 minutes instead of following the local scan cadence (it is a network round-trip); between syncs the last synced result is used
- The model pricing cache is checked once a minute instead of parsing the whole cache file on every scan

## [v0.11.1] - 2026-11-28

### 中文
- 灵动岛与提醒中心现在覆盖官方订阅额度：Claude Code、Codex、Gemini CLI、Grok、Trae、Kimi Code、Antigravity、Cursor、GitHub Copilot、Cline Pass、JetBrains AI、Windsurf、Kiro、Kilo、Factory Droid、Devin、Amp、OpenDesign、阿里云三张卡的高用量与「即将重置」提醒，此前只有 API key 类账户才有（订阅卡的读数不经过提醒引擎）。Antigravity 三张卡是同一个额度池，只报一条；只对已启用的卡报警，超过一天没刷新的读数不算
- 额度用完时的提醒会写明恢复时间（「已用完，2 小时 15 分后重置」），此前额度到 100% 反而不提醒重置；曾报过高用量的窗口在恢复时刻会再弹一条「已恢复」提醒，按重置时间本地推算、同一重置点只报一次
- 多窗口的卡在提醒标题里带上窗口名（如「Claude Code - 每周窗口额度使用 95%」），几个窗口同时超限时不再分不清是哪一个；API key 账户的套餐窗口提醒同样带窗口名
- 提醒引擎每小时跑一次（用于让过期读数失效），因此「持续未读的提醒每 4 小时重推一次」在关闭自动刷新时也成立——此前只有设了刷新间隔的用户才会收到重推

### English
- The dynamic island and the alerts center now cover official subscription quotas: high-usage and "resetting soon" alerts for Claude Code, Codex, Gemini CLI, Grok, Trae, Kimi Code, Antigravity, Cursor, GitHub Copilot, Cline Pass, JetBrains AI, Windsurf, Kiro, Kilo, Factory Droid, Devin, Amp, OpenDesign and the three Alibaba cards — before, only API-key accounts had them (subscription readings never reached the alert engine). The three Antigravity cards are one allowance and raise one alert; only enabled cards alert, and a reading older than a day does not count
- An exhausted window now says when it recovers ("Exhausted, restores in 2 h 15 m") — before, a window at 100% raised no reset alert at all; a window that had raised high-usage gets a "restored" announcement at its reset time, derived locally from the reset time and announced once per reset point
- Multi-window cards name the window in the alert title ("Claude Code - Weekly window quota 95% used"), so several windows over the limit at once no longer read the same; plan-window alerts of API-key accounts carry the window name too
- The alert engine now ticks hourly (so stale readings age out), which means "a still-unread alert re-pushes every 4 hours" also holds with auto-refresh off — before, only users with a refresh interval set got those re-pushes

## [v0.11.0] - 2026-11-25

### 中文
- 概览页的「本地 Agent 用量」现在把 Antigravity 拆成三行：Antigravity IDE、Antigravity App、Antigravity CLI，与三张额度卡一一对应（此前只有 IDE 一行，App 与 CLI 的用量一直是 0，App 里新增的会话和插件用量都看不到）
- Antigravity App 与 CLI 的 generation 记录不带时间戳，改为按「到达日」归日：每轮扫描只计各会话新增的部分、记在扫描当天，当天显示的是累计值（此前按会话创建日归日，今天在各端产生的用量会被算到会话开始的那天，今天的数字始终是 0）
- 升级时不会重算已有的 Antigravity 历史：旧版把 IDE、App、CLI 都记在同一个 `antigravity` 名下，无法按端拆开，这批历史留在 Antigravity App 行，三行从升级起各自准确；升级前已存在会话在那之后新增的一小段不补记（从下一条 generation 起入账），升级时点之后新建的会话照常整库计入

### English
- The overview's local agent usage now lists Antigravity as three rows — Antigravity IDE, Antigravity App and Antigravity CLI, matching the three quota cards (before, only the IDE had a row and the App and CLI always read 0, so new conversations and plugin usage in the app were invisible)
- Antigravity App and CLI generation records carry no timestamp, so their usage is now dated by arrival: each scan counts only what a conversation added since the previous one and books it on the day of the scan, reporting the day's running total (before, it was dated to the conversation's creation day, so usage produced today landed on the day the conversation started and today's figure stayed at 0)
- Existing Antigravity history is never re-counted on upgrade: older builds stored the IDE, the app and the CLI under one `antigravity` id that cannot be split, so that history stays on the Antigravity App row and the three rows are accurate from the upgrade onwards; a conversation that existed before the upgrade no longer has the stretch it gained right before it booked (counting resumes with its next generation), while conversations started after the upgrade are counted in full

## [v0.10.9] - 2026-11-24

### 中文
- 本地用量的历史库只增不减：同一天、同一客户端取较大的那份，归档或删除会话后当天的记录不会再被新的扫描结果改小（此前会话被删或归档后，当天的数字会跟着变小，差额从历史里消失）
- 概览页的「本地 Agent 用量」按最近在用排序：今天有用量的排最前（按今日用量降序），今天没用但本周用过的其次（按本周），再按累计；长期停用的 Agent 不再因为历史总量大而占在最上面

### English
- Local usage history no longer shrinks: for a given client on a given day the larger reading is kept, so archiving or deleting sessions can no longer lower a day's recorded figure (before, the day followed the smaller scan and the difference was lost from history)
- The overview's local agent usage table is ordered by what is in use now: agents used today come first (by today's usage), then agents used this week (by this week), then by all-time — an agent idle for long no longer sits at the top just because of its history

## [v0.10.8] - 2026-11-24

### 中文
- 「添加套餐计划」里的 Antigravity 拆成三张卡：Antigravity IDE、Antigravity App、Antigravity CLI（同一账号下三张显示的是同一份额度）。原来已启用的 Antigravity 卡自动变为 Antigravity IDE；App 与 CLI 两张按需自行添加（更早的、还没有订阅卡列表的配置会直接带上全部三张）
- 同时启用多张 Antigravity 卡时，它们各占一列排在一起；只启用一张时，两组模型仍左右并排（原来每张都横跨两列，在三列布局里各自占满一行并在右侧留空）
- Antigravity 卡在客户端已卸载、但登录数据还在时照常显示额度，并在标题旁标注「未安装」（目前仅 Windows 能判定）
- 修复：Antigravity 从 IDE 升级到新版 App 之后，IDE 卡的登录凭据一直刷新失败、显示「无法刷新登录凭据」（从程序文件里读取刷新用的客户端凭据时长度截取有误，每个候选都被拒绝）

### English
- The Antigravity entry under "Add subscription" is now three cards — Antigravity IDE, Antigravity App and Antigravity CLI (for one account all three show the same allowance). An Antigravity card that was already enabled becomes Antigravity IDE; the App and CLI cards are added on demand (a configuration old enough to have no subscription-card list gets all three at once)
- With several Antigravity cards enabled they sit side by side, one column each; a single one still lays its two model groups side by side (each card used to span two columns, which in the three-column layout put every one on a row of its own and left the column beside it empty)
- An Antigravity card keeps showing the quota when the client was uninstalled but its login is still there, and labels the title "Not installed" (Windows only for now)
- Fixed: after Antigravity migrated from the IDE to the new app, the IDE card's login never refreshed and the card kept saying the login could not be refreshed (the client credentials read from the program files were cut to the wrong length, so every candidate was rejected)

## [v0.10.7] - 2026-11-23

### 中文
- 系统设置的「清除账户配额快照」、账号列表与账号抽屉里的「删除」、服务商配置的「删除」、微信机器人的「断开」改为就地气泡确认，不再弹居中窗口；清除快照后旁边显示「已清除」
- 「放弃未保存的修改」「清除历史用量」两个确认窗口的按钮改为写明结果：放弃修改 / 继续编辑、永久删除 / 保留历史
- 抽屉里的下拉框或气泡打开时按 Esc 只关最上层，不再把抽屉一起关掉；「放弃未保存的修改」对话框也能用 Esc 关掉了（原来按了没反应）

### English
- "Clear account quota snapshots" in Settings, "Delete" in the accounts list and the account drawer, "Delete" on a provider config and the WeChat bot's "Disconnect" now confirm in place next to their button instead of a centred dialog; clearing snapshots shows "cleared" beside the button
- The "discard unsaved changes" and "purge usage history" dialogs name their outcome on the buttons: Discard changes / Keep editing, Delete permanently / Keep history
- With a select or a popover open inside a drawer, Escape closes only that top layer instead of the drawer too; Escape now also closes the "discard unsaved changes" dialog, which ignored it before

## [v0.10.6] - 2026-11-23

### 中文
- 趋势页筛选模型后，加权输出速度与模型对比里的估算行是同一个数：会话时长按当天调用占比分摊给所选模型，KPI 卡上注明「按当日调用次数占比估算」（原来同一个模型 KPI 显示 20.4、对比行显示 44.1 tok/s）
- 趋势页同时筛选多个模型时，同屏曲线不再撞色：只有真的撞色时，累计排名靠后的那个模型才换一个没用到的颜色（单独选中一个模型时颜色不变）
- 趋势页的模型对比列出所选范围内有调用的模型，按 credits 计费、没有 token 的模型也能在这里点选（这类模型没有输出速度，显示为「—」）
- 没有本地扫描数据时，趋势页的服务商快照回退覆盖快照保留的全部 90 天，各时间范围不再都是同样的 7 天
- 快照回退不再丢掉两次读数之间空档日的消耗：一段时间的用量记在后一次读数那天（原来只比较相邻两天，空档日的用量被整段丢掉，窗口越长丢得越多）
- 趋势页的「仅输入+输出」口径现在贯穿模型筛选和模型对比：筛选后缓存不再被算进输入，缓存命中率保持可用（原来筛选后显示「不可用」，对比条和上方的 KPI 能差一倍）
- 趋势页的「最近 N 天」以今天为终点：最后一次记录之后的空档日按 0 计入，不再随停用天数整体前移
- 趋势页的速度线在没有可用时长的列断开，而不是画成 0；单日活跃时长超过 24 小时的记录改为按调用密度判断：并行会话叠加出的重度日照常计入，只有平均每次调用摊到 5 分钟以上时长的才视为上游异常剔除（原来 24 小时就剔除，把并行会话的重度日也丢了）
- 趋势页所选范围内没有用量时直接说明，不再显示「正在累积数据」（时间范围以今天为终点后，停用一段时间就会落到这种状态）
- 趋势页的堆叠柱补上缓存写入（与缓存读取同色，悬浮提示里单列），柱高与底栏拆分之和现在等于总量
- 趋势页里含今天的一列标注「部分周期」；筛选 chip 超过 24 个、分模型曲线超过 8 条时说明截断；单独选中一个模型时它的颜色不再变化；分模型图例注明「点击图例可筛选模型」
- 趋势页筛选模型后，模型对比里的估算速度与未筛选时一致（原来单独选中一个模型，会把当天全部时长都算给它）
- 用量分布的图例同时显示数值和占比（如「5.72B 31%」），两列对齐
- 近期活动按告警最近一次确认的时间显示；持续超过一天的告警在详情里注明起始日期（一直成立的低余额不再显示成几个月前的旧数据）
- 「账号使用情况」改为按最近 7 天的用量取前三，与旁边的用量分布同一口径（原来按累计取，两张卡会互相矛盾）

### English
- With a model filter active, the trends page's weighted output speed now matches the estimated rows in the comparison: session time is split between the picked models by call share, and the KPI card says so (the same model used to read 20.4 in the KPI and 44.1 tok/s in the comparison)
- Curves no longer share a colour when several models are picked at once on the trends page: only an actual collision moves the lower-ranked model to an unused colour (a single pick never changes colour)
- The trends comparison lists every model with calls in the range, so credits-billed models without token counters can be picked there too (they have no output speed and show "—")
- Without a local scan, the trends page's provider-snapshot fallback now covers the store's full 90-day retention, so the ranges no longer all show the same seven days
- The snapshot fallback no longer drops the consumption of the gap between two readings: it lands on the day of the later reading (it compared adjacent days only, so the longer the window the more was lost)
- The trends page now applies the "input + output" token mode to the model filter and the model comparison: a filtered view no longer counts the cache as input and keeps its cache hit rate (it used to read "unavailable", and the bars could be twice the KPI above them)
- "Last N days" on the trends page ends today: idle days after the last record count as zero instead of sliding the window back
- The trends page's output-speed line breaks on columns with no usable clock instead of dropping to 0; a day's active time over 24 hours is now judged by its call density — heavy days made of overlapping sessions count as recorded, and only a day that comes to more than 5 minutes of session time per call is dropped as a stuck session (the old 24-hour cut also lost heavy days with overlapping sessions)
- When the selected range on the trends page has no usage, the page says so instead of "gathering data" (a reachable state now that the range ends today)
- The trends page's stacked bars now include cache writes (in the cache-read colour, itemised in the tooltip), so a bar and the breakdown under the headline add up to the total
- The trends page marks the column holding today as a partial period, says when the filter chips (24) or the split curves (8) are truncated, keeps a model's colour when it is picked alone, and notes that clicking a split-chart legend entry filters by model
- A model's estimated speed in the trends comparison no longer changes when it is picked alone (it used to absorb the whole day's session time)
- The usage distribution legend shows each slice's value next to its share (as "5.72B 31%"), in two aligned columns
- Recent activity shows alerts at the time they were last confirmed, and notes since when an alert has held for more than a day (a low balance that never cleared no longer reads as months-old data)
- "Account usage" now ranks agents by their last 7 days of usage, the same window as the usage distribution beside it (it ranked by all-time usage, and the two cards could contradict each other)

## [v0.10.5] - 2026-11-23

### 中文
- 侧边栏菜单的悬停与选中高亮改为在菜单项之间滑动，带动果冻式的拉伸与回弹；悬停不再重渲染整个侧边栏
- 指标卡标题不再折成两行（账户余额有多个服务商图标时）

### English
- The sidebar's hover and active highlights now glide between the items with a jelly-like stretch and settle; hovering no longer re-renders the whole rail
- KPI card titles no longer wrap onto two lines (the balance card with several provider marks)

## [v0.10.4] - 2026-11-23

### 中文
- 概览页按新设计稿重做：四张指标卡加入品牌插画，底部改为「用量分布 / 近期活动 / 账号使用情况」三张卡，每页末尾有页脚波浪（滚到页尾才出现），概览右下角有吉祥物；没有告警时告警中心与「近期活动」显示铃铛插画
- 侧栏到内容区的间距收紧到与窗口左边距一致（展开、收起都是 12px），侧栏去掉底色和分隔线
- 本地 Agent 用量表的第二列由「本月」改为「本周」（自然周，周一到今天）；用量分布改为最近 7 天并按 Agent 归并（各扇形加起来等于总数），卡片上标明统计窗口
- 「待处理」改为「近期活动」时间线：查询出错的账号置顶，其后是仍在生效的告警，最新的在前
- 新增「账号使用情况」：累计用量最高的三个本地 Agent，以及今天是否在用
- 新增文字级强调色与状态色令牌，概览页的小字在明暗两套主题下都达到 4.5:1 对比度

### English
- Redesigned the overview to the new design: brand illustrations on the four KPI cards, a bottom row of usage distribution / recent activity / account usage, a footer wave at the end of every page (it appears once the page is scrolled to its end), a mascot in the overview's bottom-right corner, and a bell illustration wherever there are no alerts (alerts page, recent activity)
- The gap between the sidebar and the page is now the same as the window's left margin (12px, expanded or collapsed); the rail lost its background and divider
- The local agent usage table's second column is now "this week" (the calendar week, Monday through today) instead of "this month"; the usage distribution covers the last 7 days and is grouped by agent (the slices add up to the total), and the card states its window
- "Action center" is now a "Recent activity" timeline: accounts whose query failed first, then the alerts still live, newest first
- New "Account usage" card: the three heaviest local agents by all-time usage, and whether each ran today
- New text-grade accent and status tokens; the overview's small text reaches 4.5:1 contrast in both themes

## [v0.10.3] - 2026-11-22

### 中文
- 修复从备份文件恢复设置不可用：应用的本地数据丢失后，启动时本应从备份文件找回账号，但此前会先把一份空设置写进备份文件再去读，读回的几乎总是空的——账号找不回来，备份也被清掉。现在先读回备份再保存，恢复出的账号随后正常解密并刷新
- 备份文件读不出来、内容损坏或放不回本地存储时，应用照常启动，并且在你修改设置之前不保存任何设置——不会拿空设置把这份备份覆盖掉，在此之前重启会再试一次；修改设置后一切照常保存，备份也从那时起反映当前内容
- 备份文件改为整体替换，应用内的读写依次进行：写入中途退出不会留下空文件或残缺文件，应用自己一边读一边写时，读到的始终是完整的一份，写也不会丢

### English
- Fixed restoring settings from the backup file: after the app's local data was lost, a launch was meant to bring the accounts back from the backup file, but it first wrote an empty settings document over that file and then read it back, so what it got was almost always empty — the accounts did not come back and the backup was gone. The backup is now read back before anything is saved, and the restored accounts are decrypted and refreshed as usual
- When the backup file cannot be read, is damaged or cannot be put back into local storage, the app still starts normally and saves no settings until you change a setting — an empty settings document no longer overwrites that backup, and restarting before then tries again. Once you change a setting everything is saved as usual, and the backup reflects the current contents from then on
- The backup file is now replaced in one step, and the app's own reads and writes take turns: quitting mid-write can no longer leave an empty or truncated file, and while the app is reading and writing at the same time a read always gets a complete copy and no save is lost

## [v0.10.2] - 2026-11-22

### 中文
- 「添加套餐计划」里，国内站与国际站账号独立的服务商拆成两个条目，不再靠添加账号时「选区域」：GLM Coding Plan（智谱国内站）与 Z.ai Coding Plan（智谱国际站，两者各用各的图标）、Kimi / Moonshot 与 Kimi / Moonshot Intl、MiniMax Token Plan 与 MiniMax Token Plan Intl、SiliconFlow 与 SiliconFlow Intl；服务商管理页同步拆成对应的卡
- 存量账号自动归位：原先合并在一条下的账号，按当时选的区域分别归到国内 / 国际条目，不用重新添加；90 天趋势历史与告警记录跟着账号一起迁到新位置。从旧版本导出的设置备份在导入时同样自动归位，国际站账号的 Key 不会因此被发往国内站
- MiniMax 国内站跟随官方更换域名：接口改走 `api.minimax.cn`，「文档」与「获取 Key」改指 `platform.minimax.cn`（旧地址会自动跳转）；MiniMax 国际站条目的「文档」与「获取 Key」改指国际站控制台（此前指向国内站）
- 修复 SiliconFlow 国际站的账户余额被标成 CNY，现按 USD 显示

### English
- In "Add plan", providers whose China and international sites are separate accounts are now two entries instead of one with a region pick: GLM Coding Plan (Zhipu's China site) and Z.ai Coding Plan (the international site, each with its own icon), Kimi / Moonshot and Kimi / Moonshot Intl, MiniMax Token Plan and MiniMax Token Plan Intl, SiliconFlow and SiliconFlow Intl; the providers page is split to match
- Existing accounts move on their own: an account saved under the old single entry lands on the China or international entry it was set to at the time, with nothing to re-add; its 90-day trend history and alert records move with it. A settings backup exported by an older version is placed the same way on import, so an international account's key is never sent to the China site
- MiniMax's China site follows the official domain change: requests go to `api.minimax.cn`, and "Docs" / "Get key" point at `platform.minimax.cn` (the old addresses redirect there); the MiniMax international entry's "Docs" / "Get key" now point at the international console (they pointed at the China one)
- Fixed SiliconFlow's international balance being labelled CNY; it is shown in USD

## [v0.10.1] - 2026-11-22

### 中文
- 服务商管理：Warp 换上官方像素图标（此前显示字母占位块）；卡片操作行钉底等高对齐——没有区域标签的卡（如 Warp）不再把「添加账号」行顶得比同排其他卡高；卡头说明从单行截断改为最多两行完整显示，Warp 的短效 Key 安全提示可完整阅读

### English
- Providers page: Warp now carries its official pixel icon (previously a letter placeholder); card action rows pin to the card bottom, so columns without region chips (e.g. Warp) no longer sit higher than their siblings; the card header description now wraps up to two full lines instead of one truncated line, so Warp's short-lived-key safety note reads in full

## [v0.10.0] - 2026-11-22

### 中文
- 托盘右键菜单本地化并跟随应用主题：菜单文案随界面语言（显示主窗口 / 退出 ↔ Show / Quit），原生菜单深浅色跟随应用主题（「跟随系统」原样透传不干扰界面判断），首帧按系统语言兜底
- 侧边栏可收起：logo 即切换按钮——悬停时 logo 淡出、收缩/展开图标淡入（ZCode 式双视觉互换），收起后为 64px 图标列且导航项由右侧浮动气泡补标签；选择持久化，宽度 200ms 过渡
- 集成管理新增五个告警推送通道：钉钉（安全设置选「加签」时填密钥，签名在主进程计算、不入日志）、Discord、Slack（Slack App webhook）、Bark（iOS 推送，默认公共服务器）、ntfy（默认 ntfy.sh）；飞书机器人开了「签名校验」现在会自动签名——此前这类机器人会推送失败且难以定位
- 修复长页面双滚动条：集成管理页此前会出现窗口级 + 内容区两条滚动条（表单的屏幕阅读器专用标签逃出内容区裁剪、把文档撑高约 500px）；现在所有页面恢复单滚动条
- 顶栏主题切换与「全部刷新」按钮补上悬停提示；悬停气泡在鼠标点击后不再残留（改为键盘焦点语义才显示），收起态侧栏的气泡改为浮动层渲染不再被裁剪

### English
- The tray context menu is localized and follows the app theme: labels follow the interface language (Show / Quit ↔ 显示主窗口 / 退出), the native menu's dark-light mode follows the app theme ("system" passes through untouched so the renderer keeps reading the real OS preference), and the first paint guesses from the OS locale
- The sidebar is collapsible: the logo doubles as the toggle — hovering fades the logo out while the collapse/expand icon fades in (ZCode-style two-layer swap); collapsed it becomes a 64px icon rail where nav items get floating tooltips; the choice persists and the width animates over 200 ms
- Five new alert-push channels on the integrations page: DingTalk (paste the secret when the robot uses the recommended "signed" security setting — signatures are computed in the main process and never logged), Discord, Slack (Slack App webhook), Bark (iOS push, public server by default) and ntfy (ntfy.sh by default); Feishu robots with signature verification now sign their bodies automatically — those robots previously failed to deliver with a hard-to-diagnose error
- Fixed the double scrollbar on long pages: the integrations page used to show a window-level scrollbar next to the content scrollbar (screen-reader-only form labels escaped the content clipping and stretched the document by ~500 px); every page is back to a single scrollbar
- The top-bar theme and refresh-all buttons gained hover tooltips; hover bubbles no longer stick open after a mouse click (keyboard focus semantics only), and collapsed-sidebar tooltips render as floating layers so they are never clipped

## [v0.9.9] - 2026-11-21

### 中文
- 新增 OpenDesign 套餐额度卡（实验性，默认隐藏）：在卡片上点「登录 OpenDesign」即发起官方设备码授权——浏览器里批准后凭据自动落盘（系统密钥加密，密钥全程不出主进程），无需手动复制任何东西；也支持手动粘贴 Cloud 控制台 Cookie 作为回退（推理 API Key 读不了额度，这条路由刻意不存在）。显示 5 小时 / 7 天窗口；登录成功但账号无套餐时如实显示「未检测到套餐额度」并提供退出登录，不再误报错误
- 管理订阅卡抽屉重做：按「官方订阅额度 / 控制台会话 / 本地读取」三组呈现，顶部显示「已启用 N / M」并新增筛选框（输入即过滤，列表不再跳动）
- 修复订阅卡开关的「降落」动画：开关滑块从布局动画改为显式位移动画——此前筛选或增删卡片时，其余开关会整排从旧位置滑到新位置；现在重排零动画，开关滑动本身手感不变
- JetBrains AI 与 OpenDesign 卡换上官方品牌图标（本地打包，离线渲染）
- 阿里云三张卡：额度查询失败时技术详情现在会给出网关错误码/错误消息的**实际值**与完整的响应字段树（此前只显示字段类型，无法定位）；「查询成功但该账号没有套餐窗口」的响应如实归类为「未检测到套餐额度」，不再显示为解析失败墙
- 阿里云卡操作区间距修复，且连接/粘贴按钮不再触发卡片拖拽
- 品牌图标本地打包：JetBrains、OpenDesign

### English
- New OpenDesign plan quota card (experimental, hidden by default): "Sign in to OpenDesign" on the card starts the official device-code flow — approve in the browser and the credential lands on disk automatically (OS-keystore encrypted; the key never leaves the main process). A manually pasted Cloud console Cookie remains the fallback (the inference API key cannot read quota, so that route deliberately does not exist). Shows the 5-hour / 7-day windows; a successful login on an account without a plan honestly reports "no plan allowance found" with a Sign-out entry instead of an error
- The manage-cards drawer is rebuilt: cards are grouped under "Official subscriptions / Console sessions / Local reads", the header shows "Enabled N / M", and a filter box narrows the list as you type without it jumping around
- Fixed the "parachuting" animation on subscription-card switches: the thumb now slides via an explicit x animation instead of a layout animation — filtering, adding or removing cards no longer slides whole rows of switches into place
- The JetBrains AI and OpenDesign cards now carry their official brand icons (bundled locally, rendered offline)
- The three Alibaba cards: a failed quota query now surfaces the gateway's actual errorNo/errorCode/errorMsg values plus the full response field tree in the technical details (it previously printed field types only, making the cause undiagnosable); a "query succeeded but this account has no plan windows" response is now honestly classified as "no plan allowance found" instead of a parse-failure wall
- Fixed the spacing between the Alibaba connect / paste-cURL actions, and neither button starts a card drag anymore
- Brand icons bundled locally: JetBrains, OpenDesign

## [v0.9.8] - 2026-11-21

### 中文
- 新增五张套餐额度卡：**Factory Droid**（读 `FACTORY_API_KEY` 或 `~/.factory/.env`，官方 billing 端点，旧套餐账号自动回退 legacy 端点）、**Devin**（读 Devin CLI 的 credentials.toml）、**Amp**（走官方 `amp usage` 子命令，不碰凭据文件）、**Trae 国际版**（复用国内版登录解密，SG/US 端点自动选择）、**Warp**（粘贴 API Key 查询月请求额度与加赠 credits——该 Key 可发起计费，粘贴处会提示使用专用短效 Key）。无凭据时各自诚实显示未登录，字段按名称解析、失败不猜测
- 现有卡增强：Codex 卡显示攒下的重置券及其有效期，Cursor 卡显示 credit 余额（美元），SuperGrok 卡显示剩余重置次数；增强读取失败静默缺席，不影响主数字。Codex、Claude、Gemini、Grok、Trae、Kimi、Antigravity、Qoder 八张卡冷启动先显示上次读数（带更新时间标注）再静默刷新
- 凭据与导出安全：设置导出剥离 apiKey/token 等凭据字段（导入旧备份仍能恢复密钥，导出文件明示不含密钥）；`net:fetch` 桥收紧为仅 http/https 并拒绝重定向；webhook 发送同样拒绝重定向；镜像更新下载完成后不再静默安装，仅点击「立即重启安装」才生效，且设置页明示镜像更新未经独立校验
- 修复与加固：八张额度卡统一迟响应守卫（快速连续刷新不再出现旧超时覆盖新读数）；quota-cache 只落归一化字段，不再写入账号标识（如 Grok 登录邮箱）；改写第三方会话转录前先备份到 userData 并跳过解析失败的文件；Antigravity 回退探针异步化，无凭据时不再阻塞主进程最长约 30 秒；Trae 本地扫描的明文副本启动即清理；后台刷新间隔钳制在合理范围；阿里云连接窗关闭判定收窄为真正拿到控制台会话；Grok 三路读取并发化，慢网不再拖过卡片预算；超时与网络失败在探针层分开归类
- 交互与文案：趋势页筛选按钮文案与行为对齐（『全部』恢复全部模型）；微信向导轮询对主进程重启等瞬时错误容错并显示状态；已解决告警的 48 小时保留窗改按最后一次出现时间计算；Codex 窗口标签与各家余额行、错误文案全部走字典，英文界面不再出现中文
- Qoder global 的 credits 计入趋势页：独立序列与单位呈现（credits 无公开汇率，不折算美元、不并入 token 口径），有数据才显示
- 测试与文档：新增 22 个测试文件（单测 320 → 740 条），覆盖探针降级路径、纯函数合并层、agent-config 读写链、微信会话契约与 credits 聚合；README 同步 15 家服务商与全部订阅卡；架构文档补齐新增模块、安全边界与 Warp 可计费 Key 例外；「已评估不接入」的供应商清单（Qwen 免费层、Zed、iFlow、小米 MiMo 等）入档避免重复调研

### English
- Five new plan quota cards: **Factory Droid** (reads `FACTORY_API_KEY` or `~/.factory/.env`, official billing endpoint, legacy accounts fall back automatically), **Devin** (reads the Devin CLI's credentials.toml), **Amp** (runs the official `amp usage` subcommand, never touching credential files), **Trae international** (reuses the CN login decryption with SG/US endpoint selection) and **Warp** (paste an API key for the monthly request allowance and add-on credits — that key can start billed runs, so the paste site tells you to use a dedicated short-lived key). Without credentials each card reports an honest no-login state; fields resolve by name and failures never invent numbers
- Existing cards gain enhancements: the Codex card shows banked reset credits and their expiry, the Cursor card shows the credit balance in USD and the SuperGrok card shows remaining resets; a failed enhancement read stays silent and never touches the headline numbers. The Codex, Claude, Gemini, Grok, Trae, Kimi, Antigravity and Qoder cards paint the last reading (with its fetch time) on a cold start before refreshing silently
- Credential and export safety: settings export strips apiKey/token fields (old backups still import their keys, and the export file says it carries none); the `net:fetch` bridge is tightened to http/https and refuses redirects; webhook sends refuse redirects too; mirror updates no longer install silently after download — only "Restart & install" applies them, and the settings row says mirror updates are not independently verified
- Fixes and hardening: all eight subscription cards share a stale-result guard (rapid refreshes can no longer overwrite fresh numbers with an old timeout); quota-cache stores normalized fields only and no longer persists account identifiers such as the Grok login email; rewriting third-party transcripts now backs the original up into userData and skips files with unparsable lines; the Antigravity fallback probe is async and no longer blocks the main process for up to ~30 s without credentials; Trae's decrypted plaintext copies are cleaned up on entry; the background refresh interval is clamped to a sane range; the Alibaba connect window only reports success with a real console ticket; Grok's three reads run concurrently so a slow network no longer exceeds the card budget; timeouts and network failures classify separately at the probe layer
- Interaction and copy: the trends filter button now says "All" and restores every model; the WeChat wizard polling survives transient errors such as a main-process restart and shows a status note; resolved alerts keep their 48-hour window from the last-seen time instead of the first-seen time; Codex window labels, provider balance rows and error copy all come from the dictionary — the English UI no longer shows Chinese
- Qoder global credits join the trends page as their own series and unit (credits have no public exchange rate, so they are never converted to USD or folded into tokens), shown only when data exists
- Tests and docs: 22 new test files (320 → 740 unit tests) covering probe fallback paths, the pure-function merge layer, the agent-config read/write chain, the WeChat session contract and credits aggregation; the README syncs 15 providers and every subscription card; the architecture doc picks up the new modules, security boundaries and the Warp billing-key exception; the "evaluated and not integrated" provider list (Qwen free tier, Zed, iFlow, Xiaomi MiMo and more) is recorded to avoid duplicate research

## [v0.9.7] - 2026-11-20

### 中文
- 套餐页新增三张只读本地状态的额度卡：Cline Pass 读 `cline auth` 的会话并显示 5 小时 / 每周 / 每月窗口；JetBrains AI 读 IDE 配置里的月度 credits（较新的 idea.log 可替换过期的 XML）；Windsurf 读本机 `state.vscdb` 缓存，并标明打开客户端后才会更新。凭据不出主进程
- 套餐页再加 Kiro 与 Kilo：Kiro 只读 CLI 的 data.sqlite3 并请求 GetUsageLimits，不启动会写会话的聊天命令；Kilo 读 `kilo auth login` 的 auth.json
- 新增只读浏览器 Cookie 层（Chrome / Edge，必须带域名白名单，只解 v10），并接入阿里云 Coding Plan、千问 Cloud、阿里云 Token Plan 三张卡；Chrome 新的 v20 应用绑定 Cookie 无法在本应用解密，卡片会直接说明而不是当成未登录
- 修复套餐页卡顿无法滚动：本地探针额度卡（Cursor、Cline、JetBrains、Windsurf、Kiro、Kilo、阿里云三张）只在滚到附近时才请求；主进程记住已解开的 Chromium 密钥并缓存失败结果（成功 2 分钟、失败 45 秒），探针并发限制为 2；阿里云三张卡首次加载从约 17.6 秒降到约 4.2 秒，之后命中缓存（实测 5 毫秒内）
- 套餐额度改为先显上次结果再静默刷新：每次成功的结果写进 `quota-cache.json`（按 provider 存，不带凭据或凭据指纹，30 天后自动丢弃），卡片首屏直接显示并标注更新时间，再在后台重新取；失败不会覆盖上一次成功的数字
- 阿里云三张卡新增应用内登录窗口：点「连接阿里云」会在应用窗口打开控制台，会话保存在应用自己的 Cookie 里，不读取浏览器里的 Cookie。实测说明：重建的额度请求仍可能被网关判定为未登录（`BailianGateway.Login.NotLogined`），因此提供下面的粘贴 cURL 方式
- 订阅卡改为自定义添加：套餐页只渲染用户选中的卡，标题旁的「管理订阅卡」可随时增减；阿里云三张标为实验性、默认不显示。老配置升级后自动保留原先的卡
- 阿里云支持粘贴控制台自己的请求（Copy as cURL）读额度：重建的请求会被网关判未登录，而控制台自己的请求带着它运行时持有的令牌。粘贴内容用系统密钥加密保存，也可随时清除

### English
- The plans page adds three quota cards that read local state only: Cline Pass uses the `cline auth` session for the 5-hour / weekly / monthly windows; JetBrains AI reads monthly credits from the IDE config (a newer idea.log can replace a stale XML file); Windsurf reads the local `state.vscdb` cache and says it updates the next time the app is opened. Credentials never leave the main process
- The plans page also adds Kiro and Kilo: Kiro reads the CLI data.sqlite3 and calls GetUsageLimits without starting a chat that would write a session; Kilo reads the auth.json from `kilo auth login`
- A read-only browser cookie layer (Chrome / Edge, host allowlist required, v10 only) now backs three more cards: Alibaba Cloud Coding Plan, Qwen Cloud and Alibaba Token Plan. Chrome's newer v20 app-bound cookies cannot be decrypted by this app, and the card says so instead of reporting no login
- Fix the plans page freezing so it cannot be scrolled: the local-probe quota cards (Cursor, Cline, JetBrains, Windsurf, Kiro, Kilo and the three Alibaba cards) request only once they are near the viewport; the main process caches the unwrapped Chromium key and failure results (2 minutes on success, 45 seconds on failure) and caps probe concurrency at 2; the three Alibaba cards went from about 17.6 s on first load to about 4.2 s, and later reads hit the cache (measured under 5 ms)
- Subscription quota now paints the previous reading first and refreshes silently: every success is written to `quota-cache.json` keyed by provider (no credential or credential fingerprint, entries expire after 30 days), the card shows it immediately with its fetch time and re-queries in the background; a failure never replaces the last good numbers
- The three Alibaba cards gained an in-app sign-in window: "Connect Alibaba Cloud" opens the console in an app window and keeps the session in the app's own cookie jar, never reading browser cookies. Measured caveat: a reconstructed quota request can still be rejected by the gateway as not logged in (`BailianGateway.Login.NotLogined`), which is why the pasted-request option below exists
- Subscription cards are now opt-in: the plans page renders only the cards the user added, and "Manage cards" next to the heading adds or removes them. The three Alibaba cards are marked experimental and stay hidden by default. Existing settings keep the cards they already showed
- Alibaba now supports pasting the console's own request (Copy as cURL): a reconstructed request is rejected as not logged in, while the console's own request carries the token it holds at runtime. Pasted content is encrypted with the OS keystore and can be cleared at any time

## [v0.9.6] - 2026-11-11

### 中文
- 本地 Agent 用量卡在扫描结果为空时显示正常空态，而不是红色未翻译的「no data」错误
- 修复 Cursor 套餐卡额度不准：原先读 `cursor.com/api/usage-summary`，而该接口在改用周额度的账号上仍返回旧的月度池（实测显示 0%，面板实际 67%）。现在优先调用 Cursor 当前构建自己用的 `api2.cursor.sh/…/GetCurrentPeriodUsage`，读到的百分比与面板一致（实测 70%，重置日 2026-11-17 与面板相同）；该接口无可用池时回退旧接口，套餐名（Premium）从 `GetPlanInfo` 补上
- 修复 Cursor 套餐卡不显示额度：新版 Cursor 用 Electron safeStorage 加密了 `cursorAuth/accessToken`，探针遇到加密值就直接放弃；现在按 Qoder 同一套方式（DPAPI 解出 Chromium 密钥 → AES-256-GCM 解 `v10`）在本机内解开，实测解出有效 JWT 并正常返回额度。仅 Windows 可解，其它平台仍报「无法读取」而不是「未登录」
- 额度窗口按实际池呈现：周/统一额度下 total 与 Auto 是同一个数，只显示一行，不再重复打印两行相同百分比；旧式分开计量时仍分别列出
- 本地 Agent 用量不再为 Cursor 保留特殊行：Cursor 不提供 token 级明细（官方事件接口对周额度账号返回空，本地会话与 CLI transcript 也不记录 token），因此 Cursor 只保留套餐额度卡，不再出现在本地用量统计中；tokscale 若日后能同步出数据，仍会像其他 agent 一样自动出现

### English
- The local-agent usage card now shows its normal empty state when a scan finds nothing, instead of a red, untranslated "no data" error
- Fix the Cursor plan card reporting the wrong allowance: it read `cursor.com/api/usage-summary`, which still answers with the legacy monthly pool on an account moved to the weekly allowance (measured: 0% there, 67% in the IDE). The probe now prefers `api2.cursor.sh/…/GetCurrentPeriodUsage`, the endpoint current builds themselves use, and its percentage matches the panel (measured 70%, reset 2026-11-17 as the panel shows); the legacy summary remains the fallback and the plan name (Premium) comes from `GetPlanInfo`
- Fix the Cursor plan card showing no quota: current Cursor builds seal `cursorAuth/accessToken` with Electron safeStorage and the probe gave up on a sealed value; the token is now recovered in-process the same way the Qoder probe does it (DPAPI-unwrapped Chromium key → AES-256-GCM `v10`), measured on this machine as a valid JWT returning the quota. Windows only — other platforms keep reporting "cannot be read here" rather than "not signed in"
- The windows now follow the real pool: under a weekly/unified allowance total and Auto are the same number, so it is printed once instead of twice; a legacy split allowance still lists them separately
- The local-agent usage card keeps no special row for Cursor: Cursor exposes no token-level detail (its events endpoint returns nothing for a weekly-allowance account, and neither local sessions nor CLI transcripts record tokens), so Cursor is represented by its plan card alone; if tokscale can ever sync data for it, the row reappears like any other agent

## [v0.9.5] - 2026-11-10

### 中文
- `invalid_grant` 不再立即终止客户端遍历：按 RFC 6749 它也可能表示「令牌由另一个候选客户端签发」，立即终止会把活登录误判成死登录；现在全部候选失败、至少一次 `invalid_grant` 且没有候选因网络未获答复才判凭据被拒，401/403 重试分支也用同一分类
- 修复 Antigravity 新版安装下额度卡报「登录凭据已失效」的问题：新版（appx 式布局）不再写 `~/.gemini/<flavour>/bin/agentapi.bat`，以它为锚点的客户端发现扫到零个 OAuth 候选，刷新一次都没尝试就被判失败；现在直接从标准安装目录（`%LOCALAPPDATA%\Programs` / `%PROGRAMFILES%`，含 `_` 布局）读 IDE bundle，实测刷新成功、额度正常返回
- 额度卡的刷新失败文案与「凭据被拒」分开：只有 Google 明确回 `invalid_grant`（令牌真失效）才提示重新登录；找不到客户端或刷新服务不可达时显示「无法刷新凭据，登录本身可能仍有效」，不再误导重登录

### English
- `invalid_grant` no longer stops the client walk early: per RFC 6749 it can also mean "the token was issued to another candidate client", and stopping there would sentence a live login to death; the login is declared rejected only when every candidate fails with at least one `invalid_grant` and no candidate was left unanswered by the network, and the 401/403 retry branch applies the same classification
- Fix the Antigravity quota card reporting a dead login on current installs: the appx-style layout no longer writes `~/.gemini/<flavour>/bin/agentapi.bat`, so launcher-anchored discovery found zero OAuth candidates and every refresh was declared failed without a single attempt; the IDE bundle is now also read straight from the standard install roots (`%LOCALAPPDATA%\Programs` / `%PROGRAMFILES%`, `_` layout included) — measured on this machine: refresh succeeds and the quota returns
- The card now separates a probe-side refresh failure from a rejected credential: re-login is advised only when Google itself answers `invalid_grant` (a truly dead token); a missing client or unreachable refresh service reads as "could not refresh, the sign-in itself may still be valid" instead of misleading re-login advice

## [v0.9.4] - 2026-11-09

### 中文
- 关窗到托盘不再只是隐藏窗口，而是**销毁窗口与其渲染进程**（Electron 的隐藏渲染进程无论看不看得见都占用约 115 MB）：实测空闲常驻内存由 **410.8 MB / 4 进程降到 287–291 MB / 3 进程（-30%）**，代价是重开窗口有一次短暂加载，窗口位置会恢复
- 无窗口期间的后台工作不重写：主进程每 `autoRefreshMin` 开一个**隐藏窗口**跑一轮原有的刷新、告警推导、推送与快照，页面回报 `background:done` 后销毁（超时 90 秒兜底）。实测每个周期占用约 4 秒、峰值约 115 MB，其余时间回到 3 进程
- 因此所有状态仍然只有一份（同一份 localStorage）：已读告警不会在窗口重开后重推，推送冷却与推送日志在后台周期与前台之间共享，趋势快照与日归档不断档
- 修掉同一批告警被并发推送多次的问题：推送批次改为串行执行，后续批次看到已推送记录后直接跳过（实测同一周期由 3 条重复发送降为 1 条）

### English
- Closing to the tray now **destroys the window and its renderer** instead of hiding it (a hidden Electron renderer holds about 115 MB whether or not it is visible): measured idle footprint goes from **410.8 MB / 4 processes to 287–291 MB / 3 processes (-30%)**, at the cost of a short load when the window comes back, which restores its last position
- The work that used to happen in the hidden window is not reimplemented: every `autoRefreshMin` the shell opens a **hidden window** that runs the renderer's own refresh, alert derivation, pushes and snapshots, and the page reports `background:done` so it is closed (with a 90 s timeout). Measured, a cycle lasts about 4 seconds and peaks around 115 MB, then the process tree drops back to three
- That keeps every piece of state in one place (the same localStorage): a read alert is not pushed again when the window reopens, the push cooldown and push log are shared between background cycles and the visible window, and trend snapshots and daily archives do not develop gaps
- Overlapping push batches no longer send the same alert several times: batches run one at a time, so a later batch sees the pushed ids and stays quiet (measured: three duplicate sends per cycle down to one)

## [v0.9.3] - 2026-11-08

### 中文
- DSH（DeepSeek Harness）用量改为主进程自行读取，不再交给 tokscale：后者的 DSH 解析器遇到一个解析不了的事件会把**整份会话丢弃**且不报错（本机实测：一个 21 MB、3,020 次调用、约 12.6 亿 token 的会话因末尾一个事件被整份跳过）。新读取器逐帧解压追加式 zstd、逐行容错，并**同时读 DSH 应用自己的用量插件存储**（`~/.dsh/storages/dsh-app-plugin-usage/usage.jsonl`）——转录只能覆盖仍在磁盘的会话，被应用清理掉的会话只剩那份记录；两个来源**逐事件合并**：转录能记账的每个 `sessionId#seq` 先占位，账本只补转录真没覆盖到的事件，既不会重复也不会因为一段坏尾巴 / 截断丢掉整会话。实测本机 DSH 由 tokscale 的 23.3 亿回到 **112.6 亿 token / 36,151 次调用**，与应用内用量插件（去重后 112.5 亿）一致
- DSH 读取器的计数修正：真实 v4 的 **fork** 边界是 `session/end-seed` 的 `data.inherited`（不是 `header.seedLength`，忽略它会把父会话前缀重算一遍）；`compaction/summary` 的 provider/model 在 `data` 上而非 `data.message.source`，否则这些调用会落到 `dsh/unknown` 而无法定价；同一 message id 的递增快照取最终值；两个来源改为**逐事件合并**——转录知道的每个 `sessionId#seq`（已计、继承、被取代，以及“早期零计数快照但同代已有最终快照”的那些）都记为已占用，账本只补转录真没覆盖到的事件，既不会重复也不会因为一段坏尾巴 / 截断丢掉整会话。已解析会话按 inode/ctime/mtime/size 缓存，重复扫从 ~5.3 秒降到 ~0.15 秒
- 随之移除 `electron/dsh-aliases.ts`：不再需要把版本化转录硬链接成 tokscale 认的名字

### English
- DSH (DeepSeek Harness) usage is now read by the main process instead of tokscale: tokscale's DSH reader discards an **entire transcript** when it meets one event it cannot parse, silently (measured here: a 21 MB session with 3,020 calls and ~1.26 B tokens was skipped wholesale because of one event near its end). The new reader decodes the append-only zstd frames one by one, tolerates unparsable lines, and **also reads the DSH app's own usage-plugin store** (`~/.dsh/storages/dsh-app-plugin-usage/usage.jsonl`) — transcripts only cover sessions still on disk, while sessions the app has deleted survive only in that store. The two sources are merged **event by event**: every `sessionId#seq` a transcript can account for (counted, inherited, superseded by a later snapshot) is claimed, and the store only contributes events no transcript covers — so nothing is counted twice and neither a damaged tail nor a truncated transcript can discard a session. Measured here, DSH goes from tokscale's 2.33 B to **11.26 B tokens / 36,151 calls**
- Three counting fixes in that reader: the real v4 fork boundary is `session/end-seed` with `data.inherited` (not `header.seedLength`, which double-billed a child session's inherited prefix); a `compaction/summary` names its channel on `data`, not on `data.message.source`, so those calls no longer land in `dsh/unknown` where they could not be priced; and a repeated message id keeps its final snapshot. The two sources are now merged **event by event**: every `sessionId#seq` a transcript can account for is claimed — counted, inherited, superseded by a later snapshot, or an early counter-less snapshot of a generation that later reports — and the store only contributes events no transcript covers — so nothing is counted twice and neither a damaged tail nor a truncated transcript can discard a session. Parsed sessions are cached by inode/ctime/mtime/size, taking a repeat scan from ~5.3 s to ~0.15 s
- `electron/dsh-aliases.ts` is gone with it: versioned transcripts no longer need hard-linked canonical names for tokscale

## [v0.9.2] - 2026-11-07

### 中文
- 灵动岛（告警浮层）改为两套主题下恒定的深色表面：以前它用「前景色作底、背景色作字」，于是浅色主题下是黑底白字、深色主题下反而变成了浅底深字；现在它像硬件遮蔽区一样始终是深底浅字，叠在页面之上不会跟着主题翻色

### English
- The alert island now paints a constant dark surface in both themes: it used foreground-on-background, so light theme gave a black pill with white text while dark theme flipped it to a light pill with dark text. It now stays dark-backed like the hardware cutout it imitates, instead of inverting with the page

## [v0.9.1] - 2026-11-07

### 中文
- 订阅额度卡与套餐卡全部改为铺满所在网格单元，同一行的卡片等高；留白处不再是一块空区：有可补的信息先补（只有余额的卡写供应商 tagline），剩下的用品牌单色字形压一枚 6% 淡水印（样式已在 `DESIGN_SYSTEM.md` §1.1 记为明确的例外）
- 订阅额度卡的对齐：Antigravity 卡有多个模型分组时改为占两列并排展示，不再把一个格子拉成两倍高、让同行其他卡片半空着；只有一组或没数据时仍是单格（窄屏下全部单列）
- 套餐卡的对齐：只有余额没有用量窗口的卡片（如 DeepSeek）现在填满所在网格单元，卡头下面补一行供应商 tagline、余额块在剩余高度里居中，与同行的 MiniMax 卡等高；以前它会在被拉伸的格子里缩短，给人一种行不齐的感觉
- 本地 Agent 用量支持 Qoder 国际版：`~/.qoder` 的会话归到独立的一行「Qoder Global」，国内版仍读 `~/.qoder-cn`。国际版不返回 token，只有 `credits`，所以这一行按 credits 记账（行内明细与模型行都标出 Credits），token 列显示 `—` 而不是伪 0
- 计划页新增 Qoder 国际版的官方额度卡：主进程解 IDE 本地登录（`auth.v1.dat`，Windows 走 DPAPI）后调 `openapi.qoder.sh` 的用量接口，卡片显示已用/总量与百分比；凭据只在主进程内存，不进渲染层、不落盘。macOS/Linux 无法读该登录，卡片明确提示而不是谎报「未登录」
- 修复历史库回填丢失 credits 的问题：旧扫描不再上报的 credits 计费客户端被保留时，其 credits 现在也计入当日合计，否则「未分类」口径会把差额吞掉、头部数字偏小
- 跨构建去重按会话文件名 + 消息 id 计算：同一会话被复制到两个根时仍只算一次，但不同会话里重复的消息 id 不再会互相删掉；`byok:` 模型 id 不再被当成厂商（否则每个 BYOK 配置会在供应商分布里多一行）

### English
- Every subscription-quota card and plan card now fills its grid cell, so cards in one row are the same height; the leftover space is no longer a void — real information goes in first (a balance-only card carries its provider tagline), and whatever is left gets the brand's mono glyph as a 6% watermark (recorded as an explicit exception in `DESIGN_SYSTEM.md` §1.1)
- Subscription-card alignment: the Antigravity card now spans two columns and lays its model groups side by side when it has more than one, instead of stretching one cell to twice the height and leaving its row neighbours half empty; with a single group or no data it keeps one cell (everything is a single column on narrow screens)
- Plan-card alignment: a card that carries only a balance and no usage windows (DeepSeek, for instance) now fills its grid cell — its provider tagline goes under the header and the balance block centres in the remaining height — matching the height of its row neighbours; it used to shrink inside the stretched cell and make the row look unfinished
- Local agent usage now covers Qoder's international build: sessions under `~/.qoder` get their own "Qoder Global" row while the domestic build keeps reading `~/.qoder-cn`. The international build returns no tokens — only `credits` — so that row is accounted in credits (the row detail and its model rows both label Credits) and the token columns show `—` instead of a fake 0
- The plans page gains an official quota card for Qoder's international build: the main process reads the IDE's local login (`auth.v1.dat`, DPAPI on Windows) and calls `openapi.qoder.sh`'s usage endpoint, and the card shows used/total plus a percentage. The credential stays in main-process memory, never reaching the renderer or disk. macOS and Linux cannot read that login, and the card says so instead of claiming "not signed in"
- Fixed carried-over history dropping credits: when a credits-billed client the fresh scan no longer reports is kept from the store, its credits now join the day total too — otherwise the "unclassified" derivation would absorb the difference and the headline would under-report
- Cross-build deduplication is scoped to the session file name plus message id: a session copied into both roots still counts once, while a message id repeated in a different session can no longer delete the second session's usage, and `byok:` model ids no longer become vendors (which would have added one provider row per BYOK profile)

## [v0.9.0] - 2026-11-06

### 中文
- 灵动岛浮层隐藏后不再常驻一个渲染进程：隐藏 30 秒后销毁窗口，下一条告警按需重建。实测释放 113 MB 工作集 / 38–55 MB 私有内存，重建到告警可见约 220 ms；该进程此前会一直挂在后台（JS 堆不足 10 MB，其余全是 Chromium 的单进程底座）
- 修复浮层的首条告警可能丢失：待发告警原来在页面加载完成时回放，此时渲染层还没订阅监听器；改为渲染层就绪（新增 `island:ready`）后再投递，重建出来的窗口也能收到第一条告警
- 三张按 20px 显示的 Agent 品牌图标改用 128px 源图（原为 512 / 1024px），资源体积 1,020 KB → 62 KB，显示效果不变
- 发布说明的页脚不再只写「Windows」：改为列出 Windows（NSIS / 便携版）、macOS（dmg / zip，含未签名的首次打开提示）与 Linux（AppImage）三平台；本地预览时的 CRLF 也会归一成 LF，与 workflow 生成的正文一致

### English
- The island overlay no longer keeps a renderer process alive after it hides: the window is destroyed 30 seconds after it goes away and recreated on the next alert. Measured: releases 113 MB of working set / 38–55 MB of private memory, with about 220 ms from recreate to a visible alert; the process used to sit in the background for the whole session (its JS heap is under 10 MB — the rest is Chromium's per-process baseline)
- Fixed the overlay dropping its first alert: pending batches were replayed when the page finished loading, before the renderer had subscribed; they are now delivered once the surface reports it is listening (new `island:ready`), so a freshly created window receives its first alert too
- The three agent brand icons drawn at 20px now ship 128px sources instead of 512 / 1024px ones: 1,020 KB → 62 KB of assets, identical on screen
- The release-notes footer no longer claims Windows only: it now lists all three platforms — Windows (NSIS / portable), macOS (dmg / zip, with the unsigned first-launch note) and Linux (AppImage) — and a local preview normalizes CRLF to LF so it matches the body the workflow generates

## [v0.8.9] - 2026-11-06

### 中文
- 本地 Agent 用量：Cindy 的读取器现在会找出机器上所有 Cindy 构建的 agent home（国内版 `%APPDATA%/Cindy`、国际版 `%APPDATA%/CindyGlobal`），并各自成为用量卡里的独立一行（`Cindy` / `Cindy Global`）。此前只认 `Cindy` 一个目录，换成国际版的用户那一行直接没有数据
- 目录名改为按 `Cindy` 前缀扫描，构建改名不会再让这一行静默消失；认不出的构建名归到国内版那一行，不会被丢掉。跨构建按 entry id 去重：国际版首次启动迁移过来的会话只算一次，并留在实际产生它的那一行
- 网关的 `auto/<模型>` 模型 id（国际版的路由写法）不再把 `auto` 当成厂商：前缀剥掉后归到实际提供服务的 provider，同一个模型在国内版和国际版里落到一行、同一份价格
- 供应商分布里表里没有的 provider id 改为可读写法：`-` / `_` 分隔的 slug 按词首字母大写显示（`little-jochen` → `Little Jochen`），没有分隔符的 id 保持原样，不凭空造名

### English
- Local agent usage: the Cindy reader now discovers every installed Cindy build's agent home (`%APPDATA%/Cindy` for the domestic build, `%APPDATA%/CindyGlobal` for the international one) and gives each its own row on the usage card (`Cindy` / `Cindy Global`). It used to know only `Cindy`, so a user who moved to the international build saw no data on that row at all
- Build userData directories are now found by the `Cindy` prefix instead of a hard-coded name, so a renamed build can no longer make the row vanish silently; a build name the table does not know feeds the domestic row instead of being dropped. Entry ids are deduplicated across builds, so a session migrated over on the international build's first run is counted once and stays on the row that produced it
- Gateway model ids of the form `auto/<model>` (the international build's routing spelling) no longer turn `auto` into a provider: the prefix is stripped and the generation is attributed to the provider that actually served it, so one model lands on one row and one price across both builds
- Provider ids the label table has not learned yet now read as words: a `-` / `_` slug is title-cased (`little-jochen` → `Little Jochen`), while an id with no separator is left exactly as it is — no name is invented

## [v0.8.8] - 2026-11-06

### 中文
- 修复 Antigravity 用量把历史会话算到「今天」的问题：本地会话库里缺少逐行时间戳的行，原先按数据库文件（含 -wal / -shm 附属文件）的修改时间归档；而 Antigravity 打开或关闭时会做 checkpoint，刷新这些时间，于是没在用它也每天显示新增用量。现在这类行改按会话文件的创建时间归档，完全不再参考附属文件；连创建时间都取不到的行直接跳过，不再落到 1970-01-01
- 补充回归测试：有逐行时间戳时按其日期归档；无时间戳时按创建时间归档且不受文件 mtime 影响；重复 response id 只计一次

### English
- Fixed Antigravity usage being credited to "today": rows in a local conversation database that carry no per-row timestamp were dated by the database file's mtime, including its `-wal` / `-shm` sidecars — and Antigravity rewrites those on every checkpoint when it opens or closes, so a dormant account showed fresh usage every day. Such rows are now dated to the conversation file's creation time and never consult the sidecars; a row with no usable date at all is skipped instead of landing on 1970-01-01
- Added regression tests: timestamped rows keep their own dates, timestamp-less rows use the creation date and ignore the file mtime, and a repeated response id is counted once

## [v0.8.7] - 2026-11-03

### 中文
- 套餐计划页的卡片可以拖动调整顺序，官方订阅额度那九张卡同样支持；顺序保存在本地设置里，重载、重启后保持，导入导出也一并带上。键盘也能排序：聚焦卡片后用方向键移动，屏幕阅读器会播报新位置
- 筛选状态下拖动只重排当前可见的卡片，被筛掉的卡片保持原位置；新增或删除账号不会打乱已排好的顺序
- 修复拖动时卡片不跟手、整体偏移的问题：换位会移动卡片的 DOM 节点并让浏览器释放指针捕获（改为在 window 上监听），悬停动画与拖拽共用同一个位移值互相覆盖（悬停改为阴影提示），位置基准用了不含滚动量的 offsetLeft/offsetTop（改为按视口矩形减去自身位移计算）
- 修复套餐计划页出现两条竖向滚动条：屏幕阅读器的播报区用了绝对定位且没有定位祖先，把文档撑高；改为 fixed，不再参与布局

### English
- Cards on the plans page can be dragged into your own order, including all nine official-subscription cards. The order is saved in local settings and survives reloads and restarts, and is carried by settings export/import. Reordering also works from the keyboard: focus a card and use the arrow keys, with the new position announced to screen readers
- While a filter is active, dragging reorders only the visible cards; filtered-out cards keep the slots they already occupied, and adding or removing an account does not disturb an arrangement you already made
- Fixed the dragged card drifting away from the pointer and landing offset: reordering moves the card's DOM node, which makes the browser release pointer capture (now listened for on window), the hover animation and the drag shared one offset value and overrode each other (hover now shifts a shadow instead), and the position baseline used offsetLeft/offsetTop, which ignore the ancestor's scroll (now the viewport rect minus the element's own transform)
- Fixed the plans page showing two vertical scrollbars: the screen-reader live region was absolutely positioned with no positioned ancestor, which pushed the document taller than the viewport; it is now fixed and takes no part in layout

## [v0.8.6] - 2026-11-02

### 中文
- Cursor 与 GitHub Copilot 的套餐额度改为自动读取本地登录，不用再手动粘贴 token：Copilot 读扩展写的 hosts.json（%LOCALAPPDATA%\github-copilot\hosts.json，macOS/Linux 为 ~/.config/github-copilot/hosts.json），Cursor 先读 cursor-agent 的 auth.json、再读 Cursor 的 state.vscdb（ItemTable 的 cursorAuth/accessToken，TEXT 与 UTF-16 BLOB 两种存储都处理）
- 两者的会话凭据全程只在主进程使用：Cursor 的 WorkosCursorSessionToken cookie 由 token 里的 JWT 现算，渲染进程只拿到用量数字。Cursor 新版若把 token 用系统钥匙串加密（cursor-safe-storage:v1: 前缀），卡片明确说明本应用读不到并指向服务商页的手动粘贴入口，而不是发一个注定失败的请求
- 套餐页新增这两张卡片，与 Codex / Claude / Gemini / Grok / Trae / Kimi / Antigravity 并列；未安装对应客户端时显示“未检测到登录”而不是空白
- 手动粘贴的入口仍然保留：读不到本地登录时（例如 Cursor 用钥匙串加密了 token，或想再加一个账号），可在服务商页添加 Cursor / GitHub Copilot 并粘贴 token 查询；两条路径互不冲突，填了账号就用账号的，没填就走本地登录

### English
- Cursor and GitHub Copilot plan quota is now read from the client's own login, so no token has to be pasted: Copilot comes from the extension's hosts.json (%LOCALAPPDATA%\github-copilot\hosts.json, or ~/.config/github-copilot/hosts.json on macOS/Linux), Cursor from cursor-agent's auth.json first and then Cursor's state.vscdb (ItemTable row cursorAuth/accessToken, handling both TEXT and UTF-16 BLOB storage)
- The session credential stays in the main process for both: Cursor's WorkosCursorSessionToken cookie is derived from the token's JWT there, and the renderer only receives usage numbers. When a recent Cursor build seals the token with the OS keychain (cursor-safe-storage:v1: prefix), the card says this app cannot read it and points at the manual paste path instead of sending a request that cannot succeed
- Both appear as cards on the plans page beside Codex / Claude / Gemini / Grok / Trae / Kimi / Antigravity, and show an honest "no login found" state when the client is not installed
- The manual path stays available: when the local login cannot be read (a sealed Cursor token, or a second account), add Cursor / GitHub Copilot on the providers page and paste a token. The two paths do not conflict — a configured account uses its own token, otherwise the local login is used

## [v0.8.5] - 2026-11-02

### 中文
- 套餐额度补上两家新来源，填写 token 即可查询：Cursor（/api/usage-summary，用 token 里的 JWT 现算 WorkosCursorSessionToken cookie）与 GitHub Copilot（copilot_internal/user，把「剩余百分比」换算成已用）；两者作为服务商接入，支持多账号与套餐筛选
- Codex 卡片补上接口已返回但此前未解析的信息：计划类型、随用随付余额、可用重置次数与个人限额；窗口时间同时接受 reset_at 与 resets_at（ISO 形式此前会被误读成 2026 这个数字）
- Claude 卡片补上 limits[] 里的按模型周限额，模型级额度耗尽不再显示成一切正常
- Z.ai 套餐额度在接口只给 currentValue / usage 而不给 percentage 时按两者比值反推，不再静默丢掉整条窗口
- 灵动岛入场与退场统一成同一段物理：内容在壳长完前落定、收缩时文字先退净再让胶囊收尾，并去掉透明置顶窗口上逐帧的模糊滤镜；收缩时长由 300ms 调整为 280ms

### English
- Two new plan-quota sources, both keyed by a pasted token: Cursor (/api/usage-summary, with the WorkosCursorSessionToken cookie derived from the token's JWT) and GitHub Copilot (copilot_internal/user, converting the reported remaining percentage into used). Both are providers, so multi-account and plan filtering work the same way
- The Codex card now reads what the endpoint already returned: plan type, pay-as-you-go balance, reset credits and the personal spend cap. Window times accept reset_at and resets_at, the ISO form of which used to be misread as the number 2026
- The Claude card now shows the model-scoped weekly limits from limits[], so an exhausted per-model allowance no longer looks like a healthy account
- Z.ai plan windows derive their percentage from currentValue / usage when the API omits percentage, instead of silently dropping the window
- The dynamic island open and close now run as one gesture: content lands before the shell finishes growing, text clears before the pill finishes collapsing, and the per-frame blur filter is gone from the transparent overlay; the collapse is 280ms instead of 300ms

## [v0.8.4] - 2026-11-02

### 中文
- 本地 Agent 成本改以 models.dev 官方厂商价为主：只取厂商自有店面，过滤第三方与 coding-plan/token-plan 的零价条目；OpenRouter 仅在 models.dev 拉取失败时兜底。内置快照重新生成（251 个模型，2026-11-02），旧的 OpenRouter 价格缓存升级后自动失效
- 计价补齐 cache read/write 默认倍率（input × 0.1 / × 1.25）、长上下文分档、fast/flex 倍率与常见路由前缀匹配；长上下文分档只在单条消息聚合时启用，避免把整日多请求误按高价档计费。历史用量在每次扫描时按当前价格表重新计价，避免新旧价源混算；tokscale 只提供单一 cacheWrite 桶，1h 缓存写入暂按 5m/默认价计
- 成本页显示价格来源、更新时间与覆盖模型数，并增加「已知成本下限」和兜底价格提示；缺价 token 不再静默按 0 混入总额

### English
- Local-agent cost now uses models.dev official vendor prices: only vendor-owned storefronts are accepted, filtering third-party and coding-plan/token-plan zero-price listings; OpenRouter is only a fallback when models.dev cannot be fetched. The builtin snapshot is regenerated (251 models, 2026-11-02), and the old OpenRouter price cache is invalidated on upgrade
- Pricing now fills cache read/write defaults (input × 0.1 / × 1.25), long-context tiers, fast/flex multipliers and common route-prefix matching; long-context tiers apply only to single-message aggregates so a busy day is not billed at the high-context rate. History is repriced against the current table on every scan so old and new price sources cannot mix; tokscale exposes one cacheWrite bucket, so 1h cache writes use the 5m/default rate
- The cost page shows the price source, update time and model count, plus a known-cost floor and fallback-price note; unpriced tokens are no longer silently folded into the total as zero

## [v0.8.3] - 2026-11-02

### 中文
- Antigravity 额度接口按当前 Cloud Code 协议重写：User-Agent 改为 `antigravity/hub/<版本>`（版本从官方更新清单读取），旧的 1.x 版本标识会让服务端返回裁剪过的额度摘要、静默丢掉 Gemini 组；同时补上 `loadCodeAssist` 的 project 参数，并在摘要为空时用 `fetchAvailableModels` 的每模型额度重建 5 小时池。`remainingFraction` 省略按 0% 处理，额度耗尽的一档不再从卡片消失
- 告警中心、概览「近期告警」、账户页与侧边栏的相对时间不再只显示分钟：超过 60 分钟显示「x 小时 x 分钟前」，超过 24 小时显示「x 天 x 小时前」，两个月前的旧告警不再显示成 `78776 分钟前`
- 告警中心「已恢复」徽标从标题行移到右侧状态区，与时间文本共用一条垂直居中的线（两者此前相差 8px）

### English
- Rewrite the Antigravity quota probe against the current Cloud Code protocol: the User-Agent now identifies as `antigravity/hub/<version>` (version read from the official updater manifest) because a 1.x build string makes the service return a reduced summary with the Gemini pool silently dropped; the probe also names the `loadCodeAssist` project and rebuilds the 5-hour pools from `fetchAvailableModels` when the summary is empty. An omitted `remainingFraction` reads as 0%, so an exhausted pool no longer disappears from the card
- Relative times in the alerts center, the overview "Recent alerts" card, the accounts page and the sidebar step up past minutes: over 60 minutes reads "x h x min ago", over 24 hours "x d x h ago", so an old alert no longer says "78776 min ago"
- The alerts center's "Resolved" badge moved from the title line to the right-hand status group, sharing one vertically centred line with the time text (the two were 8px apart)

## [v0.8.2] - 2026-10-31

### 中文
- 本地 Agent 用量：Cindy 的读取路径收敛为 `cindyAgentHome()` 一处并由测试固定（`<appData>/Cindy/pi-agent-home`）。此前目录拼接分散在主进程与读取器两边、没有断言，改错一级目录的表现是「Cindy 一行凭空消失」且没有任何报错
- 用量趋势与模型对比的「输出速度」补上口径注释：Cindy、Qoder、CodeBuddy IDE、Trae 国内版这类由主进程直读的客户端只贡献输出、不贡献时长，与有计时的客户端落在同一天时该数值会偏高；日级时长是扫描能提供的唯一粒度，所以这里记录边界而不改写指标
- README 纠正本地 Agent 的能力描述：覆盖数由「20 种」改为「20 余种」（实际 29 个标识，其中 25 个由 tokscale 扫描），并写明除 tokscale 扫描外主进程还直接读取 Cindy 的 Pi 会话、CodeBuddy IDE、Qoder CLI 与 Trae 国内版本地库

### English
- Local agent usage: Cindy's path resolution now lives in one function, `cindyAgentHome()`, pinned by a test (`<appData>/Cindy/pi-agent-home`). It used to be split between the main process and the reader with no assertion, so renaming one directory level would have made the Cindy row vanish with no error anywhere
- The trend and model-comparison "output speed" now documents its measurement: clients the main process reads directly (Cindy, Qoder, the CodeBuddy IDE, Trae CN) contribute output without seconds, so a day shared with a timed client reads high. A per-day clock is the only granularity the scan provides, so the limit is recorded instead of the metric being rewritten
- README corrects the local-agent description: "20-some" tools instead of "20" (29 ids, 25 of them scanned by tokscale), and it now names the stores the main process reads besides tokscale — Cindy's Pi sessions, the CodeBuddy IDE, the Qoder CLI and Trae CN's local database

## [v0.8.1] - 2026-10-31

### 中文
- 本地 Agent 用量新增 Cindy：Cindy 的 Pi 运行时使用自己的 agent home（`%APPDATA%/Cindy/pi-agent-home`，Cindy 自己的 userData，不是本应用的）而不是 `~/.pi`，tokscale 的 `pi` 客户端扫不到这部分记录，此前完全不计入。现在由主进程直接读取普通会话与子智能体运行两处的会话文件，按条目 id 去重（fork / clone 会把同一轮生成复制进第二个文件，只算一次），并带入记录里的模型、供应商与成本；其余读取器一样，只读 token 计数与模型 id，不触碰对话内容
- 补齐供应商显示名：Cindy 网关的 `moonshotai` / `z-ai` 前缀按厂商归并到 Moonshot / Z.ai，另加 `cindy` 本身；卡片里使用其安装目录的应用图标
- 新增 7 项测试覆盖 Cindy 读取器：会话头校验、助手消息与 `usage` / `compaction` 条目、损坏尾行、跨文件去重，以及聚合结果经 `summarizeScan` 后的呈现

### English
- Local agent usage gains Cindy: Cindy runs Pi on its own agent home (`%APPDATA%/Cindy/pi-agent-home` — Cindy's own userData, not this app's) instead of `~/.pi`, so tokscale's `pi` client never sees those transcripts and nothing was counted. The main process now reads the chat and subagent session files directly, deduplicating by entry id — a fork / clone replays the same generation into a second transcript and is counted once — and carries over each entry's model, provider and recorded cost. Like every other reader it reads token counters and model ids only, never conversation content
- Fold the gateway vendor prefixes Cindy emits onto their vendors (`moonshotai` → Moonshot, `z-ai` → Z.ai) instead of splitting one provider across two rows, add a display name for `cindy` itself, and draw the agent row with Cindy's own app icon from its install directory
- Add 7 tests for the Cindy reader: the session-header gate, assistant messages plus `usage` / `compaction` entries, torn trailing lines, cross-file deduplication, and the aggregated payload surviving `summarizeScan`

## [v0.8.0] - 2026-10-30

### 中文
- 本地 Agent 用量改为持久化保存：每次扫描到的每日用量（按智能体、模型、供应商拆分的四段 token、成本与调用数）写入本机 SQLite 数据库，不再随原始会话文件删除而消失。此前每次扫描只反映磁盘上现存的会话记录，删掉或轮转掉日志后，那部分用量会从今日、本月乃至累计数字里一并消失
- 合并规则为「新扫描优先、消失的智能体保留」：某天某个智能体不再出现在扫描结果里时，保留库里那天的记录，并把它的用量加回当天汇总，避免它从总量里消失却在按智能体明细里仍然存在
- 设置页新增「本地用量历史」区块：显示已存历史的起止日期与天数，可按 30 / 90 / 180 / 365 天前或全部清除，带二次确认，清除后自动重新扫描以同步界面。只清除已保存的历史，仍在磁盘上的会话文件会在下次刷新时重新计入
- 用量卡片的「数据截至」在数据不是当天时改为显示日期（`MM-DD HH:mm`）：扫描失败时会回放库里保存的历史，此前只显示时分，几天前的数据会被读成刚扫描的
- 新增 10 项测试覆盖历史库的合并与清除语义，含「合并结果重新聚合后未分类桶仍为空」的跨模块断言

### English
- Local agent usage is now persisted: each scanned day (four token tiers, cost and call counts split by agent, model and provider) is written to a local SQLite database, so deleting the original session logs no longer erases it. Until now every scan reflected only the transcripts still on disk, and a removed or rotated log took that usage out of the today, month and all-time figures alike
- Merge rule is "fresh scan wins, vanished agents are kept": when a day no longer reports an agent, the stored row for that day is kept and its usage is added back to the day total, so it cannot drop out of the headline while still showing under that agent
- Settings gains a "Local usage history" section: it shows the stored date range and day count, and can purge everything older than 30 / 90 / 180 / 365 days or the whole history behind a confirmation, rescanning afterwards so the views agree. Only stored history is removed — session files still on disk are counted again on the next refresh
- The usage card's as-of label now carries the date (`MM-DD HH:mm`) once the figures are not from today: a failed scan falls back to stored history, and a time-only stamp made days-old data read as freshly scanned
- Add 10 tests for the history store's merge and purge semantics, including a cross-module assertion that re-aggregating the merged day leaves the unclassified bucket empty

## [v0.7.1] - 2026-10-25

### 中文
- 修复灵动岛弹出与收起完全没有动效：此前宿主组件在渲染前就决定是否显示，外壳一帧内直接出现在最终尺寸、关闭时整块消失。现在挂载与收起由组件自己持有（`open` / `onExitComplete`），外壳从 126x37 的胶囊尺寸弹出到内容尺寸，关闭时缩回胶囊并淡出，动画结束才卸载
- 修复桌面覆盖窗（屏幕顶部居中的灵动岛窗口）在点击关闭的瞬间就隐藏、收缩动画被整段截断：现在窗口等收缩结束后才隐藏，并先恢复鼠标穿透
- 收缩期间的外壳不可点击、不进 Tab 顺序（`inert` 加 `pointer-events-none`）：退场中的按钮此前仍可被点到，误触会打断正在进行的收起
- 删除两帧 `requestAnimationFrame` 的临时补丁（`use-island-bloom`），胶囊与正文的进出改由外壳尺寸与内容弹簧共同驱动；`prefers-reduced-motion` 下改为整块淡入淡出，不再从胶囊尺寸瞬间跳变
- 为覆盖窗补超时兜底隐藏：窗口被遮挡时动画帧不再触发、退场回调可能永远不来，而常驻的置顶透明窗会吞掉桌面点击

### English
- Fix the island having no open or close animation at all: the host decided whether to render it before painting, so the shell appeared at its final size in one frame and vanished wholesale on close. Presence now belongs to the component (`open` / `onExitComplete`): the shell springs out of the 126x37 pill to the measured content, collapses back into the pill and fades, and only unmounts once that collapse finishes
- Fix the desktop overlay window (the island centred at the top of the screen) hiding the instant close was clicked, cutting the collapse off: it now hides after the collapse has finished, and restores click-through first
- Make the collapsing shell unclickable and untabbable (`inert` plus `pointer-events-none`): its buttons stayed live during the exit, and a stray click could interrupt the collapse
- Drop the two-frame `requestAnimationFrame` workaround (`use-island-bloom`); the pill and the body now move with the shell size and the content spring, and `prefers-reduced-motion` gets a plain cross-fade instead of a jump from the pill size
- Add a timeout fallback for hiding the overlay window: an occluded window stops receiving animation frames, so the exit callback may never arrive, and a permanently visible always-on-top transparent window would swallow desktop clicks

## [v0.7.0] - 2026-10-20

### 中文
- 修复智能体用量副标题的分项加不到主数字：缓存写入原本只并入合计、没有单独保留，于是提示词被写入缓存过的智能体，副标题里「输入 + 输出 + 缓存」会小于右侧的合计，差额无从解释。现在缓存写入单独成项，仅在非零时显示（这一档很稀疏，常年为 0 时不显示以免每行都拖一个 `0`）
- 为启动缓存补上 `cacheWrite` 归一化：旧缓存没有该字段，补齐为 0 而不是让它参与运算后得到 `NaN`

### English
- Fix the agent usage breakdown not adding up to the headline figure: cache writes were folded into the total but never kept as their own counter, so any agent whose prompts had been cache-written showed input + output + cache smaller than the total beside it with nothing accounting for the gap. Cache writes are now their own part, shown only when non-zero — the tier is sparse and reads 0 on most days, and a permanent zero would just add noise to every row
- Normalize `cacheWrite` when loading the startup cache: older caches lack the field, and 0 is the honest default instead of letting it participate in arithmetic as `NaN`

## [v0.6.9] - 2026-10-20

### 中文
- 本地 Agent 用量新增 Pi Agent（`pi`，pi.dev）：tokscale 的 `pi` 客户端已原生解析 `~/.pi/agent/sessions` 下的会话记录，随扫描管线、标签与图标完整接入，无需主进程另写读取器
- 本地 Agent 用量支持按智能体展开模型明细：点开任意智能体即可看到它实际请求过哪些模型、各自的今日 / 本月 / 累计用量。此前只有按模型合并的视图，同一模型经由不同智能体产生的用量无法区分
- 修复窄屏（375px）下本地 Agent 用量卡片的智能体名被数值列压成单字：数值列固定 220px 宽，而卡片在窄屏只剩约 280px，名字与数字叠在一起；现在窄屏改为名字与数值分两行，桌面宽度保持不变
- 修复启动缓存中残留的未知智能体 id 会让整个窗口白屏：展开行按 id 查标签，缓存若来自另一个版本（降级安装、或某个客户端已移除）拿到 `undefined` 后取下标即抛错，而应用没有错误边界，首帧抛出后永远不会挂载。现在读取缓存时丢弃本版本不认识的客户端行
- 模型明细里 token 为零的记录（credits 计费 / 中断的调用）不再显示成 `0`：这类行只有调用次数没有 token，三个 `0` 会被读成「测出来是零」，现在显示 `—` 表示未记录；同 token 时按调用次数排序，避免最久未用的模型排在最前
- 为扫描聚合补回归测试（7 项）：覆盖今日与本月双写、历史日归属、模型行恒为本智能体用量的子集、排序与零 token 并列顺序

### English
- Local agent usage adds Pi Agent (`pi`, pi.dev): tokscale's `pi` client already parses the transcripts under `~/.pi/agent/sessions`, so it joins the scan pipeline with its label and brand mark and needs no main-process reader
- Local agent usage can now expand any agent into the models it actually called, with today / month / all-time figures per model. Until now only a merged by-model view existed, where the same model id arriving from two different agents was indistinguishable
- Fix the agent names being crushed to a single character on a 375px viewport: the period columns are a fixed 220px while the card is only ~280px wide there, so names and figures drew on top of each other. Narrow screens now put the figures on their own line; the desktop layout is unchanged
- Fix a stale unknown agent id in the startup cache blanking the whole window: the expandable row resolves its label by id, so a cache written by another build (a downgrade, or a client since removed) yields `undefined` and the subscript throws. With no error boundary above the app, the first frame throws and the app never mounts. Cache reads now drop client rows this build does not know
- Token-zero records in the model detail (credits-billed or aborted calls) no longer render as `0`: such rows carry calls but no tokens, and three zeros read as a measured zero. They now show `—` for not recorded, and equal-token rows order by call count so the longest-unused model is not listed first
- Add regression tests for scan aggregation (7 cases): today/month double-write, historical day bucketing, the model-rows-are-a-subset invariant, ordering, and the zero-token tie-break

## [v0.6.8] - 2026-10-18
### 中文
- 修复 opencode 新版数组式 `variants`（`[{id, …}]`）在保存时被整段删除：读取端只认对象式，数组被当成「没有档位」，于是一次保存就把整段变体连同每个变体的请求体补丁一起删掉。现在两种写法都能读，且保存时保持记录原本使用的写法
- 修正上一版新增的「不重写」回归断言：其中两条只断言结果的顺序，重写与不重写产出相同，无法发现门控失效；改为断言对象引用同一性

### English
- Fix opencode's array-shaped `variants` (`[{id, …}]`) being deleted wholesale on save: the read path only understood the map shape, so an array looked like a model with no levels and a single save removed the whole field along with every variant's request-body patch. Both spellings are now read, and a record keeps the one it already used
- Fix the "does not rewrite" regression assertions added in the previous release: two of them only checked the resulting order, which a rewrite and a no-op both produce, so they could not detect a broken gate. They now assert reference identity

## [v0.6.7] - 2026-10-18

### 中文
- 修复在智能体管理里保存 provider 后，模型的推理档位被改写成乱序：opencode 按 `variants` 的键顺序渲染选择列表，而写入时沿用了输入数组的顺序、界面又按勾选顺序构造它，于是每保存一次就把 `none → low → medium → high → max` 打乱成 `low/high/medium/none`；读取端还把乱序原样读回界面，形成自持闭环。现在读取、写入与界面三处统一按强度序排列（kimicode 的 `support_efforts`、mcode 的 `thinking.effortOptions` 同样处理）
- 修复 `off` / `on` 被当作推理强度排序：它们是「关闭思考」与「不分档思考」两个状态而不是档位，此前会排在 `max` 之后，等于把关闭开关摆到最强一端；现在固定排在所有档位之前
- 修复默认推理档位无法清除：取消勾选该档位后界面发出的清空指令在校验层被折叠成「保持原值」，文件里留下一个指向已不存在档位的默认值；现在清空会真正写入

### English
- Fix model reasoning ladders being rewritten into a scrambled order after saving a provider in the agent config: opencode renders its picker from the key order of `variants`, but the write path reused the incoming array order and the editor built that array in click order, so every save turned `none → low → medium → high → max` into `low/high/medium/none`. The read path then fed the scrambled order straight back to the UI, closing the loop. Reading, writing and the editor now all use strength order (kimicode's `support_efforts` and mcode's `thinking.effortOptions` are handled the same way)
- Fix `off` / `on` being ranked as reasoning strengths: they are the "thinking disabled" and "ungraded thinking" states rather than rungs, and used to sort after `max`, which put the off switch at the strongest end of the picker. They now sort before every rung
- Fix the default reasoning level being impossible to clear: after unchecking that level, the clear instruction from the UI was collapsed into "keep the stored value" during validation, leaving the file with a default pointing at a level the model no longer declares. Clearing now actually clears

## [v0.6.6] - 2026-10-10

### 中文
- 趋势页的时间范围改为按真实日历日计算：「最近 N 天」原先取的是「最近 N 条有记录的天」，跨度可能远超 N 天，中断几周后相隔一个月的两天会被画成相邻两列；现在按日历日补齐，没有记录的日子以 0 计入，x 轴间距不再说谎
- 同一页的聚合列改为按真实跨度切分：原先按「每 7 条记录」分桶，实测「全部」档的 31 个「周」跨度从 3 天到 98 天不等，柱高之间无法比较；现在按跨度选列宽（30 天以内逐日、一个季度按周、更长按两周），「全部」档为 28 列 × 14 天
- 修复本地扫描不足两天、页面回退到本地归档或服务商快照时，分模型曲线与筛选后的指标错位：按模型的数据只对应扫描序列，回退时仍按索引套用会把某模型的第一天画在窗口最后一列下面
- 新增「历史累计」区块：全部模型的累计消耗、有消耗的天数与统计区间，以及按模型的累计排名（含占比、输出、调用次数），与上方时间范围无关
- 修复「不含缓存」模式下累计区块的按模型合计反而大于上方总量：扫描结果里每个模型本来就带着输入 token，只是原先没有保存，那一列只能用含缓存的口径；现在两处同源
- 修复「模型输出速度」严重偏低：分母取自扫描的「活跃时长」，而它实际上是会话跨度之和——实测 211 天里有 30 天超过 24 小时，最坏的一天记了 2471 小时却只有 6 次调用，这些天占了分母的 97%；超过一天的时长不是时长，现在这类日子连同与它配对的输出一起不参与计算，其余统计不变（实测该值由 1.06 修正为 34.6 tok/s）
- 趋势图最后一列不足一个完整周期时给出说明，避免柱高偏低被读成用量下滑
- 设置页的「清除趋势快照」更名为「清除账户配额快照」，并在确认时说明本地 Agent 的用量统计与趋势数据不受影响：该按钮清除的一直是各账户从服务商拉取的配额快照，90 天的本地日归档是另一份数据
- 移除已无引用的代码：三个组件（在线状态点、重置倒计时、套餐卡片的旧实现）、若干导出，以及每次扫描都计算却从未被读取的「当日按模型切片」；同时移除从未接线、也没有读取接口的开机自启桥接

### English
- The trends range selector now counts real calendar days: "last N days" used to mean "the last N days that have a record", which could span far more than N days — after a few weeks away, two days a month apart were drawn as adjacent columns. Missing days are now inserted as zeros, so the axis spacing no longer lies
- Aggregation on the same page now follows real spans: buckets were cut every 7 rows, which made the 31 "weeks" of the all-time range anywhere from 3 to 98 days long and their bar heights incomparable. The column width is now chosen from the span (daily up to 30 days, weekly for a quarter, fortnightly beyond), giving 28 columns of 14 days for the full range
- Fix per-model curves and filtered figures misaligning when the local scan covers fewer than two days and the page falls back to the local archive or provider snapshots: the per-model data describes the scan only, and applying it by index put a model's first day under the window's last column
- Add an all-time block: cumulative consumption across every model, the days carrying usage and the covered range, plus a per-model ranking with share, output and call counts — independent of the range above
- Fix the per-model total exceeding the headline in "no cache" mode: each model's input tokens were already in the scan, just never stored, so that column could only use the cache-inclusive figure. Both sides now share one basis
- Fix the output-speed figure reading far too low: its denominator is the scan's "active time", which is a sum of session spans — 30 of 211 days exceeded 24 hours, the worst recording 2471 hours for 6 calls, and those days took 97% of the denominator. Time beyond a day is not a duration, so such days no longer enter the rate, nor does the output paired with them; every other figure is unchanged (the value moves from 1.06 to 34.6 tok/s)
- The last column of the trend chart is now labelled when it covers a partial period, so a shorter bar is not read as a drop in usage
- Rename the settings action "Clear trend snapshots" to "Clear account quota snapshots" and say in the confirmation that local agent usage and trend data are unaffected: the action has always cleared the quota snapshots fetched from each provider, while the 90-day local daily archive is a separate store
- Remove code with no remaining references: three components (the online dot, the reset countdown and the old plan-card implementation), several exports, and a per-day model slice that every scan computed but nothing read; also remove the launch-on-login bridge, which was never wired and had no getter for a toggle to read
## [v0.6.5] - 2026-09-29

### 中文
- 新增三个本地 Agent 用量来源：Trae CN / SOLO CN（读取加密的本地会话库，密钥只在运行中的 IDE 内存里扫描得到，只回传聚合数字）、Qoder（会话 transcript）、CodeBuddy CN IDE（每个会话的逐条消息文件，与 tokscale 的 CLI 路径互不重叠，两边用量都会计入）
- 套餐计划页新增 Trae CN 官方额度卡：显示当前周期的 Credits 已用情况与重置倒计时，凭据不出主进程
- 修复在智能体管理里给 opencode 添加只填了「上下文」的模型后，整个 Provider 的模型全部消失：opencode 要求 `limit` 的 `context` 与 `output` 同时存在，缺一个会让它判定整个 Provider 非法并跳过；现在写入时自动补全缺失的 `output`（用 opencode 自身的默认值），无法补全时则移除该字段而不是留下半截
- 修复 Qoder 用量可能成倍虚高：流式追加的同一轮回复会多次落盘且计数递增，原先按行累加会把中间值也算进去；现在按消息 id 归并、只保留最终值
- 修复 Trae 扫描可能因一行损坏数据而完全读不到：改为只取需要子字段（用户消息正文不再进入进程内存），并过滤掉写入中途产生的坏行，避免一行坏数据让整库读取失败
- 修复 CodeBuddy CN IDE 侧用量在同时使用 CLI 的用户上被整体漏算：两个来源物理上互不重叠，现在无条件合并
- 修复 CodeBuddy 用量在成本分析里被归到错误的供应商：改为按模型名推断厂商（与 tokscale 一致），同一账号不再拆成两个供应商
- 修复 Trae 额度卡的定时器在每轮刷新后残留、组件卸载后仍会写状态

### English
- Three new local agent usage sources: Trae CN / SOLO CN (reads the encrypted local session store — the key is only ever scanned out of the running IDE's memory and only aggregates are returned), Qoder (session transcripts) and the CodeBuddy CN IDE (per-message files, disjoint from tokscale's CLI path so both halves are now counted)
- The plans page gains a Trae CN quota card showing credits consumed in the current period with its reset countdown; the credential never leaves the main process
- Fix every model under a provider disappearing after adding one with only a context window in the agent config: opencode requires both `context` and `output` inside `limit`, and a half-filled pair makes it reject the whole provider. The write path now completes the pair with opencode's own default output budget, or drops the field when it cannot
- Fix Qoder usage inflating: a streamed reply is appended several times with growing counters, so summing every line counted the intermediate values. Records are now merged by message id and only the final report is kept
- Fix a Trae scan losing everything to a single corrupt row: the query now selects only the sub-fields it needs (the user's message body no longer enters process memory) and filters out rows torn mid-write, which would otherwise abort the whole read
- Fix CodeBuddy CN IDE usage being dropped entirely for users who also run the CLI: the two stores cannot overlap, so the IDE half is now merged unconditionally
- Fix CodeBuddy usage being attributed to the wrong provider in the cost breakdown: the vendor is now inferred from the model name like tokscale does, so one account no longer splits into two providers
- Fix the Trae quota card leaving a timer behind on every refresh and writing state after unmount

## [v0.6.4] - 2026-09-23

### 中文
- 修复 Antigravity 额度卡每次都提示「登录凭据已失效或被拒绝」：刷新令牌要用的 OAuth 客户端原先取自语言服务器的二进制，而它导出的两个客户端 id 里，被选中的那个并不属于唯一的 secret，Google 对这对组合一律回 `invalid_client`；存档里的 access token 早已过期，于是每次取额度都必然走刷新分支、又必然被拒，看起来就像登录反复失效。现在按 IDE 自身 bundle（`app/out/main.js`）里声明的顺序成对读取，实测刷新成功并正常返回 Gemini 与 Claude/GPT 两组额度
- Antigravity 的客户端查找也更快了：优先读 IDE bundle 里的成对声明（两次小文件读取），仅在都未被接受时才去扫 135 MB 的语言服务器二进制；服务端明确回 `invalid_grant`（令牌真的失效）时立即停止尝试，不再把每个候选都试一遍；被缓存的客户端日后被拒时重新读取，IDE 升级换了客户端也会自愈

### English
- Fix the Antigravity quota card always asking the user to log in again: the OAuth client used to refresh the token was read from the language server binary, whose two client ids are not both owned by its single secret — the pair that got picked made Google answer `invalid_client` every time. The stored access token was long past its expiry, so every quota read took the refresh branch and every refresh was rejected, which read as a login that kept dying. The client is now read as declared pairs from the IDE's own bundle (`app/out/main.js`), and a live refresh returns both the Gemini and Claude/GPT pools
- That lookup is also cheaper and self-healing: the bundle's declared pairs are tried first (two small file reads) and the 135 MB language server binary is only scanned when none is accepted; an `invalid_grant` from Google (a genuinely dead token) stops the search instead of trying every candidate, and a cached client that is later rejected is re-resolved so an IDE update replaces the pair on its own

## [v0.6.3] - 2026-09-23

### 中文
- 概览页的服务商分布改为按用量排序：原来按成本排序，而价格未收录的服务商成本同为 0 而并列，图例看起来像随机排列（环形图的弧长本来就是按 token 画的）
- 套餐计划页的官方订阅额度跟上自动刷新：六张额度卡原先只在挂载时取一次，自动刷新期间进度条一直是旧的，必须离开页面再回来才更新；现在跟随刷新周期
- 修复微信 iLink 机器人重启后发送必失败：会话就绪判定改为依赖 getupdates 轮询（原用 getconfig 探活，而它对着未就绪的会话也会正常应答），recover 也把「被服务端 hold 住」判为成功而非失败；同时移除只会误报的「验证连接」按钮
- 主题切换改为带模糊的擦除过渡：改用 beui 的 theme-toggle（View Transition API），新主题从右上角以圆形展开并带 8px 模糊渐入，不再是一帧硬切；减少动效模式与不支持该 API 的环境自动退回瞬时切换
- 本地扫描不再因模型或供应商名含中文等非 ASCII 字符而丢失整个客户端：tokscale 的字节切片会 panic（exit 101、stdout 为空），客户端因此从面板消失；现在扫描前把 id 百分号编码、结果回传前解码，界面仍显示原始中文且不丢 token
- 本地 Agent 用量新增 MiniMax Code：tokscale 不读取它的会话存储，改由主进程直接解析；并计入 v2 会话存储建立之前的旧用量（那时记在 sqlite），两代数据按世代时间窗隔离、sqlite 内的重复行折叠，避免重复计数
- 本地 Agent 用量新增 Antigravity：tokscale 只认终端版的数据目录，IDE 版存在 `~/.gemini/antigravity-ide`，此前读数一直为 0；现在直接读它的会话库，每行都用存盘量自检、跨库按响应 id 去重，价格未收录的内部代号也按别名定价
- 套餐计划页新增 Antigravity 官方额度卡：显示 Gemini 与 Claude/GPT 两组的周 / 5 小时剩余额度与重置倒计时。数值是「剩余」而非「已用」，因此进度条按剩余方向配色（充足为绿、低于 30% 转黄、归零转红）

### English
- Provider distribution on the overview is ordered by usage: it was ordered by cost, and providers missing from the pricing catalogue all tied at zero, so the legend read as a shuffled list (the ring's arc length is token-based to begin with)
- The plans page's official subscription quotas now follow auto refresh: all six cards fetched on mount only, so their bars stayed stale while the cycle ran and needed a page change to update
- Fix WeChat iLink sends failing after every restart: session readiness now follows the getupdates poll instead of a getconfig ping (which answers happily against a session the platform has not prepared), and recovery counts a server-held poll as success rather than failure; the "verify connection" button, which could only report the wrong signal, is gone
- Theme switching is now a blurred wipe: beui's theme-toggle (View Transition API) opens the incoming theme as a circle from the top-right that resolves out of an 8px blur instead of cutting over in a single frame, with reduced motion and older engines falling back to an instant switch
- The local scan no longer loses an entire client when a model or provider id contains non-ASCII text: tokscale panics on its byte slice (exit 101, empty stdout) and the client disappeared from the panel; ids are now percent-encoded before the scan and decoded again for display, keeping the original text and every token
- Local agent usage counts MiniMax Code, whose session store tokscale never reads, by parsing it in the main process; usage recorded before the v2 session store existed (kept in sqlite back then) is included too, with the two generations separated by era and duplicate rows collapsed so nothing is counted twice
- Local agent usage counts Antigravity: tokscale only knows the terminal agent's data directory, so an IDE install under `~/.gemini/antigravity-ide` always read zero. Its conversation stores are now read directly, each row verified against the stored output total, generations deduplicated by response id across stores, and internal codenames priced through an alias map
- The plans page gains an Antigravity quota card: the weekly and five-hour allowance remaining for the Gemini and Claude/GPT pools, with reset countdowns. The values are REMAINING rather than used, so the bars are coloured by how much is left (green while comfortable, amber under 30%, red at zero)

## [v0.6.2] - 2026-09-21

### 中文
- 趋势分析页的模型配色改为一张统一的槽位表，并按「这张图实际画了哪些模型」优先分配：此前三处列表各自按自己的顺序取色，同一个模型在筛选标签、曲线图例与对比列表里颜色各不相同，切换「Token / 调用次数」还会让整排柱子重新上色；现在同一张图上的曲线颜色两两不同
- 图表的悬停读数可以用键盘取了：Tab 聚焦图表后用左右方向键逐点查看、Home / End 跳到首尾、Esc 清除，当前数值通过辅助朗读播报，并带上度量单位与完整模型名
- 修复趋势分析页多出一条外层滚动条：辅助朗读区域原本放在图表框架之外，绝对定位让它逃出了主内容区的裁剪，把页面撑高约 294px
- 修复深色模式下滚动条仍是浅色：改为按主题声明 `color-scheme`，滚动条等原生部件跟随主题
- 三处图表细节：气泡不再为没有颜色的行画一个看不见的色块；全零的日期不再只画一条没有气泡可解释的十字线；刻度计算遇到非有限值时回退到可用坐标轴，而不是给出一条空轴
- 清理没有读取方的字段与函数，其中「每客户端活跃时间」在每次扫描时都会计算并写进启动缓存，却从来没有人读它

### English
- Model colours on the trends page now come from one slot table, assigned by the models a chart actually draws: the three lists used to take their colour from their own order, so one model appeared in three colours across the filter chips, the legend and the comparison rows, and switching between tokens and calls recoloured every bar. Curves on a single chart are now always distinct
- The charts' hover readouts are reachable by keyboard: tab to a chart, step through the points with the arrow keys, jump to either end with Home and End, clear with Escape, and the value is announced with its measure and the full model name
- Fix an extra outer scrollbar on the trends page: the announcement region sat outside the chart frame, where its absolute positioning escaped the main area's clipping and stretched the page by about 294px
- Fix the scrollbar staying light in the dark theme: `color-scheme` is now declared per theme, so native chrome follows it
- Three chart details: the bubble no longer draws an invisible swatch on rows that carry no colour, an all-zero day no longer shows a crosshair with no bubble to explain it, and the tick calculation falls back to a usable axis for a non-finite maximum instead of returning an empty one
- Removed fields and functions that nothing read, including a per-client active-time map that every scan computed and wrote to the startup cache with no reader

## [v0.6.1] - 2026-09-21

### 中文
- 智能体配置新增 OpenCode：同时识别两代配置写法（v1 的 `provider` / `npm` / `options` 与 v2 的 `providers` / `package` / `settings`），并把模型的 `variants` 键当作推理档位；本机 v2.0.10 实测仍读 v1 布局，因此按文件已有形态读写而不做迁移
- 已保存模型的 ID 现在可以修改：ID 就是配置里的键，改动按「移动记录」处理 —— 旧键删除、字段原样带到新键、指向它的默认模型指针一并跟随；kimicode 的上游模型名只在恰好等于旧 ID 时跟随，本来就指向别处的保持不动
- 补齐三个 Agent 的凭据形态：除明文密钥外，还识别 `{env:NAME}` 引用与 provider 级 `env: [...]` 候选列表，按顺序取第一个已设置的变量；一个都没设置时明确报出变量名，不再笼统地回一句「没有可用的凭据」
- 新增 Kimi Code 订阅额度卡（套餐计划页）：显示 5 小时 / 每周 / 每月窗口的已用百分比与重置倒计时，凭据不出主进程（PR #2，感谢 @billowliu2）
- Kimi 适配器把两套计费面分开：Moonshot 平台密钥只能查余额、Kimi Code 令牌只能查订阅额度，任一面被拒时给出该面的可操作提示，而不是一律报「密钥无效」（PR #2，感谢 @billowliu2）
- 趋势分析页的图表重做：抽出共享的刻度、标签抽稀、单调样条、柱形几何与图例提示层，曲线改用单调三次插值因此不再低于零点，堆叠柱改用同一色相的三级，模型对比改为排行列表（PR #3，感谢 @billowliu2）

### English
- The agent configuration section gains OpenCode: it reads both config generations (v1 `provider` / `npm` / `options` and v2 `providers` / `package` / `settings`) and treats a model's `variants` keys as its reasoning ladder; the installed v2.0.10 still reads the v1 layout, so the file is written back in whichever shape it already uses rather than migrated
- A saved model's ID can now be changed: the ID is the record's key, so the edit moves it — the old key is removed, every untouched field lands under the new one, and default-model pointers follow it; kimicode's upstream model name follows only when it was exactly the old ID, and stays put otherwise
- All three agents' credential forms are understood: besides a literal key, an `{env:NAME}` reference and a provider-level `env: [...]` candidate list are resolved in order, and an unset variable is now named instead of reported as a generic missing credential
- New Kimi Code subscription quota card on the plans page: the 5-hour / weekly / monthly windows as used percentages with reset countdowns, and the credential never leaves the main process (PR #2, thanks to @billowliu2)
- The Kimi adapter separates the two billing surfaces: a Moonshot platform key only ever yields the balance and a Kimi Code token only the subscription quota, so a rejection on one is reported in that surface's own terms instead of a blanket "invalid key" (PR #2, thanks to @billowliu2)
- The trends page's charts are rebuilt around shared primitives (ticks, label thinning, monotone spline, bar geometry, legend and tooltip); the curves use monotone cubic interpolation and no longer dip below zero, stacked bars step through one hue, and the model comparison becomes a ranked list (PR #3, thanks to @billowliu2)

## [v0.6.0] - 2026-09-21

### 中文
- 智能体管理页新增「Agent 配置」：直接读取并编辑 Kimi Code（`~/.kimi-code/config.toml`）与 MiniMax Code（`~/.minimax/config.yaml`）的 Provider、Base URL、密钥与模型列表，不必再手改配置文件
- 每个模型可单独发起一次最小请求做连通性测试，结果用图标加短标识直接显示（401/403 是密钥、404 是路径、400/422 是请求被拒、超时是网络），不需要悬停面板
- 可从服务商拉取模型列表并批量加入，已存在的模型自动过滤；拉取与测试都会在候选路径与两种鉴权风格之间依次回退，因此声明为 Anthropic 协议、实际却用 Bearer 鉴权的网关也能查通
- 每次写入前自动备份到同目录，写入时比对文件是否被外部改动（不一致就拒绝而不是覆盖），并以临时文件原子替换；删除 Provider 时一并清理指向它的默认模型设置
- 新增 `smol-toml` 与 `yaml` 两个依赖用于解析两种配置格式，写入会保留未改动的内容（TOML 可逐行不变，YAML 需开启单引号选项才能达到同样效果）

### English
- The agents page gains an "Agent configuration" section: read and edit the providers, base URLs, credentials and model lists of Kimi Code (`~/.kimi-code/config.toml`) and MiniMax Code (`~/.minimax/config.yaml`) without hand-editing either file
- Each model can be probed with one minimal live request, and the result appears as a glyph plus a short label (401/403 is the key, 404 the path, 400/422 a rejected body, timeout the network) with no hover panel to open
- A provider's model list can be fetched and added in bulk, with existing models filtered out; both fetching and probing fall back across candidate paths and both credential styles, so a gateway that declares the Anthropic protocol yet authenticates with a bearer token still answers
- Every write is backed up beside the file first, refused when the file changed underneath rather than overwritten, and applied as a temporary file plus an atomic replace; removing a provider also clears the default-model pointers into it
- Adds `smol-toml` and `yaml` for the two config formats; writing preserves what it did not change (TOML line-for-line, YAML once the single-quote option is enabled)

## [v0.5.10] - 2026-09-18

### 中文
- 概览页服务商分布改为按用量排序：原按成本排序，而价格未收录的服务商成本同为 0 而并列，图例看起来像随机排列（环形图的弧长本来就是按 token 画的）
- 修复微信 iLink 机器人重启后发送必失败：会话就绪判定改为依赖 getupdates 轮询（原用 getconfig 探活，而它对着未就绪的会话也会正常应答），recover 也把"被服务端 hold 住"判为成功而非失败；同时移除只会误报的「验证连接」按钮
- 本地扫描不再因模型/供应商名含中文等非 ASCII 字符而丢失整个客户端：tokscale 的字节切片会 panic（exit 101、stdout 为空），现于扫描前把 id 百分号编码、结果回传前解码，界面仍显示原始中文且不丢 token
- 本地 Agent 用量新增 MiniMax Code：tokscale 不读取它的会话存储，现由主进程直接解析 `~/.minimax/v2/sessions` 并计入今日/本月/累计
- MiniMax Code 计入迁移前的历史用量：旧版把用量记在 sqlite，而 v2 会话存储是 2026-08-13 由迁移建立的、此前数据没有会话文件；两代数据按世代时间窗隔离、sqlite 内的重复行按会话+轮次折叠，避免重复计数
- 非 ASCII 兼容层的单文件大小上限由 32MB 提升到 192MB（真实转录最大 42MB，原上限恰好跳过最大的文件）

### English
- Provider distribution on the overview is now ordered by usage: it was ordered by cost, and providers missing from the pricing catalogue all tied at zero, so the legend read as a shuffled list (the ring's arc length is token-based to begin with)
- Fix WeChat iLink sends failing after every restart: session readiness now follows the getupdates poll instead of a getconfig ping (which answers happily against a session the platform has not prepared), and recovery counts a server-held poll as success rather than failure; the "verify connection" button, which could only report the wrong signal, is gone
- The local scan no longer loses an entire client when a model or provider id contains non-ASCII text: tokscale panics on its byte slice (exit 101, empty stdout), so ids are percent-encoded before the scan and decoded again for display — the UI keeps the original text and no token is lost
- Local agent usage now counts MiniMax Code, whose session store tokscale does not read, by parsing `~/.minimax/v2/sessions` directly in the main process
- MiniMax Code usage recorded before the v2 session store existed is included: older builds kept it in sqlite, and the session store was created by a migration on 2026-08-13, so nothing earlier has session files. The two generations are separated by era and duplicate rows inside sqlite are collapsed, so no usage is counted twice
- The non-ASCII compatibility layer's per-file size cap rises from 32 MB to 192 MB (the largest real transcript is 42 MB, which the old cap skipped)

## [v0.5.9] - 2026-09-14

### 中文
- 修复 MiniMax 套餐到期时间不显示：套餐接口实际把订阅块放在顶层返回，适配器却一直在 `data` 包裹层下查找，永远读空且静默失败；现两种结构都兼容，并优先使用更可靠的数字时间戳字段。v0.5.8 日志中超前的那句在此真正兑现

### English
- Fix MiniMax plan expiry never showing: the plan API returns the subscription block at the top level, but the adapter kept looking under a `data` envelope that does not exist — always empty, always silent; both shapes are accepted now, preferring the more reliable numeric timestamp field. This finally delivers what the v0.5.8 notes prematurely promised

## [v0.5.8] - 2026-09-14

### 中文
- Command Code GOAT 套餐卡片新增「套餐到期」行（绝对日期 + 剩余天数，临期变色）：补调了一直只写在注释里的第三个接口 `/alpha/billing/subscriptions`，取当前计费周期的结束时间；仅有效订阅显示，接口无权限或订阅非有效时静默隐藏，不影响卡片其余内容
- 顺带点亮 MiniMax 套餐的到期时间：它的过期接口与格式化函数早就写好，但一直没有渲染链路，本次一并接上

### English
- Command Code GOAT plan cards gain a "Plan expires" line (absolute date + days left, urgency-toned): the adapter now calls the third endpoint it always named but never queried, `/alpha/billing/subscriptions`, reading the current billing period's end; shown for active subscriptions only, silently hidden without billing-scope access or on inactive subscriptions, never affecting the rest of the card
- MiniMax plan expiry lights up as a side effect: its expiry fetch and formatter existed but had no render path until now

## [v0.5.7] - 2026-09-14

### 中文
- 概览页账户余额卡片的多服务商悬停明细改为锚定在金额正下方的气泡（原 Popover 落在卡片下方、离金额太远），并补充每家的充值/赠送拆分、累计花费与请求数；动效使用 beui 官方 Tooltip，与全站一致
- 套餐计划卡片同时显示余额与额度窗口（此前只显示额度窗口）
- 修复品牌图标悬停弹出系统原生提示框（无法自定义的黑框）：@lobehub/icons 在每个图标内嵌了 SVG `<title>`，Chromium 会把它渲染成原生提示；现已在全部品牌图标（余额卡片、明细气泡内小图标、本地 Agent 用量行、四张订阅额度卡）中剥离该元素，可访问名称继续由外层 aria-label / aria-hidden 承担
- 修复金额明细气泡在浅色主题下与页面底色同为浅灰而糊在一起：改用卡片底色，与 Popover、Drawer 等浮层的选色一致

### English
- The overview balance card's multi-provider hover panel is now a tooltip anchored right under the figure (the old popover opened below the card, far from the number) and lists each provider's top-up/grant split plus lifetime cost and request count; it uses beui's own Tooltip so the motion matches the rest of the app
- Plan cards show the balance alongside the quota windows (previously windows only)
- Fix brand marks popping the OS-styled native tooltip on hover: @lobehub/icons embeds an SVG `<title>` in every mark, which Chromium paints as an unstyleable black box; the element is now stripped from every brand mark (balance card, the breakdown panel's mini logos, local agent usage rows, the four subscription quota cards) while the wrappers keep carrying the accessible name (aria-label / aria-hidden)
- Fix the balance breakdown panel blending into the page in the light theme (both were light grey): it now uses the card surface, the same choice as the other floating layers (Popover, Drawer)

## [v0.5.6] - 2026-09-14

### 中文
- 新增两个服务商：Command Code GOAT（API key 认证：额度余额 + 5h/周窗口 + 累计花费/请求数）、Ollama Cloud（API key 认证：5h/周窗口，重置时间按官方固定周期本地推算）
- 硅基流动新增国际站区域（api.siliconflow.com），并修正国际站域名标签（原误写为 siliconflow.ai，实为跳转域名）
- 添加服务商下拉菜单、服务商管理页与账户管理页统一按名称字母排序（原为注册顺序，新服务商总是排在末尾）
- 修复概览页账户余额卡片高度与其他 KPI 卡片不齐（多服务商悬停明细卡片的包装层未撑满高度）

### English
- Add two providers: Command Code GOAT (API-key auth: credit balance + 5h/weekly windows + lifetime cost/requests) and Ollama Cloud (API-key auth: 5h/weekly windows, reset times derived locally from the documented fixed schedule)
- SiliconFlow gains an international region (api.siliconflow.com); its region label is corrected (was siliconflow.ai, a redirect domain)
- The add-provider menu, providers page and accounts page now sort alphabetically by name (was registry order, which pushed new providers to the bottom)
- Fix the overview balance card rendering shorter than its sibling KPI cards (the multi-provider hover card's wrapper did not stretch to full height)

## [v0.5.5] - 2026-09-11

### 中文
- 本地 Agent 用量纳入 WorkBuddy AI 国际版：其转录存于 `~/.workbuddy-ai`，此前完全不参与扫描；现在每次扫描前自动将国际版转录硬链接进被扫描的 `~/.workbuddy`（同 inode：追加写入即时可见、零拷贝），与国内版合并为同一条 WorkBuddy 统计；已存在的真实会话文件绝不触碰，源文件删除时自动清理别名

### English
- Local agent usage now includes the international WorkBuddy AI app: its transcripts live under `~/.workbuddy-ai`, which the scanner never visited; before every scan they are hard-linked into the scanned `~/.workbuddy` (same inode: appends are visible immediately, nothing copied) and merge into the same WorkBuddy totals as the domestic app. Pre-existing real session files are never touched and aliases are pruned when their sources are removed

## [v0.5.4] - 2026-09-10

### 中文
- 修复火山引擎套餐查询始终报「网络请求失败」：异步签名类适配器（火山 Ark）不再被预检逻辑拦截，真实签名请求得以发出；请求域名对齐官方文档（ark.cn-beijing.volcengineapi.com），并适配 GetAFPUsage 文档契约（字符串化数值、毫秒重置时间戳）
- 「获取 Key」「文档」等外链改用系统默认浏览器打开，不再弹出应用内窗口

### English
- Fix Volcengine plan queries always failing with a network error: async-signing adapters (Volcengine Ark) are no longer blocked by the preflight path, so the real signed request goes out; the endpoint now matches the official docs (ark.cn-beijing.volcengineapi.com) and the GetAFPUsage contract (string-ified numbers, millisecond reset timestamps)
- External links such as "Get Key" and "Docs" now open in the system browser instead of an in-app window

## [v0.5.3] - 2026-09-10

### 中文
- 修复 DSH 用量冻结：DSH 新版把会话转录改名为 `session.v3.jsonl.zstd`，而 tokscale 按规范文件名发现会话——改名后的会话全部不可见，用量停在改名当天。现在每次扫描前自动为 v3 转录建立规范名硬链接（同 inode：追加写入即刻可见、零拷贝）；已存在的规范名文件（如迁移前原件）绝不触碰，避免重复计数

### English
- Fix frozen DSH usage: DSH moved its transcripts to `session.v3.jsonl.zstd`, which tokscale's filename-based scanner never matches — every post-rename session was invisible. Scans now alias each v3 transcript to the canonical name with a hard link (same inode: appends are visible immediately, nothing copied); pre-existing canonical files (e.g. pre-migration originals) are never touched, so nothing is double-counted

## [v0.5.2] - 2026-09-10

### 中文
- 修复手动刷新时活跃告警重复弹提醒：进行中或失败的查询不再被当作「条件解除」，仅在拿到成功结果后才更新告警状态；条件真实复发仍会正常提醒一次
- 铃铛角标、铃铛预览与告警中心「未读」筛选不再计入已恢复的历史告警（历史仍只在告警中心置灰展示）
- 本地 Agent 用量接入统一刷新：自动刷新、全部刷新与卡片按钮均会驱动扫描（主进程 5 分钟缓存 + 节流，真实扫描最快约每 5 分 30 秒一次），「手动」档不再后台扫描；「数据截至」改为真实扫描时间，缓存命中不再虚标
- 修复微信 iLink 推送重启后 `prepare failed`（ret -2）：对齐 ZCode 会话模型——应用运行期间主进程常驻 `getupdates` 长轮询保活；冷启动推送前先 `getconfig` 预热；收到 ret -2 自动完整拉一轮 `getupdates` 后重试一次；`get_updates_buf` 游标落盘，断开/退出时停循环

### English
- Fix duplicate alert popups on manual refresh: in-flight or failed queries no longer count as "condition cleared" — alert state changes only on a successful result, and genuinely re-firing conditions still notify once
- The bell badge, bell preview and the alerts-center "unread" filter no longer count resolved history (history stays as dimmed rows in the alerts center only)
- Local agent usage joins the unified refresh: auto-refresh, refresh-all and the card button all drive the scan (main-process 5-min cache + throttle — a real scan at most every ~5m30s), and "Manual" no longer scans in the background; the as-of label now shows the real scan time instead of being re-stamped on cache hits
- Fix WeChat iLink `prepare failed` (ret -2) after restarts: mirror ZCode's session model — a main-process `getupdates` long-poll keep-alive while the app runs; `getconfig` warm-up before the first cold-start send; one full `getupdates` recover + retry on ret -2; persist the `get_updates_buf` cursor; stop the loop on disconnect/quit

## [v0.5.1] - 2026-09-10

### 中文
- 本地 Agent 用量新增小米 MiMo：经 tokscale `micode` 客户端直读会话（模型 `mimo-x-pro-preview`、渠道 Xiaomi MiMo），随扫描管线、标签与图标完整接入

### English
- Local agent usage adds Xiaomi MiMo: sessions read via the tokscale `micode` client (model `mimo-x-pro-preview`, Xiaomi MiMo attribution), wired through the scan pipeline with label and icon

## [v0.5.0] - 2026-09-10

### 中文
- 用量统计新增 Token 活动热力：近 12 个月日历墙，支持每日 / 每周（整墙显示周总量）/ 累计三档，悬停显示精确值
- 趋势折线改顺滑曲线，悬停气泡增加垂直翻转（峰顶不再顶出卡片），数据刷新不清残留气泡
- 统一总量口径：趋势与热力改用 breakdown 加总，与概览总额头一致

### English
- Usage stats gain a Token activity heatmap: trailing-12-month calendar wall with daily / weekly (whole-wall week totals) / cumulative modes and exact-value hovers
- Smoothed trend curves, vertical tooltip flipping at peaks, no stale bubbles across refreshes
- Unified total definitions: trends and heatmap use the breakdown sum like the overview headline

## [v0.4.6] - 2026-09-09

### 中文
- 微信成功判定收紧：无 message_id 的 HTTP 200 视为静默失败（`weixin-noack`），不再误报发送成功
- 失败退避：自动推送失败后该通道休息 30 分钟再试，避免把平台限流越拖越长；手动测试不受影响
- ret -2 显示专项指引（给机器人发消息＋暂停发送），不再只提示重新扫码

### English
- Stricter WeChat ack: HTTP 200 without message_id counts as a silent failure (`weixin-noack`), no more false "sent" reports
- Failure backoff: a failed channel rests 30 minutes before auto-push retries, so platform throttles can decay; manual tests unaffected
- Dedicated ret -2 guidance (message the bot + pause sending) instead of only suggesting re-login

## [v0.4.5] - 2026-09-08

### 中文
- 已解决的告警标记「已恢复」：条件消失后不再参与推送、「待处理」与灵动岛，已读逻辑不变；同条件再次触发视为新事件正常提醒

### English
- Resolved alerts are tagged and excluded from push, attention list and island popups; re-firing conditions alert as new events normally

## [v0.4.4] - 2026-09-08

### 中文
- 修复持续性告警（低余额、长期高用量）从不自动推送：调用方透传全部未读告警，每通道 4 小时冷却到期后自动重推（此前仅全新 id 推送，冷却逻辑实际从未生效）

### English
- Fix persistent alerts (low balance, long high usage) never auto-pushing: callers pass all unread alerts and each channel re-pushes after its 4h cooldown (previously only brand-new ids pushed, leaving the cooldown dead code)

## [v0.4.3] - 2026-09-08

### 中文
- 概览「待处理」卡片（原「需要注意」）重排：未读告警在前、异常账号在后，按账号去重，上限 6 条；健康账号不再在概览重复
- 余额 KPI 品牌 chips 按「服务商 × 币种」聚合、余额多者在前（≤2 个 logo 直显，更多悬停看完整明细）——本轮梳理确认无需改动

### English
- Overview "Action center" card (formerly "Needs attention") reordered: unread alerts first, error accounts after, deduped per account, capped at 6; healthy accounts no longer repeat on the dashboard
- Balance KPI brand chips aggregate by provider × currency, richest first (≤2 logos shown inline, more via the hover breakdown) — reviewed this round, no change needed

## [v0.4.2] - 2026-09-08

### 中文
- webhook 发送传输层失败自动重试一次，超时 10s→15s（iLink 端点偶发黑洞请求，下一次立即应答）；平台业务码失败不重试避免重复发送
- 告警行与概览「需要注意」行移除悬停高亮（点击仅标记已读，不该有可点的视觉暗示）；微信区块新增「验证连接」按钮，区分令牌失效与载荷被拒
- 修复告警规则卡吸底：有告警列表时规则卡不再贴上去，空/非空两种状态均保持 48px 底边距
- 已解决（条件消失）的告警保留 48 小时历史后自动清除，不再瞬间消失
- 概览页改版：KPI + 用量趋势 + 本地 Agent 用量 +「需要注意」列表 + 服务商分布；账户全量表格与套餐卡片回归各自专页
- 告警阈值可配置（窗口重置提前分钟 / 用量百分比 / 四币种余额下限），与套餐 attention 徽标联动
- 全仓原生 confirm / tooltip 替换为主题组件；账号抽屉测试按钮与保存对齐
- 成本分析按模型全量展示并标「未定价」；趋势图悬停明细与末日期修复
- 设置关于页新增 GitHub 仓库入口；更新可用时顶栏齿轮全局提示，Toast 支持稍后/立即安装

### English
- One automatic retry on transport-level webhook failures; timeout 10s→15s (the iLink endpoint occasionally black-holes a request while the next answers instantly); platform business-code rejections return immediately to avoid duplicate sends
- Drop hover highlight on alert rows and overview attention rows (clicking only marks read); WeChat block gains a "Verify connection" button separating token death from payload rejection
- Fix the rules-card pinning: with a populated alert list the card no longer floats up; 48px bottom gap holds in both empty and non-empty states
- Resolved alerts stay visible for 48 hours before auto-clearing instead of vanishing instantly
- Overview revamp: KPIs + trend + local agent usage + a "Needs attention" list + provider distribution; the full account table and plan cards return to their own pages
- Editable alert thresholds (reset lead minutes / usage percent / four-currency floors), synced with plan attention badges
- Native confirm/tooltip replaced with themed components app-wide; account-drawer test button aligned with save
- Cost analysis lists every model with an "Unpriced" tag; trend tooltip detail and last-date clipping fixed
- Settings About gains a repo shortcut; available updates badge the top-bar gear globally, with a later-or-install toast

## [v0.4.1] - 2026-09-08

### 中文
- 修复告警 IM 自动推送链路：集成管理推送卡新增健康状态行（草稿未保存、总开关、可用通道数、未读数、上次结果），测试与自动推送共用同一记录
- 余额单位兼容：小写与符号写法（¥ / $ 等）同样命中低余额阈值

### English
- Fix alert IM auto-push chain: push card gains a health status line (unsaved drafts, master switch, usable channels, unread count, last outcome); tests and auto pushes share one log
- Balance-unit tolerance: lowercase and symbol forms (¥ / $ etc.) hit the low-balance floor too

## [v0.4.0] - 2026-09-08

### 中文
- 微信推送排障：HTTP 200 业务失败不再吞掉平台错误详情（主进程同时落日志），成功判定兼容字符串型 code 与 data / result 包裹层
- 告警推送可观测：集成管理新增最近推送记录（支持折叠与清理），启动时存量未读告警补推一次（仍受 4 小时冷却约束）
- 成本分析记全账：无官方定价的中转模型照常列出用量并标「未定价」，按模型区改回按金额排序且全量展示
- 趋势图体验：悬停标签锚定数据点、当日 Top5 模型明细、末日期不再被裁剪
- 扫描韧性：逐客户端失败自动重试一次，跳过原因悬停可见（多为扫描时会话正被写入）
- 主题确认框替换全部原生 confirm；全仓原生 tooltip 换主题样式；账号抽屉测试按钮与保存对齐
- 告警阈值可在告警中心调整（重置提前分钟、用量百分比、四币种余额下限），套餐 attention 徽标联动
- 概览页瘦身：账户全量表格与套餐卡片移出，改为「需要注意」列表（异常账号直达编辑，未读告警直达告警中心）
- 设置关于页新增 GitHub 仓库入口；有可用更新时顶栏设置图标全局提示，下载完成后右下角 Toast 可选稍后或立即安装
- 告警中心规则卡吸底，空态居中

### English
- WeChat push diagnostics: HTTP 200 business failures no longer swallow the platform error detail (also logged in main), success checks accept string codes and data / result envelopes
- Observable alert pushes: integrations page gains a recent-push log (collapsible, clearable); pre-existing unread alerts get one backfill push at startup (still under the 4-hour cooldown)
- Complete cost ledger: models without catalog pricing (mostly relays) list usage with an "Unpriced" tag; the per-model section sorts by cost again with no cutoff
- Trend chart polish: hover tooltip anchors to the data point, per-day top-5 model breakdown, last date label no longer clipped
- Scan resilience: per-client scans retry once on failure; skip reasons visible on hover (usually a session file being written mid-scan)
- Themed confirm dialog replaces every native confirm; app-wide native tooltips replaced with themed ones; account-drawer test button aligned with save
- Alert thresholds editable in the alerts center (reset lead minutes, usage percent, four-currency balance floors); plan attention badges follow
- Slimmer overview: full account table and plan cards moved out, replaced by a "Needs attention" list (error accounts jump to the editor, unread alerts to the center)
- Settings About gains a GitHub repository shortcut; available updates badge the top-bar gear globally, with a bottom-right toast for later-or-install once downloaded
- Alerts-center rules card pins to the bottom with a centered empty state

## [v0.3.0] - 2026-09-05

### 中文
- 告警推送集成管理上线：支持企业微信群机器人、微信 iLink 机器人（应用内扫码登录，走微信官方接口）、飞书 / Lark 与 Telegram 四个通道；Webhook 地址与令牌像 API Key 一样加密存储，同一告警每通道 4 小时内只推一次，通道间独立失败互不影响
- 灵动岛告警提醒：应用内顶部弹出 iOS 风格灵动岛（快弹慢收、从胶囊绽放、多告警合并显示「还有 N 条」）；桌面端新增「桌面灵动岛」开关，开启后新告警直接弹出在屏幕顶部正中（所有应用之上），点击直达告警中心
- 本地 Agent 用量新增 ZCode：直读 `~/.zcode/cli/db/db.sqlite`（与 ZCode 内置用量统计同源），随扫描管线、命名与图标完整接入
- 告警引擎修复：额度窗口重置时间已过的高用量告警自动失效，不再连续多日悬挂（如失效订阅持续上报的 100% 旧值）
- tokscale 扫描加固：所有扫描统一禁用 spinner（消除 stderr 乱码与中文渠道名下的间歇性崩溃），错误信息优先显示 panic 行便于定位
- 移除团队管理占位页；修复纯浏览器构建（dev:web / build:web）缺少版本常量导致的白屏

### English
- Alert-push integrations: four channels — WeCom group robot, WeChat iLink bot (in-app QR login over WeChat's official API), Feishu / Lark and Telegram; webhook URLs and tokens are encrypted at rest like API keys, the same alert is pushed at most once every 4 hours per channel, and channels fail independently
- Dynamic-island alert surface: an iOS-style island pops inside the app (fast bouncy expand, damped collapse, bloom-from-pill entrance, merged "+N" counts); a "Desktop island" toggle makes new alerts pop centered at the top of the screen above every app, clicking through to the alerts page
- Local agent usage adds ZCode: reads `~/.zcode/cli/db/db.sqlite` directly (the same source as ZCode's built-in stats), wired through the scan pipeline, labels and icon
- Alert engine fix: high-usage alerts whose window reset time already passed go stale instead of lingering for days (e.g. a dead subscription still reporting an old 100%)
- tokscale hardening: every scan disables the spinner (removes stderr garbling and intermittent panics around CJK channel names) and error messages surface the panic line first
- Removed the team management placeholder page; fixed the blank-screen crash in browser builds (dev:web / build:web) caused by a missing version constant

## [v0.2.0] - 2026-09-02

### 中文
- 概览「服务商分布」卡片重构：改为展示本月实际用量占比并按成本分析页同源排布（按成本排序、降低折叠阈值展示更多真实服务商），中心标注改为「本月用量」并显示「数据截至 HH:MM」扫描时间戳，不再误标为「总额度」
- 本地 Agent 扫描增加三层弹性：预置 LiteLLM 定价缓存（走加速镜像，中国大陆网络不再因超时降级）；整批扫描失败时自动降级为逐客户端扫描并合并健康客户端数据；被跳过的客户端在「本地 Agent 用量」卡片显示橙色提示
- 修复服务商虚假归属：tokscale 对 Kimi Code 会话硬编码 provider 为 moonshot，即使实际使用第三方路由（DeepSeek / GLM / SenseNova 等）也被归到 Moonshot；现在按模型 id 的路由前缀重新归因（如 `opencode/deepseek-…` → OpenCode Go），未知前缀保留原文，并提供友好显示名映射表
- 本地 Agent 扫描失败时保留上次成功数据并显示部分结果提示，而不是整卡清空

### English
- Overview "Provider distribution" card reworked: shows the actual month usage share ordered like the cost-analysis page (sorted by cost, lower fold threshold to reveal more real providers), the center label now reads "This month usage" with an "As of HH:MM" scan timestamp instead of the misleading "Total quota"
- Local-agent scan gained three resilience layers: pre-seeded LiteLLM pricing cache via the regional mirror (no more timeout degradation on mainland China networks); automatic per-client fallback that merges healthy clients when the combined scan dies; skipped clients are shown with an amber notice on the "Local agent usage" card
- Fixed false provider attribution: tokscale hardcodes `moonshot` as the provider for every Kimi Code session even when a third-party router (DeepSeek / GLM / SenseNova …) actually served the traffic; provider is now re-attributed from the model id's router prefix (e.g. `opencode/deepseek-…` → OpenCode Go), unknown prefixes stay raw, plus a friendly display-name map
- When the local-agent scan fails, last-known-good data is kept and a partial-result notice is shown instead of blanking the whole card

## [v0.1.3] - 2026-08-30

### 中文
- 显示币种换算升级为实时汇率：每日后台从公开汇率源刷新（166 种货币全表），落盘缓存，断网时自动回落静态参考表；成本分析与用量统计的金额随显示币种实时换算（实测 USD→CNY 静态值 7.16 已漂移至 6.75，误差约 6%）
- 官方订阅额度新增 Grok 卡：读取本地 `grok login` 凭据（~/.grok/auth.json），经官方 billing 接口显示 SuperGrok 用量百分比与重置时间，套餐名（SuperGrok / SuperGrok Heavy）随卡片展示；凭据不出主进程，令牌过期会提示重新 `grok login`
- 本地 Agent 用量新增 WorkBuddy（tokscale 直接读取 `~/.workbuddy` 会话，实测接入即出数据）；Trae 改为扫描前自动同步账号用量（`tokscale trae sync`，已认证即生效——国内版 Trae SOLO 的 API 当前不返回用量记录，国际版用户自动可用）
- 系统设置新增「软件更新」区块：手动检查、发现新版本、下载进度、一键重启安装
- 更新下载双通道：默认走 GitHub 直连，检测失败自动切换加速镜像重试（主要面向中国大陆网络），本次会话内记住选择
- macOS / Linux 同步获得以上全部能力

### English
- Display-currency conversion now uses live FX rates: refreshed daily in the background from a public rates source (166 currencies), cached to disk, falling back to the static reference table offline; cost analysis and usage-stat figures convert in the selected currency (the stale static USD→CNY 7.16 had drifted ~6% from the live 6.75)
- Subscription quota adds a Grok card: reads the local `grok login` credentials (~/.grok/auth.json), queries the official billing endpoint for SuperGrok usage percentage and reset time, with the plan name on the card; credentials never leave the main process and an expired token points to `grok login`
- Local agent usage adds WorkBuddy (tokscale reads `~/.workbuddy` sessions directly — data appears on first scan); Trae now syncs account usage automatically before each scan (`tokscale trae sync`, effective once authenticated — the China Trae SOLO API currently returns no usage records, international editions work out of the box)
- Settings gains a "Software updates" section: manual check, new-version discovery, download progress and one-click restart-and-install
- Update downloads fail over: GitHub direct by default, automatically switching to a regional mirror when unreachable (mainland China networks); the choice sticks for the session
- macOS / Linux builds ship with all of the above

## [v0.1.2] - 2026-08-29

### 中文
- 修复部分用户机器上本地 Agent 用量整体为空的问题：tokscale 在定价目录拉取失败时可能以非零码退出（exit 101），导致整次扫描被丢弃。现在非零退出但输出为完整 JSON 时直接采用输出，扫描失败自动重试一次，错误信息保留 1200 字符以便定位真实原因
- 成本改为按官方模型定价计算：内置 OpenRouter 全量目录（396 个模型，含缓存读/写单价），应用内每日后台刷新并落盘缓存，断网时离线可用；扫描结果中每个模型的成本按官方单价重算，`-free` 免费变体计为 $0，未收录模型保留 tokscale 原值
- macOS 未签名构建的 Gatekeeper 绕过说明与 Linux AppImage 使用方式已写入 README

### English
- Fixed empty local agent usage on some machines: tokscale could exit non-zero (exit 101) when its pricing catalog fetch failed, discarding the whole scan. Complete-JSON output is now accepted on non-zero exits, scans retry once, and error text keeps 1200 chars so the real cause is visible
- Costs now follow official per-model pricing: the full OpenRouter catalog (396 models, including cache read/write rates) ships as an offline seed, refreshes daily in the background, and every matched model's cost is recomputed; `-free` variants price at $0 and unknown models keep tokscale's value

## [v0.1.1] - 2026-08-29

### 中文
- 修复打包版本地 Agent 用量扫描报错（`spawn ...app.asar\...\tokscale.exe ENOENT`）：二进制解析到了 asar 包内虚拟路径，而真实文件在 `app.asar.unpacked`；现在 spawn 前把路径段替换为解包目录。Windows / macOS / Linux 打包版同时受影响，本版全部修复
- v0.1.0 已安装用户会通过应用内自动更新收到本版

### English
- Fixed the packaged build's local agent scan failing with `spawn ...app.asar\...\tokscale.exe ENOENT`: the binary resolved to the virtual in-asar path while the real file lives in `app.asar.unpacked`; the path segment is now swapped before spawn. All three packaged platforms were affected, all fixed in this release
- v0.1.0 installs receive this fix through the in-app auto-updater

## [v0.1.0] - 2026-08-29

### 中文
- Linux 版本首发（x64 AppImage，`chmod +x` 后直接运行，无需安装与签名）
- macOS 版本首发（Apple Silicon 与 Intel 双架构，dmg 安装 + zip 自动更新包）：当前为未签名构建，首次打开需右键 App 选「打开」，或执行 `xattr -cr` 移除隔离属性（见 README）；Windows 保持 NSIS 安装版 + 便携版
- 桌面端首发：Electron 44 外壳（托盘常驻、自绘窗口三键、关窗「最小化到托盘/退出」确认弹窗、开机自启开关、Chromium 沙箱 + 严格 CSP），支持 Windows NSIS 安装版与便携版
- 多服务商套餐与余额面板：OpenCode Zen Go、智谱 GLM（国内/国际）、Kimi/Moonshot、DeepSeek、SiliconFlow、OpenRouter、MiniMax Token Plan、火山方舟（AK/SK 签名）、StepFun、Novita，共 10 家、每家可配多账号；密钥经 safeStorage 加密存储（`enc:v3:`），带文件级备份镜像与 v1→v2→v3 迁移
- 官方订阅额度卡：Codex（ChatGPT 登录）、Claude Code、Gemini CLI 均只读本机登录态（凭据不出主进程），展示 5 小时/每周/逐模型配额窗口与重置倒计时，无登录时显示诚实空态
- 本地 Agent 真实用量：经 tokscale 扫描 20 种主流编码工具（Codex、Claude Code、Kimi Code、OpenCode、Gemini CLI、Cursor、GitHub Copilot、Qwen、Trae、Cline、Roo Code 等），只显示检测到数据的行；今日/本月/累计三栏 + 数据截至时间标注；缓存读取口径可在设置中切换
- 12 个页面：概览（KPI、趋势、账户概览、服务商分布、本地用量、套餐概览）、智能体/服务商/账户/套餐管理、用量统计、成本分析、趋势分析、告警中心、集成、团队、系统设置
- 启动提速：上次查询结果与扫描摘要本地缓存回放，首屏即时出数；加密密钥场景合并为单次请求周期
- 告警体系：窗口即将重置、用量 ≥90%、低余额三类告警；顶栏铃铛悬停预览（打开即视为已读）与告警中心全量管理
- 自动更新：electron-updater 检查 GitHub Releases，下载完成后右下角弹出「立即重启安装」提示；预留 Authenticode 签名接入点
- 界面：深浅色主题（跟随系统）、中英双语、自绘 SVG 图表（趋势线/环形图）、motion 动效并尊重系统「减少动态效果」

### English
- First Linux release (x64 AppImage — `chmod +x` and run, no install or signing required)
- First macOS release (dual-arch Apple Silicon + Intel, dmg installer + zip auto-update bundle): currently unsigned — right-click the App and choose Open on first launch, or run `xattr -cr` to drop the quarantine flag (see README); Windows keeps NSIS installer + portable builds
- First desktop release: Electron 44 shell (tray-resident, custom caption buttons, close dialog with minimize-to-tray or quit, launch-on-login toggle, Chromium sandbox + strict CSP), shipping Windows NSIS installer and portable builds
- Multi-provider plan & balance dashboard: OpenCode Zen Go, Zhipu GLM (CN/Intl), Kimi/Moonshot, DeepSeek, SiliconFlow, OpenRouter, MiniMax Token Plan, Volcengine Ark (AK/SK signing), StepFun and Novita — 10 providers, multiple accounts each; keys are safeStorage-encrypted (`enc:v3:`) with a file backup mirror and v1→v2→v3 migration
- Official subscription quota cards: Codex (ChatGPT login), Claude Code and Gemini CLI read only the local login state (credentials never leave the main process), showing 5-hour/weekly/per-model windows with reset countdowns and honest empty states
- Real local agent usage: tokscale scans 20 mainstream coding tools (Codex, Claude Code, Kimi Code, OpenCode, Gemini CLI, Cursor, GitHub Copilot, Qwen, Trae, Cline, Roo Code, …); only clients with data are listed; today/month/all-time columns with an "as of" timestamp; cache-read accounting is switchable in settings
- 12 pages: overview (KPIs, trend, accounts table, provider distribution, local usage, plan cards), agent/provider/account/plan management, usage stats, cost analysis, trends, alerts center, integrations, team, settings
- Faster startup: last fetch results and scan summary are cached locally and replayed on launch; encrypted-key launches run a single request cycle
- Alerts: window-reset, high-usage (≥90%) and low-balance rules; bell hover preview in the top bar (opening marks them read) plus a full alerts center
- Auto-update: electron-updater watches GitHub Releases and offers a "restart & install" toast once downloaded; Authenticode signing hookup is prepared but optional
- UI: light/dark/system themes, zh-CN/en-US locales, hand-rolled SVG charts (trend line, donut), motion animations honoring the system "reduce motion" preference
