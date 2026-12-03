# Electron 便携环境下的 SQLite 选型与本地 MCP 接入机制调研报告

> 关联决策票：[03-sqlite-and-mcp-runtime-research.md](../issues/03-sqlite-and-mcp-runtime-research.md)
> 调研日期：2026-12-03
> 验证环境：仓库本地实测 Electron `43.2.0`（内置 Node.js `v24.18.0`、Chromium `150.0.7871.129`、N-API `10`、内置 SQLite `3.53.1`）、宿主机 Node.js `v22.23.5`、`electron-builder` `^26.18.0`，结合 Node.js、Electron、SQLite、`better-sqlite3`、Model Context Protocol（MCP）及主流客户端一手官方文档与源码仓库核实。

---

## 0. 工程基线与硬性约束核实

根据 [`package.json`](../../../package.json)、[`docs/design-rationale.md`](../../../docs/design-rationale.md)、[`src/main.js`](../../../src/main.js)、[`src/infrastructure/runtime-paths.js`](../../../src/infrastructure/runtime-paths.js) 与 [`scripts/smoke-packaged-win.cjs`](../../../scripts/smoke-packaged-win.cjs) 核实：

1. **分发形态与零残留（Zero-Trace）**：仅分发免安装的 Windows x64 单层目录绿色压缩包 `Desktop-Reminder-<version>-win-x64.zip`（由 `electron-builder --win dir` 与 `scripts/pack-portable-zip.cjs` 产出），严禁向 `%APPDATA%`、`%LOCALAPPDATA%` 或 `%TEMP%` 写入业务/运行时残留。
2. **数据自包含**：打包态默认将所有持久化业务数据与运行时状态置于 `Desktop Reminder.exe` 同级的 `data/` 与 `data/.runtime/`（支持 `DESKTOP_REMINDER_DATA_DIR` 或 `--data-dir` 覆盖）。
3. **无宿主机环境假设**：目标 Windows 机器不保证安装系统级 Node.js、`npm`/`npx`、Python 或 C++ 编译链。
4. **运行时精确版本（本地实测）**：
   - 执行 `ELECTRON_RUN_AS_NODE=1 ./node_modules/electron/dist/electron -e "console.log(process.versions)"` 实测输出：
     - `electron`: `43.2.0`
     - `node`: `24.18.0`
     - `napi`: `10`
     - `modules`（V8 ABI）: `148`
     - `sqlite`: `3.53.1`
   - 项目当前 `package.json` 声明 `"type": "commonjs"`，单元/集成测试命令为 `node --test`（运行于开发机 Node 环境，当前开发机为 `v22.23.5`）。

---

## 1. SQLite 驱动与并发能力对比

### 1.1 Node.js 内置 `node:sqlite`（Node `v24.18.0` / Electron `43.2.0`）

#### （1）稳定性状态与 `stderr` 告警事实
- **稳定性演进（一手来源：[`nodejs/node` `v24.18.0` `doc/api/sqlite.md`](https://github.com/nodejs/node/blob/v24.18.0/doc/api/sqlite.md)、[PR #55890](https://github.com/nodejs/node/pull/55890)、[PR #61262](https://github.com/nodejs/node/pull/61262)）**：
  - `v22.5.0` 引入 `node:sqlite`；`v22.13.0` / `v23.4.0` 起默认暴露，**不再需要 `--experimental-sqlite` 启动参数**。
  - `v24.15.0` 起晋升为 **`Stability: 1.2 - Release candidate`**（正式候选版），并**移除了运行时的 `ExperimentalWarning` 控制台告警**。
  - **本地 Electron `43.2.0`（Node `v24.18.0`）实测**：直接执行 `require('node:sqlite')` 正常加载，`stdout` 与 `stderr` 均为完全空白（`stderr === ""`），对严格要求标准流纯净的本地 MCP 子进程极为友好。
- **开发机 Node 版本差异提示**：
  - 在开发机 Node `v22.23.5` 上实测，`require('node:sqlite')` 同样无需命令行 flag 且支持 `DatabaseSync` 与 `{ timeout }`，但因 `v22.x` 仍标为 `Stability: 1.1`，首次加载会向 `stderr` 打印一行 `ExperimentalWarning: SQLite is an experimental feature...`。打包产物运行于 Electron 43 内置的 Node `24.18.0`，**完全无此警告**；开发期或 CI 建议对齐 Node `>=24.15.0`（或在 `node --test` 需要静默时设置 `--no-warnings`）。
  - 类名演进：Node `v26.x`（[Node v26 `sqlite.html`](https://nodejs.org/api/sqlite.html)）新增了无后缀类名 `Database` 并将 `DatabaseSync` 标为向后兼容别名（`DEP0210`）；在 Electron `43.2.0`（Node `24.18.0`）与 Node `22.x` 中，标准导出类名为 **`DatabaseSync`**（导出键为 `['DatabaseSync', 'StatementSync', 'Session', 'constants', 'backup']`）。

#### （2）内置 SQLite 引擎版本与编译选项（Electron `43.2.0` 实测）
通过 `SELECT sqlite_version()` 与 `PRAGMA compile_options` 在 Electron `43.2.0` 中实测：
- **引擎版本为 `3.53.1`**：这一点具有重要的并发安全意义——SQLite 官方于 2026-03-03 修复了存在于 `3.7.0` 至 `3.51.2` 的多进程/多线程 WAL 并发写与 Checkpoint 竞态损坏漏洞（即官方所谓的 **"WAL-reset bug"**，详见 [SQLite WAL Documentation §12](https://www.sqlite.org/wal.html)），修复起始版本为 `3.51.3`（2026-03-13）。Electron `43.2.0` 内置的 `3.53.1` **原生包含该修复**。
- **内置启用的关键编译特性**：
  - `THREADSAFE=1`（序列化线程安全模式）
  - `DEFAULT_WAL_AUTOCHECKPOINT=1000`、`DEFAULT_SYNCHRONOUS=2`（`FULL`）、`DEFAULT_FOREIGN_KEYS` 可由连接开启
  - `ENABLE_FTS5`、`ENABLE_FTS3`、`ENABLE_RTREE`、`ENABLE_MATH_FUNCTIONS`、`ENABLE_SESSION`、`ENABLE_PREUPDATE_HOOK`、`ENABLE_DBSTAT_VTAB`（后续若编辑窗口需要全文检索 FTS5 或变更集 Session 均直接内置可用）。

#### （3）同步 API、WAL、`busy_timeout` 与事务能力
根据 [`nodejs/node` `v24.18.0` `doc/api/sqlite.md`](https://github.com/nodejs/node/blob/v24.18.0/doc/api/sqlite.md) 及本地实测：
- **全同步 API 模型**：`DatabaseSync`（`open`、`close`、`prepare`、`exec`、`function`、`aggregate`、`createTagStore`、`createSession`、`applyChangeset`、`serialize`、`deserialize`、`setAuthorizer`、`isOpen`、`isTransaction`）与 `StatementSync`（`get`、`all`、`run`、`iterate`、`columns`），另有 `sqlite.backup()` 在线备份 API。
- **连接级安全默认项优于裸 SQLite**：
  - `enableForeignKeyConstraints`: **默认 `true`**（自动启用外键约束 `PRAGMA foreign_keys = 1`，已在实测中确认返回 `{ foreign_keys: 1 }`）。
  - `defensive`: **默认 `true`**（`v24.14.0` 起默认开启 `SQLITE_DBCONFIG_DEFENSIVE`，防止意外破坏数据库结构）。
  - `enableDoubleQuotedStringLiterals`: **默认 `false`**（强制标准 SQL 单引号字符串字面量，防止列名拼写错误被静默当作字符串常量，实测双引号字面量会立即抛出 `ERR_SQLITE_ERROR`）。
- **WAL 与 `busy_timeout` 原生支持**：
  - 构造函数原生接收 `timeout`（毫秒，`v24.0.0` [PR #57752](https://github.com/nodejs/node/pull/57752) 引入，同样向后移植到了 Node `22.23.5`）。实测 `new DatabaseSync(dbPath, { timeout: 5000 })` 后查询 `PRAGMA busy_timeout` 返回 `{ timeout: 5000 }`。
  - 执行 `db.prepare('PRAGMA journal_mode = WAL').get()` 实测返回 `{ journal_mode: 'wal' }`，文件级持久化生效。
- **事务支持与已知局限**：
  - `node:sqlite` **不内置**类似 `better-sqlite3` 的 `db.transaction(fn)` 包装语法糖，但原生暴露布尔属性 **`db.isTransaction`**（对应 C 接口 `!sqlite3_get_autocommit(db)`，实测在 `BEGIN IMMEDIATE` 后为 `true`，`COMMIT`/`ROLLBACK` 后为 `false`）。
  - 结合 `db.exec('BEGIN IMMEDIATE')` / `COMMIT` / `if (db.isTransaction) db.exec('ROLLBACK')`（以及利用 `SAVEPOINT` 支持嵌套调用），仅需约 20 行项目基础设施代码即可提供完全等价且类型可控的事务封装。
  - **参数类型转换细节（必知约束）**：根据官方文档与实测，JavaScript `number` 写入 SQLite 时统一按 `REAL` 绑定；对声明了 `INTEGER` 亲和性的列（尤其是推荐开启的 `STRICT` 表 `INTEGER` 列），SQLite 会自动无损存储为整数；但若对 `TEXT` 列或无类型列传入 JS `number`（如 `3`）去匹配字符串 `'3'`，会被当作 `'3.0'` 导致不命中——因此文本 ID 必须传 `string`，超 `Number.MAX_SAFE_INTEGER` 的 64 位整数需传 `BigInt` 并在读取端开启 `readBigInts: true`。

---

### 1.2 `better-sqlite3`（最新 `v13.2.0`）及其他候选方案核实

#### （1）`better-sqlite3` 在 Electron 43 / `electron-builder` 下的最新事实
通过直接检视 [`WiseLibs/better-sqlite3` 仓库 `package.json` 与 `binding.gyp`（`v13.2.0`）](https://github.com/WiseLibs/better-sqlite3/blob/master/package.json) 及 `npm view better-sqlite3@13.2.0` 核实（纠正旧版博客常见的过时认知）：
- **ABI 机制变化**：自 `v13.0.0`（[PR #1498](https://github.com/WiseLibs/better-sqlite3/pull/1498)）起，`better-sqlite3` 从直接绑定 V8 C++（强依赖 `NODE_MODULE_VERSION` 重编译）重构为基于 **`node-addon-api@^8.0.0`（`NAPI_VERSION=10`）**，要求 `engines.node >= 22`，并将全部 8 个平台架构的预编译 `.node` 二进制及 SQLite `3.54.1` 源码直接打包进 npm tarball。
- **对便携包体积与构建链的实际影响**：
  1. **依赖体积**：`better-sqlite3@13.2.0` 单包 npm 解压体积为 **`27.78 MB`**（`unpackedSize: 27,782,215`），因为 tarball 内置了 `linux`/`darwin`/`win32` 多架构 `prebuilds/**` 与 C 源码 `deps/**`。
  2. **ASAR 与 Zero-Trace 冲突点**：根据 [Electron 官方文档《ASAR Archives》](https://www.electronjs.org/docs/latest/tutorial/asar-archives) 与 [《Native Node Modules》](https://www.electronjs.org/docs/latest/tutorial/using-native-node-modules)，`process.dlopen` 加载 `.node` 动态库必须依赖真实系统文件路径：
     - 若未解包出 ASAR，Electron 会在每次运行时将 `.node` 释放到系统临时目录 `%TEMP%` 再加载——这不仅触发杀毒软件（Windows Defender）启发式扫描，且**违反本项目不污染系统盘的 Zero-Trace 约束**。
     - 若通过 [`electron-builder` v26 配置](https://www.electron.build/v26/docs/configuration)解包（默认自动识别 `.node` 解包至 `resources/app.asar.unpacked/`），便携包会增加额外目录层级与冗余文件；同时 `electron-builder` 默认启用 `npmRebuild: true`（调用 `@electron/rebuild`），在未装 Visual Studio C++ Build Tools 的环境下需显式设置 `"npmRebuild": false` 以防触发不必要的 `node-gyp` 工具链探测报错。

#### （2）其他常见候选方案核实
- **`@libsql/client`（`v0.18.0`）**：底层本地文件模式依赖原生 N-API 扩展包 `libsql@^0.5.28` 及远程协议栈 `@libsql/hrana-client`，面向边缘云同步/嵌入式副本场景设计（本图已明确排除云同步），同样引入平台原生 `.node` 动态库与 `app.asar.unpacked` 分发负担。
- **WASM SQLite（`sql.js@1.17.0` / `wa-sqlite`）**：
  - `sql.js` 默认将整个数据库文件加载进 WASM 线性内存并在保存时整库导出一并覆写磁盘，**完全没有操作系统级文件锁（POSIX/Win32 Lock）与共享内存 `-shm` 映射，不支持多进程 WAL 并发读写**。当 Electron 主进程与外部独立 MCP 进程同时访问同一数据库时，后保存者会静默覆盖先保存者的数据甚至破坏文件。
  - `wa-sqlite` 主要面向浏览器 Web Locks / OPFS 环境，在 Node/Electron 双独立进程间同样缺乏原生 Win32 VFS 共享内存锁保证。
- **`sqlite3`（`mapbox/node-sqlite3`）**：异步回调设计将本应微秒级完成的本地内存页操作推入 libuv 线程池排队，据 [`better-sqlite3` 官方基准](https://github.com/WiseLibs/better-sqlite3)在单行读取与批量事务上慢 2.8x–24x，且长期受 `node-gyp` / Electron ABI 编译问题困扰。

#### （3）SQLite 方案横向对比表

| 维度 | `node:sqlite`（Electron 43 内置） | `better-sqlite3`（`v13.2.0`） | `@libsql/client`（`v0.18.0`） | `sql.js` / WASM |
| :--- | :--- | :--- | :--- | :--- |
| **内置 SQLite 版本** | `3.53.1`（已含 WAL-reset 修复） | `3.54.1`（已含 WAL-reset 修复） | libSQL 分支 | 编译期固定 SQLite |
| **便携包增量体积** | **`0 B`（已编入 `Desktop Reminder.exe`）** | 源码树 `~27.8 MB`（裁剪后仍含 `.node`） | 原生二进制数 MB + HTTP 依赖 | `~1–2 MB` `.wasm` |
| **原生编译 / `asarUnpack`** | **完全不需要（纯内置模块）** | 需 `app.asar.unpacked` + 建议 `npmRebuild: false` | 需 `app.asar.unpacked` 原生二进制 | 无需 `.node`，需加载 `.wasm` |
| **系统盘 Zero-Trace 安全性** | **原生 100% 零 `%TEMP%` 释放** | 未正确 `asarUnpack` 时会释放到 `%TEMP%` | 同左 | 无 `%TEMP%` 释放 |
| **API 形态** | 全同步（`DatabaseSync`） | 全同步（`Database`） | 异步 Promise 为主 | 同步（内存镜像） |
| **跨进程 WAL + `busy_timeout`** | **原生 Win32 VFS 锁，完整支持** | **原生 Win32 VFS 锁，完整支持** | 本地文件模式支持，但栈过重 | **不支持跨进程并发写（会丢数据）** |
| **稳定性与维护方** | Node 核心团队维护（Node 24 RC 1.2，无 stderr 警告） | 社区成熟库（MIT，单维护者主导） | Turso 团队维护 | 社区维护 |

**事实结论**：在绑定 Electron `43.2.0`（Node `v24.18.0`）且对千～万级个人任务做结构化 CRUD 的绿色便携包约束下，**`node:sqlite` 与 `better-sqlite3` 共享完全相同的底层 SQLite C 引擎并发模型（Win32 VFS + WAL + `busy_timeout`）与同量级的同步微秒级延迟，而 `node:sqlite` 额外消除了 100% 的原生 `.node` 分发、`app.asar.unpacked` 目录与 `%TEMP%` 解压风险**。

---

## 2. 本地 MCP Server 接入、免安装宿主与跨进程变更同步机制

### 2.1 MCP 官方规范与 TypeScript SDK 传输及包选型

#### （1）`stdio` vs `Streamable HTTP`（一手来源：[MCP Specification `2026-07-28` Transports](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports)、[`stdio` Binding](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio)、[`2025-11-25` Transports](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)）
- **标准传输机制**：MCP 官方仅定义两种标准传输（旧 `2024-11-05` 的 `HTTP+SSE` 已正式废弃）：
  1. **`stdio`（本地子进程标准流）**：客户端按需将 MCP Server 作为子进程启动，通过 `stdin` / `stdout` 收发 UTF-8 换行分隔的 JSON-RPC 消息；**`stdout` 严禁写入任何非 MCP 协议内容**；`stderr` 可自由输出 UTF-8 诊断日志（客户端会捕获写入日志文件而不会将其误判为协议错误）。客户端规范明确要求：*"Clients SHOULD support stdio whenever possible."*
  2. **`Streamable HTTP`（独立 HTTP 端点）**：面向远程或多租户服务。规范在 **Security Warning** 中强制要求本地运行时必须仅绑定 `127.0.0.1`、强制校验 `Origin` 头（非法返回 `403 Forbidden` 以防御恶意网页 DNS Rebinding 攻击）并实现身份鉴权，同时面临宿主机动态端口冲突、客户端无法获知动态端口、以及**桌面主程序未启动时 MCP 端点离线不可用**的生命周期耦合问题。
- **对比结论**：对于本地个人桌面软件，**`stdio` 是唯一同时满足“零网络攻击面、零端口与鉴权配置、全客户端通用、且桌面端未打开时 Agent 仍可独立读写任务库”的标准传输方式**。

#### （2）官方 TypeScript SDK 代际与依赖对比（一手来源：[`modelcontextprotocol/typescript-sdk` README & `VERSIONING.md`](https://github.com/modelcontextprotocol/typescript-sdk)、[`docs/serving/stdio.md`](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/docs/serving/stdio.md)、[`docs/serving/legacy-clients.md`](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/docs/serving/legacy-clients.md)）
通过 GitHub 主分支文档与 `npm view` 核实，官方 TypeScript SDK 当前存在两个发布线：

| 对比项 | **`@modelcontextprotocol/server`（v2 稳定主线，当前 `2.4.0`）** | `@modelcontextprotocol/sdk`（v1 旧分支，当前 `1.32.2`） |
| :--- | :--- | :--- |
| **维护生命周期** | 官方当前主线（2026-07-27 正式发布 v2），长期演进 | 维护分支（官方声明自 2026-07-27 起至少维护 6 个月后逐步退役） |
| **协议版本兼容性** | **`serveStdio(factory)` 默认 `legacy: 'serve'`**，单入口自动兼容 `2026-07-28` 新版客户端与 `2025-11-25` / `2025-06-18` `initialize` 握手客户端 | 仅实现至 `2025-11-25` 规范 |
| **运行时依赖树** | **极简：仅 `@modelcontextprotocol/core@2.4.0` + `zod@^4.2.0`**（HTTP 框架已拆分为可选包 `@modelcontextprotocol/node` / `express` / `hono`） | 强耦合捆绑 `express@^5.2.1`、`hono@^4.11.4`、`@hono/node-server`、`cors`、`express-rate-limit`、`jose`、`ajv`、`cross-spawn` 等 16 个直接依赖 |
| **模块系统兼容（本项目 `"type": "commonjs"`）** | 原生提供双导出：支持 `require('@modelcontextprotocol/server')`（`./dist/index.cjs`）与 `require('@modelcontextprotocol/server/stdio')`（`./dist/stdio.cjs`） | 原生提供 `./dist/cjs/*` 导出 |
| **Node 版本要求** | `engines.node >= 20`（完全兼容 Electron 43 的 Node `24.18.0` 与开发机 `22.23.5`） | `engines.node >= 18` |

**事实结论**：直接选用 **`@modelcontextprotocol/server`（`^2.4.0`）+ `zod`（`^4.2.0`）** 搭配 `serveStdio()`，可避免将 Express / Hono 等无关 Web 服务器依赖打入桌面便携包 `app.asar`，同时原生支持 CommonJS `require()` 并自动兼容新老两代 MCP 客户端协议。

---

### 2.2 主流 MCP 客户端本地配置契约与进程退出约束

根据各客户端一手文档核实：

| 客户端 | 配置文件路径（Windows） | 格式与本地 `stdio` 关键字段 | 退出信号与特殊行为（一手来源） |
| :--- | :--- | :--- | :--- |
| **Claude Desktop** | `%APPDATA%\Claude\claude_desktop_config.json` | JSON：`mcpServers.<name>` 下支持 `"command"`、`"args"`（字符串数组）、`"env"`（键值对对象）。路径须为绝对路径。stderr 自动采集至 `%APPDATA%\Claude\logs\mcp-server-<name>.log`。 | 关闭 `stdin` 后回收子进程（[Connect to local MCP servers](https://modelcontextprotocol.io/docs/2026-07-28/develop/connect-local-servers)）。 |
| **Claude Code（CLI / VS Code / Desktop）** | 用户级 `~/.claude.json` 或项目级 `.mcp.json`（或 `claude mcp add --env KEY=VAL --transport stdio <name> -- <cmd> [args...]`） | JSON：`mcpServers.<name>` 下 `"type": "stdio"`（默认）、`"command"`、`"args"`、`"env"`。支持 `${VAR:-default}` 环境变量展开。 | **Windows 强约束**：会话结束时先关闭 `stdin`，**若 300ms 后进程仍未退出则直接强制终止进程树**（[Claude Code MCP Docs](https://code.claude.com/docs/en/mcp)）。 |
| **Cursor** | 全局 `~/.cursor/mcp.json` 或项目 `.cursor/mcp.json` | JSON：`mcpServers.<name>` 下 `"type": "stdio"`、`"command"`（完整绝对路径或 PATH 命令）、`"args"`、`"env"`、`"envFile"`。 | 由宿主管理单用户本地子进程生命周期（[Cursor MCP Docs](https://cursor.com/docs/mcp)）。 |
| **OpenAI Codex（CLI / Desktop / IDE）** | `~/.codex/config.toml`（及受信任项目 `.codex/config.toml`） | TOML：`[mcp_servers.<name>]` 支持 `command`、`args`、`env = { ... }`（或 `[mcp_servers.<name>.env]`）、`env_vars`、`cwd`、`startup_timeout_sec`、`tool_timeout_sec`、`enabled`。 | **已知坑**：Codex Desktop 未显式配 `cwd` 时可能以系统根目录启动子进程（[`openai/codex#16390`](https://github.com/openai/codex/issues/16390)、[`codex-rs/config/src/mcp_types.rs`](https://github.com/openai/codex/blob/ec746e0366ab26dae37f3a24d46fc081238e4c05/codex-rs/config/src/mcp_types.rs)），故 **MCP 服务端严禁依赖 `process.cwd()` 推导 `data/` 目录**。 |

**服务端关闭黄金法则**（[MCP `stdio` Spec — Shutdown](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio) & [`serving/stdio.md`](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/docs/serving/stdio.md)）：
Windows 没有 POSIX `SIGTERM`；所有合规客户端的通用优雅关闭信号是**关闭子进程的 `stdin`（触发 EOF）**，并在几百毫秒超时后调用 `TerminateProcess` 或强杀进程树。因此 MCP Server 进程必须：
1. 不持有任何未 `unref()` 的定时器或长连接句柄，使 `serveStdio` 在检测到 `stdin` EOF 时事件循环自然排空退出；
2. 监听 `process.stdin.on('end', ...)` / `close` 与 `SIGINT`，在连接关闭回调中同步执行 `db.close()`，确保在 `<50ms` 内干净退出（远低于 Claude Code 的 `300ms` 窗口），避免关闭瞬间遗留临时锁。

---

### 2.3 免安装便携包（无宿主机 Node.js）启动本地 MCP 的可行方式对比

在目标机器未安装 Node.js 的前提下，便携包目录内唯一的 JS 运行时就是 `Desktop Reminder.exe`（Electron `43.2.0` 二进制）。对三种候选接入形态核实如下：

#### 方式 A（推荐标准方案）：`ELECTRON_RUN_AS_NODE=1` 复用 `Desktop Reminder.exe` + `extraResources` 薄引导脚本

- **原理与一手依据**：
  - 根据 [Electron 官方文档《Environment Variables — `ELECTRON_RUN_AS_NODE`》](https://electronjs.org/docs/latest/api/environment-variables) 与 [《Electron Fuses — `runAsNode`》](https://electronjs.org/docs/latest/tutorial/fuses)，只要打包时未手动关闭 `runAsNode` Fuse（`electron-builder` 默认保持开启），设置 `ELECTRON_RUN_AS_NODE=1` 会让 `Desktop Reminder.exe` 在进入 Chromium `BrowserMainLoop`、创建 GPU/GUI 线程或触发 `app.requestSingleInstanceLock()` **之前**直接作为标准 Node.js `v24.18.0` 进程运行。
  - **ASAR 虚拟文件系统实测验证**：根据 `ELECTRON_NO_ASAR` 官方文档说明及本地实测（使用 `@electron/asar` 打包 `app.asar` 后执行 `ELECTRON_RUN_AS_NODE=1 electron /tmp/.../app.asar/mcp-entry.js`），**`ELECTRON_RUN_AS_NODE=1` 模式默认完整保留 Electron 的 ASAR 读取补丁**，可直接 `require()` 位于 `resources/app.asar/src/...` 及 `resources/app.asar/node_modules/...` 内的所有 CommonJS 模块，退出码 `0`、`stderr` 为空。
  - **路径自包含推导（零 `cwd` 依赖）**：在 `ELECTRON_RUN_AS_NODE=1` 下，`process.execPath` 恒等于 `<便携包根目录>\Desktop Reminder.exe`。若通过 `extraResources` 放置一个极薄的固定入口文件 `resources/mcp-server.cjs`（仅数行，内部 `require('./app.asar/src/mcp/cli.js')`），则：
    1. 用户/客户端配置无需暴露内部 `.asar` 虚拟路径；
    2. `path.dirname(process.execPath)` 直接精确定位便携包根目录，自动复用 `resolveRuntimePaths({ isPackaged: true, execPath: process.execPath, ... })` 找到同级 `data/` 目录（同时仍支持 `--data-dir=...` 或 `DESKTOP_REMINDER_DATA_DIR` 覆盖）；
    3. **桌面卡片窗口无论正在运行还是完全关闭，MCP 进程均可随时独立启动、完成工具调用并干净退出**，且完全不触碰 Chromium `userData` 目录锁。

- **各主流客户端标准配置形态示例（Windows 便携包解压至 `D:\Tools\Desktop-Reminder`）**：
  - **Claude Desktop / Cursor / Claude Code（JSON）**：
    ```json
    {
      "mcpServers": {
        "desktop-reminder": {
          "command": "D:\\Tools\\Desktop-Reminder\\Desktop Reminder.exe",
          "args": ["D:\\Tools\\Desktop-Reminder\\resources\\mcp-server.cjs"],
          "env": {
            "ELECTRON_RUN_AS_NODE": "1"
          }
        }
      }
    }
    ```
  - **OpenAI Codex（`~/.codex/config.toml`）**：
    ```toml
    [mcp_servers.desktop-reminder]
    command = 'D:\Tools\Desktop-Reminder\Desktop Reminder.exe'
    args = ['D:\Tools\Desktop-Reminder\resources\mcp-server.cjs']
    env = { ELECTRON_RUN_AS_NODE = "1" }
    ```
  > 注：编辑窗口内还可提供“一键复制 MCP 配置（JSON / Codex TOML）”按钮，运行时直接根据当前 `process.execPath` 生成带真实绝对路径的配置片段，彻底消除手工转义反斜杠与空格路径出错概率。

#### 方式 B（可选辅助包装）：同级 `desktop-reminder-mcp.cmd` 批处理脚本
- 内容示例：`@echo off` + `set ELECTRON_RUN_AS_NODE=1` + `"%~dp0Desktop Reminder.exe" "%~dp0resources\mcp-server.cjs" %*`。
- **优缺点事实**：对命令行手工调试或极少数不支持配置 `env` 字段的第三方工具更简短（只需填单个 `command` 路径，连 `args` 和 `env` 都省去）；但在 Windows 下，部分宿主若在超时强杀时仅对顶层 `cmd.exe` 调用 `TerminateProcess`（未使用 Job Object 进程树清理），可能不如直接 `spawn` `.exe` 干净——不过只要 MCP 进程严格响应 `stdin` EOF 自动退出，正常关闭流程中 `stdin` 管道在父子进程间继承断开，子进程也会立即自行退出。**可作为便携包附带的辅助脚本，但生成的标准客户端配置优先推荐直接指向 `.exe` + `env`**。

#### 方式 C（不推荐）：不带 `ELECTRON_RUN_AS_NODE=1` 的 `Desktop Reminder.exe --mcp` 普通 Electron 子模式
- **淘汰原因**：
  1. 未设 `ELECTRON_RUN_AS_NODE=1` 时，每次 MCP 启动都会初始化 Chromium 主进程、GPU/Crashpad 基础设施，冷启动耗时与内存开销显著偏高；
  2. Chromium 默认锁定 `userData` 目录（`SingletonLock`），当桌面端已打开并占用 `data/.runtime/user-data` 时，第二个未隔离 `userData` 的 Electron 实例会产生运行时目录冲突或需要在 `%TEMP%` 分配临时 `userData`（违背 Zero-Trace）；
  3. Windows 下 `Desktop Reminder.exe` 属于 `WINDOWS_GUI` 子系统，Chromium 自身的内部日志或早期警告可能干扰管道，远不如纯 Node 模式可靠。

---

### 2.4 多进程共享 SQLite 并发安全与桌面双窗口实时同步机制

当用户在运行 Desktop Reminder（含“桌面小卡片”与“独立任务管理/编辑窗口”两个 `BrowserWindow`）的同时，外部一个或多个 AI 客户端（如 Claude Code + Cursor）拉起独立的 `stdio` MCP 子进程读写同一个 `data/reminders.sqlite` 时，涉及**存储并发一致性**与**桌面 UI 实时刷新**两层机制。

#### （1）并发写入安全策略：WAL + `busy_timeout` + `BEGIN IMMEDIATE` vs 单写者 IPC 代理

| 方案 | 桌面端关闭时 MCP 可用性 | 多个外部 Agent 并发调用 | 架构复杂度与故障面 |
| :--- | :--- | :--- | :--- |
| **方案 1（推荐）：共享 SQLite 文件（`WAL` + `busy_timeout` + `BEGIN IMMEDIATE` + 共享领域服务层）** | **100% 独立可用**（直接读写 `data/reminders.sqlite`） | SQLite 内核文件锁串行化写事务，读读/读写完全并发无阻塞 | **极低**：桌面主进程与 MCP 进程直接 `require` 同一套 Domain / Repository 代码，无 RPC 序列化协议维护成本 |
| 方案 2：Electron 主进程单写者 IPC 代理（MCP 仅通过管道转发 RPC） | **不可用**（或被迫由 MCP 静默拉起后台桌面进程，违背用户预期） | 若桌面未开需回退直连或选主，形成“双套代码路径” | 高：需维护全套领域方法的跨进程 RPC 协议、错误码映射及主从切换容错 |

**方案 1 必须严格遵守的 4 条 SQLite 官方并发铁律**：
1. **统一连接初始化参数**（[SQLite WAL Docs](https://www.sqlite.org/wal.html)、[PRAGMA Docs](https://www.sqlite.org/pragma.html)）：
   每个进程（Electron 主进程与每个 MCP 进程）打开连接时统一设置：
   - `new DatabaseSync(dbPath, { timeout: 5000, enableForeignKeyConstraints: true })`（设置 5000ms `busy_timeout` 锁等待重试队列，开启外键约束）；
   - `PRAGMA journal_mode = WAL;`（允许多个读连接与单个写连接完全并发执行）；
   - `PRAGMA synchronous = NORMAL;`（WAL 模式下官方推荐配置：比 `FULL` 显著减少每次提交的磁盘 `fsync` 阻塞，同时保证进程崩溃时事务完全一致且不损坏数据库）。
2. **所有写事务（特别是“先查询校验状态、再写入更新”的操作）强制使用 `BEGIN IMMEDIATE`**（一手依据：[SQLite Transaction Docs §2.2](https://www.sqlite.org/lang_transaction.html)）：
   - **关键陷阱原理**：默认的 `BEGIN`（即 `BEGIN DEFERRED`）在首条 `SELECT` 时仅获取共享读锁；当稍后执行 `UPDATE`/`INSERT` 试图升级为写锁时，若另一进程在期间已提交或正持有写锁，SQLite 为保证快照隔离**无法等待锁释放，会绕过 `busy_timeout` 直接立即抛出 `SQLITE_BUSY`（`SQLITE_BUSY_SNAPSHOT`）**！
   - **正确做法**：所有写操作一开始就执行 `BEGIN IMMEDIATE` 抢占保留写锁——此时若另一连接正在写入，SQLite 会老老实实按 `busy_timeout = 5000` 排队等待其提交，彻底消除读写升级导致的并发伪冲突。
3. **杜绝长生命周期读事务，防止 WAL Checkpoint Starvation**（一手依据：[SQLite WAL Docs §2.1 & §6](https://www.sqlite.org/wal.html)）：
   - SQLite 默认在 WAL 满 1000 页（约 4MB）时自动执行 Checkpoint 回写主库并复用头部空间；只有存在未关闭的挂起读事务（如未迭代完的 `stmt.iterate()` 游标或手动 `BEGIN` 后未 `COMMIT`）才会阻止 WAL 重置。
   - 由于 `node:sqlite` 的 `stmt.get()` / `stmt.all()` 均为单次同步拉取完毕并立即自动重置语句虚拟机，只要业务层不使用跨异步等待的 `iterate()` 游标，天然具备充足的 "reader gaps"，WAL 文件不会无限膨胀。桌面主进程正常退出（`before-quit`）时可顺带执行一次 `PRAGMA wal_checkpoint(TRUNCATE)` 保持 `data/` 目录整洁。
4. **便携包拷贝提醒（WAL 三文件整体性）**：
   - 在运行期，WAL 模式会在 `data/` 下生成同名的 `.sqlite-wal` 与 `.sqlite-shm` 文件；官方明确指出 `.sqlite-wal` 是数据库持久状态的一部分（进程优雅关闭且最后一个连接退出时 SQLite 会自动合并清理这两个附属文件），用户在归档拷贝便携目录前关闭程序即可得到干净单文件。

---

#### （2）桌面端双窗口实时感知外部 MCP 写入的轻量机制对比

需要区分**应用内双窗口同步**与**跨进程（MCP → 桌面端）同步**：

1. **应用内双窗口（桌面小卡片 ↔ 任务管理/编辑窗口）**：
   - 两个窗口同属一个 Electron 主进程，共享同一个内存态服务实例与 SQLite 连接。
   - 任一窗口通过 `ipcMain.handle(...)` 完成写事务后，主进程直接遍历所有存活窗口（`cardWindow`、`editorWindow`）发送 `webContents.send('reminders:changed', summary)`，**零延迟、零额外连接、零轮询**。

2. **跨进程变更感知（独立 MCP 进程写入后 → 通知运行中的桌面端刷新双窗口）**：
   对三种候选机制进行了官方规范核实与本地双进程实测对比：

   | 机制 | 实时延迟 | 空闲开销 | 可靠性与边界表现 |
   | :--- | :--- | :--- | :--- |
   | **A. 本地确定性 Named Pipe 唤醒通知（`node:net` IPC）** | **`< 5 ms`（即时推送）** | **0% CPU / 0 磁盘 I/O** | Windows 下 `\\.\pipe\desktop-reminder-<hash>` 由内核管理，**主进程退出或崩溃时内核自动回收，零磁盘残留文件**（[Node `node:net` IPC Docs](https://nodejs.org/api/net.html)）。MCP 提交事务后 fire-and-forget 发送一行通知；桌面未运行时连接立即返回 `ENOENT` 被静默忽略。唯一盲区是用户用第三方外部 SQLite 工具直接改库不会发 Pipe 消息。 |
   | **B. SQLite `PRAGMA data_version` 轻量校验** | 取决于触发时机（窗口激活即时 / 低频 2s 轮询） | 极低（读取共享内存/页头整数，单次实测 `< 0.02 ms`） | **SQLite 官方专为跨连接变更检测设计的原语**（[SQLite `total_changes` & `pragma` Docs](https://www.sqlite.org/draft/c3ref/total_changes.html)）：在同一连接上，**仅当其他数据库连接提交了修改时返回值才会变化，本连接自己的写入不会改变返回值**！在 Electron `43.2.0` 双进程实测中完全吻合：主连接初始 `data_version = 2` → 子进程提交写入后主连接读得 `data_version = 3` → 主连接自己再执行写入后仍为 `data_version = 3`（**天然零自触发误报**）。 |
   | **C. 文件监听 `fs.watch`（监听 `.sqlite` / `.sqlite-wal`）** | 50–300 ms（需防抖） | 低，但易受写放大干扰 | **不推荐单独作为主机制**：① WAL 模式下普通提交只写 `.sqlite-wal` 而不改 `.sqlite` 主文件的 `mtime`，直到满 1000 页 Checkpoint 才改主文件；② 监听 `.sqlite-wal` 时，不仅桌面端**自己的每次点击完成**都会触发自身 watcher 回调造成回环干扰，而且 Windows `ReadDirectoryChangesW` 对共享写入中的 `-wal` 文件事件合并/时机不稳定。 |

   **最佳实践结论：“Named Pipe 即时唤醒 + `PRAGMA data_version` 精确判重与低频兜底”双保险组合**（实现代码量合计不足 80 行，且**零第三方依赖**）：
   - **Pipe 命名隔离**：根据规范化后的 `path.resolve(dataDirectory)` 计算 SHA-256 前 12 位，Windows 下监听 `\\.\pipe\desktop-reminder-sync-<hash12>`（支持同一台机器不同目录运行不同 `--data-dir` 实例互不串扰，且完全不占用 TCP 端口、不触发 Windows 防火墙弹窗、不在磁盘生成任何文件）。
   - **即时路径**：MCP 每次写事务 `COMMIT` 成功后，异步短超时（150ms）向该 Pipe 写入 `{"event":"mutated"}\n` 后立即结束流；主进程收到信号后调用 `checkExternalDatabaseMutation()`。
   - **幂等判重与兜底路径**：`checkExternalDatabaseMutation()` 内部仅执行一条 `PRAGMA data_version`（耗时约十微秒）：若返回值与上次记录不同，则更新记录并向小卡片与编辑窗口广播 `reminders:changed`；同时在桌面窗口 `focus`/`show` 时及存在可见窗口时的低频定时器（如 `2500ms`）复用同一个 `checkExternalDatabaseMutation()` 函数——既保证正常 MCP 操作 **`<5ms` 毫秒级丝滑实时刷新**，又能在 Pipe 偶发超时或外部工具改库时 **100% 兜底收敛且零自写误报**。

---

## 3. 核心选型与架构建议汇总（供下游决策票拍板）

1. **SQLite 驱动**：直接采用 Electron `43.2.0`（Node `v24.18.0`）内置的 **`node:sqlite`（`DatabaseSync`，SQLite `3.53.1`）**，封装统一的约 30 行连接与 `BEGIN IMMEDIATE` 事务基础设施模块；保持便携包 **0 原生扩展依赖、0 `app.asar.unpacked`、0 `%TEMP%` 污染**。同时将开发环境的推荐 Node 版本对齐至 `>=24.15.0`（兼容 `22.13+`）。
2. **MCP SDK 与传输协议**：采用官方 v2 稳定包 **`@modelcontextprotocol/server`（`^2.4.0`）+ `zod`（`^4.2.0`）**，使用 **`stdio` 传输（`serveStdio`）**，通过 `legacy: 'serve'` 默认策略同时兼容 `2026-07-28` 与 `2025-11-25` 各主流客户端（Claude Desktop、Claude Code、Cursor、Codex）。
3. **免安装便携包 MCP 宿主方式**：利用 **`ELECTRON_RUN_AS_NODE=1` 复用 `Desktop Reminder.exe`**，配合 `extraResources` 中的薄入口文件 `resources/mcp-server.cjs` 加载 `app.asar` 内共享领域层代码，通过 `process.execPath` 自动定位同级 `data/` 目录（不依赖客户端 `cwd`，桌面端未运行时亦可独立工作），并在编辑窗口提供一键复制各客户端绝对路径配置片段的能力。
4. **多进程并发与双窗口同步**：桌面主进程与独立 MCP 进程共享同一 SQLite 文件，强制启用 **`WAL` + `synchronous = NORMAL` + `timeout: 5000` + 写操作全量 `BEGIN IMMEDIATE`**；应用内双窗口由主进程内存直接广播同步，外部 MCP 写入通过 **Windows Named Pipe 即时唤醒 + `PRAGMA data_version` 精确变更检测兜底** 驱动桌面双窗口实时刷新。

---

## 4. 一手参考资料清单

1. **Node.js `v24.18.0` `node:sqlite` 官方文档源码**：<https://github.com/nodejs/node/blob/v24.18.0/doc/api/sqlite.md>（及最新版本参考 <https://nodejs.org/api/sqlite.html>）
2. **Node.js `node:sqlite` 晋升 Release Candidate（Stability 1.2）PR**：<https://github.com/nodejs/node/pull/61262>
3. **Node.js `node:net` Windows Named Pipe IPC 官方文档**：<https://nodejs.org/api/net.html>
4. **Electron 环境变量（`ELECTRON_RUN_AS_NODE` / `ELECTRON_NO_ASAR`）官方文档**：<https://electronjs.org/docs/latest/api/environment-variables>
5. **Electron Fuses（`runAsNode`）官方文档**：<https://electronjs.org/docs/latest/tutorial/fuses>
6. **Electron ASAR 归档虚拟文件系统与解包限制官方文档**：<https://www.electronjs.org/docs/latest/tutorial/asar-archives>
7. **Electron 原生 Node 模块与 ABI 官方文档**：<https://www.electronjs.org/docs/latest/tutorial/using-native-node-modules>
8. **`electron-builder` v26 配置参考（`asarUnpack` / `npmRebuild`）**：<https://www.electron.build/v26/docs/configuration>
9. **SQLite Write-Ahead Logging（WAL 并发、Checkpoint Starvation、WAL-Reset Bug 修复 `>=3.51.3`）官方文档**：<https://www.sqlite.org/wal.html>
10. **SQLite Transaction（`BEGIN DEFERRED` vs `BEGIN IMMEDIATE` 与 `SQLITE_BUSY`）官方文档**：<https://www.sqlite.org/lang_transaction.html>
11. **SQLite PRAGMA（`busy_timeout`、`data_version`、`synchronous`）官方文档**：<https://www.sqlite.org/pragma.html> 与 <https://www.sqlite.org/draft/c3ref/total_changes.html>
12. **`WiseLibs/better-sqlite3`（`v13.2.0` 源码、`package.json`、`binding.gyp`）**：<https://github.com/WiseLibs/better-sqlite3>
13. **Model Context Protocol 官方规范（`2026-07-28` Transports & `stdio` / `2025-11-25` Transports）**：
    - <https://modelcontextprotocol.io/specification/2026-07-28/basic/transports>
    - <https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio>
    - <https://modelcontextprotocol.io/specification/2025-11-25/basic/transports>
14. **MCP 官方 TypeScript SDK（v2 `@modelcontextprotocol/server@2.4.0` 与 v1 `@modelcontextprotocol/sdk@1.32.2`）**：
    - <https://github.com/modelcontextprotocol/typescript-sdk>
    - <https://github.com/modelcontextprotocol/typescript-sdk/blob/main/docs/serving/stdio.md>
    - <https://github.com/modelcontextprotocol/typescript-sdk/blob/main/docs/serving/legacy-clients.md>
15. **主流客户端本地 MCP 配置官方文档与源码**：
    - Claude Desktop：<https://modelcontextprotocol.io/docs/2026-07-28/develop/connect-local-servers>
    - Claude Code：<https://code.claude.com/docs/en/mcp>
    - Cursor：<https://cursor.com/docs/mcp>
    - OpenAI Codex：<https://learn.chatgpt.com/docs/extend/mcp> 与 [`openai/codex` `codex-rs/config/src/mcp_types.rs`](https://github.com/openai/codex/blob/ec746e0366ab26dae37f3a24d46fc081238e4c05/codex-rs/config/src/mcp_types.rs)
