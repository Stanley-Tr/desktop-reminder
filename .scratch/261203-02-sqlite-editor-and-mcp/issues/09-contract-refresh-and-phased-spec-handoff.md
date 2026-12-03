# 契约文档刷新与分阶段实施 Spec 交接

Type: grilling
Status: resolved
Blocked by: 07, 08

## Question

整张规划地图的终点收口：汇总所有已解决决策票，拍板文档刷新与工程落地节奏：

1. **根契约文档刷新范围**：明确需要同步更新的根目录规范文档（`PRODUCT.md`、`CONTEXT.md`、`docs/design-rationale.md`、`docs/desktop-reminder-reference.md`）以及值得沉淀的 ADR（如 SQLite `node:sqlite` 单一事实来源、独立 `stdio` MCP 进程与 WAL 同步）。
2. **分阶段实施路线图**：将庞大改造切分为可独立交付、可测试、可回退的阶段性 Feature Specs（例如 Phase 1：SQLite 存储与领域服务层 + 独立 MCP Server；Phase 2：桌面小卡片切换与菜单配置精简；Phase 3：React + Vite 独立编辑窗口），并确认首期实施入口与测试边界。

## Comments

### 2026-12-03 终点决策（用户全部接受推荐）

1. **ADR 与根契约文档刷新**：Phase 1 开工前落地 2 份核心 ADR（`docs/adr/0001-sqlite-single-source-of-truth.md`、`docs/adr/0002-portable-stdio-mcp-and-wal-sync.md`）；根目录规范文档（`PRODUCT.md`、`CONTEXT.md`、`docs/design-rationale.md`、`docs/desktop-reminder-reference.md`）随各实施阶段代码切换同步刷新。
2. **三阶段实施路线图**：拆分为 3 个独立可测试的 Feature Specs（Phase 1：SQLite 存储层 + 核心领域服务 + 本地 MCP Server；Phase 2：桌面小卡片切换、菜单精简与根契约刷新；Phase 3：React + Vite 独立编辑窗口与双窗口联动）。
3. **直接衔接边界**：收口本图后完成 Phase 1 `to-spec`（[../../261203-03-sqlite-core-and-mcp/spec.md](../../261203-03-sqlite-core-and-mcp/spec.md)）即止，暂不执行 `to-tickets`。

## Answer

整张 Wayfinder 规划地图（9 / 9）已全部拍板并完成终点交接：

1. **核心 ADR 已落地**：
   - [0001-sqlite-single-source-of-truth.md](../../../docs/adr/0001-sqlite-single-source-of-truth.md)
   - [0002-portable-stdio-mcp-and-wal-sync.md](../../../docs/adr/0002-portable-stdio-mcp-and-wal-sync.md)
2. **分阶段实施路线图**：
   - **Phase 1（已产出 Spec）**：SQLite 存储层、受控领域服务与本地 MCP Server → [261203-03-sqlite-core-and-mcp/spec.md](../../261203-03-sqlite-core-and-mcp/spec.md)
   - **Phase 2（后续独立 Spec）**：桌面小卡片切换至 SQLite IPC、单行分组标题、菜单与 `settings.json` 收口、Named Pipe/`data_version` 实时刷新及根契约文档刷新。
   - **Phase 3（后续独立 Spec）**：React + TypeScript + Vite + Tailwind + Radix（shadcn/ui）+ DayPicker + `cmdk` + `@dnd-kit` 独立编辑窗口（变体 A 三栏主从常驻 + Raycast Windows 深色主题）、`Ctrl+K` 面板、复制 MCP 配置、乐观并发冲突提示及小卡片单任务跳转定位。
