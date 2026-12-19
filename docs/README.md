# 文档索引

> 从 [AGENTS.md](../AGENTS.md) 进入；本页列出全部文档的类别、位置与更新时机。

| 类别 | 位置 | 负责内容 | 何时更新 |
|---|---|---|---|
| 入口 | [AGENTS.md](../AGENTS.md) | 路由、硬规则、命令索引 | 入口、规则或阅读顺序变化时 |
| 项目简介 | [README.md](../README.md) / [README.en-US.md](../README.en-US.md) | 项目是什么、能力范围、安装与快速开始 | 对外介绍或启动方式变化时 |
| 架构事实 | [ARCHITECTURE.md](./ARCHITECTURE.md) | 分层、模块边界、数据流、安全与打包约束 | 模块设计或边界变化时 |
| 开发与操作 | [development.md](./development.md) | 环境、命令、测试与验证、发布、新增 Provider、代码约定 | 操作方式或验证流程变化时 |
| 设计 token（机器可读） | [DESIGN.md](../DESIGN.md) | 按 [design.md 规范](https://github.com/google-labs-code/design.md)组织的颜色（含暗色）、字阶、间距、圆角、动效时长与组件映射，供编码代理与 lint/export 使用 | `src/index.css` 的 token 或组件配色变化时，与源码同步修改 |
| UI / 组件规范 | [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) | 视觉方向、Token、组件规格、动效语言、无障碍 | 视觉规范或组件约定变化时 |
| 当前计划 | [plans/](./plans/) | 进行中方案的优先级与验收标准 | 任务开始、变更、完成时 |
| 历史记录 | [archive/](./archive/) | 已完成的计划、历史调研、旧方案 | 只追加，不参与当前事实 |
| 工作记录 | `.devflow/`（git 忽略） | 过程、审查、临时笔记 | 只追加，不纳入规范 |

## 唯一来源

- 当前架构事实只在 [ARCHITECTURE.md](./ARCHITECTURE.md)。
- 命令、测试与发布只在 [development.md](./development.md)。
- 视觉与组件规范只在 [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md)；[DESIGN.md](../DESIGN.md) 是其 token 的机器可读镜像（`npx -p @google/design.md designmd lint DESIGN.md` 校验），事实源仍是 `src/index.css`。
- 发布历史只在 [CHANGELOG.md](../CHANGELOG.md)。
- 计划状态只在 `docs/plans/`；已完成方案移到 `docs/archive/`。

## 当前状态

- 进行中的计划：[qoder-global-usage.md](./plans/qoder-global-usage.md)（Qoder 国际版用量读取）；[motion-electron-hardening.md](./plans/motion-electron-hardening.md)（动效 / Electron 壳层加固批次）；[full-audit-remediation-2026-12.md](./plans/full-audit-remediation-2026-12.md)（2026-12-03 全项目审查的四批修复）；[motion-remediation-2026-12.md](./plans/motion-remediation-2026-12.md)（2026-12-19 动效审查的手感与冗余整改）。新增计划请放 `docs/plans/<slug>.md`，并在 [AGENTS.md](../AGENTS.md) 的必读顺序中登记。
- 归档内容：见 [archive/](./archive/)。
