# MCP 能力边界、进程拓扑与双窗口数据同步架构

Type: grilling
Status: resolved
Blocked by: 01, 03

## Question

综合[受控任务领域模型与核心编辑工作流边界](01-domain-model-and-controlled-workflows.md)与[Electron 便携环境下的 SQLite 选型与本地 MCP 接入机制调研](03-sqlite-and-mcp-runtime-research.md)的结论，拍板系统的多端协同与数据管控架构：

1. **进程拓扑与离线/在线策略**：外部 Agent 调用 MCP 时，是采用“独立 `stdio` 进程（复用便携包内置运行时）直连 SQLite WAL + 通知运行中的桌面端”（支持桌面窗口未启动时 Agent 照常读写），还是要求通过运行中的 Electron 主进程单点代理写入？
2. **MCP 首批暴露契约（Tools / Resources）**：向外部 Agent 开放哪些标准化的查询与写操作工具（如按四视图/分组读取任务、创建/更新任务、完成或推进循环任务、增删改子任务与备注），如何保证外部 Agent 调用与 UI 编辑经过完全一致的领域层校验与错误码体系？
3. **实时联动与本地数据安全兜底**：当编辑窗口或外部 MCP 修改 SQLite 后，桌面小卡片与编辑窗口如何自动、无感刷新状态；同时在 `data/` 目录下采用何种 SQLite 自动快照备份与完整性校验策略，确保二进制单库的数据可恢复性？

## Comments

### 2026-12-03 第一轮决策（用户全部同意推荐）

1. **进程拓扑**：独立 `stdio` 进程（`ELECTRON_RUN_AS_NODE=1` 复用 `Desktop Reminder.exe`）直连本地 SQLite（`WAL + busy_timeout(5000) + BEGIN IMMEDIATE`），桌面未启动时独立读写；桌面运行时写后通过 Windows Named Pipe 即时通知（`<5ms`）+ `PRAGMA data_version` 精确判重兜底。
2. **领域校验共享**：MCP Server 与 Electron 主进程复用同一套 `src/domain` + `src/application` 核心服务层和错误码目录。
3. **MCP 能力边界与护栏**：开放完整日常查询与常规写操作；高危不可逆操作（永久清除回收站、删除整个清单）不向 MCP 暴露，仅限编辑窗口人工确认执行。
4. **编辑冲突策略**：采用乐观并发（任务 `version` 字段）+ 非侵入冲突提示；外部写入即时刷新后台列表但不覆盖用户正在编辑的表单，保存冲突时由用户决定覆盖或加载最新。
5. **配置接入方式**：应用内提供“复制 MCP 配置”入口，按当前便携包真实路径生成 JSON / TOML 配置片段，不自动扫描或改写其他软件配置文件。
6. **本地备份兜底**：`data/backups/` 下自动滚动快照（每日首次写入前 `VACUUM INTO` 生成一致性完整快照，默认保留最近 7 份），启动时执行 `PRAGMA quick_check`。

### 2026-12-03 第二轮决策（用户全部同意推荐）

1. **MCP 协议形态与并发参数**：首批仅暴露标准 `Tools`（结构化 JSON + 统一错误码），不额外维护 `Resources` / `Prompts`；写工具的 `expectedVersion` 为可选参数（编辑窗口保存必传，外部 Agent 传入则严格校验、不传则按最新状态校验领域约束并原子写入）。
2. **备份与损坏保护位置**：每日首次写入前 `VACUUM INTO` 自动滚动快照放在共享存储层（桌面端与 MCP 写入均可触发）；双端复用同一套 `data/` 路径解析（含 `DESKTOP_REMINDER_DATA_DIR` / `--data-dir` 与 `china-workdays.json`）；若 `PRAGMA quick_check` 发现损坏，绝不覆盖或自动建空库，明确报错并提示从 `data/backups/` 手动恢复。

## Answer

MCP 能力边界、进程拓扑、双窗口实时同步及本地数据安全兜底架构已全部拍板：

### 1. 进程拓扑与运行模式
- **独立 `stdio` MCP 进程直连本地 SQLite**：通过 `ELECTRON_RUN_AS_NODE=1` 复用便携包内的 `Desktop Reminder.exe` 运行 `resources/mcp-server.cjs`（基于 `@modelcontextprotocol/server`），不依赖宿主机系统 Node.js。
- **离线/在线一致可用**：桌面未启动时，外部 Agent 直接读写本地 SQLite，不强拉桌面窗口；桌面运行时，所有进程统一开启 `WAL + busy_timeout(5000) + BEGIN IMMEDIATE` 串行写锁保证并发安全。
- **零污染配置接入**：桌面应用内提供“复制 MCP 配置”入口，按当前便携包真实路径生成 Claude / Cursor（JSON）或 Codex（TOML）配置片段，绝不自动扫描或改写其他软件配置文件。

### 2. 核心层复用与 MCP 能力护栏
- **单一领域服务层**：MCP Server 与 Electron 主进程共享同一套 `src/domain` + `src/application` 服务逻辑、`data/` 路径解析（含 `china-workdays.json`）与稳定错误码目录。
- **协议面（仅 Tools）**：首批仅暴露标准 `Tools`（返回结构化 JSON 与错误码），暂不维护 `Resources` 或 `Prompts`：
  - **读工具**：列出清单与分组、按四视图（`Active / Completed / Upcoming / Inbox`）或清单/关键词筛选任务、读取单条任务详情（含子任务与备注）、查看回收站。
  - **常规写工具**：新建/重命名/重排清单与分组；新建/编辑/移动/重排任务（含开始日期、循环、备注、标题链接）；升级/降级 `Main Task`、挂入/拆出 `Sub-task`；关闭（完成或推进循环）/恢复任务；软删除任务进回收站、从回收站恢复。
  - **工作日表工具（经[桌面小卡片展示、菜单与本地配置收口](08-card-surface-and-settings-streamlining.md)补充）**：读取当前 `china-workdays.json`（含覆盖范围），以及受控原子更新工具（写入前强校验非空、唯一、严格升序真实 `YYYY-MM-DD` 日期，原子替换后经 Named Pipe 通知运行中的桌面端自动重载）。
  - **高危护栏**：MCP **不暴露**“永久清除回收站”和“删除整个清单”，不可逆销毁仅限编辑窗口人工确认执行。

### 3. 双窗口实时联动与并发冲突策略
- **刷新链路**：
  - 应用内（小卡片 ↔ 编辑窗口）：共享 Electron 主进程，写后内存直接广播 `reminders:changed`（`0ms`）。
  - 外部 MCP → 桌面端：MCP 写后通过本地 Windows Named Pipe（`\\.\pipe\desktop-reminder-sync-<dataDirHash>`）即时唤醒桌面端（`<5ms`），辅以 `PRAGMA data_version` 精确判重与窗口激活/低频兜底。
- **乐观并发冲突处理**：任务维护递增 `version` 字段。外部写入即时刷新后台列表但不覆盖用户正在编辑的表单；编辑窗口保存时必传 `expectedVersion`，若发生版本冲突则弹出非侵入提示，由用户选择“以我的修改覆盖”或“放弃并加载最新”。外部 MCP 写工具中 `expectedVersion` 为可选参数。

### 4. 本地快照备份与损坏保护
- **共享层自动滚动快照**：每日首次写入前（无论触发自桌面端还是 MCP），由共享存储层通过 `VACUUM INTO` 在 `data/backups/` 生成一致性完整快照，默认保留最近 7 份并自动清理旧快照。
- **完整性保护**：启动/打开数据库时执行轻量 `PRAGMA quick_check`；一旦发现损坏，绝不覆写原库或自动新建空库，明确报错并引导用户从 `data/backups/` 手动恢复。
