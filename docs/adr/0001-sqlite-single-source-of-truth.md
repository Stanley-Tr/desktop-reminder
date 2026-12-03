# Use built-in `node:sqlite` as the single source of truth

Desktop Reminder replaces user-edited Markdown `Task Document` files with a single local SQLite database (`data/tasks.db`) accessed through Node's built-in `node:sqlite` (`DatabaseSync`) bundled in Electron 43 (Node 24 / SQLite 3.53.1). This enables write-time validation, stable manual ordering, soft-delete trash recovery, optimistic concurrency, and safe multi-process access from both the desktop app and local MCP agents while preserving the zero-trace portable Windows `.zip` constraint.

## Considered Options

- **Keep Markdown files (or dual-sync Markdown + SQLite)**: Dropped because free-form text cannot enforce write-time invariants, invites dual-state drift, and blocks structured editing and safe external-agent mutations. No legacy Markdown import or round-trip compatibility is retained.
- **`better-sqlite3` or an ORM (`drizzle` / `prisma`)**: Dropped because `better-sqlite3` adds ~27.8 MB unpacked native `.node` binaries requiring `app.asar.unpacked` extraction (risking `%TEMP%` traces and AV scans), and an ORM adds unnecessary abstraction over three core tables (`lists`, `sections`, `tasks`).
- **WASM SQLite (`sql.js`)**: Dropped because it lacks OS-level file locking and corrupts data under concurrent multi-process writes.

## Consequences

- All SQL is isolated behind a thin synchronous repository layer using `PRAGMA user_version` transactional migrations, opaque UUIDv4 text primary keys (avoiding JS `number` → `REAL` binding pitfalls), and `BEGIN IMMEDIATE` write transactions.
- Data recoverability previously provided by plain-text files is replaced by shared-layer daily pre-write `VACUUM INTO` rolling snapshots (`data/backups/`, retaining 7 copies) plus startup `PRAGMA quick_check` that refuses to overwrite a corrupted database.
