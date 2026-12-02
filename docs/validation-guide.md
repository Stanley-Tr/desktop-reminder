# Desktop Reminder 验证指南

> Diátaxis 类型：**How-to**
> 目标：证明当前实现或替代实现满足可观察的产品行为、持久化与安全边界。
> 权威行为：请先阅读 [Desktop Reminder 参考](desktop-reminder-reference.md)；本指南不把 Electron、Node.js 或 Playwright 设为替代实现的必选工具。

## 1. 准备可复现的验证环境

1. 记录 Windows 版本、实现版本、显示器数量/缩放、当前本地日期和所用验证方法。
2. 手工验证单实例行为时，从已知的一个运行实例开始；自动化测试使用隔离 profile，无需关闭日常实例。
3. 使用隔离的测试数据副本，不要用日常 `data\` 进行破坏性测试。准备有效的外部编辑器路径，
   并保留一个无效路径用于失败场景。
4. 准备覆盖下列输入的 `reminders.md`：
   - 至少两个 `##` 分组、无分组项、未知 Markdown、重复文字、`CRLF` 或其他既有换行；
   - 未完成和完成项、缺失/无效/重复 completion metadata；
   - 今天、未来、缺失、空和日历无效的 start；有效和无效的 week/month/workday repeat；
   - plain Main Task 的完成、Active、Upcoming、Inbox 子项，以及 legacy checkbox Main 和无效缩进；
   - 独立 Task 和 Main Task 的有效 Task Note，以及空正文、重复 delimiter、缺少结束 delimiter、错误缩进和 Sub-task 后的无效候选；
   - 足够长的文本和足够多的项目以触发换行、滚动及空视图。
5. 准备严格递增的 `china-workdays.json`，并分别准备无效、空和已耗尽的版本。准备有效和
   无效 JSON 的 `settings.json` 与 `state.json`。

替代实现可使用自己的测试框架、临时目录和自动化方法，但必须能保存下文要求的可观察证据。

## 2. 验证产品行为与持久化

按表逐项执行并记录输入、操作和结果。可将一个端到端场景覆盖多个相邻行，但不能省略预期。

| 场景 | 操作 | 必须证明的结果 |
| --- | --- | --- |
| 四个视图 | 依次选择 `Active`、`Completed`、`Upcoming`、`Inbox`。 | 每个 checkbox Task 恰在一个视图；future start 在 Upcoming，缺失/无效 start 在 Inbox；每个可见 Sub-task 有无 checkbox Main context，且只显示匹配子项。 |
| Completed 分组 | 在 Completed 中检查默认 `By date`，切换 `By type`，离开再返回。 | 有效完成日期降序，`No recorded date` 最后；Task Tree 使用 completed Sub-task 的最新有效日期并允许部分完成；按类型保留标题顺序；分组控件仅在 Completed 中显示，选择只保留本次运行。 |
| 普通完成与恢复 | 切换一个普通 Task，然后在 Completed 中恢复它。 | 只修改目标 checklist 行；完成写一个当天 lowercase completion marker，恢复移除全部 lowercase completion marker；未知文本、缩进、顺序和换行不变。 |
| 重复文本与过时引用 | 对重复文本中的一行操作；在操作前外部更改其目标行状态或位置。 | 只变更受控行；过时引用失败，绝不按文字误切换另一行。 |
| Task tree | 在一棵 plain Main Task tree 中分别完成各个 Sub-task；检查 legacy checkbox Main。 | 只写入被点击的 Sub-task；每个视图只显示匹配子项及无 checkbox Main context；legacy checkbox Main 不形成树、不被改写。 |
| Task Note | 在独立 Task 与 Main Task 后按零缩进 `[note]`/`[/note]` 写有效正文；尝试空正文、重复/缺少 delimiter、错误缩进和 Sub-task 候选；Reload 后打开标记并关闭或恢复 host。 | 只有有效独立 Task 或已投影的 Main Task 有标记；标记在文本后、显示日期前；阅读框按段落显示普通文本且可通过关闭按钮、backdrop 或 Escape 退出；无效候选不阻止 Reload 或出现标记；关闭/恢复 host 仅改 checkbox 行并保留有效 Note 字节不变。 |
| start 与三种循环 | 检查 future、无效和重复 start；分别关闭 week、month、workday 循环 Task。 | 首个 lowercase start 决定视图；Upcoming 显示一个 start，普通 Active/Inbox 不显示日期；有效循环仅更新唯一 start、保持未完成，并在 Active/Upcoming 显示一次 Schedule Anchor。 |
| 循环拒绝 | 操作重复/无效 start、无效 repeat、树内 repeat、无效或耗尽 workday。 | 不写入、不降级为普通完成；返回稳定 error code 与中文指引；当前视图中匹配引用的 Task 高亮。成功 `Reload reminders` 清除错误；主动关闭见下表。 |
| Reload 范围 | 在外部编辑器中保存 reminders、workdays、settings，分别调用两个 Reload。 | 保存本身不刷新；`Reload reminders` 同时刷新 reminders/workdays；`Reload settings` 只应用设置。成功 reminder Reload 清除错误 banner 与高亮。 |
| 写入/加载失败 | 模拟拒绝写入、丢失 reminders、无效 settings 或 state。 | 不显示虚假成功；写入失败后卡片重读实际磁盘；可恢复命令错误有稳定 code 与日志；设置/state 回退不使应用崩溃。 |
| 操作结果与错误清除 | 操作失败后完成另一 Task，再成功 Reload；分别安排错误事件和 invoke 结果先到。 | 成功 checkbox 操作不清除既有 Banner/Target，成功 reminder Reload 才清除；显示实际恢复视图，过时结果不覆盖当前视图/分组。 |
| 过时请求拒绝 | 挂起旧 load（包含初次启动）、toggle 或 Reload，切换视图并先完成新读取，再拒绝旧请求。 | 旧 rejection 保留诊断，不显示覆盖新视图的失败说明、不将新内容设为不可操作，也不替换现有 Banner/Target；当前请求拒绝仍明确提示失败。 |
| 原生 Completed Reload | 在 Completed By type 下从原生菜单 Reload。 | 原生 MenuItem 不被当作 Completed 分组；Card 保持 By type 并刷新数据。自动化 callback 验证不代替 Windows Shell 鼠标点击验证。 |
| 关闭错误 | 在有 Target 的 Banner 上点击 Dismiss，再等待下一次实际 render。 | Banner 和文案立即消失；已呈现的高亮暂时保留。关闭操作本身不 load/render；下一次被接受的 render 不再投影原 Target。 |
| Task Note 与异步呈现 | 打开阅读框，从原生入口切换 view，依次完成旧、新 load。 | 等待或拒绝旧结果不关闭阅读框；实际 render 先关闭且不恢复将被重建的 trigger 焦点。用户主动关闭仍按既有规则恢复连接的 trigger 焦点。 |
| 共享错误与设置次序 | 发出非 Task/未知错误，分别安排 settings changed 与 Reload settings invoke 先到。 | 共享 Banner 保留 code fallback/文档名过滤；无效 Target 在实际 render 消失。两条 settings 路径均应用设置并 load，使用当前 view 的空状态文案，不主动清错。 |
| 窗口状态 | 移动、调整大小、退出、重启；再使用无效和完全离屏 state。 | 有效边界恢复；失效状态回退主显示器右下角和默认尺寸；最小尺寸得到尊重。 |

## 3. 验证安全与跨边界能力

在代码审查、集成测试或受控探针中证明以下结果；替代实现不需要沿用 Preload 或 IPC 名称。

1. UI 只能请求加载、切换、Reload、编辑固定文件、菜单和退出等明确意图，不能调用任意
   文件读写、任意 channel 或任意 shell command。
2. Task 操作参数只允许受控行引用和预期状态；拥有文件权限的一侧再次验证引用。
3. `Edit reminders` 只使用 `settings.editor.command` 和固定 reminders 路径。无效 editor
   失败时不得回退到其他编辑器。
4. UI 接收稳定 error code 与可选已验证引用，而非异常对象、stack 或文件系统细节；详细
   诊断在受控日志中可见。
5. 菜单、Tray 与卡片的同一命令走同一个 Application 用例，不能因入口不同产生不同持久化
   规则。

## 4. 在 Windows 上手工验证卡片与 Shell

以下是平台行为；自动化测试通过不代表它们已验证。

| 场景 | 操作与预期 |
| --- | --- |
| 开发与日常启动 | 分别启动诊断模式和日常入口。诊断模式保留 Terminal 日志；日常入口不保留 Terminal/PowerShell/Command Prompt 窗口。两者都只出现一张卡片。 |
| 单实例 | 保持卡片运行后再次启动。不得出现第二张卡片或第二个 Tray；已有卡片进入可见区域。 |
| 可见性与快捷键 | 最小化或使卡片隐藏后按配置的显示快捷键。卡片恢复、显示并获得焦点；已可见时不改变状态。普通应用可覆盖卡片。 |
| `Win+D` 限制 | 按 `Win+D` 并记录实际可见性。当前产品接受 Windows 可能隐藏卡片；必须验证全局快捷键能够恢复它，而不是把“始终可见”作为通过条件。 |
| Taskbar 与 `Alt+Tab` | 确认 Taskbar 没有 Desktop Reminder 按钮；记录 `Alt+Tab` 实际表现，目标是在 Windows 允许时不出现。 |
| 卡片交互 | 仅通过顶部 18px 的 Window Drag Handle 拖动窗口，从边缘与角落调整大小；尝试拖动背景、标题、Checkbox、文字、按钮和菜单均不应拖动窗口；文本可选择，长内容换行且无水平滚动。 |
| Tray 与右键 | 若 Tray 可见，右键菜单与卡片原生菜单具有相同的 `View`、Reload 和 Exit 核心命令；单击 Tray 无动作且无 `Hide`/`Show`。分别隐藏、最小化和显示卡片后双击 Tray：恢复或聚焦已有卡片，不创建新窗口、不改变当前视图。卡片任何区域右键抑制浏览器菜单，右键 Checkbox 不切换。Tray 不可见时记录环境限制，不将其作为失败。 |
| 退出 | 从卡片或 Tray 选择 `Exit`（或通过非菜单退出路径）。卡片关闭、Tray 清理、进程终止，并保存窗口边界。 |

## 5. 当前参考实现的命令

以下命令只适用于本仓库的 Electron/Node.js 实现，不能作为替代实现的技术要求。

```powershell
npm test
```

该命令先检查 `src`、`scripts`、`tests` 下 JavaScript 语法并执行 Node 测试，再运行
Playwright Electron 测试。测试使用 `DESKTOP_REMINDER_DATA_DIR` 隔离 Task Documents，
并在每个子进程中设置 `DESKTOP_REMINDER_USER_DATA_DIR` 指向临时 Electron profile；
profile 在申请 single-instance lock 前生效，日常实例可保持运行。未设置该变量时，
生产 profile 和单实例行为不变。不下载 Chromium、Firefox 或 WebKit；
失败时，忽略的 `test-results\` 保留 screenshot 与 trace。

只运行快速门禁（语法和 Node 测试）：

```powershell
npm run check
```

每次 clone 后运行一次 `npm run hooks:install`，将本仓库的 `core.hooksPath` 设置为
`.githooks`，使 pre-commit 执行快速门禁。该命令直接覆盖仓库本地 `core.hooksPath`（若已有自定义 hooks 配置，请先手动检查）；`node --test tests/pre-commit.test.js` 会在临时 Git
仓库执行真实 commit，验证失败检查能阻止提交、成功检查能放行，兼容不支持
`git hook run` 的 Git 版本，不在工作分支创建验证提交。
Windows CI 在 push 和 pull request 上执行完整 `npm test`；本地通过不代表远端 CI
已经运行，也不代替分支保护规则。

`tests\task-view-state.test.mjs` 直接 import 生产 state module，使用受控 Promise 和呈现
adapter 验证当前选择、load/toggle 不同失效策略、Reload 事件权威、错误/Target、
dismiss 的无 render 语义、快照隔离及 rejection 传播，不读取内部请求版本。
`tests\task-operations.test.js` 使用临时 Task Documents 和受控 adapter 验证实际写回、
部分失败与发布次序。`tests\e2e\task-operation-ordering.spec.js` 使用隔离 Electron
测试入口、真实 preload/Renderer 和测试 Application adapter 控制未完成结果与事件；
测试 preload 使用未改动的生产源码，并附加测试专用的下一任务回复观察器，
确保过时或被忽略的 invoke 结果已在 Renderer 消费后再断言。
窗口创建前，harness 用真实 preload 检查显式 IPC handlers 的完整性；
`tests\preload-handlers.test.js` 使漏注册直接报告 channel 名称。该检查仅覆盖
transport 完整性，不代替行为测试；未实现的 host action 明确失败，不返回虚假成功。
该 suite 另覆盖 dismiss 延迟高亮、共享非 Task/未知错误、settings 两条路径、
Completed 分组保留，以及 Task Note 在等待/拒旧/实际 render 中的生命周期。
它不修改生产 Renderer/preload、不提供生产测试 channel，也不下载额外浏览器。

`tests\application-services.test.js` 使用 named Task Document adapter 验证聚合、目标读写、
列表委托和失败传播，保留实际重读与工作日错误优先级；旧 unnamed 接法不再作为
Application 契约。`tests\infrastructure.test.js` 验证 named 直接 UTF-8 读写、路径拒绝、
空目录与目录失败，并保留旧单文件 Repository 和工作日表的有效测试。
`tests\task-operations.test.js` 的目标隔离场景让两个文档拥有相同 Task 文字与行号，
在完成/恢复后比较目标内容和非目标文档原始字节，验证未知文本与已有换行不变。
目录失败、目标消失、写入/部分写入及成功写后重读失败不能用空结果或计划视图代替。

只运行上述 Task Document、操作与视图状态的 Node 回归：

```powershell
node --test tests/application-services.test.js tests/infrastructure.test.js tests/task-operations.test.js tests/task-view-state.test.mjs
```

若只需运行现有 Electron 端到端套件：

```powershell
npx playwright test
```

若要观察日志并完成手工场景：

```powershell
npm start
```

若要验证日常无 Terminal 启动，再关闭应用后双击：

```text
Start Desktop Reminder.vbs
```

## 6. 独立 Frontend 开发与验证

不启动生产 Backend、不读写用户数据：

```powershell
npm run preview
npm run preview -- --scenario=long-content
```

预览使用现有 Electron，只负责显示同一个 Frontend；没有生产 preload、IPC handlers、
Tray 或全局快捷键，也没有 HTTP server。卡片外的 Preview 选择器可切换：
`normal`、`empty`、`long-content`、`loading`、`partial-error`、`toggle-error`、
`load-rejection`、`reload-error`、`editor-error`、`settings-error`、`links`、`link-error`、`browser-unavailable`。
编辑、右键与退出命令只在工具栏记录，不操作文件或生产应用。
关闭预览窗口即可退出；生产没有 bridge 时不会自行切换到 fake 数据。

在 contract seam 上验证两个 adapters 与 Frontend 状态：

```powershell
node --test tests\frontend-adapter.test.mjs tests\fake-backend.test.mjs tests\task-view-state.test.mjs
```

单独验证真实 Frontend 配合 fake，而不启动生产 Backend：

```powershell
npx playwright test tests\e2e\frontend-preview.spec.js
```

生产 `desktop-reminder.spec.js` 另验证真实 preload 与 fake 的同一 interface、
外观配置提取、实际颜色/透明度和既有功能；ordering suite 保留事件/回复双次序测试。
重点检查最小尺寸的长标题、备注滚动、Completed 控件、菜单焦点、错误不遮挡内容，
以及 rejected read 的明确失败状态与恢复。fake 是 scripted examples，不是业务规则权威；
Markdown、循环、引用和实际文件写入仍使用现有 Backend 测试验证。

## 7. 保存完成证据

完成一次功能或替代实现验证时，至少保留：

- 所运行命令及实际 exit code、测试摘要和失败诊断（若有）；
- 验证环境、当前本地日期、数据 fixture 与 `settings.json`/workday 变体；
- 四视图、Completed 分组、普通/循环切换、Task tree、Reload 和错误恢复的观察结果；
- 安全边界的审查或测试证据；
- Windows Shell 手工结果，包括 `Win+D`、Tray 可见性、Taskbar/`Alt+Tab` 的已知环境差异；
- 未通过或未执行的项目、原因及后续处理，而不是把它们报告为已通过。

只有自动化测试、适用的 Windows 手工场景和上述证据均与变更范围相符时，才能声称验证完成。
