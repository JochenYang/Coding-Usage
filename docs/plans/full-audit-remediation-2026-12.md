# 全项目审查修复批次（2026-12-03 审查报告）

- Status: in progress（第 1–4 批已实现并过审，未提交；#31 已于 2026-12-31 手工迁移并验证打包体积，#32/#37 仍阻塞于本机 npm 策略；侧栏高亮提前滑动为本轮额外改动，已实测、待审查方复核）
- Plan date: 2026-12-03
- Risk: high（凭据处理、IPC 面、崩溃恢复、依赖与打包）

> 来源：2026-12-03 全项目审查报告（7 个只读审查 + 自查，基线 v0.11.8）。报告未修改仓库；本计划是修复台账。

## Goal / Why

把审查报告的 37 项按「安全与数据准确性 → 交互与功能 → 工程面 → v0.11.8 尾巴」四批修完；其中 #1（导出泄露）按主人裁决：普通导出剥离全部凭据，另加显式 opt-in 的**加密迁移包**（口令派生密钥 + AES-GCM），满足换机恢复且不落明文。

## Scope

- Must-have：
  - 第 1 批：#1 导出全量脱敏 + 测试；**新增加密迁移包**（导出/导入两条路径）；#2 lockfile 刷新使 `js-yaml ≥ 4.3.2`；#3 `main.ts:1129` 补 `commits`；#4 Qoder 去重索引后移 + 测试；#5 打包版 CSP（构建期注入 meta）+ README/注释同步；#6 三个窗口加 `will-navigate` 守卫
  - 第 2 批：#19 阈值输入、#20 抽屉滚动锁、#21 账号抽屉退场、#22 焦点陷阱/还原 + Escape 层叠 + 铃铛键盘可达、#23 首扫加载态、#24 套餐筛选语言无关值、#16 失败扫描带 error、#18 导入校验
  - 第 3 批：#31 `@lobehub/icons` 移 devDependencies + 实测体积、#33 CI（push/PR）与 release-notes needs 三构建、#32 eslint（react-hooks）、#34 关闭 main/preload sourcemap、#35 `noUncheckedIndexedAccess` 评估、#36 补单测、#37 依赖升级
  - 第 4 批：v0.11.8 三个尾巴（熔断后放行 close、`showErrorBox` 改异步、splash reduce 过渡与文档对齐）
- Out of scope：本轮不重做动效语言、不改页面切换方案、不动 splash 3s、不引入 View Transitions（已否决）。

## Ruled out

| 方案 | 为什么排除 |
|---|---|
| 导出保留明文凭据以支持换机恢复 | 主人裁决改为「普通导出剥离 + 加密迁移包」；明文 webhook URL 是即用 bearer 凭据 |
| 迁移包用 Web Crypto（渲染层） | 口令与明文会经渲染层；改在主进程用 `node:crypto`（scrypt + AES-256-GCM），渲染层只传口令与密文 |
| 打包版 CSP 继续靠 `onHeadersReceived` | Electron 官方：该方式对 `file://` 无效；改为构建期往 `index.html` 注入 meta（dev 仍走 header，保留 HMR） |
| 一次性修完 37 项再验证 | 分批闸门：每批 tsc/vitest/build + 独立审查通过后再进下一批 |

## Work items

| # | 类目 | 内容 | 状态 |
|---|------|------|------|
| W1 | P1 | 导出按 `SECRET_INTEGRATION_FIELDS` 全量置空 + 测试「导出 payload 无明文凭据」 | [x] |
| W2 | P1 | 加密迁移包：`electron/migration-package.ts`（scrypt + AES-256-GCM、版本标记、错误口令/tamper 失败）+ IPC + preload + 类型 + 设置页导出/导入 UI + 双语词条 + 单测 + 文档 | [x] |
| W3 | P1 | `main.ts:1129` 降级路径 return 补 `commits: localCommits()` | [x] |
| W4 | P1 | `qoder-usage.ts:261-273` 索引登记移到 `seen` 判定之后 + 回归用例（复制会话 + 流式同 id） | [x] |
| W5 | P1 | lockfile 刷新使 `js-yaml ≥ 4.3.2`（`npm audit fix` 或 `overrides`），复核 `npm audit --omit=dev` | [x] |
| W6 | P2 | 打包版 CSP：electron-vite 构建期注入 meta CSP；README 中英 + main.ts 注释同步；生产构建 CDP 验证脚本仍加载 | [x] |
| W7 | P2 | 主窗/island/background 加 `will-navigate`（+ `will-redirect`）守卫：只拦跨源（`file://` 再比路径），同源重载放行 | [x] |
| W8–W15 | P2 | 第 2 批 8 项（阈值输入、滚动锁、抽屉退场、焦点、加载态、套餐筛选、失败扫描、导入校验） | [x] |
| W16 | P2 | #31 `@lobehub/icons` 移到 devDependencies + 实测打包体积 | [x] 2026-12-31 手工迁移（npm 仍禁远端）：lockfile 根条目搬家 + `dev` 标记按可达性重算（958 个包中 889 个改 dev）；`npm ls --package-lock-only` 通过、`npm ci --dry-run --offline` 过了同步校验；asar 57.4 → 32.6 MB，包内无 lobehub/antd 条目 |
| W17 | P2 | #32 eslint（react-hooks） | [ ] 阻塞：同上（新依赖装不了） |
| W18 | P2 | #33 CI（push/PR：`npm ci` → tsc → test → build）+ `release-notes` needs 补齐三个构建 | [x] |
| W19 | P2 | #34 关闭 main/preload 的 sourcemap（`electron.vite.config.ts`） | [x] |
| W20 | P2 | #35 `noUncheckedIndexedAccess` 评估 | [x] 评估完成：195 处，结论暂不开启 |
| W21 | P2 | #36 补单测（csp / navigation / json-shape / fetch-errors / auto-refresh） | [x] |
| W22 | P2 | #37 依赖升级（Electron ≥ 44.9.1、`smol-toml` 等） | [ ] 阻塞：同上 |
| W23–W25 | P2 | 第 4 批 3 项（v0.11.8 尾巴：熔断后放行 close、`showErrorBox` 改异步、splash reduce 过渡与文档对齐） | [x] |

状态：`[ ]` → `[~]` 已改未审 → `[x]` 审查通过。

## Phases

| 阶段 | 包含条目 | Gate |
|------|----------|------|
| 1 安全与数据准确性 | W1–W7 | tsc/vitest/build 全绿 + 迁移包往返/错口令/篡改用例 PASS + 生产构建 CSP 验证 + reviewer 与 guard 无阻塞 |
| 2 交互与功能 | W8–W15 | tsc/vitest/build + CDP/人工验收对应交互 + reviewer 无阻塞 |
| 3 工程面 | W16–W22 | CI 新工作流实跑一次 + 打包体积对比 + reviewer 无阻塞 |
| 4 v0.11.8 尾巴 | W23–W25 | tsc/vitest/build + reviewer 无阻塞 |

## Affected behaviors

| 行为 | 类型 | 位置 |
|---|---|---|
| 普通导出剥离全部集成凭据 | modified | `src/pages/SettingsPage.tsx` |
| 新增加密迁移包导出/导入 | added | `electron/migration-package.ts`、`electron/main.ts`、`electron/preload.ts`、`src/globals.d.ts`、`src/pages/SettingsPage.tsx`、`src/i18n/dict.*.ts` |
| 降级扫描提交 Antigravity 游标 | modified | `electron/main.ts` |
| Qoder 复制会话去重 | modified | `electron/qoder-usage.ts` |
| 打包版渲染进程 CSP | added | `electron.vite.config.ts`（构建期注入）、`README*.md`、`electron/main.ts` 注释 |
| 应用窗口导航守卫 | added | `electron/main.ts`、`electron/island-window.ts`、`electron/background.ts` |
| 告警阈值改为草稿 + 失焦/回车提交 | modified | `src/pages/AlertsPage.tsx` |
| 抽屉滚动锁改锁页面滚动容器（引用计数） | modified | `src/lib/scroll-lock.ts`（新）、`src/components/beui/drawer.tsx`、`src/components/layout/AppShell.tsx` |
| 账号抽屉退场动画真正执行（常驻 + `open` 翻转） | modified | `src/App.tsx`、`src/components/account/AccountDrawer.tsx`、`src/components/beui/drawer.tsx` |
| 浮层焦点陷阱与焦点还原；Escape 只由最上层回答 | added | `src/lib/hooks/use-focus-trap.ts`（新）、`src/lib/hooks/use-dismiss.ts`、`src/components/beui/{drawer,select,confirm-dialog}.tsx`、`src/components/account/AddAccountMenu.tsx`、`src/components/layout/TopBar.tsx` |
| 告警岛键盘可达（Esc 关闭，指针/焦点在内时暂停自动消失） | modified | `src/components/layout/AlertIsland.tsx` |
| 首轮扫描前的加载态（与「真的为空」区分） | added | `src/lib/hooks/use-first-scan.ts`、`src/components/common/FirstScanState.tsx`（新）、四个页面 |
| 套餐筛选值改为语言无关的 provider id 集合 | modified | `src/pages/PlansPage.tsx` |
| 扫描失败时仍返回历史数据 + 脱敏错误串 | modified | `electron/main.ts`、`src/lib/agent-usage.ts`、`src/components/overview/LocalUsageCard.tsx` |
| 备份导入校验收紧（白名单、上限、整组拒绝） | modified | `src/lib/settings-import.ts` |
| 刷新间隔选项收敛到单一来源 | added | `src/lib/auto-refresh.ts`（新）、`src/pages/SettingsPage.tsx`、`src/components/layout/TopBar.tsx`、`src/lib/settings-import.ts` |
| 凭据硬规则措辞与实现对齐（不改逻辑） | modified | `AGENTS.md`、`docs/ARCHITECTURE.md` |

## Test plan

| # | 用例 | 输入/操作 | 预期 | 验证方式 | 结果 |
|---|------|-----------|------|----------|------|
| 1 (W1) | 导出无明文凭据 | 构造含全部集成字段 + provider key 的 settings，组装导出 payload | 全部凭据字段为空串；服务器地址里的 `user:pass@` 被去掉 | vitest（`settings-export.test.ts` 6 例，含编译期穷尽字段表） | PASS |
| 2 (W2) | 迁移包往返 | 口令加密导出 → 口令解密导入 | 凭据与设置逐字段相等 | vitest（crypto 模块） | PASS（另有 CDP 端到端：播种明文 key → 导出 → 擦除 → 导入恢复） |
| 3 (W2) | 错口令 / 篡改 | 换口令解密；改 1 字节密文后解密 | 明确失败，不产出部分明文 | vitest | PASS（含 tag/iv 篡改、非 v1 KDF 参数、空白口令、超长文本、封包大小上限） |
| 4 (W2) | 口令不入日志 | 跑一遍加密/解密 | 主进程与渲染层日志无口令/明文 | grep + 人工 | PASS（模块无日志调用；CDP 采集的渲染层 console 无口令/密钥） |
| 5 (W3) | 降级路径提交游标 | 读 `main.ts` 三处 return + handler 解构 | 三处都带 `commits` | 读码 + 现有扫描用例 | PASS（reviewer 独立复核） |
| 6 (W4) | Qoder 复制 + 流式 | 两根同 session、同 id 两行 | 只计最终一份 | vitest 新用例 | PASS（并做过变异检查：旧逻辑下该用例失败） |
| 7 (W5) | 高危依赖 | `npm audit --omit=dev` | `js-yaml` 不再在列 | 命令 | PASS（8→7；`overrides` 钉死精确 `4.3.2`） |
| 8 (W6) | 生产 CSP | 生产构建 + CDP 加载 | 脚本/样式加载成功、无 CSP 违规；`index.html` 含 meta | CDP + grep | PASS（meta 含 `form-action 'none'`；概览与趋势懒加载块均 0 违规） |
| 9 (W7) | 导航守卫 | 渲染层触发顶层导航到 https | 被阻止，窗口不离开本地页 | 读码 + 可选 CDP | PASS（CDP：外部导航与其它本地文件被拦；同页重载与 hash 路由正常；`window.open` 无新窗口） |
| 10 | 回归 | `npx tsc --noEmit`、`npm test`、`npm run build` | 全绿 | 命令 | PASS（tsc 干净；84 文件 / 1093 用例；build 成功） |
| 11 (W8) | 阈值输入不再逐键钳制 | 隔离实例、真实鼠标键盘：点进「用量预警」输入 100 | 字段显示 100、存储仍 90；失焦后存 100 | CDP（`verify-batch2.mjs`） | PASS（清空不写下限、失焦回填 100；Esc 丢弃草稿，存储不变） |
| 12 (W9) | 滚动锁锁的是页面容器 | 打开账号抽屉前后读 `[data-page-scroll]` 与 `body` 的内联样式 | `<main>` 变 `overflow:hidden`，`body` 不变；关闭后两者都恢复 | CDP | PASS（无滚动条时补偿宽度为空，符合预期） |
| 13 (W10) | 抽屉退场动画真的跑 | 打开抽屉 → Esc → 采样面板数量 | 面板存在约 420 ms 后才卸载（不是瞬间消失） | CDP 时间线 | PASS（1 → 0，t≈476 ms） |
| 14 (W11) | 焦点不逃出浮层 / Esc 只关最上层 | 抽屉打开后连按 14 次 Tab（含 Shift）；按 Esc | 焦点始终在面板内；Esc 后只剩该浮层关闭 | CDP | PASS（`tabEscapes: 0`；交替 Tab/Shift+Tab 只在相邻两个元素间乒乓，可达性改由第 25 行顺序 Tab 验证） |
| 15 (W12) | 首扫前显示加载态 | 冷启动直接进「用量统计」 | 显示 `正在首次扫描…` 而非空态 | CDP | PASS（告警页的同一门控未能在运行时观察到：一个账号的抓取不到 1 秒就结束，`window.desktopBridge` 被冻结无法挂起 `net:fetch`；该页在「已扫完且为空」时正确显示空态） |
| 16 (W13) | 套餐筛选跨语言保持 | 选中「按量计费」→ 顶栏切到 English | 仍是同一组卡片、触发器显示 `Pay-as-you-go`、不出现「筛选为空」 | CDP | PASS（1 张卡；`lang=en-US`） |
| 17 (W14) | 扫描失败仍带数据 | 单测：失败 + 有历史 | 返回历史 + `error`，不短路 | vitest | PASS |
| 18 (W15) | 导入校验 | 单测：未知 provider、原型 key、超上限、非白名单值、类型错误 | 逐项丢弃/整组拒绝，不写坏设置 | vitest（35 例） | PASS |
| 19 | 回归 | `npx tsc --noEmit`、`npm test`、`npm run build` | 全绿 | 命令 | PASS（tsc 干净；86 文件 / 1139 用例；build 成功） |
| 20 (round 1 P1) | Escape 逐层剥离 | 隔离实例：抽屉内打开区域下拉 → Esc → Esc | 第一次只关下拉、抽屉仍在；第二次关抽屉 | CDP（`verify-escape-layers.mjs`） | PASS（修复前实测两次 Esc 都无效） |
| 21 (round 1 P1) | 层序不被重渲染打乱 | 表单里打字（抽屉重渲染）后开确认框 → Esc | 关的是确认框，不是抽屉 | CDP | PASS |
| 22 (round 1 P2) | 叠层焦点陷阱不互抢 | 抽屉 + 未保存确认框 → Tab ×6（含 Shift） | 焦点只在确认框两个按钮间循环 | CDP | PASS（`outside: 0`） |
| 23 (round 1 P2) | 焦点归还 | 确认框关闭后；抽屉关闭后 | 焦点回到抽屉里的别名输入框，不是 `body` | CDP | PASS（渲染期捕获 + 下拉只在自身关闭时归还） |
| 24 (round 1 P3) | 退场副本不可交互 | Esc 后 8 次采样面板内容的 `pointer-events` / `inert` | 退场期间 `none` + `inert`，打开时 `auto` + 非 inert；退场后节点移除 | CDP | PASS（`exit` 里写 `pointerEvents` 与 `usePresence` 两种做法实测无效/有害，已弃用） |
| 25 (round 1 P2) | inert 子树不是 Tab 停靠点 | 抽屉内顺序 Tab ×12 + 反向 ×2（区域下拉处于关闭态） | 8 个不同停靠点；关闭态选项从不被聚焦；焦点不出抽屉 | CDP | PASS（`onOption: 0`、`escaped: 0`） |
| 26 (guard P2) | 脱敏覆盖面 | 16 个真实失败形态 + 边界 | 含空格路径、UNC、`~/`、带标签短凭据全部掩掉；诊断信息保留 | vitest（`scan-error.test.ts` 21 例） | PASS |
| 27 (reviewer P2) | 导入被拒分组有提示 | 备份里放一个坏 `integrations` + 坏阈值 + 非法 `autoRefreshMin`/`displayCurrency` | `onSkip` 恰好报告这四组；设置页出现提示 | vitest（新增 1 例）+ 读码 | PASS |
| 28 (W18) | CI 工作流语法与门禁 | 用 `js-yaml` 解析两份 workflow；核对 `needs` 与触发条件 | 两份 YAML 可解析；`release-notes` 依赖 `build` / `build-mac` / `build-linux`；`ci` 覆盖 push/PR 且步骤为 `npm ci` → `tsc` → `test` → `build` | node + js-yaml | PASS（**未在 GitHub 上实跑**：需要 push，未授权） |
| 29 (W19) | 主进程不再产出 sourcemap | 删掉旧 `.map` 后 `npm run build`；另做一次对照实验（不设 `sourcemap` 的旧配置） | `dist-electron` 下没有 `.map`；应用仍能启动到 `app-ready`；对照实验证明旧配置本就不产出 map | 命令 + CDP | PASS（工作区里原有的 `main.cjs.map` / `preload.cjs.map` 是历史构建残留，不是当前配置产出的——审查方指出后已用对照实验确认，注释与文档按此更正） |
| 30 (W19) | 重建后 CSP 与懒加载块 | 打包版 CSP 探针 | meta 含全部指令（含 `form-action 'none'`、`frame-src 'none'`）、0 违规、桥接可用、概览与趋势懒加载块正常 | CDP | PASS |
| 31 (W21) | 新增单测 | `npm test`；再做两次变异（去掉 `form-action 'none'`、去掉 `file://` 路径比较） | 6 文件 25 例通过；变异后对应 3 例失败 | vitest + 手工变异 | PASS |
| 32 (W21) | 回归 | `npx tsc --noEmit`、`npm test`、`npm run build` | 全绿 | 命令 | PASS（tsc 干净；92 文件 / 1165 用例；build 成功） |
| 33 (W20) | `noUncheckedIndexedAccess` 影响面 | `npx tsc --noEmit --noUncheckedIndexedAccess` | 记录报错数量与分布 | 命令 | PASS（195 处，见「第 3 批」节） |
| 34 (round 2 P3) | 资产校验的覆盖面 | 从 YAML 抽出真实 `run` 片段，用 `gh` 桩跑 6 组输入 | 完整 → 0；缺 mac `.zip` → 1；只有一个 `.exe` → 1；feed 版本是上一版 → 1；版本带引号 → 0；空资产列表 → 1 | `bash -e` + `gh` 桩 | PASS（失败时打印具体缺口） |
| 35 (round 2 P3) | 工作流权限与 action 钉版 | `js-yaml` 解析两份 workflow；`git ls-remote --tags` 核对 SHA 对应的版本 tag | workflow 级 `permissions: contents: read`；7 处 checkout 全部 `persist-credentials: false`；0 处可变 tag；13 处 SHA 注释写确切版本（checkout / setup-node = v4.4.0，upload-artifact = v4.6.2，均轻量 tag） | node + js-yaml + git | PASS |
| 36 (round 2 P3) | CSP 单测盲点 | `npm test`（`csp.test.ts`） | 通配符按 token 扫描（带引号的 `'*'` 也算）；dev 的指令名集合与打包一致且无重复；顺序不再当契约（排序后比较） | vitest | PASS |
| 37 (round 2) | 回归 | `npx tsc --noEmit`、`npm test`、`npm run build`；看 `dist-electron` 与 `dist/index.html` | 全绿；四个产物齐全且无 `.map`；打包 CSP meta 仍含 `frame-src 'none'` | 命令 | PASS（tsc 干净；92 文件 / 1165 用例；build 成功） |
| 38 (W23/W24) | 熔断后的 close 与异步对话框 | 隔离实例（`--user-data-dir` + `--remote-debugging-port=9333` + `--inspect=9339`）：CDP `Page.crash` ×4（60s 内）触发熔断；主进程 inspector 调 `win.close()` | 活渲染层时 close 仍被拦截（对照）；崩溃 1–3 自动重载；第 4 次不再重载；日志出现 `renderer crash loop`；枚举到原生错误框（`#32770`）；**对话框打开期间主进程定时器仍触发**；死渲染层下 close 放行、窗口销毁、应用留在托盘 | CDP + 主进程 inspector + Win32 `EnumWindows` | PASS（11/11；审查方另补 `gone` 复位探针 6/6：重载落地后 close 重新被拦截、重载进行中 close 放行）。**残留**：窗口销毁后错误框留在屏幕上（+4.2s 仍在），`app.quit()` 1ms 内退出、不阻塞主循环 |
| 39 (W25) | splash 在 reduce 下的实际行为 | 隔离实例页面：强制 `app-ready` 后分别读普通 / `Emulation.setEmulatedMedia reduce`；两阶段（时长 / 关掉过渡后比规则胜者） | 普通：过渡 0.4s、退场 `scale(1.02)`、logo 有动画；reduce：过渡 0.01ms（全局兜底胜出）、退场 `transform: none`、入场动画 `none` | CDP | PASS（10/10；旧文档写的「reduce 下 0.2s」实测为 0.01ms，已按实情改文档） |
| 40 (第 4 批) | 回归 | `npx tsc --noEmit`、`npm test`、`npm run build` | 全绿 | 命令 | PASS（tsc 干净；92 文件 / 1165 用例；build 成功） |

## Verification commands

```
npx tsc --noEmit
npm test
npm run build
npm audit --omit=dev
```

## 第 1 批审查发现与处置（round 1）

`reviewer`（`APPROVE_WITH_CONCERNS`）与 `guard`（`PASS`）均无阻塞项。逐条处置：

| 来源 | 发现 | 处置 |
|---|---|---|
| 两者 | 迁移包 KDF 低于 OWASP 建议（`N=2^15`） | 提到 `N=2^17/r=8/p=1`（`maxmem` 256 MB），实测单次派生约 0.3 s |
| 两者 | 解包接受任意 KDF 参数，越界组合落到 `failed` | 格式 v1 **钉死**一组参数，其它一律 `bad-package`；scrypt 不会再被恶意参数触发 |
| reviewer | 空白口令被接受 | `trim()` 后为空即 `weak-passphrase`（派生仍用原串，不静默 trim） |
| reviewer | 封包不检查大小，可能写出自己导不回去的包 | 封包前按 4/3 膨胀估算，超限 `bad-request` |
| reviewer | tag 校验失败时 `decipher.update()` 的部分明文未清零 | 失败路径 `head.fill(0)` |
| reviewer | 迁移导出未检查未解密状态，会封进本机 DPAPI 密文 | 导出前 `hasEncryptedKeys(settings)` 拒绝并提示（新词条 `migrationKeysLocked`） |
| reviewer / guard | 迁移导入先整读文件、且不捕获 `file.text()` / IPC 拒绝 | 先查 `file.size`，整段包 `try/catch` |
| reviewer | island / background 窗无 `setWindowOpenHandler` | 两窗补 `deny` |
| reviewer | `will-redirect` 守卫也拦浏览器发起的重定向（dev server 3xx 会白屏） | 守卫改为**只拦跨源**（`file://` 再比路径），同源重载放行；抽到 `electron/navigation.ts` |
| reviewer | meta CSP 注入找不到 `<head>` 时静默失败 | 注入后断言，找不到锚点或未生效即 `throw` 让构建失败 |
| guard | CSP 缺 `form-action` | 加 `form-action 'none'`（应用无 `<form>`） |
| guard | 导入口令框 `autoComplete="current-password"` 会邀请填入站点密码 | 改 `off` |
| guard | 普通导出可能带出服务器地址里的 basic-auth | 剥离 `user:pass@`，其余字节不动 |
| guard | 导出脱敏是 denylist，新增敏感字段会漏 | 加编译期穷尽字段表 + 用例断言「除白名单外无非空集成字段」 |
| guard | 架构文档「明文凭据只在主进程」与实现不符；`migration:pack` 实传明文 payload | `docs/ARCHITECTURE.md` §2/§4 已按实现改写 |
| guard | `overrides.js-yaml` 在 `^4.3.2` 内浮动且打包链未实测 | 钉死精确 `4.3.2`；打包链实测排到第 3 批 |
| reviewer | `overrides` 冗余（四个依赖方都接受 `^4.1.0`） | 保留：它保证重新生成 lockfile 时仍有安全下限 |
| guard | 渲染层常驻明文凭据（pre-existing，Deferred #8） | 不动架构；文档已如实描述，待主人决定是否改 `AGENTS.md` 硬规则措辞 |
| guard | Electron 44.0.0 有 8 条 advisory（`--omit=dev` 看不到） | 第 3 批 #37 升级，并加一条不 omit dev 的 Electron 专项审计 |
| guard | `smol-toml` moderate、`decode-uri-component` high（不在构建产物内） | 第 3 批依赖归类/升级 |
| reviewer | `migrationPassShort` 文案硬编码「8」 | 接受（渲染层不能引主进程常量；主进程才是判定者） |
| guard | dev 整页 HMR 刷新是否被守卫吞掉 | 已由「只拦跨源」解决；`location.href` 同页重载实测放行 |

## 第 2 批审查发现与处置（round 1）

`reviewer`（`REQUEST_CHANGES`，1 个阻塞项）与 `guard`（`PASS`，无阻塞）均已回报，逐条处置：

| 来源 | 发现 | 处置 |
|---|---|---|
| reviewer（P1，阻塞） | 两个 dismiss scope 并存时 Escape 谁都不回答（抽屉 + 下拉 / 抽屉 + 确认框 / 抽屉 + tooltip） | `isTopDismissScope` 改为「最后登记的层回答」；各登记方只在 `open` 翻转时登记（回调进 ref）；新增 `use-dismiss.test.ts` 7 例；CDP 实测逐层剥离 |
| reviewer | LIFO 会因内联回调重新登记而选错层（`AccountDrawer` 传内联 `onOpenChange` / `onCancel`） | 抽屉 / 下拉 / 确认框的 effect 依赖收窄到 `open`，回调走 ref |
| reviewer（P2） | 确认框与抽屉两个焦点陷阱互抢，Tab 卡在确认框第一个按钮 | `use-focus-trap` 维护 `activeTraps`：焦点落在别的 active trap 容器内时不干预；实测确认框内 Tab 在两按钮间循环 |
| reviewer（P2） | 浏览器模式（无 `desktopBridge`）下三页永远停在「正在首次扫描…」 | `useAgentScanPending` 在无桥接时直接返回 false（读码确认，**未在浏览器实跑**） |
| reviewer（P2） | 导入时 integrations / 阈值整组被拒，UI 却显示成功 | `readImportedSettings(raw, onSkip?)` 报告被拒分组；设置页两张卡显示 `text-warning` 提示（新词条 `prefs.importPartial`，中英同步）+ 新增单测 |
| reviewer（P3） | `ThresholdField` 回车提交两次 | Enter 只 `blur()`，由 `onBlur` 提交一次 |
| reviewer / guard（P3） | 退场副本仍可点 / 可聚焦 | 新 `exiting-inert.tsx`：外层 provider 传 `exiting`，退场副本内容 `inert` + `pointer-events: none`。`exit` 里写 `pointerEvents` 实测无效；`usePresence` 实测在抽屉已打开时也报 not-present（整个面板变 inert），两者都已弃用 |
| reviewer（P3） | `subscriptionOrder` 现在也过滤未知 key | 注释写明语义：来自更新版本的备份里本 build 不认识的卡不进顺序 |
| guard（P2） | 脱敏漏口：含空格路径、UNC、带标签的短凭据；`scan-error.ts` 未接线 | 新 `electron/scan-error.ts` + 21 例单测；`main.ts` 的 `scanFailureMessage` 与 per-client `skippedDetails` 都接它，`agent-model-list.ts` 的 `sanitize` 改为复用（消除两份正则） |
| guard（P2） | per-client `skippedDetails` 存原始 stderr，完全绕过脱敏 | 同上 |
| guard（P2） | 文档三处过度承诺 / 自相矛盾（`AGENTS.md` 明文回退条件与「唯一离开本机」；`ARCHITECTURE.md` 主进程行、§4 重复条、Authorization 构造位置） | 三份文档按实现改写；§4 合并重复条；模块清单补 `scan-error.ts` |
| guard（P3） | `useFocusTrap` 的可见性判断不排除 `inert` 子树 | `usable()` 增加 `closest('[inert]') === null`；实测关闭态下拉的选项从不被聚焦 |
| 我自查 | 确认框关闭后焦点落到 `body`（effect 里取「之前的焦点」时子组件 `autoFocus` 已抢走）；抽屉关闭时焦点被下拉的清理逻辑抢走 | 焦点陷阱改为**渲染期**捕获；下拉只在「自己关闭」时归还焦点；实测焦点回到抽屉里的输入框 |
| guard | `npm audit` 21 条（1 critical / 8 high，含 electron 44.0.0），全部既有；本批只改善 js-yaml | 第 3 批 #37 升级 |
| guard | 快照导入的 key 数无上限、普通备份导入无文件大小上限（本地自伤级） | 本轮不改：需手挑文件、不跨权限边界；记入后续项 |

round 2（只审新增 diff）：**已批准（有备注）**，无阻塞项。round 1 的 P1/P2 全部确认修复；三条 P3 已同批修掉：

| 来源 | 发现 | 处置 |
|---|---|---|
| reviewer round 2（P3） | 上一次导入的「部分跳过」提示在第二次导入失败时残留（`applyBackup` 在 `readImportedSettings` 返回 null 时先 `return`） | `applyBackup` 开头先清空 `importSkipped` |
| reviewer round 2（P3） | 某个 provider 的账号全部 malformed 时整段被静默丢弃，`onSkip` 没覆盖 | `readProviders` 返回 `dropped` id 列表，报告为 `providers` 分组；设置页标签用 `t.nav.accounts`；单测补一条 |
| reviewer round 2（P3） | `LABELLED_SECRET` 的裸 `key` 会抹掉非凭据诊断（`key: providers`、`cache key=…`） | 去掉裸 `key`，保留 `api[_-]?key` / `secret[_-]?key` / `private[_-]?key` / `pub[_-]?key`；新增 1 例断言「裸 key 不掩、key 形状的标签仍掩」 |
| reviewer round 2（备注，不改） | 渲染期写 ref 若遇 Suspense 丢弃渲染会漏记 `previous`（当前 ConfirmDialog 不 suspend）；Tooltip 与告警岛都不登记层，同时可见时一次 Esc 可能关两个；退场期间 backdrop 仍可点（幂等）；四个「最新回调」ref 可抽 `useLatest`（非必需）；`scan-error` 未覆盖 `%APPDATA%` / `/srv` / `/data` | 记录为残余风险 |

## 第 3 批（工程面）

**已实现并本地验证**：#33 CI、#34 sourcemap、#35 评估、#36 补单测。

**#34 的事实更正（审查方指出、我用对照实验确认）**：electron-vite 5.0.0 不给 app 构建设 `build.sourcemap`
默认值（CLI 的 `--sourcemap` 默认 `false`，其余走 Vite 默认 `false`），所以**旧配置的生产构建本来就不产出 map**——
工作区里看到的 `main.cjs.map` / `preload.cjs.map` 是历史构建残留。本次改动的实际效果是：生产构建把
`sourcemap: false` **显式写死**（不再依赖默认值）、`electron-vite dev` 显式写 `true`（主进程堆栈能指回源码），
`main` 在 `command === 'build'` 时清空共享的 `dist-electron`，`electron-builder.yml` 的 `files` 再加 `!**/*.map`
兜住任何残留。注释、测试说明与本文档已按此改写。

**#35 `noUncheckedIndexedAccess` 评估结论：暂不开启。** 开启后 `tsc` 报 **195 处**，分布集中在解析与汇总路径：
`electron/antigravity-quota.ts` 20、`src/lib/agent-usage.ts` 14、`electron/antigravity-usage.test.ts` 14、
`src/providers/volcengine.ts` 11、`src/lib/antigravity-quota.test.ts` 9、`electron/antigravity-usage.ts` 9、
`src/lib/overview.ts` 8、`src/components/common/SortableGrid.tsx` 8、`electron/grok-usage.ts` 8，其余分散在测试与小组件里。
这些位置多数是「取到 undefined 就回退」的既有写法，改成显式判空会触及额度解析与用量汇总的数据准确性——
本批不动，留作单独一批（配合单测一起做）。

**#32 / #37 阻塞：本机 npm 禁止远端抓取**（`~/.npmrc` 的 `allow-remote = "none"`，连 `npm install --dry-run`
都会在 `@tailwindcss/oxide-wasm32-wasi` 上报 `EALLOWREMOTE`）。这两条都需要装新包/升包，未绕过。主人放行后按下面执行（已按 guard 的评估修正）。

**#31 已于 2026-12-31 完成（手工迁移）**：npm 仍禁远端，所以直接改 `package.json`（依赖搬家）与
`package-lock.json`（根条目搬家，并按「从生产依赖可达」重算全部 `dev` 标记——含 `peerDependencies`
边，与 npm 的判定一致：958 个包中 889 个标为 dev）。验证：`npm ls --package-lock-only` 通过；
`npm ci --dry-run --offline` 越过同步校验（停在缓存缺包，属离线预期）；`npx tsc --noEmit`、`npm test`
（96 文件 / 1230 例）、`npm run build` 全绿；`electron-builder --win --dir` 产物 `app.asar` 57,399,124 →
32,553,070 字节（-43%），asar 内 lobehub/antd/ant-design 条目 5260 → 0；`npm ls --omit=dev` 不再列
`@lobehub/icons`。文档已写明 `npm ci --omit=dev` 无法构建渲染层。未在联网环境实跑 `npm ci` 与
`npm audit --omit=dev`，待主人放行后复核。

| # | 精确改动 | 命令与注意 |
|---|---|---|
| #31 | `@lobehub/icons` 从 `dependencies` 移到 `devDependencies`（只被 `src/**` 引用，渲染层已打进 bundle；`node_modules/@lobehub/icons` 实测 **48 MB**）。附带：`@lobehub/ui`、`antd`、`@lobehub/fluent-emoji` 是它的自动安装 peer，会一起变成 dev，`npm audit --omit=dev` 里 katex 链 5 条 low 与 `decode-uri-component` 1 条 high 应随之消失 | 用 `npm install --save-dev @lobehub/icons@5.16.0`（只搬家、不升版；不要手改 package.json 后再 install）；若要保留 `^` 范围，cmd / PowerShell 里必须加引号写成 `npm install --save-dev "@lobehub/icons@^5.16.0"`（`^` 在这两种 shell 里是转义符）；装完复核 lockfile 的 `dev` 标记与 `npm ci` 可重现；**`npm ci --omit=dev` 将无法构建渲染层**，需在文档写明；用 `npx asar list release/win-unpacked/resources/app.asar | grep lobehub` 确认包内已无它并对比体积 |
| #32 | 新增 devDependencies：`eslint`、`eslint-plugin-react-hooks`、`typescript-eslint`；加 `eslint.config.js`（flat config，非类型感知）+ `"lint": "eslint ."`；`ci.yml` 的 `verify` 加一步 `npm run lint` | `npm install --save-dev eslint eslint-plugin-react-hooks typescript-eslint`；**不要用 `--force` / `--legacy-peer-deps` 解 peer 冲突**（先核 eslint 9 与 react-hooks 的 flat 配置名、typescript-eslint 对 TS 5.8 的 peer 范围）；eslint 必须 ignore `dist`、`dist-electron`、`release`、`.devflow`，否则扫生成物会让 CI 假失败 |
| #37 | `electron` 升到 44 系列最新补丁（**44.12.0**；audit 显示受影响区间是 `44.0.0-alpha.1 - 44.9.0`，44.12.0 已出区间） | `npm install electron@44.12.0` → `npm audit`（**不要只看 `--omit=dev`**：Electron 是 devDependency 但二进制随包分发）→ `npm audit fix` 只用非 `--force` 形式且先 `--dry-run`（**`--force` 会把 `electron-builder` 从 26.15.3 降级到 25.1.0，破坏发布链**）→ 复核 `npm ls electron` 实际解析版本 → 读 44.9.1–44.12.0 的 release notes → 真机冒烟（safeStorage 读写、`net.fetch`、`shell.openExternal`、`window.open` 守卫、electron-updater）。三条分开改 lockfile、分开提交，便于审查与回滚 |

## 第 3 批审查发现与处置（round 1）

`reviewer`（`APPROVE_WITH_COMMENTS`，无阻塞）与 `guard`（`PASS`，无 P0/P1）均已回报，逐条处置：

| 来源 | 发现 | 处置 |
|---|---|---|
| reviewer（P2） | #34 的动机陈述与事实相反：旧配置的生产构建本就不产 map，注释与测试说明会误导维护者 | 用对照实验确认（不设 `sourcemap` 的旧配置构建后 `dist-electron` 无 map）；注释、测试 docstring、本文档与 `docs/development.md` 全部按事实改写 |
| reviewer（P3） | `vite-config.test.ts` 没钉住 `emptyOutDir: false`（preload 若被改回默认 `true` 会清空共享目录，而 `npm run build` 仍 exit 0） | 补 4 条断言：main 在 build 时清空、dev 时不清、preload 两种命令都不清 |
| reviewer（P3） | 直接 import 根配置把两个 import 期副作用带进单测（`setDefaultResultOrder`、`readFileSync('package.json')` 依赖 cwd） | `package.json` 读取改为 `path.resolve(__dirname, 'package.json')`（`vite.config.ts` 同步） |
| reviewer（P3） | CI job 没有 `timeout-minutes`（默认 6 小时） | `verify` 加 `timeout-minutes: 30` |
| reviewer（nit） | `release-notes` 的注释措辞不准（draft 不会「说 published」） | 改为「notes 必须等每个平台的资产都上传完才出现」 |
| reviewer（nit） | 函数形式的 `return {}` 未重排缩进 | 已按 2 空格重排 |
| reviewer（nit） | `setup-node` 未开 `cache: npm` | 不改：只影响时长，加缓存会多一个失败面 |
| guard（P2） | 关闭 sourcemap 后旧 `.map` 会残留（`emptyOutDir: false`），并被 electron-builder 打进安装包——正好抵消 #34 | `main` 在 `command === 'build'` 时清空 `dist-electron`；`electron-builder.yml` 的 `files` 加 `!**/*.map` 兜底 |
| guard（P2，pre-existing） | release 工作流把签名证书与可写 `GH_TOKEN` 暴露给 `npm ci` 的安装脚本 | 去掉 workflow 级 `env`/`permissions`；`GH_TOKEN` 与 `CSC_*` 只放在真正需要的步骤（三个 Package and publish + 两个 `gh` 步骤）；按 job 收敛 `permissions`（test 为 `contents: read`） |
| guard（P3） | 官方 action 按可变 tag `@v4` 引用 | 三个 action 全部钉 commit SHA 并注明版本（`checkout 11d5960a…`、`setup-node 49933ea…`、`upload-artifact ea165f8d…`） |
| guard（P3） | checkout 默认 `persist-credentials` 会把 token 写进 runner 的 `.git/config` | 所有 checkout 加 `persist-credentials: false` |
| guard（P3） | `release.yml` 把 `${{ github.ref_name }}` 直接内插进 `run:` | 改为 job 级 `env: TAG`，脚本里一律 `"$TAG"` |
| guard（P3，pre-existing） | `release-notes` 只校验三个 job 成功，不校验资产真的在 draft 上（上传步骤是 `if-no-files-found: warn`） | 写 notes 前加一步「检查 draft 含三平台资产」，缺一即失败；该 shell 片段已在本地用「完整 / 缺 mac」两组输入验证过（exit 0 / exit 1） |
| guard（P3） | `csp.test.ts` 三个盲点：没断言指令集合恰好相等、解析器对重复指令取最后一条而浏览器取第一条、dev 的 connect-src 没断言只含本机来源 | 改为断言指令名序列与集合完全相等 + 无重复 + 禁止 `*`/`http:`/`https:`/`ws:`/`unsafe-eval`；dev 的 connect-src 逐 token 断言 |
| guard（P3） | `navigation.test.ts` 值得补的绕过形态 | 补 `will-redirect` 到其它本地文件、`../` 与 `%2e%2e` 穿越、`data:`/`blob:`/`javascript:`/`about:blank`、同主机不同端口、`getURL()` 为空时 fail-closed |
| guard（P3） | 全仓无 iframe/webview，CSP 却没写 `frame-src`（会回退到 `default-src 'self'`） | 加 `frame-src 'none'`；CSP 探针复验 0 违规 |
| guard（P2，pre-existing） | Electron 44.0.0 命中 8 条 high advisory | 属 #37（阻塞于本机 npm 策略），命令见上表 |

round 2（只审新增 diff）：`reviewer`（`APPROVE_WITH_COMMENTS`，无阻塞）与 `guard`（`PASS`，无 P0/P1/P2）均已回报，round 1 的 P2 全部确认闭合。逐条处置：

| 来源 | 发现 | 处置 |
|---|---|---|
| reviewer（P3） | `electron-builder.yml` 的注释与本轮配置相反（仍说 main/preload 都是 `emptyOutDir: false`） | 注释改为如实描述：`npm run build` 会清空 `dist-electron`；真正会留下 map 的是 `electron-vite dev`（写 map 且不清目录），不先 `npm run build` 就直接打包会把它们带上 |
| guard（P3） | `release.yml` 没有 workflow 级默认 `permissions` | 加 `permissions: contents: read`；需要发布的 job 各自覆盖为 `contents: write` |
| reviewer / guard（P3） | `prepare-release` 的 checkout 没关 `persist-credentials`（该 job 是 `contents: write`） | 加 `persist-credentials: false`，注释写明 `gh` 需要仓库上下文、token 来自步骤级 env |
| guard（P3） | 资产校验没覆盖 mac 的 `.zip`、没要求两个 `.exe`、没核对 `latest*.yml` 的版本 | 加 `'*.zip'`；要求 ≥2 个 `.exe`（NSIS 安装包 + portable）；`gh release download` 三个 feed 后比对 `version:` 与 `${TAG#v}`（引号与空格都剥掉）。该片段从 YAML 抽出后用 `gh` 桩跑了 6 组输入 |
| guard（P3） | `csp.ts` 注释说 `frame-src` 不回退 `default-src`（事实相反） | 改为如实描述：`frame-src` 回退 `child-src` 再回退 `default-src`，所以只有 `default-src 'self'` 时会允许同源框架，`'none'` 才是收紧 |
| guard / reviewer（P3、nit） | `csp.test.ts`：通配符只按子串 `' *'` 扫（漏掉带引号的 `'*'`）；dev 没断言指令集合与打包一致；把指令顺序当契约（CSP 顺序无语义） | 改为按 token 扫描任何含 `*` 的值；dev 断言指令名集合与打包一致且无重复；顺序断言改为排序后比较 |
| guard / reviewer（nit） | action 注释只写 `# v4`，与确切版本对不上 | `git ls-remote --tags` 核对后改为 `# v4.4.0`（checkout、setup-node）与 `# v4.6.2`（upload-artifact） |
| guard（P3） | 计划文档 #31 的命令里 `^` 在 cmd / PowerShell 是转义符 | 改为 `@5.16.0`（只搬家不升版），并给出带引号的 `^` 写法 |
| guard（建议，未采纳） | 加 `.github/dependabot.yml` 周更 `github-actions` 钉版 | 未做：它会在仓库里开 PR，属对外行为，等主人决定 |
| reviewer（纠正） | 它 round 1 把本轮引入的 `!**/*.map` 误标为 pre-existing | 已在 round 2 接受纠正（`git diff` 证实 HEAD 没有这一行） |

两份报告的残余风险（未变）：`gh release view <tag>` 对 draft 的可见性依赖 gh 的回退匹配（`prepare-release` 原有逻辑同样依赖它）；两份 workflow 都**未在 GitHub 上实跑**（需要 push，未授权），首次实跑若红，优先怀疑测试对本地 git 忽略目录（`.tmp/`、`.devflow/`、已有 `dist/`）的依赖。

## 第 4 批（v0.11.8 尾巴）

**已实现并本地验证**：W23 熔断后放行 close、W24 `showErrorBox` 改异步、W25 splash reduce 过渡与文档对齐。

**W23 熔断后放行 close**（`electron/main.ts`）：`registerRendererRecovery` 现在返回「本窗口渲染层是否已消失」的读取器（`render-process-gone` 置位、`did-finish-load` 复位）。`close` 拦截原本把关闭请求转给渲染层的自绘「托盘 / 退出」对话框，而渲染层已经死了就永远没人回答——熔断后用户会被困在一个关不掉的空白窗口上。现在 `rendererIsGone()` 为真时不再 `preventDefault`：先 `rememberBounds` 保住窗口矩形，然后放行，窗口销毁、应用留在托盘，托盘「显示」会重建一个全新渲染层。`closed` 里顺手把模块级的 `pendingCloseRequest` 归零，否则它会漏到下一个窗口、在用户没要求时弹出关闭对话框。放行范围是**渲染层消失期间**——不只是熔断后，崩溃 1–3 次后的自动重载进行中也放行（实测：重载窗口内 `close()` → 窗口销毁、应用留在托盘）；重载落地后 `did-finish-load` 复位，close 重新被拦截（审查方补跑 6/6）。熔断的 60 秒滑动窗口 `crashTimes` 是模块级、**跨窗口累计**：托盘重建的窗口若在 60 秒内再崩一次会立即再次熔断（pre-existing，本批未改）。

**W24 `showErrorBox` 改异步**（`electron/main.ts`）：`dialog.showErrorBox` 是同步调用，会一直阻塞主进程直到对话框被关掉——托盘、定时器与退出序列都卡在它后面。改为 `dialog.showMessageBox(win, { type: 'error', … })`（挂在主窗口上），失败路径只记日志。文案仍是刻意硬编码的双语单串（崩溃路径拿不到 locale）。**实测残留**：窗口在对话框打开期间被销毁时，对话框**不会**随之关闭，会留在屏幕上直到用户点掉；它不阻塞主循环（定时器照常触发），也不阻碍 `app.quit()`（1ms 内退出）。Electron 没有以编程方式关闭 message box 的 API，代码侧没有「修法」——审查方判定可接受，按文档修正处理。

**W25 splash reduce 过渡与文档对齐**：`src/index.css` 的全站 `prefers-reduced-motion` 兜底用的是 `!important`，把 `index.html` 里 splash 自己的「reduce 下 0.2s 过渡」压成了 0.01ms——而 `docs/DESIGN_SYSTEM.md` 与 `src/lib/splash.ts` 的注释都还写着 0.2s（实测确认：reduce 下 `#root` / `#splash` 的 `transition-duration` 是 `1e-05s`）。**按已上线的行为对齐文档**：删掉那条**时长部分**已被全局兜底覆盖的 `transition` 声明（`transition-property: opacity` 仍生效；删除后 `transform` 以 0.01ms 过渡，可见行为无差别），reduce 下只保留 `transform: none`（位移与缩放归零，并补上 `html.app-ready #splash` 让退场也不缩放），过渡交给全局兜底（等同硬切）；文档与注释同步改成实情。若更想要 0.2s 的柔和淡入，可在 `index.html` 的 reduce 块里把过渡写成 `!important`（同为 `!important` 时选择器更具体者胜），但那会与「全站 CSS 过渡压到 0.01ms」的兜底规则相冲突——列为待主人裁决的选项，本轮未做。

## 第 4 批审查发现与处置（round 1）

`reviewer`（**批准，附带意见**，无阻塞）：三项机制在 Electron 44 / Chromium 语义下成立；`gone` 的置位/复位覆盖了崩溃与重载两条路径（它补跑了「重载落地后 close 重新被拦截」这一步，6/6）。逐条处置：

| 来源 | 发现 | 处置 |
|---|---|---|
| reviewer（P2） | 计划文档写「窗口销毁时对话框随之消失」，实测为假（孤儿对话框） | 已按实情改写（见 W24 段）；代码侧无修法（Electron 没有关闭 message box 的 API），判定可接受 |
| reviewer（P3） | 重载进行中（崩溃 1–3 之后、`did-finish-load` 之前）close 也放行，比「熔断后」宽 | 文档补写放行范围；`docs/ARCHITECTURE.md` 的「渲染层已消失期间」本来就准确 |
| reviewer（P3，pre-existing） | 渲染层**挂起而非消失**（`unresponsive`）时 close 仍被拦截，用户困在关不掉的无响应窗口上 | 记入后续项：建议 `unresponsive` 后起 5–10s 定时器，到期仍无响应则放行；或同一窗口第二次 close 请求时放行 |
| reviewer（P3，pre-existing） | `crashTimes` 跨窗口累计：托盘重建的窗口 60 秒内再崩一次会立即再熔断 | 文档补写；行为可接受（用户已能脱身） |
| reviewer（nit，pre-existing） | `electron/main.ts:144-145` 注释说「关闭到托盘会销毁窗口与渲染层」，实际是 `hide()` | 不顺手改（跨批次、pre-existing），记入后续项 |
| reviewer（nit） | W25 的「已失效」措辞略过：全局 `!important` 只压掉 `transition-duration`，`transition-property: opacity` 仍生效 | 改为「时长部分被覆盖，可见行为无差别」 |
| reviewer（探针弱点） | 我的崩溃探针没验「重载后拦截恢复」；`pageTarget()` 应排除 `#/island`、`#/background`；splash B 阶段量不到「揭开前 `#root` 无 6px 偏移」 | 审查方补跑 6/6 已补上；其余两条记为探针精度问题，不影响结论 |

残余风险：macOS（sheet）与 Linux（GTK）下「父窗口在对话框打开期间被关闭」的行为未验证（只在 win32 实测）；三项都没有自动化测试，只有探针脚本（`.tmp/`，不入库）。

## 本轮额外改动（主人要求，不在审查报告内）

侧栏快速切换不连贯（`src/App.tsx` 的 `PageLayer` + `src/components/layout/Sidebar.tsx`）：`AnimatePresence mode="popLayout"` 在 5 次连点（间隔 100 ms）时让 5 个页面包装器同时存活、退场全部拖到停止点击后同一帧才结束（末次点击后 689 ms 才稳定）。改为**两个固定槽位**（新页进空闲槽、被替换的页留在自己槽里淡出且实例不重建、新导航丢弃还在淡出的旧副本；退场副本 `pointer-events:none` + `inert` + `aria-hidden`），去掉进场 60 ms 延迟；胶囊重定向时把当前速度交给新弹簧。实测并存数封顶 2、210 ms 稳定、每个页面都在被替换前达到满透明度；reduced-motion 路径无位移、197 ms 稳定。`docs/DESIGN_SYSTEM.md §7` 与 `docs/ARCHITECTURE.md` 已同步。

`AGENTS.md` 凭据硬规则措辞（主人裁决「只改措辞、不改逻辑」）：原文「明文凭据只在主进程」与实现不符——启动水合会把每个密钥解密进渲染层状态，渲染层自己拼 provider 的 `Authorization` 头。改写后如实写明：磁盘上是 `enc:v3:` 密文、主进程持有并解密、**渲染层在会话期间持有明文副本**、渲染层是可信边界的一部分（自有 bundle、sandbox、无远程页面）、CSP 与导航守卫是纵深防御而非外带边界、卡片的「显示」开关只翻转 input 类型不取数、唯一把凭据写进可携带文件的路径是口令封装的迁移包（普通导出剥离凭据；凭据另外只会去它所认证的 provider 请求与用户配置的推送 webhook）。round 1 审查指出两处仍不准确（明文回退还发生在 safeStorage 不可用时；「唯一离开本机」与 provider 请求/webhook 推送矛盾），已按实现再改一轮。`docs/ARCHITECTURE.md` §2/§4 与 `src/globals.d.ts` 注释同批同步。

**侧栏切换「迟滞」归因与修法（2026-12-03，主人反馈）**：隔离实例 + 真实鼠标事件测量。结论：**侧栏高亮本身不掉帧**（悬停滑动中位 6.9ms、最大 8–27ms、0 longtask；`height` 弹簧只在高度真的变化时才触发布局）；「迟滞」来自页面提交——点击后 18–60ms 才提交（40 账号的账户页 36–60ms；账号行的 `layout="position"` 不是主因，reduce 模式关掉它反而更慢），而高亮原本由 `view` 变化后的 layout effect 启动，于是点击后有几十毫秒屏幕完全不动。修法（`src/components/layout/Sidebar.tsx`）：**点击处理函数里就启动高亮滑动**（`glidedTo` ref 防止 layout effect 重复启动；提交没追上时早退，避免折叠/语言切换把它 snap 回旧项）。实测：页面提交时高亮已走完行程的 6–23%（改前 0%），提交前主线程让 2–3 帧；帧统计与提交延迟不变（最长帧 36–38ms 仍在挂载那一下、0 longtask）。**未改**：弹簧参数与页面 220ms 入场过渡——若仍觉得慢，可选把入场缩到约 150ms（设计变更，待主人定）。

独立复核（reviewer，批准、附带意见）后按最小修法补了两处：① 早退只在 hash 仍指向 `pending` 时成立（`parseHash() === pending`），否则视为导航被取代，清零并正常重定位——否则 `glidedTo` 残留会封锁后续程序化 / 后退前进导航的高亮重定位（P2）；② `resize` 判断提到 `already` 之前，折叠 / 语言切换落在提交窗口内时直接 `snapTo`，避免弹簧把高亮拉到旧布局坐标（P3）。复测：提交时高亮已走完行程的 7–32%（账户管理 20–32%、服务商 8–16%、套餐 7–10%），帧统计与提交延迟不变。

**深色主题改中性深灰（主人裁决 A，2026-12-03）**：原 `#0b0b12` 近黑且带蓝紫调，卡片只比底色高 1.08:1。改为 background `#17181c` / card `#1f2126` / muted `#262930` / border `#30333b` / border-strong `#40444e` / foreground `#f2f3f5` / muted-foreground `#a1a6b3` / subtle `#6c7080` / popover `#23262d` / accent-soft 0.18；`offline` 同步提到 `#6c7080`（原 `#4b4b63` 在新底色上只有 2.10:1）。对比度实测：前景 15.98、muted 7.28、accent-text 8.90、danger 6.41，`subtle` 由 3.02 升到 3.60。同步改：`src/index.css` 的 `:root.dark`、`DESIGN.md` 镜像、`electron/tray-prefs.ts` 的 `WINDOW_BACKGROUND.dark`（有单测钉住两者相等）。实例验证 6/6（启动即 dark、body 实际绘制 `rgb(23, 24, 28)`、浅色块未动）。**未动**：`--color-island`（`#0b0b12`，两主题共用的覆盖层表面，若与新底色不协调再单独定）、图表与 stack 色阶（相对顺序不变，绝对对比度降约 8%）。主人同时裁决：页面入场过渡保持 220ms；崩溃提示框保留模态框（孤儿残留写进文档）。

**Agent 图标填满盒子、去掉底色（主人要求，2026-12-03）**：`agentMark` 原本在 32px 的 `bg-muted` 圆角盒里只放 16–20px 的图标（账号使用情况卡是 28px 盒 + 16px 图标），所以图标显得小。改为：`AGENT_ICONS` 变成「按尺寸渲染」的函数表（`.Color` 的尺寸写在 svg 的 width/height 属性里、`.Avatar` 写在内联 style 里，CSS 压不过，必须把尺寸传进去），`agentMark(client, invertKimi, size, className?)` 用同一个 `size` 同时决定盒子与图标；**品牌标记不再画底**（自带颜色 / 瓦片 / 应用图标），只有无图标的字母兜底保留 `bg-muted` 瓦片（裸字母不成其为 logo）。调用点：列表 32、账号卡 28。实例实测 12 个图标全部 32×32、外层背景 `rgba(0,0,0,0)`。残留：浅色主题下个别多色标记里的白色笔画会融进卡片（实测 Gemini / Qwen 的填充含 `#fff`）；`.Avatar` 的黑圆在深灰卡片上轮廓很淡，靠白色字形识别。实测覆盖：本地 Agent 用量 12 个 @32px、账号使用情况 3 个 @28px（ZCode / DSH / OpenCode），外层背景均为 `rgba(0,0,0,0)`；只有「无图标的字母兜底」路径未触发（本机 agent 都有图标）。

图标改动的独立复核（reviewer，`APPROVE_WITH_COMMENTS`，无阻塞）：键集合与基线一致（24 个）、两个调用点尺寸与原盒子一致（32 / 28）、`AGENT_ICONS` 无外部消费者。逐条处置：① **P3-1 已修**——PNG 标记从 `width/height` 属性改成内联 `style`（Tailwind preflight 的 `img { height: auto }` 会压掉 presentational 属性，现在三个 128×128 正方形只是碰巧正确）；实测 4 个 PNG 标记 32 / 28 与盒子一致。② **P3-2 不做**——`vitest.config.ts` 明确单元测试只跑纯逻辑（node 环境），而 `agentMark` 一 import 就会把 `@lobehub/ui`（`.Avatar` → `IconAvatar` → `Center`）整条链拖进来；契约由类型 + 实例 DOM 实测保证。③ nit：`AGENT_ICONS` 的 `export` 没有外部消费者（pre-existing，不顺手改）。④ **nit（pre-existing，已裁决）**：Kimi 的 `invert` 注释写「白 K 配深色瓦片」，但 lobehub 5.16.0 的 `Kimi/Color` 是 `#1783FF` + `#fff` 两条路径、**没有底瓦片**——浅色主题下 `invert` 会把蓝翻成橙。主人 2026-12-03 看实机截图后确认浅色下渲染正常（黑 K + 橙点），**保留 `invert`、不改**；注释措辞与实现不符这点已在额度卡那一轮顺手改准（见下）。

**额度卡品牌 logo 统一（主人「统一」要求，2026-12-03）**：13 张额度卡各自画了「32px `bg-muted` 圆角盒 + 20px 图标」，与 `agentMark` 改前同款；`LocalQuotaCard` 的 9 个本地来源更只有 `size={16}`（`.Avatar` 的宽高写在内联 style 里，CSS 压不动，所以实际就是 16px）。改为：盒子去掉 `bg-muted`、图标填满 32px——`.Color` / `.Avatar` 一律传 `size={32}`，盒子保留 `[&>svg]:h-full [&>svg]:w-full`，两张内置 PNG 从 `h-5 w-5` 改 `h-full w-full`。涉及 `AmpQuotaCard` / `AntigravityQuotaCard` / `ClaudeQuotaCard` / `CodexQuotaCard` / `DevinQuotaCard` / `GeminiQuotaCard` / `GrokQuotaCard` / `KimiQuotaCard` / `QoderQuotaCard` / `TraeQuotaCard` / `TraeIntlQuotaCard` / `OpenDesignQuotaCard` / `LocalQuotaCard`；各卡原有的 `ref={brandRef}`（`useStripSvgTitle`）与 Kimi 的浅色 `invert` 逻辑不变。**未动**：字母兜底（Factory 的 `F`、本地用量表的 `…`）保留 `bg-muted`；`ProviderLogo`（`KpiRow` 的 `h-8 w-8 bg-muted` + `imgClassName="h-4 w-4"`，账户抽屉与套餐页共用）本轮不改——跨页面组件且带 `logoDarkInvert` 语义，要改需单独定。

验证（额度卡要账号才渲染，隔离实例里没有，所以不做实例 DOM 实测，改用 SSR + 静态审计）：临时 vitest 配置（`.tmp`，不进 `npm test`）用 `react-dom/server` 按 `size=32` 渲染每个标记，读真实填充（纯色 + 渐变 stop），对浅卡 `#ffffff` / 深卡 `#1f2126` 与旧瓦片 `#e7e8ef` / `#262930` 算 WCAG 对比度（阈值 1.3 视为融底）。结果：11 个 `.Color` 标记 svg 全部 32×32，两种主题都有可见颜色，**无回归**（Antigravity 浅色 5/8、Codex 浅色 3/4 与旧瓦片相同；Trae 浅色由 0/1 变 1/1）；7 个 `.Avatar` 是自带圆形瓦片（内联 `background` + 白色字形），`size=32` 生效；jetbrains.png 两种主题可见 98.1% / 100%。**顺带修掉一处原本就存在的缺陷**：OpenDesign 内置 PNG 是纯黑图形（不透明像素 75.6% 全部近黑），深色主题下在旧灰瓦片上就已 0% 可见——加 `dark:[&>img]:invert`（`@custom-variant dark` 走 `.dark` 类）。`npx tsc --noEmit` 0 错误、`npm test` 92 文件 / 1165 测试通过。

额度卡 logo 改动的独立复核（reviewer，`APPROVE_WITH_COMMENTS`，无阻塞）：机制在 13 处全部成立——`.Color` 的 `size` 写进 svg 属性、盒子 CSS 再覆盖成 100%（等价）；`.Avatar` 渲染成 div（内联 `width/height: 32`），`[&>svg]` 不命中、尺寸全靠 `size`；两张 PNG 的 `h-full` 在 `@layer utilities`，压过 preflight 在 `@layer base` 的 `img { height: auto }`；盒子 `rounded-lg + overflow-hidden` 不会裁到 32px 内切的圆形瓦片。无过拟合（`[&>svg]:h-5` 全仓清零、`SOURCES` 未导出、字母兜底保留）；没有更小的做法（抽共享 `BrandBox` 要新抽象且 13 处仍要改）。逐条处置：① **P3 盒子 class 重复 13 处（pre-existing 结构）**——本轮不抽共享组件，记为后续项（主人接下来要重做 logo，届时一起定）；② **P3 OpenDesign 实心黑色方块填满后视觉偏重**——不改，已报给主人；③ **P3 `KpiRow` 的 `ProviderLogo` 仍带底不填满**——本轮明确排除，要统一需单独处理它的 `imgClassName` 机制；④ **P3 品牌盒样式无自动化保护**——不补测试（`vitest.config.ts` 只跑纯逻辑，临时审计脚本已删），记为后续项；⑤ **两条 nit 已修**——`agent-brand.tsx` 的 Kimi 注释原写「白 K 配深色瓦片」，改为如实描述（`Kimi.Color` 是蓝 K + 白点、无瓦片，浅色 `invert` 后是黑 K + 橙点）；`docs/DESIGN_SYSTEM.md` §1.1 的「`.Avatar` 只能缩成 16–20px 方块」已过时，改为「宽高写在内联 style、尺寸只能靠 `size` 给」；⑥ **nit 冗余**——`[&>svg]:h-full` 与 `size={32}` 对 `.Color` 等价，保留 CSS 作防御（`.Avatar` 没有 CSS 兜底）。未验证项：浏览器里 `height: 100%` 的实际布局只有规范推断 + 主人实机目检（正常）。

## Deferred

| 项 | 为什么本轮不做 | 何时该回来 |
|---|---|---|
| 渲染层不常驻明文凭据（#8） | 根治需把请求签名搬进主进程，属架构改动；主人裁决：**本轮只把 `AGENTS.md` 硬规则措辞改成与实现一致**，不动逻辑 | 单独立项 |
| `net:fetch` 收敛为 https-only + 私网拒绝（nit） | 现有 provider 全为 https，但改动面大 | 下一轮安全加固 |
| 帧率类（backdrop-blur / goo filter / 岛布局动画） | 本轮无实测预算 | 需要时按 W7 口径单独量 |
| 备份导入的两处资源上限（普通备份无文件大小上限；快照导入的 key 数无上限） | guard 标为本地自伤级：需手挑文件、不跨权限边界；迁移包入口已有 24 MB 上限 | 与第 3 批的导入加固一起做 |

## Rollback

按批次独立提交（未获授权前不提交）；每批可单独 `git revert`。迁移包是新文件 + 新 IPC，回滚只需删调用与文件。lockfile 刷新可 `git checkout package-lock.json && npm ci` 复原。

## Phase log

| 阶段 | 日期 | 证据 | 结论 |
|------|------|------|------|
| 1 安全与数据准确性 | 2026-12-03 | W1–W7 实现 + 上表 10 项验证 + reviewer / guard round 1（均无阻塞） | 实现完成并过审；round-1 的发现已逐条处置（见下）；**未提交**，等主人授权 |
| 2 交互与功能 | 2026-12-03 | W8–W15 实现 + 上表 11–27 项验证（含隔离实例真实鼠标键盘）+ reviewer round 1（`REQUEST_CHANGES`，1 阻塞已修）/ guard（`PASS`）+ reviewer round 2（**已批准**） | 阻塞项与全部 P2/P3 已修并复验；三条 round-2 P3 同批修掉；**未提交** |
| 3 工程面 | 2026-12-03 | W18–W21 实现 + 上表 28–37 项验证 + reviewer round 1（`APPROVE_WITH_COMMENTS`）/ guard round 1（`PASS`）+ reviewer round 2（`APPROVE_WITH_COMMENTS`）/ guard round 2（`PASS`） | #33/#34/#35/#36 完成并本地验证；两轮审查的 P2/P3/nit 已全部修掉（含 #34 动机更正、旧 map 残留兜底、CI/release 凭据收敛与钉 SHA、资产校验加强、测试盲点、`frame-src 'none'` 与注释更正）；#31/#32/#37 因本机 npm 禁远端抓取而阻塞，改动与命令已写清；**未提交** |
| 4 v0.11.8 尾巴 | 2026-12-03 | W23–W25 实现 + 上表 38–40 项验证（隔离实例 11 项崩溃/close 探针 + 10 项 splash 两阶段探针） | 三项完成并过审（reviewer 批准、无阻塞；发现已逐条处置，见上表）；**未提交** |
