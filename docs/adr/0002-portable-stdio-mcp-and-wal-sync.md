# Run local MCP over stdio via `ELECTRON_RUN_AS_NODE=1` with WAL + Named Pipe sync

External AI agents connect to Desktop Reminder via a standalone local MCP `stdio` server (`@modelcontextprotocol/server`) launched by reusing the portable bundle's own `Desktop Reminder.exe` with `ELECTRON_RUN_AS_NODE=1`. Both the MCP process and the Electron main process share the same domain/application services and connect directly to `data/tasks.db` using SQLite `WAL`, `busy_timeout(5000)`, and `BEGIN IMMEDIATE`; after external writes, the MCP process signals any running desktop instance over a Windows Named Pipe (`\\.\pipe\desktop-reminder-sync-<dataDirHash>`), backed by `PRAGMA data_version` change detection.

## Considered Options

- **Route all MCP calls through the running Electron main process (single-writer IPC/HTTP proxy)**: Dropped because external agents would fail whenever the desktop app is closed, and local HTTP listeners introduce port-conflict and DNS-rebinding attack surfaces.
- **Require system-installed Node.js to launch MCP**: Dropped because the portable Windows `.zip` must work on machines without Node.js installed.
- **Watch SQLite files with `fs.watch`**: Dropped because WAL writes trigger noisy event storms and self-write loops, whereas Named Pipe wakeups plus `PRAGMA data_version` deliver `<5ms` zero-false-positive refreshes.

## Consequences

- External agents can read and mutate tasks (and update `china-workdays.json` with strict validation) even when the desktop UI is closed, while sharing identical domain invariants and error codes.
- High-risk irreversible actions (purging Trash, deleting an entire List) are intentionally excluded from the MCP tool surface and restricted to explicit human confirmation in the desktop editor.
- The MCP entry script must close the SQLite handle cleanly on `stdin` EOF to respect Windows MCP client shutdown timeouts.
