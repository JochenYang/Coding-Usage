# 架构事实（ARCHITECTURE）

> 本文件是**当前架构事实的唯一来源**：分层、模块边界、数据流、安全与打包约束。
> 命令、测试、发布与排障见 [development.md](./development.md)；视觉与组件规范见
> [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md)；文档索引见 [README.md](./README.md)。
>
> 状态：current · 更新触发：模块边界、数据流、安全模型或打包方式变化时。

## 1. 项目形态与边界

- **是什么**：多供应商 AI 用量与套餐额度的本地监控面板（个人开发者桌面场景）。
- **不是**：不上传任何数据、不代理请求、不做多用户/团队协作、不托管密钥。
- **两种运行形态**：
  - 浏览器：`vite build` 产出静态 `dist/`，provider 请求直连，跨域时回退 `corsproxy.io`。
  - 桌面：Electron（`electron-vite`）。provider 请求由主进程 `net:fetch` 发出，无 CORS 限制，
    也不允许经第三方代理。

## 2. 分层与模块边界

| 层 | 位置 | 职责 | 约束 |
|---|---|---|---|
| 渲染层 | `src/**` | 页面、视图模型、状态、i18n | 运行时会持有水合后的明文密钥（见 §4）；设置导出剥离凭据字段，备份 JSON 不含明文密钥；带凭据的迁移包由主进程加解密 |
| 桥接层 | `electron/preload.ts` + `src/globals.d.ts` | 暴露 `window.desktopBridge` | 只暴露显式方法；类型在 `globals.d.ts` 维护 |
| 主进程 | `electron/**` | 网络请求、本地登录探针、文件读写、窗口/托盘/更新、无窗口时的后台刷新与告警推送 | 持有并加解密凭据；明文不写日志、不落盘（渲染层运行时同样持有水合后的明文，见 §4） |
| 静态资源 | `dist/`（渲染层）、`dist-electron/`（main + preload CJS） | 打包产物 | 两者构建命令不同，见 §6 |

### 2.1 渲染层结构

```text
src/
  App.tsx                 # 壳：hash 路由 + 账号编辑器会话
  main.tsx                # ReactDOM 入口
  types.ts                # 共享类型（ProviderDef / Settings / UsageMetric ...）
  pages/                  # 11 个页面：Overview / Providers / Accounts / Plans / Agents / UsageStats
                          #   / CostAnalysis / Trends / Alerts / Integrations / Settings
                          #   按需 React.lazy 分块（一页一块），路由切换走 startTransition 保留当前页直到下一页
                          #   的块就绪，再经 PageLayer 的两槽位过渡（旧页淡出、新页自侧栏侧滑入，并存数封顶 2，见 DESIGN_SYSTEM §7）；
                          #   首路由在模块作用域预取。入口块约 790 KB（压缩后），页面共约 500 KB
  components/
    layout/               # AppShell / Sidebar / TopBar
    common/               # ProgressBar / Badge / PageHeader / EmptyState / SortableGrid ...
    charts/               # 自绘 SVG 图表（Line / Donut / StackedBarLine / MultiSeries ...）
    overview/             # KPI、趋势、本地用量、分布、近期活动、账号使用情况与各订阅额度卡
    account/              # AccountDrawer（单账号编辑）
    agent-config/         # Agent 配置台（AgentConfigSection / ProviderCard / ProviderDrawer / ModelEditor）
    beui/                 # 自建交互组件（drawer / switch / select / popover / confirm-dialog）
    ProviderLogo.tsx      # 品牌图标（@lobehub/icons 离线打包 + 字母兜底），图标经 logos/lobehub-icons.ts 按品牌引入
                          # （@lobehub/icons 是 devDependency：只在构建期被打进 bundle，不进 asar）
    logos/lobehub-icons.ts # 本应用用到的 @lobehub/icons 品牌，逐个从包的品牌目录引入——包入口 barrel 还导出 showcase
                          #   组件，其依赖链（@lobehub/ui → streamdown/katex/marked/MDX/第二份 motion）带 CSS-in-JS
                          #   副作用抖不掉，曾让入口块多出约 1.5 MB；logos/lobehub-ui.ts 是 `@lobehub/ui` 的精确 alias
                          #   替身（只导出图标 Avatar/Combine 用到的 Center / Flexbox），两份 Vite 配置各登记一次
    ThemeProvider.tsx     # 明暗主题
    LocaleSwitcher.tsx    # 语言切换
  providers/              # Provider 适配器（registry.ts 汇总 20 家；双站账号独立的每站一个）
  lib/                    # 视图模型、存储、查询、告警、趋势、价格、快照等纯逻辑
  lib/sound/              # 界面音效（beui 移植的 Web Audio 合成引擎）：一个共享 AudioContext，
                          # 由 settings.uiSounds（默认关）门控；只接复制成功 / 刷新完成 / 测试推送
                          # 成功 / 新告警四个完成事件，开关关着时不创建 context
  lib/splash.ts           # 启动画面的揭开时序：index.html 的静态 #splash 是主窗口首帧；App 首个 effect 在
                          # 首帧起 ≥ MIN_SPLASH_MS、且 slogan 写入后 ≥ MIN_SLOGAN_MS 才加 html.app-ready
                          # 交叉淡入并移除节点；覆盖路由不挂；bundle 运行期抛错或超时由它兜底揭开（提前揭开打 warn）
  i18n/                   # zh-CN / en-US 词典 + LocaleProvider + useT
```

### 2.2 主进程结构

```text
electron/
  main.ts                 # 窗口、托盘、IPC 注册、自动更新
  csp.ts                  # 渲染层 CSP 的唯一来源：dev 走响应头，打包版由 electron.vite.config.ts 写成 meta
  navigation.ts           # 窗口导航守卫：只放行同源（file:// 再比路径）的导航与重定向，跨源一律拒绝
  migration-package.ts    # 加密迁移包：scrypt 派生密钥 + AES-256-GCM 封装备份文档（口令与明文只在主进程）
  scan-error.ts           # 回给渲染层的失败串脱敏：路径（含空格 / UNC / ~/）与凭据形状的值一律掩掉
  preload.ts              # contextBridge → window.desktopBridge
  kimi-usage.ts / grok-usage.ts / subscription-quotas.ts
                          # 订阅额度探针（本地登录 → 官方接口）
  antigravity-quota.ts    # Antigravity IDE / App / CLI 三张额度卡共用的探针：同一个账号的额度是一个池，三端
                          # 都走 Cloud Code 接口，区别只在登录从哪读——IDE 读自己的 state.vscdb（旧版本另有
                          # 回环服务兜底），App 与 CLI 从系统 keyring 里自己的一条读起（App 2.42 起是
                          # `antigravity-unified`，读不到或名下没有套餐额度时回退 CLI 的 `antigravity`，再回退
                          # 到 state.vscdb；经平台自带工具读取：
                          # Windows 的 CredReadW、macOS 的 security、Linux 的 secret-tool，不引入原生依赖）；
                          # 刷新用的 OAuth client 运行时从已安装的程序文件里读取，不写入仓库；额度响应在
                          # 回传与落盘前收窄到卡片解析的字段；同时判定客户端
                          # 是否仍在安装（Windows 另查卸载注册表，以覆盖自定义安装目录），只有查得实才报「未安装」
  factory-quota.ts / devin-quota.ts / amp-quota.ts
                          # Factory Droid / Devin / Amp 套餐额度探针（本地凭据或官方 CLI →
                          # 官方接口；Amp 走官方 `amp usage` 子命令、不读凭据文件，
                          # Windows 经 cmd.exe 解析 npm 全局的 .cmd shim）
  codex-reset-credits.ts  # Codex 攒的重置券增强读（codex:quota 并发附带，失败静默
                          # 缺席，不影响主数字）
  opendesign-quota.ts     # OpenDesign Go 套餐额度（5h/7d 窗口）：主路线是官方 device-code
                          # 授权（卡片发起 → 浏览器批准 → 轮询存下 vela_ctrl_ 控制面密钥），
                          # 手动回退为卡片上粘贴 Cloud 控制台 Cookie；凭据经 safeStorage
                          # 加密落盘、只在主进程解密使用，解密结果不回传渲染层。推理
                          # API Key 读不了额度；端点为 amr-api.open-design.ai 的
                          # workspaces/current → billing/preflight（或 coding-plan-usage）
                          # → wallet/balance，字段按名称解析且自校验算术，漂移即 fail-closed
  local-plan-quota.ts     # Cursor / GitHub Copilot 本地登录探针（Cursor 的 sealed token
                          # 走 safe-storage.ts 解开；额度读 Cursor 当前的 GetCurrentPeriodUsage，
                          # 不提供 token 级用量，因此不计入本地用量）
  cline-quota.ts          # Cline Pass：只读 `cline auth` 的 providers.json，请求官方套餐窗口
  jetbrains-quota.ts      # JetBrains AI：只读 IDE 的额度 XML，较新的 idea.log 记录可替换它
  windsurf-quota.ts       # Windsurf：只读 state.vscdb 的 cachedPlanInfo，不读浏览器会话
  kiro-quota.ts           # Kiro：只读 kiro-cli 的 data.sqlite3，请求 GetUsageLimits，不启动聊天
  kilo-quota.ts           # Kilo：读 CLI auth.json 或 KILO_API_KEY，请求 app.kilo.ai 的额度
  aliyun-quota.ts         # 阿里云 Coding Plan / 千问 Cloud / Token Plan：走控制台网关；
                          # Cookie 来自应用内控制台会话（见 alibaba-connect.ts），
                          # 解不开的 v20 浏览器 Cookie 报 cookie-app-bound，不猜额度
  alibaba-connect.ts      # 阿里云控制台内嵌登录窗：用户登录一次，主进程用
                          # session.cookies.get 读自己的 jar（含 HttpOnly），不碰 Chrome 的 v20
  pasted-requests.ts      # 手动粘贴的控制台请求（Copy as cURL）：加密落盘、重放；
                          # 重建请求会被网关判未登录，只有控制台自己的请求可用
  safe-storage.ts         # 读另一个 Electron 应用的 safeStorage 密钥（Windows DPAPI → Chromium
                          # `v10` AES-256-GCM）；qoder / cursor 两个探针共用
  browser-cookies.ts      # 只读 Chrome / Edge Cookie：必须带域名白名单，只解 `v10`；
                          # `v20` 应用绑定加密不解、不猜。值不出主进程，没有对应的 IPC
  trae-usage.ts / trae-local-usage.ts
                          # Trae CN：登录解密探针 / SQLCipher 本地用量
  nexon-usage.ts          # Nexon：读 `~/.nexon`（或 NEXON_HOME）的每个 profile——sessions/ 与 trash/ 的
                          # journal.jsonl（model_call 事件，按 (会话, 日) 折叠）、子智能体运行各自的
                          # subagents/<run>/log/result.md（自己的 token 账，父 journal 不含）、usage-cache.json
                          # （旧版调用只缺 model/providerId 的那几天，用缓存的当日行补出通道与模型；缓存也没有的
                          # 标 `?` 且不进供应商分布）；input 去缓存、cacheRead 单列，输出只取 completionTokens
  codebuddy-usage.ts / qoder-usage.ts / cindy-usage.ts / dsh-usage.ts / workbuddy-aliases.ts
                          # tokscale 覆盖不到或读不可靠的本地用量来源（qoder / cindy 各自分国内、国际两行；
                          # dsh 自己读多帧 zstd 转录（逐帧同步解压——Electron 44 的 Node 24 上流式解压只回首帧且不报错，
                          # 不能用；每解出一帧就切行喂给解析器，不拼接整段文本/整份字符串，解析每 4000 行让出线程），
                          # 整条读取在 dsh-worker.ts 线程里跑，主线程只在
                          # worker 不可用时回退本线程读 + DSH 应用自己的用量插件存储：tokscale 的 dsh 读者
                          # 遇到一个坏事件会丢弃整份会话，而转录只覆盖仍在磁盘的会话；
                          # cindy 按文件增量读——Pi 只追加不重写，首轮分块读全文（复用一块读缓冲）并记下游标与归因状态，
                          # 之后每轮只读新增字节，文件变小或首行 session 头变了就整文件重读；
                          # 缓存里的头行是压平的副本——`trim()` 切片会把整块 4 MB 外部字符串钉在内存里；
                          # 游标只在主进程内存，重启付一次全量读）
  minimax-code-usage.ts / antigravity-usage.ts
                          # tokscale 读不到的 agent 自有会话库：mcode 客户端只支持 headless 捕获；
                          # Antigravity 的 IDE / App / CLI 三份 conversations/*.db 都在这条直读里，
                          # 分别报成 antigravity-ide / antigravity / antigravity-cli 三个 client
                          # （App 与 CLI 的 generation 记录没有时间戳，按「到达日」归日，见 §3）；
                          # 两者读库后产出与 `tokscale graph` 同形的 payload 供合并
  model-id-sanitize.ts    # 扫描前把第三方 agent 转录里的非 ASCII model/provider id 原地 percent-encode
                          #（tokscale 4.14.0 的字节切片 bug 会让一个非 ASCII 别名令整个 client 消失）；
                          # 状态记在 userData/model-id-sanitize.json，活跃文件（90s 内有写入）跳过
                          # 扫描失败时的契约：有已存历史 → 返回历史 + `error`（数据仍在、标记为非新鲜，卡片在
                          #   数据上方提示）；无历史 → 只返回 `error`。渲染层不会把「失败」显示成「没有数据」。
  tokscale-merge.ts / provider-reconcile.ts
                          # 纯函数：整体扫描因单 client 崩溃（exit 101）失败时逐 client 重试并合并健康结果；
                          # provider-reconcile 按模型别名的路由前缀修正 tokscale 硬编码的 provider 归属
  qoder-quota.ts          # Qoder 国际版额度：解 IDE 本地登录（DPAPI 密钥 + safe-storage.ts）→ 官方 credits 接口
  quota-store.ts          # 套餐额度上次成功结果（`quota-cache.json`）：卡片首屏直接显示并标注时间，
                          # 只存归一化额度字段与计划名，不存凭据与账号标识（登录邮箱等）；
                          # 失败不覆盖上次成功；每次成功写入后向所有窗口广播 `quota:updated`
                          # （提醒引擎据此重读快照，见 §3 第 2 条）
  usage-store.ts          # 本地用量日归档（SQLite，userData/usage-history.db）：每轮扫描按日合并入库，
                          # 会话文件被删除/轮转后历史仍在（tokscale 只反映当前磁盘上的文件）
  model-pricing.ts / model-pricing-core.ts / builtin-pricing.ts
                          # 模型价格投影（models.dev 官方价优先，OpenRouter 兜底）
  agent-config-paths.ts / agent-config-io.ts / agent-config-service.ts
                          # Agent 配置：路径探测 / 备份+CAS 写 / 编排
  agent-model-list.ts / agent-model-test.ts / kimi-config.ts / mcode-config.ts / opencode-config.ts
                          # 各 Agent 的模型拉取、连通性测试与配置解析
  island-window.ts        # 桌面灵动岛覆盖窗口
  background.ts           # 没有窗口时定时开一个隐藏窗口跑一轮刷新/告警/推送，跑完销毁（主窗口常驻托盘后基本不触发）
  settings-mirror.ts      # 设置镜像 settings-backup.json 的唯一读写口：排队执行、整体替换、
                          # 被其他进程占用时重试；启动恢复与后台刷新间隔都经它读
  tray-prefs.ts           # 托盘偏好（locale/theme）的校验与双语词条、tray-prefs.json 读写、
                          # 主窗口底色按主题解析（与页面 --color-background 一致，测试钉住）
  weixin-ilink.ts / weixin-session.ts
                          # 微信 iLink 机器人协议客户端（无公开文档，2026-09 逆向）：登录二维码、
                          # 激活长轮询与发送；session 保活镜像 ZCode 的 getupdates 常驻约定，
                          # 修复发送报 {ret:-2, prepare failed}
  webhook-send.ts / webhook-channels.ts
                          # 告警 webhook 发送，webhook:send 通道用；channels 是各平台 payload 的
                          # 纯函数适配层（平台成功判定也在此），IPC 只暴露「按通道发送」而不是
                          # 开放 POST 代理。通道：wecom / feishu（可选签名校验）/ dingtalk（可选
                          # 加签）/ discord / slack / bark / ntfy / telegram / weixin；
                          # 钉钉与飞书签名在主进程用 node:crypto 计算，secret 不落日志
```

## 3. 数据流

1. **Provider 用量/余额**：`src/lib/query.ts#fetchUsage` → `ProviderDef.buildRequest/parseResponse`
   → 桌面经 `net:fetch` IPC、浏览器直连（失败回退 corsproxy）。结果写入 `results` 与启动缓存。
   GraphQL 型适配器（Warp）经桥的可选 POST 通道（`ParseContext.fetch` 第三参，主进程只接受
   显式 POST + 字符串 body，其余仍为 GET）。
2. **订阅额度（Codex / Claude / Gemini / Grok / Kimi / Antigravity IDE / Antigravity App /
   Antigravity CLI / Trae / Trae 国际版 / Cursor / Copilot / Qoder 国际版 / Cline Pass / JetBrains AI / Windsurf / Kiro / Kilo / Factory Droid / Devin / Amp / OpenDesign / 阿里云 Coding Plan / 千问 Cloud / 阿里云 Token Plan）**：
   主进程读本地登录或本地额度文件（Amp 走官方 `amp usage` CLI；OpenDesign 走卡片发起的
   官方 device-code 授权拿控制面密钥，Cookie 粘贴为手动回退）→ 需要时调官方接口 →
   **只把归一化的额度字段与计划名**回传渲染层；凭据不出主进程。
   JetBrains 与 Windsurf 不联网：前者读 IDE 配置，后者读 IDE 本地缓存（打开 Windsurf 后才会更新）。
   Antigravity 的三张卡共用账号的一个池：额度按账号计，不按客户端分，同一账号下三张卡数字相同。每张卡从
   自己客户端的登录读起——IDE 读 `state.vscdb`；App 与 CLI 读系统 keyring 里自己的一条（App 2.42 起是
   `gemini:antigravity-unified`，CLI 仍在 `gemini:antigravity`）——读不到登录、或该登录名下没有套餐额度时
   再依次试本机其它的 Antigravity 登录（CLI 卡只读自己那条）。App 卡因此会落到 `state.vscdb`：2.42 写进
   keyring 的那份登录由另一个 OAuth 客户端签发，Cloud Code 不给它套餐项目，额度接口对它只回一份默认的
   按模型列表，而 App 自己的面板读的是 `state.vscdb` 那份。`loadCodeAssist` 没给出套餐项目时额度数字不采信
   （报 `no-plan`）；落到同一份登录的卡共享一次读取与一次请求。
   三张卡都带一项安装状态
   （`installed`），只有主进程查得实（目前仅 Windows）才报 `false`，卡片据此标注「未安装」——额度照常
   读取卸载后残留的登录。
   **订阅额度进提醒引擎**：订阅卡不经过 `results`，它们唯一的共同记录是主进程 `quota-cache.json` 里的
   上次成功读数（`quotaSnapshot()`）。`src/lib/subscription-alerts.ts` 用每张卡自己的解析器（与卡片渲染
   同一份代码，Amp / Factory / Devin 的解析器因此从组件搬到了 `src/lib/*-quota.ts`）把快照归一成
    `deriveAlerts` 的额外来源：每个窗口一条已用百分比 metric，带窗口 id、当前语言的窗口名与 `resetsAt`
    （Antigravity 的按模型结构是每个模型一条，id 为 `models.<模型 id>`，已用量取最紧的档位）。
   规则：只看 `enabledSubscriptions` 里的卡（禁用的卡不再用它留下的快照报警）；超过 24 小时的快照不算
   读数；Antigravity 三张卡是同一个额度池，只取三槽里最新的一份、以「Antigravity」一条来源报警，服务
   报的剩余百分比在此反转为已用；Qoder 不报重置时间，暂不接入。主进程每次写入新读数后向所有渲染进程
   广播 `quota:updated`（载荷为卡键），`DataProvider` 据此重读快照并在下一轮 `deriveAlerts` 里带上——
   卡片是在刷新 tick 之后才探测的，跟着 tick 轮询会晚一整轮。提醒侧新增两种表现：额度 ≥ 100% 且带
   `resetsAt` 的高用量提醒，详情行改为「已用完，{倒计时}」（不再引用 used/total）；曾报过高用量的窗口在
   `resetsAt` 到点时由 `DataProvider` 的本地定时器发一条 `window-restored` 提醒（id 带重置时刻，同一
   重置点只报一次，同一窗口的高用量行同时结为已解决，下一轮派生归为历史），不依赖重新探测；超出
   `setTimeout` 32 位范围的月度窗口先在半程唤醒一次再排真正的定时器。启动时首轮派生等快照首读
   完成（最多 3 秒）才跑——否则持久化里的订阅提醒会先被标成已解决、快照到达后再翻回 live，灵动岛把
   这个翻转当成新事件，每次启动都重弹一遍。已知限制：卡片只在套餐页打开且可见时
   探测，用户停留在别处时快照不更新，后台周期窗口也不探测——「恢复」靠 `resetsAt` 推算，真实额度要等
   下次探测验证；恢复定时器活在主窗口的渲染进程里，主窗口关闭到托盘期间不会触发；快照 24 小时过期
   按派生轮次与每小时一次的时钟 tick 检查，该 tick 也让 webhook 的「持续未读每 4 小时重推一次」在关闭
   自动刷新时同样成立。
   **告警留存**（`src/lib/alerts.ts`，localStorage 键 `coding-usage.alerts.v1`）：派生结果与持久化
   列表按 id 合并，列表增长只由留存规则封顶。已读（`read`）的行从进入列表的 `firstSeenAt` 起保留
   24 小时，到期后在第一轮派生里直接丢弃——条件仍在也不留；其中已读且仍然危险（`level` 不是
   `info`、即高用量/低余额）的行在被丢掉之前把 `firstSeenAt` 停在「一天前的最后一分钟」，让它作为
   live 行继续存在、不再每天重置；已读的 info 行（窗口即将重置）到期即走。未读的行不按时间丢弃，
   但存活超过一天时以当前时刻重新计龄（`liveCopyFirstSeen`），避免老化成堆的历史行。已解决（`resolved`）
   的行沿用 48 小时窗口、从 `lastSeenAt` 起算；账号在加载或出错时没有新的读数，保留原状态不做丢弃。
   CodeBuddy / Cindy / DSH / WorkBuddy 目前只有本地用量行、没有额度卡：截至 2026-11 尚未盘点过
   这四家的厂商额度面（区别于 JetBrains / Windsurf 的「有意纯本地」取舍），下轮接入调研从这四家起步。
3. **本地 Agent 用量**：主进程 `tokscale:scan` 扫描本地会话日志，另按 `electron/main.ts` 的
   `reads` 数组直读 9 路本地存储后合并：DSH（原生转录，mergeAlways——`dsh` 不在
   TOKSCALE_CLIENTS 里）、CodeBuddy CN IDE、Cindy、Nexon（mergeAlways，tokscale 没有它的读者）、
   Trae CN（mergeAlways，与 tokscale 的来源
   不相交）、MiniMax Code、Antigravity 三端、Qoder CN、Qoder global（这四路在 tokscale 已覆盖该
   client 时跳过），聚合在 `src/lib/agent-usage.ts`。**扫描周期与自动刷新同频**：渲染层不另设
   定时器、主进程不缓存结果（只做一轮内的 inflight 去重），用户设 30 秒就是每 30 秒一轮真扫描，
   删除会话的丢失窗口因此等于自动刷新间隔；唯一的例外是 Trae 的云端同步（`tokscale trae sync`，
   网络请求）在主进程按 5 分钟独立节流，`graph` 在两次同步之间读 tokscale 自己的缓存。
   **扫描的内存形状**：dsh 与 Cindy 两个最重的读取器串行执行、其余并发——首轮全量读取的原生缓冲
   若叠加会把主进程的分配高水位推到 700 MB 以上并一直驻留；串行后峰值约 400 MB、空闲约 150 MB
   （量法见 development.md「主进程内存」）。dsh 逐帧解压后直接把每帧切成行喂给解析器（跨帧残行按片段
   暂存、遇到换行再一次性拼接），只保留每条可计费事件的紧凑字段——不再把整份解码文本拼接成一个 Buffer、
   转成一个字符串再 `split('\n')`，也不在内存里保留整份已解析的 JSON 对象（含消息正文）；原生内存峰值
   因此主要来自压缩后的原文件、逐帧解压的临时空间与解析结果，而不是解码文本的副本。
   **主线程形状**：dsh 的整条读取（zstd 逐帧同步解压约 11 万帧、
   33 MB 文本逐行 `JSON.parse`）跑在 `dsh-worker.ts` 这个 worker 线程里（`dsh-worker-client.ts` 懒起、复用、
   180 秒超时，启动失败/崩溃/超时则回退主线程读，三次启动失败后本会话不再尝试；`before-quit` 终止它）。
   进程级 CPU 与内存不变（worker 是同进程线程），变的是主线程不再等它——启动期主线程 profile 的 idle 从
   34–40% 升到 92%，首轮结果到达渲染层时那记 294ms 长任务也随之消失。worker 是性能装置不是正确性装置：
   两条路径给出的 dsh 数字逐一相同（真机对比过）。解析器仍每 4000 行让出一次所在线程。
   曾试过整文件流式解压：宿主 Node 26 上正确且总耗时减半，但 Electron 44 内置的 Node 24.18 对多帧输入只解首帧
   且不报错（逐帧 `write()` 进流则与同步同耗），已撤回并写进 `decodeZstdFrames` 的注释。
   Antigravity 的三端各占一行
   （`antigravity-ide` / `antigravity` / `antigravity-cli`），与三张额度卡一一对应；
   **App 与 CLI 的 generation 记录不带时间戳**（递归扫遍 `gen_metadata` 各层都没有），所以按
   「到达日」归日：每轮扫描只计每个会话库新增的 generation（`idx` 高于上次记录的高水位），记在扫描
   当天，然后推进高水位；游标存在 `usage-history.db` 的 `session_cursor` 表（`path` 主键 +
   `max_idx` + `file_id`），按会话库路径索引，文件号（inode / NTFS 文件记录号）变化视为同一路径换了
   库、整库重计；本轮列出但读不了的库、整个目录读不出来的端都保留旧游标（一次瞬时失败不会让之后的
   generation 被跳过），没再见到的路径才丢掉。游标由调用方在 payload 入库之后才写（`commit`），顺序
   反过来会让一轮已找到的用量随失败一起消失；本轮没有新数据时 reader 自己提交（否则调用方只在有
   payload 时提交，机器会永远停在「无游标」分支、一条都计不到）。**当天的数字按累计上报**：reader
   把历史库当天本 reader 的行加上本轮新增一起给出——历史库对同一天同一 client 取较大值，只含增量的
   读数会被当成更小值丢掉；整库计入的行已经描述完整内容，与当日值取**较大**而不是相加，避免同一会话
   换文件或索引重排那天被记两遍。首扫（无游标，`firstScanPlan`）分两种：这是本 build 第一次扫描且
   历史库里已有 Antigravity 行 → 从当前高水位起算、不补记（旧版把三端都记在 `antigravity` 名下，
   无法按 flavour 拆分，重算就会把那批磁盘数据再加一遍）；其它情况（历史库一条都没有、或本 build
   首扫之后才出现的会话、或首读失败的库）→ 整库计入、归文件最后写入日。整库计入一律归文件的
   **最后写入日**，那才是这批 generation 最可能产生的时间。已知代价：升级前已存在的会话在那之后新增
   的一小段不补记（从下一条 generation 起入账）；旧版记在 `antigravity` 名下的历史留在 App 行，
   IDE / CLI 行从升级起各自准确。概览页的表格行按「最近在用」排序
   （`sortAgentClients`）：今日 tokens 降序 → 本周 tokens 降序 → 累计 tokens 降序，token 相同时按
   调用次数，三项都为 0 的保持注册顺序——长期停用的大户不会因为历史总量大而占在最上面。
   **趋势页口径**（`src/lib/trend-analysis.ts`，全部是纯函数）：数据源按 扫描日序列 → localStorage 日归档 →
   服务商快照 依次取用、互不拼接；只有扫描序列带按模型拆分（归档与快照只有总量，所以命中率在那两种来源下
   显示不可用）。快照回退取快照存储的全部保留期（90 天，`buildTrendPoints` 透传每个点的日期），再由范围
   选择器截取；一段时间的消耗记在后一次读数那天（与上一次读数比较，而不是只与前一天比较，空档日的用量不丢）。日序列先补成连续日历网格并**延伸到今天**——最后一条记录之后的空档日也计 0，「最近 N 天」
   是截至今天的 N 个日历日；列宽只由跨度决定（30 天内按天，更长按 7 / 14 / 30… 天，最多 30 列），含今天的
   末列标「部分周期」。用量口径（含缓存读取 / 仅输入+输出）贯穿 KPI、堆叠柱、模型筛选与模型对比：按模型行
   保存 `input` 与 `cacheRead` 两条日序列（写入不单独存，`cacheWrite = total − input − output − cacheRead`），
   筛选因此保留拆分和命中率；旧缓存缺这两条数组时由加载器按余量回填。缓存写入画进缓存读取段、在悬浮提示
   里单列，底栏四项之和等于总量。加权输出速度 = 输出 ÷ 会话活跃时长。活跃时长是会话跨度的合计，并行会话
   会叠加：24 小时以内按原值计入；超过 24 小时的只在调用足够密集时计入（平均每次调用不超过 5 分钟会话
   时长），否则视为上游把跨天会话的跨度记到当天，不参与计算。会话时长只到天级、没有按模型的拆分，所以
   **筛选后**每个模型按当天调用占比分摊时长：KPI 速度、聚合图速度线与模型对比的估算行因此是同一个数，
   KPI 卡上注明「按当日调用次数占比估算」。速度线在没有可用时长的列断开而不画 0，孤立的速度点画成圆点。
   模型对比列出所选范围内有 token 或有调用的模型（按 credits 计费、没有 token 的模型也能在这里点选）。
   颜色槽位按未筛选的输出前 8 名分配、不随筛选重排；筛选集合内部撞色时，累计排名靠后的模型换到集合内没人用的槽位
   （取二取舍见 `docs/DESIGN_SYSTEM.md` §12）。所选范围内没有用量时图表区说明这一点（不再是「正在累积
   数据」）。credits 是独立单位，不并入 token、不按模型拆分。
4. **模型价格**：`electron/model-pricing.ts` 按 models.dev 官方厂商价为主、OpenRouter 兜底，
   内置快照 `builtin-pricing.ts`（生成脚本 `scripts/gen-builtin-pricing.ts`）标注生成日期。
5. **持久化**：`settings`（v1→v2→v3 迁移，v3 为 safeStorage 加密；智谱 / Kimi / SiliconFlow / MiniMax
   各拆成国内、国际两个 provider 后，带 `regionId` 的旧账号在读取与备份导入时经 `normalizeProviders`
   自动归位——启动加载与导入共用这一入口，国际站账号的 key 不会因此被发往国内站）、
   `snapshots`（本地时序）、`results`（启动缓存，读取时做字段归一化）。后两者与告警都按账号键
   `providerId-序号` 归档：账号迁移改变序号时，受影响 provider 的读数缓存被丢弃，快照与告警则按
   「旧键→新键」改到新账号下（历史不丢也不归错账号），该整理每台机器只执行一次。订阅卡的键名
   整理同理但标记不同：Antigravity 卡拆成 IDE / App / CLI 后，旧文档里的 `antigravity` 指 IDE 卡、
   新文档里指 App 卡，两个键都合法，所以是否改名由文档自带的 `subscriptionKeysVersion` 决定
   （缺失即旧文档，加载与备份导入共用这一判定）；标记随文档一起保存，改名与回写同成同败。
   其余：
   `quota-cache.json`（上次成功的套餐额度，按 provider
   存、不含凭据或凭据指纹、30 天过期；卡片先显它再静默刷新。格式版本 2 起 IDE 的槽位是
   `antigravity-ide`，加载旧版本文件时把原 `antigravity` 槽位的读数挪过去并立即回写）、`pasted-requests.json`
   （手动粘贴的控制台请求，safeStorage 加密；无 keystore 时拒绝保存而不是写明文）、
   `opendesign-cookie.json`（OpenDesign 卡的凭据槽：device 授权拿到的 vela_ctrl 控制面密钥
   或粘贴的 Cloud Cookie，safeStorage 加密、读取时重新校验；无 keystore 时拒绝保存）、
   `usage-history.db`（本地用量的日归档 SQLite：每轮扫描按日合并入库，删除/轮转/归档的会话
   不再抹掉历史——同一天、同一客户端取较大的那份，归档或删除会话让扫描值变小也不会把已记录的
   数字改小；另有 `session_cursor` 表存 Antigravity 各会话库的到达日高水位（路径 + 最高 generation
   序号 + 文件号），见 §3 第 3 条；`electron/usage-store.ts`，主进程启动时初始化）。
   **设置镜像与启动恢复**：前台窗口每次保存设置（启动挂载时与每次改动后；隐藏的后台窗口从不保存）
   都把加密 v3 文档另存一份到 userData 的 `settings-backup.json`（加密不可用、回退到明文 v2 时没有 v3
   可另存，不写镜像），读写都只经 `electron/settings-mirror.ts`：新内容先写进暂存文件并落盘，再一步
   改名替换旧文件；读写排队依次执行，文件被别的进程占用时有限重试（写入约 200 毫秒后放弃、下次启动
   重写；读取等到约 900 毫秒，因为放弃意味着本次启动没有账号）。启动时若 localStorage 里一份能解析的
   设置文档都没有（键不存在，或键在但内容不是 JSON 对象），渲染层先把镜像读回来，**读回之前不保存、
   不解密、不做首次
   刷新**——否则内存里的空设置会抢在恢复之前写出去，覆盖掉这唯一一份账号备份。镜像内容先校验是
   设置文档才放回 localStorage，随后与常规启动走同一条路径：账号归位、解密、首次刷新。加载路径
   （`loadSettingsDetailed` 按 v3 → v2 → v1 逐个尝试）与「是否需要恢复」的判定用同一条规则：不是设置
   文档的键视同不存在、跳到下一个键——两处不一致时，加载出的空设置会在判定认为「无需恢复」的前提下
   被保存并覆盖镜像。本地存储
   完好的常规启动不读镜像。恢复没成功时（镜像读不出、内容损坏或为空、或写不回 localStorage）应用
   照常启动，原因写进控制台，界面上没有提示，并且**在用户做出改动之前不保存设置**——既不写本地
   存储也不写镜像，那份备份可能仍然完好，之后每次启动都会再读一遍。用户一旦改动设置，改动照常
   保存（账号列表是空的），镜像随之更新，原备份不再保留。「没有镜像文件」（全新安装）与「有镜像但
   读不出」在读取接口上是两种结果（`null` 与出错），后者绝不能被当成「无可恢复」。排队只管住应用
   自己的读写：应用外的进程恰好在改名那一刻读这个文件，仍可能让一次镜像写入重试后失败——这次
   写入被放弃并记录，旧的一份保持原样，下次启动保存设置时重写。
6. **订阅卡可见性**：`settings.enabledSubscriptions` 决定渲染哪些卡；未列出的不渲染。
   老配置缺该字段时回填「非实验性全部」，新安装从空开始由用户添加。已有该字段的安装升级后，
   原来启用的 `antigravity` 卡自动成为 `antigravity-ide`；新拆出的 App 与 CLI 两张不自动启用。
7. **窗口与后台**：关闭到托盘会**隐藏**窗口并保留其渲染进程（常驻内存因此多约 110 MB）；
   `window:hide` 由渲染层在关闭对话框的退场淡出结束、再等一帧后才发出——隐藏窗口拿不到动画帧，
   先隐藏会把淡出冻在半途、下次点开时闪现残影（`TopBar.tsx` 的 `runCloseChoice`，600ms 兜底定时器
   保证淡出异常时窗口仍会隐藏；「不再询问」的快路径没有淡出，立即隐藏）。托盘、
   `second-instance`、灵动岛点击都只是把它显示回来——不重载、没有空白首帧；隐藏期间页面自己的定时
   刷新照常跑（Chromium 对隐藏超过 5 分钟的页面把定时器节流到每分钟一次，≥ 1 分钟的刷新周期不受影响），
   告警推导与推送随之继续。代价换来的是每次点开即时显示；此前的「销毁再重建」每次要冷启动一个渲染
   进程（点开后约 1.2 秒才出现窗口，再空白约 0.6 秒）。只有没有窗口时才会新建（首次启动，或窗口被
   意外销毁后），新建会恢复上次的位置（如果保存的矩形已不在任何显示器上，则丢弃并居中）。窗口尺寸按
   **内容区**计（`useContentSize`，保存与恢复也用内容区矩形）：默认 1280×800 就是页面视口的 1280×800——
   概览首行在 1240px 起横排，按外框算时 1280 的窗口只剩 1277 的视口，会落到堆叠布局。托盘菜单的文案跟随界面语言、
   原生深浅色跟随应用主题：渲染层在 locale/theme 变化时经 `prefs:tray-sync` 推送
   （`electron/tray-prefs.ts` 校验、双语词条与 `tray-prefs.json` 读写），主进程据此重建菜单、
   设置 `nativeTheme.themeSource`、更新主窗口底色并把偏好写回 userData；启动时在建窗前读回
   上次推送，没有记录才用系统 locale 猜测、按深色兜底。主窗口与阿里云登录窗的 `backgroundColor`
   都按该主题解析（`system` 模式看 `nativeTheme.shouldUseDarkColors`，并随其 `updated` 事件重算）：
   它是 `show()` 到渲染器首个合成帧之间露出的底色，必须等于页面的 `--color-background`（测试钉住），
   否则浅色用户每次启动先看到深色空窗。主窗口的首帧则是 `index.html` 里的静态启动画面 `#splash`
   （内联样式，不依赖 bundle）：应用图标 + 字标 shimmer + 一句 slogan（词典 `app.splashSlogan`，`main.tsx`
   挂载前按已存语言写入）；底色与字色取 `index.css` 的 token，`<html class="dark">` 由 **preload** 在
   document start 按同一份 localStorage 偏好挂上（`src/lib/theme-pref.ts`）——`ThemeProvider` 只在 effect
   里补挂，那已是首帧之后，不这样做深色用户会先看到一帧浅色启动画面；`App` 首个 effect 在首帧起
   ≥ `MIN_SPLASH_MS`（且 slogan 写入后 ≥ `MIN_SLOGAN_MS`）才加 `html.app-ready` 交叉淡入并
   移除节点（`src/lib/splash.ts`），bundle 运行期抛错或超时由同一模块兜底揭开；`#/island`、`#/background`
   两个覆盖路由在 `main.tsx` 里直接移除画面并置 `app-ready`。启动画面只在**冷启动**（本进程第一个窗口）出现：
   同一进程内后来重建的窗口（窗口被意外销毁后再建）由主进程带 `?splash=0` 加载，渲染层走同一分流直接出界面。没有窗口期间，主进程按
   `max(autoRefreshMin, 1 分钟)` 定时开一个**隐藏窗口**（`#/background`）跑一轮完整的刷新、告警推导、
   推送与快照，页面回报 `background:done` 后立即销毁，超时 90 秒兜底。这样所有状态
   （已读、推送冷却、推送日志、趋势快照、日归档）仍在渲染层那一份 localStorage 里，
   主进程不重复实现数据层，也不会出现「同一告警窗口重开后重推」或「趋势断档」。
   一轮就是一次窗口的创建与销毁（峰值约 115 MB），所以托盘周期不低于 1 分钟——这是对
   周期自身成本的产品下限，不是另一个设置项。窗口常驻托盘后这条周期实际上只在「窗口尚未建出」
   与「窗口被意外销毁」两种状态下才会触发。主窗口的渲染进程崩溃（`render-process-gone`，非 `clean-exit`）
   会被记录并自动重载；60 秒内超过 3 次则不再重载，改弹一次**异步**原生提示框（防崩溃循环，且不阻塞
   主进程）；`unresponsive` 只记日志、不重载。渲染层已消失期间，窗口的 `close` 不再转给渲染层的自绘
   「托盘 / 退出」对话框（没人能回答），直接放行：窗口销毁、应用留在托盘，托盘「显示」重建一个全新
   渲染层。提示框挂在主窗口上：窗口在它打开期间被销毁时它不会跟着关，会留在屏幕上直到用户点掉
   （不阻塞主循环，也不阻碍退出）。macOS 上窗口用 `titleBarStyle: 'hiddenInset'`（保留系统 traffic lights，渲染层
   不绘制自绘 caption 按钮）；其他平台 `hidden` + 自绘按钮。

## 4. 安全边界

- 凭据的**落盘**形态：桌面端 `localStorage` 里是 `enc:v3:` 密文（safeStorage）。**无桥接（浏览器模式）或
  safeStorage 不可用（如没有 keyring 的 Linux）时退回 v2 明文**——这是已知缺口，不是受支持的存储形态；
  除这条回退外，明文不写日志、不写文件。
- 运行时明文会进入渲染层：启动水合把 `enc:v3:` 密钥经 `bridge.decrypt` 解进 React state（`src/lib/data-context.tsx`），
  provider 请求的 Authorization 头由各 provider 模块构造（`src/providers/*`）、经 `src/lib/query.ts` 过桥发送。
  所以渲染层是可信边界的一部分——它只加载自有 bundle（sandbox、无 nodeIntegration、无远程页面），CSP 与导航守卫是
  纵深防御，不是外带边界（`net:fetch` 与 `shell.openExternal` 本来就能被已失陷的渲染层用来外带）。卡片上的
  「小眼睛」只是把已在内存里的值从 password 改成 text，并没有再经 IPC 取明文。根除这条暴露面要把请求签名搬进
  主进程，属单独立项（见 plans 的 Deferred）。
- 普通设置导出（`src/lib/settings-export.ts`）剥离 apiKey 与 `SECRET_INTEGRATION_FIELDS` 里的全部集成凭据
  （webhook URL 本身就是 bearer 凭据），并去掉服务器地址里的 `user:pass@`；备份 JSON 不含明文密钥。
- 唯一把凭据写进**可携带文件**的路径是**加密迁移包**（`electron/migration-package.ts`）：设置页显式 opt-in，口令派生密钥
  （scrypt N=2^17/r=8/p=1）+ AES-256-GCM 封装整份备份文档。**加解密都在主进程**：渲染层把待封装的明文 payload 与
  口令交给 `migration:pack`、把密文与口令交给 `migration:unpack`，自己不做密码学；口令、派生密钥与明文都不写日志、
  不落盘。错口令与文件被篡改在 GCM 下不可区分，统一报 `wrong-passphrase`，不返回任何部分明文；格式 v1 钉死一组
  KDF 参数，恶意文件无法要求更大或更便宜的派生；设置里仍是本机密文（未水合或解密失败）时拒绝导出，避免写出一个
  看起来完整、换机后却恢复不出凭据的包。凭据另外只会去它本来该去的地方：它所认证的 provider 请求，以及用户自己
  配置的推送 webhook。
- 探针只读本地登录文件，不修改、不上传；写入类操作（Agent 配置）先备份再 CAS 写入。
- Antigravity App / CLI 的登录在系统 keyring 里（go-keyring 的 service `gemini`：App 的 user 是
  `antigravity-unified`，2.42 之前的 App 与 CLI 是 `antigravity`），探针经平台
  自带工具只读取出、只在主进程内存里使用，不写回、不落盘、不记日志；刷新后的 access token 同样只在
  内存里。额度响应在回传与落盘之前收窄到卡片解析的字段，服务端包在外层的内容（信封、账号标识等）
  不出主进程。这两个 keyring 条目只有 Windows 一侧对照过真实安装（`antigravity-unified` 对 2.42.0，
  `antigravity` 对 2.34 时代）：macOS 上 go-keyring 写入的值带
  `go-keyring-base64:`（旧版 `go-keyring-encoded:`）前缀，读取时解包，但首次读取可能触发系统钥匙串的
  授权提示；Linux 上 `secret-tool` 的退出码 1 分不清「没有条目」和「钥匙串被锁」，后者会被当成
  「未登录」来提示。这两处都未实测。
- 浏览器 Cookie 读取只在主进程、只针对调用方给出的域名。空名单直接拒绝。解不开的 `v20` 值不回传。
- 灵动岛覆盖窗（island-window.ts）与后台刷新窗一样开启 `sandbox`，preload 只用 `contextBridge`/`ipcRenderer`，与主窗口同一信任边界。
- 阿里云控制台会在应用内窗口登录：窗口没有 preload、无 Node 权限、开启 sandbox，不读页面内容、
  不注入脚本、不代填凭据；只从应用自己的 cookie jar 读会话，且只发给对应控制台域名。
  窗口会拒绝服务端重定向到非控制台域名（`will-navigate` 不管 3xx），并拒绝一切权限请求。
  这个 jar 由 Chromium 自己写入，Windows 下经 OSCrypt（DPAPI）加密，不是明文。
- 禁止把渲染层流量引到第三方代理（唯一例外是浏览器模式的 corsproxy.io 兜底）。主进程有两处
  GitHub 资源镜像例外：模型价格目录（raw.githubusercontent.com 直连失败时经 gh-proxy.com 预置
  缓存）与自动更新 feed（GitHub 直连失败后改走 gh-proxy.com）——均只限 GitHub 资源，
  provider 数据请求不经过任何代理。
- Warp 是唯一的「可计费 key」适配器：key 与其他粘贴 key 一样以 `enc:v3` 落盘、在渲染层内存中
  解密使用（渲染层可信前提不变），但同一凭据可发起计费 agent run——设置页粘贴处与供应商卡片
  均明示「用专用短效 key，勿用主 key」。若未来要根除该暴露面，需把 key 移入主进程
  （专用 IPC 一次性传入）。

## 5. 已知架构约束（易踩点）

- `startup-cache.ts` 每加字段都必须在**读取处**补默认值，否则旧缓存会让首屏白屏。
- `AgentPeriodVM` 的四个 token 档位（input/output/cacheRead/cacheWrite）必须恒等于 `tokens`；
  新增档位要同时改 `makePeriod` / `addPeriod` / `subtract` / `zero()`。
- `build` 与 `build:web` 共用 `dist/`：先跑 `build:web` 再跑 `build` 才能得到可在 Electron
  `file://` 下加载的产物；验证桌面端之前重跑 `npm run build`。
- 打包需要 `electron-builder.yml` 的 `asarUnpack` 条目（从 asar 内无法 spawn 外部二进制）。

## 6. 打包与构建

- 渲染层：Vite 7 → `dist/`；主进程与 preload：`electron-vite` → `dist-electron/`（CJS）。
- Electron 开发态由 dev server 提供渲染层（`ELECTRON_RENDERER_URL`），打包态加载 `dist/index.html`。
- 打包配置在 `electron-builder.yml`（appId、Windows NSIS + portable、electron-updater 的
  GitHub publish）。
- 发布流程见 [development.md](./development.md#发布)。
