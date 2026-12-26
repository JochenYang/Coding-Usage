<p align="center">
  <img src="./assets/images/banner_cn.png" alt="Coding Usage" width="100%" />
</p>

<h1 align="center">Coding Usage · 多平台 AI 用量面板</h1>

<p align="center"><a href="./README.en-US.md">English</a> | 中文</p>

<p align="center">一个 Windows 桌面应用，统一查看<strong>本地 AI 编程工具的真实用量</strong>与<strong>各家服务商的套餐配额、账户余额、官方订阅额度</strong>。</p>

<p align="center">纯本地 · 无后端 · 无追踪 · 密钥经系统密钥环加密，永不上传</p>

<p align="center">
  <img src="https://img.shields.io/badge/Electron-44-47848F?style=flat-square&logo=electron" alt="Electron" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind" />
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-green?style=flat-square" alt="License" /></a>
</p>

---

## 它能做什么

- **本地 Agent 真实用量**：经 [tokscale](https://github.com/junhoyeo/tokscale) 扫描本机会话日志，加上主进程直接读取的几类本地存储（如 Cindy 的 Pi 会话、CodeBuddy IDE、Qoder CLI、Trae 国内版本地库、Nexon 的会话日志），覆盖 Codex、Claude Code、Kimi Code、OpenCode、Gemini CLI、Cursor、GitHub Copilot、Qwen Code、Trae、Cline、Roo Code、Cindy、Nexon 等 20 余种主流工具——只显示检测到数据的工具，今日 / 本月 / 累计三栏 + 「数据截至」时间标注；仅聚合数字上屏，永远不读取消息内容
- **服务商套餐与余额**：多账号管理 20 家服务商（见下表），每家独立适配官方端点；国内站与国际站账号独立的服务商各占一条；余额按显示币种聚合，多家并存时悬停可看逐家明细
- **官方订阅额度**：Codex、Claude Code、Gemini CLI、Grok、Trae CN、Trae 国际版、Antigravity IDE / App / CLI、Kimi Code、Cursor、GitHub Copilot、Qoder 国际版、Cline Pass、JetBrains AI、Windsurf、Kiro、Kilo、Factory Droid、Devin、Amp、OpenDesign、阿里云 Coding Plan、千问 Cloud、阿里云 Token Plan 的订阅卡只读本机登录态或 IDE 本地额度文件（OpenDesign 支持在卡片上发起官方设备码授权一键登录，也可手动粘贴 Cookie），展示 5 小时 / 每周 / 逐模型配额窗口与重置倒计时——凭据只在主进程解密使用，落盘一律经系统密钥加密、保存后不回传渲染层。Windsurf 读的是 IDE 本地缓存，打开客户端后才会更新；Antigravity 的 IDE 与 CLI 卡各读自己客户端的登录，App 卡在自身登录不可用或名下没有套餐额度时会依次尝试本机其它的 Antigravity 登录，同一账号下显示的是同一份额度
- **告警体系**：窗口即将重置、用量过高、低余额三类规则，阈值在告警中心可调，API key 账户与订阅卡都覆盖；额度用完时写明恢复时间，曾报过高的窗口恢复时会再提醒一次；顶栏铃铛悬停预览（打开即视为已读），告警中心集中管理；可推送到企业微信群机器人、微信（iLink）、飞书 / Lark、钉钉、Discord、Slack、Bark、ntfy、Telegram
- **桌面体验**：托盘常驻、关窗可选「最小化到托盘 / 退出」、开机自启、深浅色主题（跟随系统）、中英双语、自动更新（GitHub Releases）

## 支持的 Provider

| Provider | 类型 | 说明 |
|---|---|---|
| **OpenCode Zen Go** | 套餐配额 | 5h 滚动 / 每周 / 每月窗口 |
| **GLM Coding Plan** | 套餐配额 | 智谱国内站（bigmodel.cn）：5h / 每周窗口 + MCP 月度次数 |
| **Z.ai Coding Plan** | 套餐配额 | 智谱国际站（z.ai）：5h / 每周窗口 + MCP 月度次数 |
| **MiniMax Token Plan** | 套餐配额 | 国内站（minimax.cn）：5h / 周配额 + 视频赠送额度 |
| **MiniMax Token Plan Intl** | 套餐配额 | 国际站（minimax.io）：5h / 周配额 + 视频赠送额度 |
| **火山方舟 Ark** | 套餐配额 | Coding Plan 窗口；AK/SK 请求签名 |
| **Kimi / Moonshot** | 账户余额 | 国内站（moonshot.cn）：现金 + 代金券，CNY |
| **Kimi / Moonshot Intl** | 账户余额 | 国际站（moonshot.ai）：现金 + 代金券，USD |
| **DeepSeek** | 账户余额 | 多币种（CNY / USD），区分充值与赠送 |
| **SiliconFlow 硅基流动** | 账户余额 | 国内站 siliconflow.cn，CNY |
| **SiliconFlow 硅基流动 Intl** | 账户余额 | 国际站 siliconflow.com，USD |
| **OpenRouter** | 账户余额 | 剩余 = 累计充值 − 已用（USD） |
| **StepFun** | 账户余额 | 账户余额（CNY） |
| **Novita** | 账户余额 | 可用余额（USD） |
| **Command Code GOAT** | 套餐配额 | 额度 + 5h / 周窗口 |
| **Ollama Cloud** | 套餐配额 | 5h / 周窗口 |
| **Cursor** | 套餐配额 | 总额度与 Auto / API 分开计量；读本地登录或粘贴 token |
| **GitHub Copilot** | 套餐配额 | 高级请求余量；读扩展本地登录或粘贴 token |
| **Warp** | 套餐配额 | 月请求额度 + 加赠 credits；粘贴专用短效 API Key（key 可发起计费，勿用主 Key） |
| **OpenKodo** | 套餐配额 | 5 小时 / 7 天 / 月度套餐额度；粘贴 API Key（`ok_live_…`） |

## 隐私与安全边界

- 所有数据（密钥、快照、扫描结果）只存本机：localStorage + safeStorage 加密（`enc:v3:`）+ userData 文件备份镜像；带 v1→v2→v3 自动迁移
- 渲染进程运行在 Chromium 沙箱中并加载严格 CSP（打包版由构建期写入页面的 meta 标签强制，开发态走响应头）；provider 数据请求经主进程 `net.fetch` 直连官方端点，**不经过任何第三方代理**（仅有的两处例外是 GitHub 资源镜像：模型价格目录与自动更新 feed 在 GitHub 直连失败时回退 gh-proxy.com，均不涉及 provider 数据）
- 本地 Agent 扫描只输出聚合数字（token 数、成本估算、消息数），会话原文永不离开本机
- 未签名的构建会被 Windows SmartScreen 提示——Authenticode 签名接入点已预留（`electron-builder.yml` 与 release workflow），购证后配置 `WIN_CSC_LINK` 等 secrets 即可

## 下载与安装

从 [Releases](https://github.com/JochenYang/Coding-Usage/releases) 获取：

- **Windows**：NSIS 安装版或便携版。未签名构建会触发 SmartScreen——点「更多信息」→「仍要运行」
- **macOS**（Apple Silicon / Intel 双架构）：当前为未签名构建，首次打开请**右键 App → 「打开」**，或执行 `xattr -cr "/Applications/Coding Usage.app"` 移除隔离属性，之后正常启动
- **Linux**（x64）：下载 AppImage 后 `chmod +x Coding-Usage-*.AppImage` 直接运行，无需安装

## 快速开始

需要 Node.js 22+。

```bash
npm install
npm run dev        # Electron 桌面应用（electron-vite dev，HMR）
npm run dev:web    # 仅浏览器渲染层（http://localhost:5173，桌面能力降级为空态）
npm run build      # 全量构建（dist/ + dist-electron/）
npm run dist:win   # 打包 Windows 安装包（NSIS + portable）
```

## 发布

推 `v*` tag 触发 release workflow 构建三平台并生成双语 release notes，核对后发布为 Latest。
版本号规则、完整步骤与本地预览见 [docs/development.md](./docs/development.md#发布)。
变更记录在 [CHANGELOG.md](./CHANGELOG.md) 维护。

## 新增 Provider

核心步骤（实现 `ProviderDef` → 注册 `registry.ts` → i18n 三处补键 → 图标 → 端到端验证）见
[docs/development.md](./docs/development.md#新增-provider)。

## 文档

- Agent 入口与硬规则：[AGENTS.md](./AGENTS.md)
- 文档索引：[docs/README.md](./docs/README.md)（架构事实 / 开发与操作 / UI 规范 / 计划 / 归档）

## 技术栈

| 层 | 技术 |
|---|---|
| **框架** | React 19 + Vite 7 |
| **桌面** | Electron 44（electron-vite + electron-builder + electron-updater） |
| **语言** | TypeScript 5 strict |
| **样式** | Tailwind CSS v4（`@theme` token 驱动） |
| **动画** | `motion/react` + beui.dev |
| **图标** | `lucide-react` + `@lobehub/icons`（离线打包） |
| **本地扫描** | tokscale 4.14（平台二进制可选依赖） |
| **状态** | React hooks + `localStorage`（无状态库） |

## License

[MIT](./LICENSE)
