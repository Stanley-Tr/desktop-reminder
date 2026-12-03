# SQLite 表结构、排序模型与存储层技术选型

Type: grilling
Status: resolved
Blocked by: 01, 03, 04

## Question

在[受控任务领域模型与核心编辑工作流边界](01-domain-model-and-controlled-workflows.md)、[Electron 便携环境下的 SQLite 选型与本地 MCP 接入机制调研](03-sqlite-and-mcp-runtime-research.md)与[MCP 能力边界、进程拓扑与双窗口数据同步架构](04-mcp-surface-and-concurrency-architecture.md)拍板后，敲定最终存储层工程方案：

1. **SQLite 驱动与迁移工具选型**：按 `AGENTS.md` 对比“最佳体验方案”与“最佳契合方案”，拍板最终使用的 SQLite 驱动及 Schema 版本演进（Migration）机制。
2. **核心 Schema 与约束设计**：确定组织层级表、任务表（含单层父子关系约束、开始日期、完成日期、循环类型与间隔、纯文本备注、内嵌链接表示）、自定义排序字段方案（如整数序号重排 vs Fractional Indexing 字符串排序键）以及外键/触发器/CHECK 约束边界。

## Comments

### 2026-12-03 第一轮决策（用户全部同意推荐）

1. **驱动与迁移（最佳体验 & 最佳契合合并方案）**：直接使用 Electron 43.2.0（Node v24.18.0 / SQLite 3.53.1）内置 `node:sqlite` + 薄同步仓储层（~20 行 `BEGIN IMMEDIATE` 事务封装）+ 基于 `PRAGMA user_version` 的顺序 SQL 迁移脚本；不引入 `better-sqlite3` 或 ORM。
2. **文件与主键**：数据库文件固定为 `data/tasks.db`（WAL 伴生 `-wal`/`-shm`，快照在 `data/backups/`）；所有实体统一采用 `crypto.randomUUID()` 不透明字符串主键。
3. **三表 Schema**：`lists`、`sections`、`tasks`（单表自引用统一承载独立任务、Main Task 与 Sub-task，含 `is_main`、`version`、`deleted_at`、`deleted_with_parent`）。
4. **手动排序**：同一容器内使用整数 `position`（间隔 1000 步长分配，间距耗尽或整序时单事务同步重排），完成/恢复不修改 `position`。
5. **双层校验分工**：SQLite 层通过主键/外键、`UNIQUE` 与基础 `CHECK` 兜底硬结构不变量；`src/domain` 负责真实日历日期、受限链接、工作日表推进、单层树防嵌套及友好中文错误码。

## Answer

SQLite 存储层技术选型、表结构与约束边界已全部拍板：

### 1. 存储引擎与迁移方案（最佳体验 & 最佳契合合并方案）
- **选型**：直接使用 Electron `43.2.0`（Node `v24.18.0` / SQLite `3.53.1`）内置 **`node:sqlite`（`DatabaseSync`）**，搭配薄同步仓储层（约 20 行封装 `BEGIN IMMEDIATE` 写事务与 `{ timeout: 5000 }`）及基于 **`PRAGMA user_version`** 的事务化顺序 SQL 迁移脚本。不引入 `better-sqlite3`（规避约 `27.8 MB` 体积与 `.node` 解包风险）或重型 ORM。
- **风险缓解**：因 `node:sqlite` 处于 RC 1.2 且 JS `number` 默认按 `REAL` 绑定，所有 SQL 封装在单一仓储模块内以便未来可替换，主键统一使用字符串并显式控制整数参数。

### 2. 文件布局与主键
- **数据库路径**：`data/tasks.db`（WAL 模式同级生成 `tasks.db-wal` / `tasks.db-shm`，每日自动快照位于 `data/backups/`）。
- **主键**：`lists`、`sections`、`tasks` 全部采用不透明随机 UUIDv4 字符串（`crypto.randomUUID()`）。

### 3. 核心 3 张表 Schema
- **`lists`**：`id`、`name`（全局唯一非空）、`is_default`（唯一默认清单，不可删除）、`position`、`created_at`、`updated_at`。
- **`sections`**：`id`、`list_id`（外键 → `lists.id`）、`name`（同清单内唯一非空）、`position`、`created_at`、`updated_at`。
- **`tasks`**：统一承载独立任务、`Main Task` 与 `Sub-task`：
  - 归属与树：`list_id`（外键 `ON DELETE SET NULL`）、`section_id`（外键 `ON DELETE SET NULL`）、`parent_id`（自引用外键 → `tasks.id`，`NULL` 为顶层）。
  - 内容：`title`（非空）、`note`（纯文本，可空）。
  - 状态与日期：`is_main`（显式标记，事务原子维护）、`is_completed`、`start_date`（`YYYY-MM-DD` / `NULL`）、`completed_date`（`YYYY-MM-DD` / `NULL`）。
  - 循环：`repeat_type`（`NULL` / `'workday'` / `'week'` / `'month'`）、`repeat_interval`（正整数，`workday` 为 `1`，`workday:N` 为 `N`）。
  - 排序、并发与回收站：`position`（整数）、`version`（递增整数，乐观并发）、`deleted_at`（非空即在回收站）、`deleted_with_parent`（布尔，区分整树删除与单条子任务删除）、`created_at`、`updated_at`。

### 4. 手动排序与双层校验
- **手动排序**：采用整数 `position`（步长 `1000`，插入取中点，间距耗尽或显式整序时在单次同步事务内重排），完成与恢复任务绝不改动 `position`。
- **校验分工**：
  - **SQLite 硬约束**：主键/外键、`UNIQUE`（清单名全局唯一、同清单分组名唯一、唯一默认清单部分索引）、`CHECK`（非空标题、有循环必有开始日期、`Main Task` 不可完成/无日期/无循环、`Sub-task` 无循环、已完成任务无循环、`repeat_interval >= 1`）。
  - **领域层语义校验**：真实公历日期合法性、标题受限链接 `[说明](http/https URL)`、`china-workdays.json` 工作日推进、单层树防二层嵌套、升降级与挂载规则及稳定中文错误码。
