# 桌面小卡片展示、菜单与本地配置收口

Type: grilling
Status: resolved

## Question

彻底退役 Markdown 外部编辑器与手动 `Reload reminders` 后，梳理桌面常驻小卡片与本地配置的精简与收口方案：

1. **小卡片分组标题排版**：按[受控任务领域模型与核心编辑工作流边界](01-domain-model-and-controlled-workflows.md)改为“清单 → 分组”归组后，在右下角窄卡片里如何精炼展示（例如合并为单行 `清单 · 分组`、仅当存在多个清单时显示清单名、还是两级轻标题）？
2. **小卡片与 Tray 菜单精简**：移除 `Edit`（外部编辑器列表）和 `Reload reminders` 后，小卡片 `...` 菜单与原生 Tray 右键菜单保留哪些项？新增的“打开编辑窗口”“复制 MCP 配置”放哪里最顺手？
3. **本地配置文件收口**：`settings.json` 中退役 `editor.command`，保留的外观、`browser.command`、全局快捷键与新增的编辑窗口尺寸/位置记忆如何组织？`china-workdays.json` 工作日表维护方式是否保持只读 JSON 文件 + 启动/手动重载校验？

## Comments

### 2026-12-03 第一轮决策（用户全部同意推荐，并补充 Q4 须提供 MCP 服务）

1. **小卡片分组标题**：采用单行轻标题——有分组显示 `清单名 · 分组名`，无分组显示 `清单名`（仅显示有可见任务的组）；原生悬浮提示同步显示 `清单名 / 分组名`（或 `清单名`）。
2. **菜单精简**：移除 `Edit` 与 `Reload reminders`。小卡片 `...` 菜单保留 `Manage tasks`、`Reload settings`、`Exit`；小卡片任务行右键菜单提供 `Edit in task manager`；Tray 右键菜单保留 `Manage tasks`、`View`、`Reload settings`、`Exit`；复制 MCP 配置放在编辑窗口顶栏与 `Ctrl+K` 面板。
3. **`settings.json` 与窗口状态**：移除 `editor.command`（残留字段静默忽略）；保留现有小卡片外观、`browser.command` 与 `shortcut.show`；新增 `editorWindow` 默认/最小尺寸与可选 `shortcut.manage`；编辑窗口实时位置/尺寸存于 `data/.runtime/` 独立状态文件，不回写 `settings.json`。
4. **`china-workdays.json` 维护与 MCP 支持**：不在编辑窗口内开发工作日表可视化编辑器，继续由 `data/china-workdays.json` 承载并通过启动/`Reload settings` 校验加载；**同时通过 MCP 暴露中国工作日表的读取与强校验原子更新工具**（校验非空、去重、严格升序真实 `YYYY-MM-DD` 日期后原子替换，并通过 Named Pipe 通知运行中的桌面端自动重载）。

## Answer

桌面小卡片展示、菜单精简、本地配置与工作日表维护方案已拍板：

1. **小卡片投影排版**：
   - 分组标题采用单行轻标题：有分组时显示 **`清单名 · 分组名`**，无分组时显示 **`清单名`**，仅渲染存在可见任务的组。
   - 任务行原生悬浮提示显示 `清单名 / 分组名`（无分组时仅显示 `清单名`）。
2. **菜单与入口精简**：
   - 彻底移除旧 `Edit`（外部 Markdown 文件列表）与 `Reload reminders`。
   - **小卡片 `...` 菜单**：`Manage tasks`、`Reload settings`、`Exit`。
   - **小卡片任务行右键菜单**：`Edit in task manager`（在编辑窗口中直接定位并聚焦该任务）。
   - **Tray 右键菜单**：`Manage tasks`、`View`（四视图）、`Reload settings`、`Exit`（双击 Tray 仍保持恢复/聚焦小卡片）。
   - **复制 MCP 配置**：主入口位于编辑窗口顶栏及 `Ctrl+K` 动作面板。
3. **`settings.json` 与窗口状态持久化**：
   - 退役 `editor.command`（旧文件若残留则静默忽略不报错）；保留现有小卡片外观、`browser.command` 与 `shortcut.show`。
   - 新增 `editorWindow` 默认/最小宽高配置（如 `1120×740` / `860×540`）与可选 `shortcut.manage`（默认留空）。
   - 编辑窗口关闭时的实际位置与尺寸保存在 `data/.runtime/` 独立状态文件（沿用多显示器最小可见交集校验），不回写 `settings.json`。
4. **`china-workdays.json` 维护（含 MCP 支持）**：
   - 不在编辑窗口内自建工作日表可视化日历编辑器，继续由 `data/china-workdays.json` 承载。
   - **新增 MCP 工作日表工具**（同步回补至 [MCP 能力边界、进程拓扑与双窗口数据同步架构](04-mcp-surface-and-concurrency-architecture.md)）：向外部 Agent 开放中国工作日表的读取（含当前覆盖年份/日期范围）与受控更新工具，写入前严格校验“非空、唯一、严格升序真实 `YYYY-MM-DD` 日期”，校验通过后原子替换 `data/china-workdays.json` 并经 Windows Named Pipe 通知运行中的桌面端自动重载工作日表。
