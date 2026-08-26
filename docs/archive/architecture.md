# Archived: Desktop Reminder 架构设计

# Desktop Reminder 架构设计

## 1. 架构目标

本项目遵循“简单产品，稳健架构”：v1 功能保持克制，但内部结构应支持后续迭代，不采用一次性原型式实现。

架构目标：

- 核心逻辑与 Electron Framework 解耦；
- Main、Preload、Renderer 边界清晰；
- 内容、主动配置和运行状态分离；
- 纯逻辑可以使用 Node.js 内置测试工具独立验证；
- 为已知扩展保留明确落点，但不提前建设通用插件体系；
- 模块数量适度，不把小项目拆成大量无价值的薄文件。

## 2. 技术基线

- Windows 11；
- Node.js 24.x；
- npm 11.x；
- Electron 43.x；
- CommonJS；
- Vanilla HTML / CSS / JavaScript；
- Node.js built-in `node:test` 与 `assert`，以及 `@playwright/test`；
- 不使用 React、Vue、TypeScript、数据库或完整 Markdown library。

Electron 的具体 patch version 由 `package-lock.json` 锁定，文档不作为 package version 的唯一信息源。

## 3. 推荐项目结构

```text
DesktopReminder/
├─ package.json
├─ package-lock.json
├─ playwright.config.js
├─ .gitignore
├─ README.md
├─ .github/
│  └─ copilot-instructions.md
├─ Start Desktop Reminder.vbs
│
├─ src/
│  ├─ main.js
│  ├─ preload.js
│  ├─ renderer/
│  │  ├─ index.html
│  │  ├─ renderer.js
│  │  └─ styles.css
│  ├─ application/
│  │  ├─ reminder-service.js
│  │  └─ settings-service.js
│  ├─ domain/
│  │  ├─ markdown-reminders.js
│  │  ├─ settings.js
│  │  └─ window-bounds.js
│  └─ infrastructure/
│     ├─ file-reminder-repository.js
│     ├─ json-store.js
│     ├─ window-manager.js
│     ├─ tray-manager.js
│     └─ external-editor.js
│
├─ assets/
│  └─ tray-icon.png
│
├─ data/
│  ├─ reminders.md
│  ├─ settings.json
│  └─ state.json
│
├─ tests/
│  ├─ application-services.test.js
│  ├─ infrastructure.test.js
│  ├─ markdown-reminders.test.js
│  ├─ settings.test.js
│  ├─ window-bounds.test.js
│  └─ e2e/
│     └─ desktop-reminder.spec.js
│
└─ docs/
   ├─ desktop-reminder-reference.md
   ├─ use-desktop-reminder.md
   ├─ architecture.md
   ├─ decisions.md
   ├─ acceptance-test.md
   └─ iterations/
      └─ v0.1-foundation.md
```

允许 Copilot CLI 在不改变职责边界的前提下微调低层文件名或合并极薄模块。新增模块或改变职责属于中等影响调整，应先说明。

## 4. 模块职责

### 4.1 `main.js`

仅负责应用生命周期与组合根：

- single-instance lock；
- Electron `app` 事件；
- 注册和重新注册配置的全局显示快捷键；
- 创建并连接服务；
- 注册 IPC；
- 建立 Window 与 Tray；
- 执行受控退出。

禁止将 Markdown parsing、JSON 合并、DOM 或大量业务规则放入 `main.js`。

### 4.2 Domain

#### `markdown-reminders.js`

负责纯逻辑：

- 解析支持的最小 Markdown 格式；
- 提取 start metadata，并生成不含 start 或 completion metadata 的可见事项文字；仅为有效、未完成、独立循环 Task 向 Active / All open view model 提供受控的 Schedule Anchor；
- 提取并隐藏小写 repeat metadata，严格验证独立循环 Task 的唯一 start/repeat 声明；
- 保留原始行与稳定的行定位信息；
- 根据 Application layer 显式传入的本地日期生成 Active / All open / Completed view model；
- 构建 `all-open` view model：独立 Task 按未完成状态过滤，任务树按 main-task 未完成状态聚合；
- 在内存中切换指定 Checklist 行状态；恢复已完成任务树中的 sub-task 时，同时恢复其 main-task；
- 根据显式传入的中国工作日表计算 workday、week 或 month 的下一循环日期，并只更新受控行的唯一 start marker；
- 识别连续一级 sub-task、构建 main-task 聚合 view model，并计算 main-task 的批量关闭文本；
- 序列化时保留未知行、顺序和换行风格。

它不得直接访问文件系统或 Electron API。

#### `window-bounds.js`

负责纯逻辑：

- 验证 `x`、`y`、`width`、`height`；
- 应用最小尺寸；
- 计算主屏幕右下角默认位置；
- 将完全不可见的窗口修正回主显示器 work area。

### 4.3 Application services

#### `reminder-service.js`

编排用例：

- 加载提醒；
- 将 Windows 本地当天日期传入 Active view 构建；
- 读取并严格验证用户维护的中国工作日表，编排循环关闭且在循环错误时不写 reminders；
- 切换事项完成状态；
- 恢复已完成任务树中的 sub-task 时，通过同一受控 sub-task reference 关闭其 main-task；
- 在确认前检查未完成 sub-task 数量，并在确认后重新读取、验证 main-task reference 后执行批量关闭；
- 返回 Active、All open 或 Completed 的受控 view；
- 调用 Repository 持久化；
- 写入失败时重新加载磁盘状态。
- 向 Main 返回稳定 operation error code，不返回面向 Renderer 的原始 exception。

不直接处理 DOM、BrowserWindow 或 Tray。

#### `settings-service.js`

负责：

- 加载 settings；
- 与内置默认值合并；
- 对无效整体 JSON 回退；
- 对无效字段做局部回退；
- 生成 Renderer 所需的安全、有限配置对象。

### 4.4 Infrastructure

#### `file-reminder-repository.js`

负责 `reminders.md` 的 UTF-8 文件 I/O。不得解释 UI 行为。

#### `china-workday-schedule-repository.js`

负责只读 `china-workdays.json` 的 UTF-8 / JSON I/O。日期 array 的严格验证属于 Domain；Repository 不下载、生成、修复或写入该文件。

#### `json-store.js`

负责读取和写入 `settings.json` / `state.json`。写 `state.json` 时应避免产生部分文件，优先写临时文件后替换；若实现因此显著复杂，可作为 Level 2 调整报告。

#### `window-manager.js`

负责：

- 创建无边框 BrowserWindow；
- 不置顶；
- 从 Taskbar 隐藏；
- 恢复、显示和聚焦卡片；
- 尽量从 `Alt + Tab` 隐藏；
- 加载、应用和保存 bounds；
- 处理拖动、缩放及退出前状态保存；
- 第二实例时确保窗口可见。

应在最早阶段验证 Windows 上 Taskbar、Tray、`Alt + Tab` 和 `Win + D` 的真实行为。若 Electron 无法同时满足已确认行为，不得静默模拟，应报告为 Level 2 或 Level 3 问题。

#### `tray-manager.js`

负责：

- 创建单一 Tray icon；
- 构建菜单；
- 构建带原生 checkmark 的三项 `View` submenu；
- 单击 Tray 不执行操作；
- Exit 时销毁 Tray。

Tray 不负责 Hide / Show；其可见性不阻塞 v0.1 交付。

#### `external-editor.js`

仅允许使用 `settings.editor.command` 启动 Notepad++，并将 `reminders.md` 作为参数。不得提供 Renderer 可传入任意 command 或任意路径的能力。

### 4.5 Preload

`preload.js` 是安全边界：

- `contextIsolation: true`；
- `nodeIntegration: false`；
- 使用 `contextBridge` 暴露最小 API；
- 不向 Renderer 暴露 `fs`、`path`、`child_process`、`ipcRenderer` 本体或通用 `invoke(channel, payload)`。

### 4.6 Renderer

负责：

- 渲染分组、事项与空状态；
- 将受控 Schedule Anchor 作为有效循环 Task 文字后的日期型次级信息渲染；不得自行解析或验证 start/repeat metadata；
- Active / All open / Completed UI，以及 card `Edit`、view pop-up 与 More menu；
- CSS variables；
- Checkbox 交互；
- 全卡片右键请求；
- 拖动区域与 `-webkit-app-region: no-drag` 标记；
- 文字自动换行与默认滚动条。

Renderer 不得直接访问文件、启动进程或自行决定文件路径。

## 5. IPC Contract

建议通过有限、语义化 API 暴露：

```text
reminders.load(view)
reminders.reload()
reminders.toggle(itemReference)
reminders.toggleMainTask(view, itemReference, confirmed)
reminders.changeView(view)
settings.reload()
app.openReminderEditor()
app.openContextMenu()
app.exit()
events.onRemindersChanged(callback)
events.onSettingsChanged(callback)
events.onViewChanged(callback)
events.onOperationError(callback)
```

具体命名可调整，但必须满足：

- Renderer 不能指定任意文件路径或 shell command；
- `itemReference` 只允许引用当前已加载文档中的受控行，不接受任意文件偏移写入；
- Main 对 `view` 和 payload 做最小校验；
- `view` 仅允许 `active`、`all-open` 或 `completed`；
- Menu action 与 Renderer action 调用同一 application service，不复制业务逻辑。
- operation error 以稳定 code 和可选、已验证的 `itemReference` 传给 Renderer；Renderer 使用源码只读映射显示文案，并仅在 reference 存在时高亮目标 Task，永不接收原始 error object。

## 6. 数据设计

### 6.1 `reminders.md`

用户拥有的数据，包含内容与完成状态。应谨慎写入并保留未知行。

### 6.2 `china-workdays.json`

用户每年初始化的只读中国工作日表。它必须是非空、严格升序、无重复、由真实 `YYYY-MM-DD` 日期组成的 JSON array；未列出的日期不是工作日。应用仅读取，`Reload reminders` 时刷新。

### 6.3 `settings.json`

用户主动维护的设置。程序不得在运行时自动重写它。

建议结构：

```json
{
  "window": {
    "defaultWidth": 360,
    "defaultHeight": 480,
    "minimumWidth": 260,
    "minimumHeight": 180,
    "initialPosition": "bottom-right",
    "screenMargin": 24,
    "backgroundColor": "#DCE6F2",
    "backgroundOpacity": 0.88,
    "cornerRadius": 24,
    "outerPadding": 18
  },
  "text": {
    "fontFamily": "-apple-system, BlinkMacSystemFont, \"Segoe UI Variable\", \"Segoe UI\", sans-serif",
    "itemFontSize": 15,
    "itemColor": "#40516B",
    "groupFontSize": 17,
    "groupColor": "#29405F",
    "groupFontWeight": 650
  },
  "layout": {
    "groupSpacing": 18,
    "itemSpacing": 8,
    "checkboxTextSpacing": 10
  },
  "checkbox": {
    "size": 18,
    "accentColor": "#4A79B8",
    "hoverColor": "#315F9E"
  },
  "emptyState": {
    "activeTitle": "✓ All done",
    "activeMessage": "今天的提醒都完成了",
    "allOpenTitle": "All clear",
    "allOpenMessage": "No open reminders",
    "completedTitle": "No completed items",
    "completedMessage": "还没有已完成的提醒"
  },
  "editor": {
    "command": "C:\\Program Files\\Notepad++\\notepad++.exe"
  }
}
```

程序内必须存在完整默认配置。未知字段忽略，缺失或无效字段单独回退。

### 6.4 `state.json`

程序自动维护的、可删除重建的运行状态：

```json
{
  "window": {
    "x": 1200,
    "y": 500,
    "width": 360,
    "height": 480
  }
}
```

不保存 Active / Completed view。删除或损坏后回退默认位置和尺寸。

## 7. 状态切换与文件完整性

Checkbox 切换流程：

1. Renderer 发送受控 item reference；
2. Main/Application service 基于当前文档确认该 item；
3. Domain 将目标行的 `[ ]` 与 `[x]` 切换；
4. Repository 保存 UTF-8 文本；
5. 写入成功后重新解析并向 Renderer 返回最新 view model；
6. 写入失败时记录错误，重新加载磁盘内容并返回真实状态。

不得使用提醒文字作为唯一标识，因为可能存在重复文字。v1 可使用“当前加载版本中的原始行号 + 状态校验”作为简单引用。若需要支持并发编辑或复杂重排，再重新评估稳定 ID。

循环 Checkbox 在第 3 步之前先验证循环声明和工作日表。验证失败时不进入写入步骤，保持磁盘与 view 状态，并通过 operation error code 通知 Renderer。

## 8. 窗口与 CSS

- 使用透明或无系统 frame 的 BrowserWindow；
- 圆角卡片由 HTML/CSS 实现；
- 背景透明度只影响卡片背景，不应使文字整体透明；
- 通过 CSS variables 应用 settings；
- 分组标题与背景区域可拖动；
- Checkbox 和 item text 使用 `-webkit-app-region: no-drag`；
- 文字使用正常换行，禁止水平滚动；
- 使用 Chromium 默认垂直滚动条。

无边框窗口的边缘缩放必须在 Windows 11 上实际验证。若 `frame: false` 与系统原生 resize 行为冲突，应先报告选项，不得自行引入复杂 native dependency。

## 9. 测试策略

使用 Node.js 内置 `node:test` 与 `assert` 测试纯 Domain / Application / Infrastructure 逻辑；使用 `@playwright/test` 启动现有 Electron 测试稳定的 Renderer、Preload 与 IPC 用户流程。Playwright 不下载或启动其管理的 Chromium、Firefox 或 WebKit。

自动测试至少覆盖：

- 分组及三种 Checklist 状态识别；
- 未知行、空行和顺序保留；
- 重复提醒文字的正确行切换；
- Active / Completed 过滤；
- 空文档和无有效事项；
- settings 缺失字段与无效字段回退；
- 无效 JSON 整体回退；
- state 的有效与无效输入；
- 默认右下角坐标；
- 最小尺寸和可见区域修正。
- Active / Completed 渲染、Checkbox 持久化、future start date 隐藏、main-task 确认与恢复；
- 循环 Task 的三种日期推进、严格 metadata/工作日表阻止写入、error code 与 inline banner；
- Renderer 对 `reminders:changed`、`settings:changed` 和 `view:changed` 的刷新。

Playwright 测试启动时通过仅对该子进程有效的 `DESKTOP_REMINDER_DATA_DIR` 选择临时 fixture 数据目录，日常启动不设置此变量，仍使用 `data/`。Windows Shell 集成行为（Tray、Taskbar、`Win + D`、`Alt + Tab`、无边框拖动和缩放）按照 `acceptance-test.md` 手工验证。

## 10. 已知扩展方向

当前不实现，但应有明确落点：

- 自动 Reload：Infrastructure 增加文件观察，Application service 处理刷新；
- 应用内编辑：Renderer 增加 Editor view，继续通过 Repository 保存；
- 自动重置：Domain/Application 增加可测试的规则，不放进 Renderer；
- 多提醒文件：扩展 Repository 与配置选择；
- 多显示器：扩展 `window-bounds` 与 Window manager；
- 打包：调整数据目录与启动方式，不重写 Domain；
- 更多 Markdown：替换/扩展 parser，不改变 Window、Tray 和 Renderer 安全边界。

## 11. 禁止事项

- 把全部逻辑放入 `main.js` 或 `renderer.js`；
- Renderer 直接访问 Node.js；
- 暴露通用文件读写、任意 IPC channel 或任意 command execution；
- 为 v1 引入完整状态管理框架、DI Framework 或 Plugin system；
- 在未批准情况下增加生产 dependency；
- 静默扩大范围、改变数据格式或进行无关重构。
