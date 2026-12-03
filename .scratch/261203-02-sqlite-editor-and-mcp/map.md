# SQLite 数据管控、编辑窗口与 MCP 接入规划地图

Label: wayfinder:map

## Destination

产出拍板定稿的新产品与领域契约（用于刷新 `PRODUCT.md`、`CONTEXT.md`、`docs/design-rationale.md` 及必要的 ADR）与可直接交接拆票实现的完整方案规范，敲定本地 SQLite 单一事实来源、独立任务管理/编辑窗口设计、成熟技术栈/组件选型以及面向外部 Agent 的本地 MCP 接入架构。

## Notes

- **已锁定的架构大前提**：
  - **存储单一事实来源**：本地 `data/` 目录下的 SQLite 数据库取代文本文件成为唯一事实来源，延续 Windows x64 免安装绿色便携包（`.zip`）自包含、零系统盘污染原则；彻底退役外部编辑器启动与手动 `Reload reminders` 源文件刷新机制。
  - **双窗口职责分工**：保留现有轻量桌面小卡片专注“四视图浏览 + 快速勾选完成/恢复 + 阅读备注”；新增独立的**任务管理/编辑窗口**负责结构化增删改排与配置，双窗口共享同一 SQLite 并实时同步。
  - **内建本地 MCP 支持**：在数据管控与架构层直接支持 Model Context Protocol（MCP），供外部 Agent 安全查询与操作任务，且与桌面端共享同一套领域校验契约与并发安全边界。
  - **不重复造轮子**：当前原生 HTML/CSS/JS 栈仅作为迁移背景而非选型边界；开放引入成熟前端框架、现成高质量 UI 组件库与稳妥的 SQLite 方案，按 `AGENTS.md` 对比“最佳体验方案”与“最佳契合方案”。
- **参考产品角色分工**：
  - **功能与任务工作流参考**：**TickTick（滴答清单）** 与 **Todoist**（任务组织层级、快速录入与详情编辑、开始日期与循环设置、单层子任务管理）。
  - **外观与桌面壳层参考**：**Raycast**（排版、留白、视觉层次、列表/表单状态与操作层级）。
- **每轮必用技能与规范**：
  - 处理 `grilling` 票时必须同时加载 `grilling` 与 `domain-modeling`；涉及前端与功能方案提案时遵守 `AGENTS.md` 证据追溯与方案对比规则（前端视觉/交互结合 `impeccable`）；处理 `prototype` 票加载 `prototype`；处理 `research` 票加载 `research`。
  - 当前仓库根部的 `PRODUCT.md`、`CONTEXT.md`、`docs/design-rationale.md` 仍记录旧 Markdown 基线（仅先行更新了参考产品与研究规则），待本图走完或对应领域概念拍板时按序更新。

## Decisions so far

<!-- the index: one line per closed ticket, enough to judge relevance, then zoom the link for the detail the ticket holds -->

- [受控任务领域模型与核心编辑工作流边界](issues/01-domain-model-and-controlled-workflows.md): 确立“清单（List，含不可删除的默认清单）→ 分组（Section，可选）”两层组织与手动稳定排序；保留不可完成的单层 `Main Task / Sub-task` 语义并明确升降级/挂载冲突规则；全任务支持纯文本 `Task Note`；标题链接、开始日期与四种循环规则升级为写入期强校验；引入支持整树/单子项语义的回收站并沿用四视图 MECE 判定。
- [TickTick、Todoist 与 Raycast 编辑工作流及视觉参考取证](issues/02-reference-workflows-and-visual-evidence.md): 完成三款参考产品的一手文档与实机截图/视频逐帧取证，提炼出「TickTick 常驻主从详情 vs Todoist 行内卡片+双栏模态详情」两类任务编辑流、分组（Section）局部排序与循环/子任务设计规律，以及 Raycast Windows 端全宽 1px 分隔线、Acrylic 壳层、`List + Detail`（约 39:61）/双表单范式与 `Actions [Ctrl+K]` 操作收敛法则，并如实单列未核实平台边界。
- [Electron 便携环境下的 SQLite 选型与本地 MCP 接入机制调研](issues/03-sqlite-and-mcp-runtime-research.md): Electron `43.2.0`（内置 Node `v24.18.0` / SQLite `3.53.1`）自带 RC 1.2 级 `node:sqlite`（零 `stderr` 告警、零 `.node` 解包与 `%TEMP%` 污染），配合 `@modelcontextprotocol/server@^2.4.0`（`stdio`）与 `ELECTRON_RUN_AS_NODE=1` 复用 `Desktop Reminder.exe`、SQLite `WAL + busy_timeout(5000) + BEGIN IMMEDIATE` 及 Windows Named Pipe + `PRAGMA data_version`，可在免 Node 绿色便携包中实现离线独立可用且双窗口实时同步的本地存储与 MCP 机制。
- [MCP 能力边界、进程拓扑与双窗口数据同步架构](issues/04-mcp-surface-and-concurrency-architecture.md): 采用独立 `stdio` MCP 进程复用 `Desktop Reminder.exe` 直连本地 SQLite（与主进程共享领域服务层与错误码），首批仅开放标准 `Tools` 并屏蔽“删清单/清空回收站”高危操作；通过内存广播 + Windows Named Pipe/`data_version` 实现双窗口即时联动，任务 `version` 乐观并发防覆盖用户输入；内置复制配置入口与共享层每日 `VACUUM INTO` 7 份滚动快照及损坏不覆写保护。
- [SQLite 表结构、排序模型与存储层技术选型](issues/05-sqlite-schema-and-storage-stack.md): 合并选定 Node 内置 `node:sqlite` + 薄同步仓储层 + `PRAGMA user_version` 顺序 SQL 迁移（零原生依赖与体积增量）；落库 `data/tasks.db`，UUIDv4 主键，采用 `lists` / `sections` / `tasks`（自引用单表含 `is_main`、`version`、`deleted_with_parent`）三表设计、整数步长 `position` 稳定手动排序，以及 SQLite 硬约束 + 领域层语义校验双层防线。
- [编辑窗口前端技术栈与成熟组件库选型](issues/06-editor-ui-stack-and-component-selection.md): 编辑窗口选定最佳体验方案 **React + TypeScript + Vite + Tailwind CSS + Radix UI（shadcn/ui 源码模式）+ React DayPicker + `cmdk` + `@dnd-kit`**（静态产物约 150–300 KB、零原生模块）；双窗口解耦，桌面小卡片保留现有轻量原生页面仅切底层 IPC；严格延续 `contextIsolation`、零内联脚本 CSP 与窄语义 `preload` 边界。
- [编辑窗口信息架构、交互流与可交互原型验证](issues/07-editor-window-ux-and-prototype.md): 经双方案原型（`prototypes/editor-window.prototype.html`）实测拍板 **变体 A（三栏主从常驻：左导航 + 中列表去噪 + 右常驻详情编辑）**，首期专注 Raycast Windows 深色克制主题、全宽 `1px` 细线、无手型光标、`Ctrl+K` 动作面板与非侵入并发冲突提示；支持从小卡片直达单条任务编辑并记忆窗口位置尺寸。
- [桌面小卡片展示、菜单与本地配置收口](issues/08-card-surface-and-settings-streamlining.md): 小卡片分组标题收敛为单行 `清单名 · 分组名`（无分组显示 `清单名`）；退役 `Edit` 与 `Reload reminders`，小卡片/Tray 菜单精简为 `Manage tasks`、`Reload settings`、`Exit`（及小卡片任务右键 `Edit in task manager`）；`settings.json` 移除 `editor.command` 并增补 `editorWindow` 默认尺寸与可选 `shortcut.manage`；`china-workdays.json` 不做 UI 编辑器但新增 MCP 读取与强校验原子更新工具（写后通知桌面端重载）。
- [契约文档刷新与分阶段实施 Spec 交接](issues/09-contract-refresh-and-phased-spec-handoff.md): 落地 2 份核心 ADR（`0001-sqlite-single-source-of-truth.md`、`0002-portable-stdio-mcp-and-wal-sync.md`），确定根契约文档随代码切换同步刷新，将整体实施拆分为 3 个独立可测试阶段并产出 Phase 1 正式 Spec（`261203-03-sqlite-core-and-mcp/spec.md`），本图圆满收口。

## Not yet specified

（所有核心迷雾均已具象化并毕业为决策票 07–09，当前无未具象化迷雾。）

## Out of scope

- **一切 Markdown 兼容与历史数据迁移**：不保留任何运行时 Markdown 读写、不做双向同步、不考虑旧 `data/tasks/*.md` 历史数据的导入迁移，也不做 Markdown 导出兼容。
- **扩张性待办套件新特性**：云同步、账号体系、多人协作、超过单层 `Task Tree` 的多级嵌套子任务、日历/看板/甘特大视图、定时系统弹窗或声音通知提醒。
