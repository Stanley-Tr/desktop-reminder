# 实现架构参考

> Diátaxis 类型：**Reference**
> 读者：要以任意技术栈重建相同行为的 AI agent 与技术维护者。
> 范围：技术边界、数据责任与跨边界契约；用户可见规则以 [Desktop Reminder 参考](desktop-reminder-reference.md) 为准。

本文件分为两部分。**Required contracts** 是行为等效实现必须满足的技术约束；它们不指定
Electron、Node.js 或目录结构。**Current reference implementation** 仅说明本仓库怎样满足这些
约束，不能将其技术选型误当作必选项。

## Required contracts

### 分层与依赖方向

实现必须区分下列职责，且内层不得依赖外层 Framework：

| 层 | 责任 | 不得承担的责任 |
| --- | --- | --- |
| Domain | 解析受支持的 Markdown、生成各视图、验证与变换受控 Task、计算循环日期、验证设置和窗口边界。 | 文件 I/O、进程启动、窗口、Tray、DOM 或 Framework API。 |
| Application | 将一个用户意图编排为读取、Domain 计算、持久化、重新读取和有限结果；协调当前本地日期与工作日表。 | Markdown 细节、DOM、窗口或 Tray 控制。 |
| Adapters | 文件/存储、外部编辑器、窗口、Tray、Renderer 和宿主系统的具体连接。 | 业务规则的第二份实现。 |
| Composition root | 创建依赖、接入生命周期与单实例机制、注册受控跨边界入口。 | 解析、渲染或实质业务规则。 |

菜单与卡片等不同入口必须调用同一个 Application 用例；不得各自复制切换、Reload 或视图
规则。替换实现可以采用其他模块名称或运行时，只要保持这些责任与依赖方向。

### 数据所有权与状态

| 数据 | 所有者与规则 |
| --- | --- |
| 提醒内容及其完成状态 | 用户拥有的 UTF-8 `reminders.md`。它是唯一内容来源；仅按产品 Reference 修改受控 checklist 行，保留未知行、顺序和已有换行约定。 |
| 中国工作日表 | 用户维护的 `china-workdays.json`。实现只读取和验证；不得下载、生成、修复或写回。 |
| 设置 | 用户维护的 `settings.json`。实现可读取、校验并用默认值补全，但不得重写用户设置。 |
| 窗口状态 | 应用维护且可删除的 `state.json`。它只保存窗口边界，损坏或缺失时可回退。 |
| 视图、Completed 分组和错误高亮 | 一次运行中的短暂状态；不得写入提醒、设置或窗口状态。 |

任何替代存储机制都必须保留上述所有权、可恢复性及用户可观察的文件行为；不得借迁移之名
将用户维护数据变成不可编辑的内部数据库。

### 纯逻辑约束

Domain 逻辑必须可脱离 UI、文件和宿主系统以确定方式测试。时间、工作日表、当前文档和
设置应作为显式输入或可替换依赖，而不是由 Domain 隐式读取。至少包括：

- 严格识别产品 Reference 定义的 Markdown、Task 树和 lowercase metadata；
- 使用受控的“当前文档行 + 预期完成状态”引用，而非 Task 文本；
- 构建 `active`、`all-open`、`completed` 视图及 Completed 的 `date`/`type` 分组；
- 普通完成、恢复、Main Task 批量完成、循环推进和失败时不写入；
- 保留非目标文本和原始换行风格的序列化；
- 设置默认值合并、窗口边界回退与主显示器位置计算。

### 受控的语义跨边界 API

Renderer、菜单或其他 UI 只能请求有限的用户意图，例如加载或 Reload reminders、切换某个
已验证的 Task、确认 Main Task 完成、切换视图、Reload settings、打开固定提醒文件、显示
上下文菜单和退出。API 必须：

- 验证 view、Completed 分组、确认值和 Task 引用的形状；
- 仅接受当前文档中的行引用和预期状态，拒绝过时或不匹配的引用；
- 返回受控 view model、确认请求或稳定 operation error code，而不是让 UI 重建业务状态；
- 以有限事件通知数据、设置、视图和操作错误的变化；
- 让原生菜单与卡片 API 共享用例，不提供通用 RPC、任意 channel 或任意 payload 入口。

API 名称和传输方式可以不同；“意图明确、参数受限、结果受控”的性质不可省略。

### 安全结果

UI 进程或不可信调用方不得获得文件系统、任意进程启动、任意路径、原始 IPC 句柄、通用
`invoke` 或 shell 能力。特别是 `Edit reminders` 只能使用受信任设置中的
`settings.editor.command`，并且只能传入固定 reminders 文件路径；不得由 Renderer
指定 command、argument 或路径。

每个跨边界入口都必须在拥有权限的一侧重新验证输入。向 UI 传递的错误只能包含稳定 code
和可选的、已验证 Task 引用；异常对象、stack、文件系统细节和任意宿主错误不得成为 UI
数据契约。详细诊断应记录在受控日志中。

### 持久化、Reload 与错误恢复

一次 checkbox 操作必须先从磁盘读取当前文档，验证受控引用，写入目标变更，再重新解析
**已持久化**的内容后才报告结果。写入或引用验证失败时必须记录 `console.error()` 等受控
诊断、重新加载实际磁盘状态，并且绝不把 UI 更新成成功状态。

保存文件本身不得自动刷新卡片；只有请求的 `Reload reminders` 或 `Reload settings` 才会
刷新相应数据。`Reload reminders` 同时刷新 reminders 与工作日表，成功后清除短暂操作
错误和其 Task 高亮。实现不应添加文件 watcher、隐式合并或冲突解决。

### Windows 卡片与 Tray 集成边界

Windows 相关行为必须位于 Adapter 边界：无边框可调整卡片、窗口边界、全局恢复快捷键、
单实例、Taskbar/Alt+Tab 提示、Tray 菜单与退出清理均不得渗入 Domain。平台 Adapter 应：

- 将产品 Reference 中的卡片、主显示器、快捷键、窗口保存与恢复行为映射到宿主能力；
- 让 Tray 仅作为可用时的菜单入口：单击无动作，菜单没有 `Hide`/`Show`；
- 不用 `Always on Top` 或桌面嵌入破坏“普通窗口可覆盖卡片”的产品约束；
- 将 `Win+D`、Tray 可见性、Taskbar 与 `Alt+Tab` 的宿主限制作为可验证平台结果，而不是由
  业务层伪造。

## Current reference implementation

### 技术与目录概览

当前实现是 Windows 上的 Electron 43 / Node.js CommonJS 应用，使用 Vanilla
HTML/CSS/JavaScript。该选型只是参考实例；版本以 `package-lock.json` 为准。

```text
src\
├─ main.js                         composition root、生命周期、IPC
├─ preload.js                      最小 Renderer API
├─ domain\
│  ├─ markdown-reminders.js        文档、视图、Task 树与循环纯逻辑
│  ├─ settings.js                  设置默认值与验证纯逻辑
│  └─ window-bounds.js             边界纯逻辑
├─ application\
│  ├─ reminder-service.js          提醒用例与持久化编排
│  └─ settings-service.js          设置读取与回退
├─ infrastructure\
│  ├─ file-reminder-repository.js
│  ├─ china-workday-schedule-repository.js
│  ├─ json-store.js
│  ├─ external-editor.js
│  ├─ window-manager.js
│  └─ tray-manager.js
└─ renderer\                       index.html、renderer.js、styles.css

data\                              用户内容、设置、工作日表和可丢弃状态
tests\                             node:test 与 Playwright Electron 测试
```

`src\main.js` 通过 `app.requestSingleInstanceLock()` 实现单实例，创建服务与 Adapter，并将
`DESKTOP_REMINDER_DATA_DIR` 仅作为测试/隔离运行的数据目录覆盖。它不解析 Markdown，
也不处理 DOM。

### 当前 semantic IPC 映射

`src\preload.js` 通过 `contextBridge` 暴露 `window.desktopReminder`。Renderer 不能取得
`ipcRenderer` 本体。下表列出当前公开语义与 Main channel：

| Preload API | Main channel / 结果 |
| --- | --- |
| `reminders.load(view, completedGrouping)` | `reminders:load`，读取受控 view model。 |
| `reminders.reload(completedGrouping)` | `reminders:reload`，刷新 reminders 与 workday 数据。 |
| `reminders.toggle(view, reference, completedGrouping)` | `reminders:toggle`，执行普通或循环单项操作。 |
| `reminders.toggleMainTask(view, reference, confirmed, completedGrouping)` | `reminders:toggle-main-task`，可能返回 `confirmationRequired`。 |
| `reminders.changeView(view)` | `reminders:change-view`，只接受三种 view。 |
| `settings.reload()` | `settings:reload`。 |
| `app.openContextMenu()` | `app:open-context-menu`。 |
| `app.openReminderEditor()` | `app:open-reminder-editor`。 |
| `app.exit()` | `app:exit`。 |
| `events.onRemindersChanged(callback)` 等 | 订阅 `reminders:changed`、`settings:changed`、`view:changed`、`operation:error`，并可取消订阅。 |

`main.js` 验证 `active`、`all-open`、`completed`，验证 Completed 的 `type`/`date`，并将
Task 引用限制为正整数 `lineNumber` 与布尔 `expectedCompleted`。`operation:error` 只发送
code 和已验证的可选引用。

### 当前实现如何满足契约

| Required contract | 当前实现方式 |
| --- | --- |
| 分层 | `src\domain\` 不导入 Electron；`ReminderService` 与 `SettingsService` 编排 Repository；`infrastructure\` 接触 Node/Electron；`main.js` 组合。 |
| 数据所有权 | `FileReminderRepository` 只读写 `reminders.md`；工作日 Repository 只读；`SettingsService` 合并而不写 settings；`JsonStore` 仅保存 window state。 |
| 写入真实性 | `ReminderService` 每次操作先读、验证、写入，再调用 `load()`；catch 分支记录错误并以磁盘内容构建 view。 |
| 安全能力 | `WindowManager` 使用 `contextIsolation: true`、`nodeIntegration: false` 和 `sandbox: true`；`ExternalEditor` 以配置 command 和固定 `reminderPath` 直接 `spawn`，不使用 shell。 |
| 平台隔离 | `WindowManager` 管理 BrowserWindow、边界和快捷键恢复结果；`TrayManager` 创建唯一 Tray 与原生 `View` 菜单；两者都不含 Reminder Domain 规则。 |
| 测试 | `node:test` 覆盖 Domain/Application/Infrastructure 的确定逻辑；`tests\e2e\desktop-reminder.spec.js` 以项目 Electron 测试稳定的 Preload、IPC 与 Renderer 流程。 |

维护当前实现时，改变以上契约或映射后应更新本文件；只替换技术栈而保留 Required contracts
时，应更新“Current reference implementation”而非把参考技术提升为要求。
