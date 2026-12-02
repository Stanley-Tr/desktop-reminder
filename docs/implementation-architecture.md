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
| 提醒内容及其完成状态 | 用户拥有的 `tasks\` 目录中直接 UTF-8 `.md` Task Documents。它们是唯一内容来源；仅按产品 Reference 修改受控 checklist 行，保留未知行、顺序和已有换行约定。 |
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
- 构建 `active`、`completed`、`upcoming`、`inbox` 视图及 Completed 的 `date`/`type` 分组；
- 普通完成、恢复、循环推进和失败时不写入；
- 保留非目标文本和原始换行风格的序列化；
- 设置默认值合并、窗口边界回退与主显示器位置计算。

### 受控的语义跨边界 API

Renderer、菜单或其他 UI 只能请求有限的用户意图，例如加载或 Reload reminders、切换某个
已验证的 Task、切换视图、Reload settings、打开固定提醒文件、显示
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
- 让 Tray 作为可用时的菜单和双击恢复入口：单击无动作，双击复用已有窗口恢复逻辑，菜单没有 `Hide`/`Show`；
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
├─ preload.js                      Electron IPC production bridge
├─ domain\
│  ├─ markdown-reminders.js        文档、视图、Task 树与循环纯逻辑
│  ├─ settings.js                  设置默认值与验证纯逻辑
│  └─ window-bounds.js             边界纯逻辑
├─ application\
│  ├─ reminder-service.js          提醒用例、持久化编排与显式操作结果
│  └─ settings-service.js          设置读取与回退
├─ infrastructure\
│  ├─ file-reminder-repository.js
│  ├─ task-document-repository.js
│  ├─ task-operations.js           共享 Task 操作结果与 host 发布协调
│  ├─ china-workday-schedule-repository.js
│  ├─ json-store.js
│  ├─ external-editor.js
│  ├─ window-manager.js
│  └─ tray-manager.js
└─ renderer\                       contract、adapters、bootstrap、renderer.mjs、state、styles

data\                              用户内容、设置、工作日表和可丢弃状态
tests\                             node:test 与 Playwright Electron 测试
```

`src\main.js` 通过 `app.requestSingleInstanceLock()` 实现单实例，创建服务与 Adapter，并将
`DESKTOP_REMINDER_DATA_DIR` 仅作为测试/隔离运行的数据目录覆盖。它不解析 Markdown，
也不处理 DOM。

### Task Document 读写 interface

生产 main 向 `ReminderService` 注入
`TaskDocumentRepository(<dataDirectory>\tasks)`。Application 与测试在同一个 named
interface 上协作，不再隐式兼容 unnamed 单文档接法：

| 方法 | 使用事实 |
| --- | --- |
| `readAll()` | 返回 `{ documents: [{ name, markdown }], failedDocumentNames }`；目录读取失败 reject，单文档失败记录日志并隔离，保留健康文档。 |
| `list()` | 返回直接 `.md` 常规文件名，按确定性码点字典序排序；空目录返回空列表，目录失败不是空目录。 |
| `read(name)` | 从固定 `tasks` 目录读取指定文档的 UTF-8 内容；通过共享校验器验证直接 Markdown 文件名，目标消失或读取失败交给 Application 恢复。 |
| `write(name, markdown)` | 使用唯一临时文件 + `fs.rename` 原子写入指定目标文档的 UTF-8 内容（失败清理 `.tmp`，Windows `EPERM`/`EBUSY` 最多短重试 3 次）；拒绝无效路径，写入失败 reject。 |

Application 根据受控引用的 `taskDocumentName` 直接调用 named 读写，不猜测参数形状；
先读取当前文档，再让纯 Domain 验证行号与预期 checkbox 状态、变换、写回，
最后重新加载已持久化的实际内容。所有可操作 Task 的引用补全文档名，
Main Task context 不成为可操作引用。部分结果、失败名称和错误优先级保持既有契约。

`listTaskDocuments()` 直接委托 `list()`，不把缺失方法或目录失败伪装为空列表。
main 的 Tray 列表读取继续记录诊断并按原有方式恢复；Card 的列表失败继续向调用方传播。
main、`TaskDocumentRepository`、`ExternalEditor` 与 `fake-backend.mjs` 统一复用共享模块
`src/shared/task-document-name.js` 校验跨平台直接 `.md` 文件名（拦截 `/`、`\`、`:` 与控制字符），不将 Node 路径规则放进纯 Domain。
简单 Markdown 链接识别由共享模块 `src/shared/simple-markdown-links.js` 提供，外链可用性检查与打开由 `ExternalLinkOpener`（`app:check-external-link-availability`、`app:open-external-link` IPC）负责。

`FileReminderRepository` 的固定单文件读写实现与有效测试保留，但生产不组合它，
ReminderService 也不再把它当作隐式 adapter；这不是用户文件删除、创建或迁移。
`tasks` 仍是唯一 Task 来源，不增加旧路径 fallback、缓存或文件 watcher。

### Task 操作结果与发布协调

Application 的 `ReminderService.load/toggle/reload` 返回显式内部结果：

```text
{ view: { groups, ungroupedItems }, error: null | { code, causeCode?, reference?, documentNames? } }
```

view 不附带非枚举操作错误属性。操作失败时，以实际恢复读取的 view 配合操作错误返回；
恢复读取也失败时，操作 code 优先，并保留恢复结果中的失败文档名称。
成功写入但重读失败仍是失败结果，不附带原操作 Target。
Reload 的工作日错误优先于文档读取错误，同时保留失败文档名称。
详细异常仍在 Domain/Application/Repository 原有诊断位置记录，不进入结果字段。
非目录内的底层 Node 错误码（如 `ENOENT`、`EACCES`、`EBUSY`）统一映射为应用错误目录码（如 `REMINDER_TOGGLE_FAILED`、`WORKDAY_SCHEDULE_INVALID`），原始码仅保留在内部 `causeCode`。

`TaskOperations` 位于 Application 与 host 入口之间的共享 seam，提供
`load(view, completedGrouping)`、`toggle(view, reference, completedGrouping)` 和
`reload(view, completedGrouping)`，分组默认 `'date'`。输入由 main 权限侧校验，
三方法向调用方返回纯 view，而不是上述内部 envelope。
`toggle` 通过内部串行队列保护完整的 `read -> transform -> write` 临界区，避免同一 Task Document 并发切换丢失更新。
module 接收已有 `ReminderService`、成功/错误通知和 Tray 文档菜单刷新回调；
不导入 Electron/DOM，也不复制 Markdown、文件或工作日规则。

| 请求结果 | 发布与返回的程序次序 |
| --- | --- |
| load | 若内部结果有 `error`（如 `tasks/` 缺失或部分文档失败），发布 `operation:error` 再返回实际 view；成功时直接返回 view。 |
| toggle 成功 | 返回实际 view；不发布 changed，不清除既有 Banner/Target。 |
| toggle 失败 | 以映射后的目录 code/reference 发布 `operation:error`，再返回实际 view；不增加文档名称。 |
| Reload 成功 | 完成 Application 与 Tray 文档菜单刷新，发布 `reminders:changed`，再返回 view。 |
| Reload 失败 | 完成 Application 与 Tray 文档菜单刷新，以 code/documentNames 发布错误，再返回 view。 |

上述次序不保证 Renderer 收到事件与 invoke 结果的先后。Renderer 仍保留错误事件恢复 load、
过时 toggle 结果恢复 load 和最新请求校验。成功 reminder Reload 清除 Banner/Target；
成功 checkbox 操作不清除。设置、编辑器错误和文档列表不并入 Task 操作 module。

Card 与 Tray 共用同一 Reload 用例。main 的原生菜单回调隔离 Electron `MenuItem` 等参数，
使用已有默认 `'date'`；Card 仍传入自己的 Completed 分组，Tray 不同步这份短暂状态。
原生菜单 click 不向 UI 返回 view，Card 则通过 changed 事件按自己的当前视图/分组重新加载。

### Task 视图的短暂状态

`src\renderer\task-view-state.mjs` 的 `createTaskViewState` 是无 DOM/Electron 依赖的闭包
factory。它接收现有有限 `reminders` interface 和三个同步呈现回调：
`onSelectionChanged({ view, completedGrouping })`、
`onOperationErrorChanged({ code, documentNames } | null)`、
`onRender(reminderView, { view, completedGrouping, errorReference })`。
回调收到快照，不获得可写内部状态或请求版本。

interface 只提供八个现有意图：
`load()`、`toggle(reference)`、`reload()`、`changeView(view)`、
`changeCompletedGrouping(grouping)`、`showOperationError(payload, options?)`、
`remindersChanged()`、`dismissOperationError()`。
factory 同步呈现默认 Active/By date；选择操作先呈现选择，再 load。
`changeView` 消费 main 已确认的 `view:changed`，不代替向 main 发出选择请求。
Completed 分组离开后仍保留，且不与 Tray 同步或持久化。

load/toggle 在发起时捕获当前选择并推进同一内部版本。旧 load 不呈现，
旧 toggle 必须按当前选择重新 load，因为它可能已经写入磁盘。
异步方法的 Promise 在本次结果处理后完成；旧 toggle 还等待它发起的恢复 load。
这不保证其他并发请求已结束。invoke rejection 传播，不伪造视图、清错误或重试。
Reload 仅等 host invoke，不推进版本、不使用返回视图，changed/error 事件独立决定恢复。

`onRequestFailed(error)` 是可选的同步 Frontend 呈现回调，仅在失败请求仍持有当前版本时触发。
load/toggle 捕获各自版本，Reload 捕获但不推进版本；旧请求 rejection 仍以原始错误向调用方传播，
由调用方记录诊断，不得覆盖新视图的失败说明、Banner/Target 或可操作状态。
过时 toggle 的恢复 load 若失败，由该 load 独立判定呈现权，避免重复通知。
请求计数始终在 finally 结束，不以错误通知代替繁忙状态收尾。

错误事件先更新 Banner/Target，再 load（Renderer 本地非 Task 错误通过 `{ reload: false }` 更新 Banner 并清除内存 Target）；成功 reminders changed 先清 Banner/Target，
再 load。成功 toggle 不清错误。settings/外部编辑器/外链错误使用同一 Banner，且外链可用性检查不会覆盖已显示的 `SETTINGS_RELOAD_FAILED`。
module 保留原有 Renderer code fallback、文档名过滤和引用形状规则，不代替 main 的
权限校验或 Application 的错误优先级。中文 catalog、文案和 Target 的三字段 DOM
匹配属于 Renderer 呈现 adapter。

关闭错误立即隐藏 Banner、清文案和内存 Target，但不 load/render；
已经呈现的 Task 高亮在下一次被接受的实际 render 才消失。
菜单 visible/aria、Task Note dialog/trigger/focus、settings 外观和控件 ID
仍属于 DOM adapter。请求发起或拒旧不关闭 Task Note；实际 render 前关闭阅读框，
不恢复即将重建的 trigger 焦点。用户主动关闭仍在 trigger 连接时恢复焦点。

四类语义事件继续由 Renderer 注册一次。Renderer 初始化调用只读 `settings:get` 读取主进程启动时已加载的设置（不二次读盘、不重绑快捷键、不广播 `settings:changed`）；显式 Reload settings 走 `settings:reload` 并广播 `settings:changed`。
`index.html` 声明严格 CSP 并以原生 ESM 加载 `bootstrap.mjs`，入口注入 adapter 和外观配置；
`renderer.mjs` import 同一 state module 与 Frontend 中文 catalog；
Node interface 测试直接 import 该 module，不增加构建工具、依赖或生产测试入口。
这使选择捕获、请求拒旧和错误恢复的知识集中到同一个 seam，而不搬走全部 DOM 状态。

### Frontend / Backend seam 与独立开发

`backend-contract.d.ts` 定义 `DesktopReminderBackend`：现有 `reminders`、`settings`（含 `get` 与 `reload`）、
`app`（含外链可用性检查与打开）与四类事件组成一个有限的语义 interface。保留四视图、Completed 分组、
`taskDocumentName + lineNumber + expectedCompleted` 引用、只读 Note 和已生成的有序投影。
不增加稳定 ID、样式、文件路径、编辑器命令、通用 invoke 或业务规则。
事件发布与请求回复的传输到达次序可能不同；Frontend 仍处理两种次序和旧结果。

`renderer.mjs` 导出 `mountDesktopReminder({ backend, preferences, root })`，不读取
`window.desktopReminder`，import 时不访问 DOM，不创建 Backend。它返回 `ready` Promise
与 `dispose()`；后者取消订阅和全局 DOM listeners，未完成请求不能再呈现已卸载界面。
UI 文案、颜色/间距、菜单/备注焦点、请求状态和错误布局全部留在 Frontend。

production adapter 分两段：

- `preload.js` 保留现有受控 IPC channels 和事件过滤，不向 Renderer 暴露 transport。
- `electron-backend.mjs` 接受该 bridge；复用任务/应用方法，仅转换已有设置读/事件语义。
  旧设置 payload 经 `frontend-preferences.mjs` 提取外观字段，再作为独立 `preferences`
  输入注入 Frontend。任务 contract 的 `settings.reload()` 返回 void，settings 事件不带
  外观 payload。编辑器路径、显示快捷键和窗口坐标不进入 Frontend preferences。

这层 adapter 隐藏旧 bridge 的设置与宿主形状，并有真实的第二 adapter，不是重包每个方法
的透传 module。生产 Backend、preload 与 channels 无需为视觉调整改变。

`fake-backend.mjs` 实现同一 interface，使用显式 scripted fixtures，不导入 Electron、
Application、Domain、filesystem 或 IPC。`setScenario` 是开发 controller，
位于 backend contract 外；fixtures 不成为 Markdown parser 的第二份实现。
它覆盖四视图、分组、Main/Sub-task/Note、普通完成/恢复、预设循环推进，以及空、长、
延迟、局部读取错误、toggle/reload/editor/settings 错误和 Promise rejection。

`npm run preview` 用现有 Electron 加载同一个 `index.html` 和 Renderer，并显式选用 fake。
独立入口 `scripts\frontend-preview.cjs` 不加载生产 main/preload，不读取用户 Task Documents，
不注册生产 IPC/Tray/全局快捷键，不启动 HTTP server。预览工具栏位于卡片之外，仅用于
切换场景和记录宿主命令；不进入生产 UI。无生产 bridge 时不会隐式伪造正常数据：
只有显式 preview 参数才能使用 fake；生产 bridge 存在时拒绝 fake 模式。

`createTaskViewState` 可通过可选的 `onRequestStateChanged` 呈现并发读取/Reload 的繁忙状态，
不改变既有结果权威。初次加载不提前判空；可恢复错误继续使用实际恢复 view。
未处理的请求 rejection 保留失败说明，并暂时使未确认内容不可操作，下一次实际 render
恢复；该失败说明仅由仍持有呈现权的数据请求触发，旧失败只记录日志。
bootstrap 在挂载前负责启动失败提示，挂载后由 Frontend/state 决定失败呈现；
`ready` 仍 reject，但不会因旧启动读取失败再覆盖已加载的新视图。
它不改写 Backend 的文件引用验证、磁盘恢复、错误优先级或清除时序。

### 当前 semantic IPC 映射

`src\preload.js` 通过 `contextBridge` 暴露 `window.desktopReminder`。Renderer 不能取得
`ipcRenderer` 本体。下表列出当前公开语义与 Main channel：

| Preload API | Main channel / 结果 |
| --- | --- |
| `reminders.load(view, completedGrouping)` | `reminders:load`，读取受控 view model。 |
| `reminders.reload(completedGrouping)` | `reminders:reload`，刷新 reminders 与 workday 数据。 |
| `reminders.toggle(view, reference, completedGrouping)` | `reminders:toggle`，执行普通或循环单项操作。 |
| `reminders.changeView(view)` | `reminders:change-view`，只接受四种 view。 |
| `settings.reload()` | `settings:reload`。 |
| `app.openContextMenu()` | `app:open-context-menu`。 |
| `app.listTaskDocuments()` | `app:list-task-documents`。 |
| `app.openReminderEditor(taskDocumentName)` | `app:open-reminder-editor`。 |
| `app.exit()` | `app:exit`。 |
| `events.onRemindersChanged(callback)` 等 | 订阅 `reminders:changed`、`settings:changed`、`view:changed`、`operation:error`，并可取消订阅。 |

`main.js` 验证 `active`、`completed`、`upcoming`、`inbox`，验证 Completed 的 `type`/`date`，并将
Task 引用限制为正整数 `lineNumber` 与布尔 `expectedCompleted`。`operation:error` 只发送
code 和已验证的可选引用。

### 当前实现如何满足契约

| Required contract | 当前实现方式 |
| --- | --- |
| 分层 | `src\domain\` 不导入 Electron；`ReminderService` 与 `SettingsService` 编排 Repository；`infrastructure\` 接触 Node/Electron；`main.js` 组合。 |
| 数据所有权 | `TaskDocumentRepository` 只读写固定 Task Document；工作日 Repository 只读；`SettingsService` 合并而不写 settings；`JsonStore` 仅保存 window state。 |
| 写入真实性 | `ReminderService` 每次操作先读、验证、写入，再调用 `load()`；catch 分支记录错误并以磁盘内容构建显式结果；`TaskOperations` 返回实际 view 并选择有限通知。 |
| 安全能力 | `WindowManager` 使用 `contextIsolation: true`、`nodeIntegration: false` 和 `sandbox: true`；`ExternalEditor` 以配置 command 和已验证 Task Document 路径直接 `spawn`，不使用 shell。 |
| 平台隔离 | `WindowManager` 管理 BrowserWindow、边界和快捷键恢复结果；`TrayManager` 创建唯一 Tray 与原生 `View` 菜单；两者都不含 Reminder Domain 规则。 |
| 测试 | `node:test` 覆盖 Domain/Application/Infrastructure、state 与两个 adapters 的 interface；Electron 测试覆盖独立 fake Frontend、真实 preload contract、生产入口及受控异步交错。 |

维护当前实现时，改变以上契约或映射后应更新本文件；只替换技术栈而保留 Required contracts
时，应更新“Current reference implementation”而非把参考技术提升为要求。
