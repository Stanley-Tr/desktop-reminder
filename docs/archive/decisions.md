# Archived: Desktop Reminder 设计决策记录

# Desktop Reminder 设计决策记录

## D-001：采用 Electron + Vanilla JavaScript

**Status:** Accepted

### Context

项目需要无边框桌面卡片、Tray、透明与圆角样式、Checkbox 和 Windows 窗口控制。环境已确认 Node.js、npm 与 Electron 可用，WPF、Python/Tkinter 也可用。

### Decision

采用 Electron + CommonJS + Vanilla HTML/CSS/JavaScript，不使用 React、Vue、TypeScript 或 Java。

### Alternatives considered

- PowerShell + WPF；
- C# + WPF；
- Python + Tkinter；
- JavaFX。

### Consequences

获得更直接的 UI、CSS 和 Tray 实现能力，但接受比 WPF/Tkinter 更高的内存占用、较大的依赖目录和未来打包体积。

### Revisit when

Electron 的启动时间、内存、CPU、安全升级或分发成本成为实际问题时，重新评估 C# + WPF。

---

## D-002：功能简单，但采用正式基础架构

**Status:** Accepted

### Decision

v1 功能保持克制，但采用职责清晰、核心逻辑可测试且支持演进的模块结构。不得以“小工具”为理由写成单文件一次性脚本。

### Consequences

初始文件数量和设计工作略多，但后续迭代的修改边界更清楚。

---

## D-003：使用 Markdown Checklist 作为唯一内容数据源

**Status:** Accepted

### Decision

`reminders.md` 同时保存提醒内容与完成状态。只支持：

```text
## Group
- [ ] Active item
- [x] Completed item
```

不使用数据库、稳定 ID 文件或单独的完成状态存储。

### Consequences

文件可读、可手工编辑，模型简单。v1 不处理并发编辑与内容冲突。

### Revisit when

需要自动重置、跨文件关系、并发编辑、复杂排序或元数据时。

---

## D-004：使用 Notepad++ 外部编辑，不开发应用内编辑器

**Status:** Accepted

### Context

Electron 中原始 Markdown 编辑器实现成本不高，但用户已有 Notepad++，当前产品不需要重复建设编辑能力。

### Decision

`Edit reminders` 读取 `settings.json` 中明确配置的 Notepad++ executable 路径并打开 `reminders.md`。

### Consequences

减少编辑 UI、保存状态、Undo/Redo 和输入处理代码；应用依赖本机 Notepad++ 路径配置。

### Revisit when

外部编辑流程成为明显摩擦，或需要结构化编辑与即时预览时。

---

## D-005：手动 Reload，不监听文件变化

**Status:** Accepted

### Decision

修改 `reminders.md` 或 `settings.json` 后，用户通过右键菜单手动执行 Reload。

### Consequences

行为明确，避免 watcher、防抖与临时无效文件状态。用户多一步操作。

### Revisit when

手动 Reload 被实际证明为高频摩擦时。

---

## D-006：Tray 仅作为后台入口

**Status:** Accepted

### Decision

Tray icon 用于可用时的菜单入口。单击 Tray 无动作；卡片显示与隐藏仅由全局快捷键控制。

### Consequences

Tray 的可见性不影响卡片的恢复控制。

---

## D-007：源码项目运行，v1 不打包

**Status:** Accepted

### Decision

开发与诊断使用 `npm start`；日常使用通过静默启动器启动，不生成安装程序或独立 EXE。

### Consequences

部署与开发路径简单，便于 Copilot CLI 修改和排错。应用依赖项目目录、`node_modules` 和当前 Node.js 环境。

### Revisit when

需要分发给其他用户、脱离开发环境运行或统一升级时。

### Technical debt

这是有意识接受的交付技术债。偿还方向是评估 Electron Forge，并先确定可编辑数据目录与升级策略。

---

## D-008：单显示器支持

**Status:** Accepted

### Decision

v1 只处理主显示器，保存简单的 `x`、`y`、`width`、`height`。

### Consequences

实现简单。显示器环境变化仅保证回退到主显示器可见区域。

### Revisit when

用户实际在多显示器环境中使用，并出现恢复位置需求时。

---

## D-009：配置文件代替 Settings UI

**Status:** Accepted

### Decision

视觉与行为参数集中在 `settings.json`。程序不提供图形化设置窗口。

### Consequences

适合具备程序知识的用户，降低 UI 复杂度，同时保留强配置能力。

---

## D-010：核心逻辑自动测试，系统体验手工验收

**Status:** Accepted

### Decision

使用 Node.js 内置 `node:test` 和 `assert` 测试 parser、状态切换、配置合并和窗口边界等纯逻辑。使用 `@playwright/test` 启动项目已安装的 Electron，测试 Renderer、Preload 与 IPC 的稳定用户流程；测试通过进程级 `DESKTOP_REMINDER_DATA_DIR` 使用临时数据副本。Playwright 不自动下载浏览器；任何浏览器下载必须先由用户明确决定。Tray、Taskbar、无边框窗口、`Win + D`、`Alt + Tab` 和静默启动等 Windows Shell 行为通过手工验收。

### Consequences

保护高回归风险逻辑和稳定 UI 流程，同时不为 Windows Shell 自动化引入额外工具或浏览器下载。

---

## D-011：错误通过 Terminal 日志诊断

**Status:** Accepted

### Decision

非致命错误使用 `console.error()`，不弹出 message box。存在问题时通过 `npm start` 观察 Terminal。

### Consequences

日常界面安静，诊断方式符合用户技术能力。静默启动模式不会直接展示日志。

### Revisit when

需要面向非技术用户分发时。

---

## D-012：AI 决策权限分级

**Status:** Accepted

### Decision

- Level 1：低影响实现细节可自主处理；
- Level 2：中等设计调整需先说明并等待决定；
- Level 3：架构、依赖、范围、安全、数据格式等高影响变化必须停止实施。

无法判断时按更高等级处理。

---

## D-013：Tray icon 可见性环境限制

**Status:** Accepted

### Decision

在当前 Windows 11 / Electron 43 开发环境中，Tray icon 可能不可见。Tray 保留为可用时的菜单入口，但其可见性不作为 v0.1 交付条件。

### Revisit when

用户重新决定 Tray 可见性为必要产品能力，且有可用的 Windows 原生诊断能力时。

### Delivery constraint

Tray 可见性不再阻塞 v0.1 交付。

---

## D-014：延后统一卡片右键菜单

**Status:** Deferred — Best to have, lowest priority

### Context

任务项属于 `-webkit-app-region: no-drag`，可通过 Renderer 打开应用菜单；卡片空白背景属于 `drag` 区域，在当前 Electron/Windows 组合中会显示标准菜单。将菜单改为 Main `webContents` 处理已通过隔离探针，但未在实际应用窗口中解决该差异。

### Decision

保留任务项上的应用菜单及卡片内可见操作控件。当前不为统一右键菜单牺牲全背景拖动行为，也不引入自定义拖动机制。

### Revisit when

需要投入原生 Electron/Windows 输入事件诊断，或用户明确批准将全背景拖动改为独立拖动把手时。

---

## D-014：暂停 Win + D 桌面可见性修复

**Status:** Accepted

### Decision

在 Windows 11 上，当前非置顶、非 WorkerW 嵌入的窗口会随 `Win + D` 隐藏，再次执行 `Win + D` 才重新显示。保持当前设计，不采用 `Always on Top`，也不引入 WorkerW 桌面层集成。

### Rationale

- `Always on Top` 会使卡片持续覆盖 VS Code、浏览器等普通应用，违反产品规格的“普通应用能够覆盖提醒卡片”要求；
- WorkerW 桌面层集成是 v1 Non-goal，且会增加原生 Windows 兼容性和维护风险；
- 用户明确要求本轮暂停该修复。

### Delivery constraint

AT-06 仍未通过，v0.1 不得标记为完成。若重新处理，必须先获得对 WorkerW 桌面层集成的明确批准。

---

## D-015：Completion 日期使用 inline Markdown metadata

**Status:** Accepted

### Decision

最近一次通过 Renderer checkbox 完成事项的日期保存在该事项行末尾的
`[completion::YYYY-MM-DD]`。读取时宽松识别所有小写
`\[completion::[^\]]*\]` 标记，且不向 UI 显示。

### Consequences

无需数据库或额外元数据文件，`reminders.md` 仍是唯一内容来源。完成和取消完成
只修改用户操作的目标行；重新加载不会补写历史日期。

### Revisit when

需要保留完成历史、按日期查询或排序，或需要跨行元数据时。

---

## D-016：使用可配置的全局快捷键恢复提醒卡片

**Status:** Accepted

### Decision

应用从 `settings.shortcut.show` 读取全局显示快捷键，默认值为 `Ctrl+Alt+R`。卡片隐藏或最小化时，快捷键恢复、显示并聚焦卡片；卡片已显示时不执行操作。`Reload settings` 会重新注册该快捷键。Tray icon 不承担此职责。

### Consequences

用户有独立于 Tray 可见性的恢复入口。无效或被占用的配置快捷键会记录 `console.error()` 并回退到默认快捷键；若默认快捷键也无法注册，其他功能继续运行。

### Revisit when

需要为不同操作配置多个快捷键，或需要在应用内提供快捷键编辑 UI 时。

---

## D-017：Start date 使用 inline Markdown metadata 过滤 Active view

**Status:** Accepted

### Decision

`[start::YYYY-MM-DD]` 作为用户维护的 inline Markdown metadata。Parser 提取同一行第一个小写 start tag 的值，并从可见文字移除全部小写 start tags。Application layer 每次构建 Active view 时传入 Windows 本地当天日期；仅标准 `YYYY-MM-DD` 值且晚于当天的未完成事项隐藏。Completed view 不受影响。

### Consequences

无需数据库、额外元数据文件或 UI 控件。start tag 不被应用自动写入或修改，Checkbox 切换时保持原位置；非标准值继续显示，且不校验日历有效性。

### Revisit when

需要时区配置、日期验证、日期编辑 UI、按 start date 排序，或多种可见性规则时。

---

## D-018：main-task 是嵌套 Task 的整体关闭边界

**Status:** Accepted

### Decision

紧邻顶格 main-task 的一级 Tab 或 4 空格缩进 Checklist 行组成任务树。main-task 决定 Completed view 中整棵树的出现；关闭未完成 main-task 时，同时完成原本未完成的直接 sub-task。

### Consequences

子任务可以独立完成或恢复；恢复已完成任务树中的 sub-task 时，同时恢复 main-task，其他 sub-task 不变。具有 2 个或更多未完成子任务的整体关闭需要 Renderer 自定义确认；确认后 Application service 重新读取并校验受控 main-task reference。

### Revisit when

需要多级子任务、自动父级状态推导、进度百分比或跨树依赖时。

---

## D-019：All open 按 main-task 聚合，card 与 native menu 分别呈现状态

**Status:** Accepted

### Decision

`all-open` 独立 Task 仅显示未完成项，任务树仅由 main-task 未完成状态决定。card view pop-up 使用 accent-color 表示当前项；Electron 原生 `View` submenu 使用 native checkmark。

### Consequences

future Task 可用于完整开放工作检查，不改变 Active 的日期过滤。card 高频操作可见，right-click 与 Tray 保留完整 Windows-native 入口。

---

## D-020：循环 Task 使用 inline repeat metadata 与用户维护的中国工作日表

**Status:** Accepted

### Decision

独立未完成 Task 可使用唯一的 `[start::YYYY-MM-DD]` 和 `[repeat::workday|week|month]` 声明循环。关闭时从原 start date 仅推进一个周期且保持未完成。workday 使用用户每年维护的 `china-workdays.json`，应用不联网下载、不修改该文件。

循环声明或工作日表有错误时，应用不猜测、不降级为普通完成，而是阻止写入。用户直接触发的可恢复错误通过稳定 code 传给 Renderer，由源码只读映射显示可关闭的 inline banner，同时保留 `console.error()` 诊断。

### Consequences

Markdown 继续是 Task 的唯一内容来源，日期和工作日规则可测试且无需网络依赖。用户必须维护正确的工作日表并在修复后手动 Reload；错误提示比静默 fallback 更安全。

### Revisit when

需要多地区日历、联网更新、每个 Task 选择日历、错误历史或更复杂的周期表达式时。

---

## D-021：operation error 使用可选受控引用高亮问题 Task

**Status:** Accepted

### Decision

所有用户操作错误继续使用统一的 operation-error code。若错误可归属到 Main 已验证的 Task reference，则同一通用 payload 携带该 reference，Renderer 将对应 Task 文字显示为红色加粗；无 reference 的错误只显示 banner。

关闭 banner 不清除目标高亮；成功 `Reload reminders` 清除 banner 和高亮。高亮是短暂 Renderer 状态，不写入任何用户数据或运行状态文件。

### Consequences

错误与具体 Task 的关联不依赖重复文字或 Renderer 推断，同时保持错误展示的一致入口。Main / Preload operation-error contract 增加可选受控 reference，但不扩大 Renderer 权限。

---

## D-022：仅显示有效开放循环 Task 的 Schedule Anchor

**Status:** Accepted

### Decision

仅当未完成独立 Task 具有唯一真实日历日期的 lowercase start marker 和唯一受支持的 lowercase repeat marker 时，Active 与 All open 在任务文字后显示其原始 `YYYY-MM-DD` Schedule Anchor。日期是同字号、较浅颜色且不可拆分的行内次级信息。

普通、无效、已完成或任务树中的 Task 不显示日期。日期由 Domain 随受控 reminder view model 提供；Renderer 不解析 Markdown、判断循环声明或转换日期。

### Consequences

用户可直接看到可操作循环 Task 的推进锚点，同时普通 Task 不会被 start metadata 干扰。已完成 repeat Task 继续按普通恢复规则处理，避免将不可循环的历史状态误表示为开放循环。

### Revisit when

需要为普通 Task 显示 start date、显示已完成循环的历史 anchor、提供日期本地化、排序或编辑 UI 时。
