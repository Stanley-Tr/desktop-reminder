# Electron 便携环境下的 SQLite 选型与本地 MCP 接入机制调研

Type: research
Status: resolved

## Question

针对 Desktop Reminder 的工程运行约束（Electron `43.2.0` / 内置 Node `v24.18.0`、Windows x64 免安装绿色便携包 `.zip`、宿主机不保证安装系统 Node.js、所有业务与运行时数据自包含于可执行文件同级 `data/` 目录），基于官方文档与一手技术资料调研两方面事实：

1. **SQLite 驱动与并发能力对比**：
   - Node.js 内置 `node:sqlite`（在 Node 22/24 与 Electron 43 中的稳定性等级、同步 API 能力、WAL 模式、`PRAGMA busy_timeout`、事务支持、打包零原生编译优势及已知限制）
   - `better-sqlite3`（及其他主流候选如 `@libsql/client` / WASM SQLite）在 Electron 43 Windows x64 `electron-builder` 打包、原生 ABI 重编译、性能及多进程并发锁上的事实对比
2. **本地 MCP Server 接入、免安装宿主与跨进程变更同步机制**：
   - MCP 官方规范与 `@modelcontextprotocol/sdk` 当前推荐的本地传输协议（`stdio` vs Streamable HTTP）及主流客户端（Claude Desktop、Cursor、Codex/CLI 等）的配置约束
   - 在宿主机无独立 Node.js 的绿色便携包中，外部 Agent 启动或连接本地 MCP 的可行方式（例如利用 `ELECTRON_RUN_AS_NODE=1` 复用 `Desktop Reminder.exe` 启动轻量 `stdio` MCP 入口，或连接运行中 Electron 主进程的本地 IPC/HTTP 端点，以及当桌面端未打开时 MCP 独立工作的能力）
   - 当独立 MCP 进程与 Electron 主进程共享同一本地 SQLite 文件时，并发写入安全模式（WAL + `busy_timeout` vs 单写者代理）及桌面端实时感知外部写入刷新 UI 的轻量机制

## Answer

完整一手调研与本地 Electron `43.2.0` 实测报告见：[../research/03-sqlite-mcp-runtime.md](../research/03-sqlite-mcp-runtime.md)。核心事实结论如下：

1. **SQLite 驱动选型事实（首选内置 `node:sqlite`）**：
   - Electron `43.2.0` 内置 Node `v24.18.0`，其 `node:sqlite` 已处于 **`Stability: 1.2 - Release candidate`**（无需命令行实验标志，且实测 **`stderr` 零 `ExperimentalWarning` 输出**），内置 SQLite 引擎为 **`3.53.1`**（原生包含 SQLite `3.51.3+` 对多进程并发 `WAL-reset bug` 的修复，且默认编译启用 `THREADSAFE=1`、`ENABLE_FTS5`、`ENABLE_SESSION`）。
   - `DatabaseSync` 提供全同步 API，默认开启 `enableForeignKeyConstraints: true`、`defensive: true` 与严格单引号字符串字面量，构造函数原生支持 `{ timeout: 5000 }`（`PRAGMA busy_timeout`）与 `db.isTransaction` 状态查询；仅需约 20 行代码即可封装 `BEGIN IMMEDIATE` 事务辅助函数（注意文本主键须传 `string` 以免 JS `number` 按 `REAL` 绑定）。
   - 对比候选：`better-sqlite3@13.2.0` 虽已迁移至 `NAPI_VERSION=10` 预编译（无需传统 V8 ABI 重编译），但单包解压达 `27.78 MB`，且 `.node` 动态库必须通过 `app.asar.unpacked` 解包（否则运行时向 `%TEMP%` 释放会破坏 Zero-Trace 并触发杀软扫描）；`sql.js` 等 WASM 方案无操作系统文件锁，不支持双进程并发写入；`@libsql/client` 同样携带原生二进制与多余远程协议栈。`node:sqlite` 在同等微秒级同步性能与原生 Win32 VFS 并发锁下实现了 **0 体积增量、0 `.node` 解包、0 `%TEMP%` 污染**。
2. **本地 MCP 协议、SDK 与免安装便携宿主事实**：
   - **协议与 SDK**：本地单机集成应采用 MCP 标准 **`stdio` 传输**（零端口监听、无 DNS Rebinding 攻击面、无鉴权负担、桌面端关闭时仍可按需独立运行）；官方 TypeScript SDK 推荐直接采用 **v2 稳定包 `@modelcontextprotocol/server@^2.4.0` + `zod@^4.2.0`**（原生支持 CommonJS `require()`，仅 2 个运行时依赖，剥离了 v1 `@modelcontextprotocol/sdk` 强耦合的 Express/Hono 等 16 个依赖，且 `serveStdio` 默认 `legacy: 'serve'` 自动兼容 `2026-07-28` 与 `2025-11-25` 客户端）。
   - **免 Node 绿色便携启动**：实测验证设置环境变量 **`ELECTRON_RUN_AS_NODE=1`** 复用 `Desktop Reminder.exe` 时，进程在初始化 Chromium/GUI 及单实例锁之前直接以纯 Node `v24.18.0` 模式启动，且**原生保留 `app.asar` 虚拟文件系统读取能力**。配合 `extraResources` 暴露稳定薄入口 `resources/mcp-server.cjs`，可通过 `process.execPath` 精确定位同级 `data/` 目录（规避 Codex Desktop 等客户端默认 `cwd=/` 的问题），完美适配 Claude Desktop、Claude Code、Cursor（JSON `command` + `args` + `env`）与 Codex（`config.toml` `[mcp_servers.<name>]`）；同时须监听 `stdin` EOF 立即调用 `db.close()` 退出以适配 Windows 客户端 `300ms` 关闭窗口。
3. **跨进程并发安全与双窗口实时同步事实**：
   - **并发写入**：采用共享 SQLite 直连而非纯 IPC 单写者代理（确保桌面未启动时 MCP 仍 100% 可用）；所有进程统一开启 `PRAGMA journal_mode = WAL`、`PRAGMA synchronous = NORMAL`、`timeout: 5000`，且**所有写事务（含先读后写校验）强制使用 `BEGIN IMMEDIATE`**（避免 `BEGIN DEFERRED` 读锁升级写锁时绕过 `busy_timeout` 直接抛 `SQLITE_BUSY`），读操作保持同步短查询以避免阻塞自动 Checkpoint。
   - **双窗口实时同步**：应用内“桌面小卡片 ↔ 任务编辑窗口”共享同一 Electron 主进程，写后内存直接广播 `reminders:changed`（0ms）；外部 MCP 写入采用 **`node:net` Windows Named Pipe（`\\.\pipe\desktop-reminder-sync-<dataDirHash>`，进程退出内核自动回收、零磁盘残留）即时唤醒（`<5ms`）+ SQLite `PRAGMA data_version` 精确判重与窗口激活/低频兜底**（实测证实 `data_version` 仅在其他连接提交修改时递增、自身写入不变，天然零自触发误报，彻底规避 WAL 下 `fs.watch` 的写放大风暴）。

