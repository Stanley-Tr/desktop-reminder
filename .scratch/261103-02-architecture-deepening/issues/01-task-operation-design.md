# 01 — 深化 Task 操作与结果协调 module

Type: grilling
Status: resolved
Spec: `..\spec.md`
Baseline: `f694bc3f456a3b0c94cbf3e21e37e22c7ef9e578`

本 ticket 原为 `needs-info`：目标设计需要确认，而非总体目标未定。
2026-11-03，用户已确认 Q1–Q9，并在 Q10 明确授权实施；本设计 ticket 已解决，
实施及验证已完成，见 `02-task-operation-refactor.md`。以下启动步骤和问题保留为设计记录。

## 已确认的任务

用户接受整体优化顺序 **01 → 02 → 03**，希望在不同 Session 中逐项推进。
本 ticket 只处理 01；先设计、经用户确认再实施。

目标是把现有 Task 操作的结果解释与发布协调集中到合适的 module，
使调用方获得 leverage、维护与验证获得 locality。编辑界面只是后续检验例子，
不实施新编辑器，也不将项目划分为“编辑/成熟”两类。

共享约束、领域语言与总体范围只维护在 `..\spec.md`，本 ticket 记录 01 的接续步骤。

## 启动步骤与完成条件

1. **恢复约束。**读取本 ticket、`..\spec.md`、根目录 `CONTEXT.md` 及 spec 指定的架构契约和设计选择；
   检查 HEAD 与相关工作树变化。完成条件：能区分已经确认的目标、现有行为与未定设计。
2. **核对 connected slice。**按下方源码入口跟踪 toggle、Reload、错误与返回值的真实调用次序，
   读取相应 Application 与 Electron 测试。完成条件：用责任表说明产生、记录、转换、传输、显示错误和触发 load 的 owner。
3. **确认设计。**调用 `codebase-design`，用 `grilling` 逐个澄清下方关键问题；
   从现有协作簇提出深化方案，并解释 deletion test 和 interface 测试面。
   完成条件：用户确认 scope、责任、兼容性、时序与必要改动，而非只同意一个目录图。
4. **等待实施授权。**将确认的设计和理由写回本 ticket 的 `## Comments`。
   取得用户明确实施授权后，再按本地 tracker 创建单独实施 ticket；本设计 ticket 不因“推荐顺序已接受”而自动视为可实施。

无需重新调用整体架构评审生成更多候选或 HTML；已接受的方向是讨论起点，
源码证据若否定具体假设可以修正它，但不要无依据重开总体目标。

## 当前源码入口

行号对应基线，仅用于快速定位；新 Session 应核对当前源码。

| 文件 / 范围 | 需要核对的事实 |
| --- | --- |
| `src\application\reminder-service.js:21–68` | load；toggle 的读、解析、验证/变换、写、错误恢复及重读 |
| `src\application\reminder-service.js:79–109,123–148` | Reload、工作日缓存与非枚举操作错误属性 |
| `src\main.js:97–123,141–154,177–189` | 入口校验、Reload 结果、changed/error 发布、toggle 结果转换 |
| `src\preload.js:1–36` | 有限意图的 invoke 与事件订阅；跨进程 interface |
| `src\renderer\renderer.js:16–45,109–121,169–180` | 视图/请求版本状态、事件触发的加载与显式加载 |
| `src\renderer\renderer.js:295–313,487–528` | Checkbox 请求、错误显示、Operation Error Target、过时结果处理 |
| `src\infrastructure\task-document-repository.js:9–54` | 文档读取、部分失败、直接 writeFile 与路径约束 |
| `tests\application-services.test.js`、`tests\infrastructure.test.js`、`tests\e2e\desktop-reminder.spec.js` | 操作、文件与真实 Renderer/IPC 的既有测试面 |

仅在确认某条变换或验证规则时追到 `src\domain\markdown-reminders.js`；
01 不独立重构其 Task Tree、Task Note 或 Recurring Close 规则。

## 已确认的协调摩擦

### toggle

Renderer 增加请求版本并 await toggle → 主进程验证 → ReminderService 操作并 load →
主进程提取操作错误、必要时发送 `operation:error`，再返回视图。

Renderer 的 `showOperationError` 也请求 load；`renderMutationResult` 检查请求版本，
过时结果会再 load。源码证明存在多条协调路径，但没有据此证明运行时一定损坏，
也不能假设事件与 invoke 的跨进程到达顺序。

### Reload

ReminderService 刷新工作日表并 load → 主进程根据结果发送成功 changed 或有限错误。
Renderer 的 Card Reload handler 忽略返回视图，成功 changed 的订阅再调用 load。
Tray 也使用共享 Reload 入口，因此必须保留其通知语义。

### 错误结果

Application 将操作错误附在非枚举属性上，main.js 转成有限事件 payload，
Renderer 解释 code 与 Target 并展示 Banner。这里的认知与时序分散，
是 01 的重点；不能简单认定“两个 channel 就是错误设计”。

ReminderService 已有真实 depth；不将其读盘、循环、写回和恢复拆散到多个调用方，
也不为了缩短文件导出更多浅 module。

## 设计前需要确认的问题（已解决）

- 完整 Task 操作结果和发布协调分别由哪里拥有？业务解释、传输编码和呈现文案怎样分工？
- Card 与 Tray 如何共用操作语义，同时保留不同入口需要的通知？
- 哪些返回值、事件与重新加载是必要事实，哪些只是调用方重复协调？
- 如何保持引用验证、实际读回、部分失败、错误清除与过时结果的可观察语义？
- 是否只调整内部 implementation？如需改变现有对外 interface 或时序，影响与授权是什么？
- 新 interface 如何成为调用方和测试的共同 test surface，而不是再加一层转发？

这些问题在接续起点没有预设答案；具体 module、文件组织、interface、结果字段、
时序和测试已在 Comments 的 Q1–Q9 中确认，并按 Q10 的授权实施。

## 范围与验证门槛

01 可涉及 Application 与主进程操作协调、必要的 preload/Renderer 接线及直接相关测试、文档。
这些接线调整不等于开展 02 的独立 Renderer 状态抽取。

03 的 named/unnamed Repository 兼容清理也留到后续；不要在 01 中顺带删除旧 adapter。
复用现有文件策略、纯 Domain、窗口、Tray 与配置职责，未来编辑能力保持未实现状态。

实施获批后：

- 先确认相关既有测试和行为基线，再通过 interface 验证正常操作、引用/循环失败、写入失败、
  重读失败、多个入口发布与异步结果交错。
- 使用临时 Task Documents、受控日期及已有 adapter；不读写用户私有任务来验证。
- 通过可观察视图、文件内容和有限错误断言，不依赖新的内部调用树。
- 保留有效 Domain、文件与 Electron 回归；测试替换需说明哪些旧断言已被同等或更强的行为断言覆盖。
- 不以删掉事件、减少一次 load、减少文件数或代码行数作为单独成功标准。
- 交接时记录确认设计、实施授权、实际改动、验证结果与未解决问题；02、03 状态保持明确。

## Comments

### 2026-11-03 — 交接起点

用户已接受推荐顺序，要求固定必要上下文并提供新 Session prompt 以推进 01。
本 Session 仅建立交接文档；未确认目标 interface、未授权实施、未修改源码、未运行应用回归。
原有 `.gitignore` 工作树修改保留，不属于本项任务。

### 2026-11-03 — 源码核对与设计第一轮（本次接续）

已读取本 ticket、`..\spec.md`、`CONTEXT.md`、架构契约、产品 Reference、
设计取舍、验证指南及本地 tracker 约定；已调用 `codebase-design` 和 `grilling`。
HEAD 仍为本 ticket 的 Baseline。工作树原有 `.gitignore` 修改保留，
本功能目录仍为未跟踪内容；本次未修改源码。02、03 和编辑界面均未开展。

#### 已核实的责任与时序

| 责任 | 当前 owner | 源码事实 |
| --- | --- | --- |
| 输入形状、view、Completed 分组及文档名验证 | `main.js` | 无效 IPC 参数在调用 Application 前抛出 TypeError，不转成 `operation:error`。 |
| 当前文档引用和 Recurring Close 验证、Markdown 变换 | 纯 Domain | 使用文档行和预期完成状态，不按 Task 文本定位；无效循环先于工作日数据使用被拒绝。 |
| 读取、写入、部分文档失败的诊断 | Repository adapter | `readAll()` 保留可读文档并返回失败名称；直接 `writeFile`，没有原子写入或失败回滚保证。 |
| 操作编排、工作日缓存、恢复视图与错误优先级 | `ReminderService` | toggle 先读目标文档，验证/变换后写入，再 load；操作失败也 load，并用操作错误覆盖恢复 load 的错误 code。 |
| 有限错误转换、选择 changed/error、发布 | `main.js` | toggle 和 Reload 各自读取非枚举错误属性，且构造不同 payload。 |
| 跨进程传输 | preload adapter | 只暴露有限 invoke 与事件订阅；非枚举错误属性不作为普通 IPC 视图字段。 |
| 文案、Banner、Target、视图/分组与请求版本 | Renderer adapter | 错误事件调用 load；toggle 返回过时结果也调用 load；普通 load 只应用最新请求结果。 |
| Tray 文档菜单、窗口、当前原生视图 | host adapters 与 `main.js` | Reload 在 Application 完成后更新 Tray 文档菜单，再发布 changed/error。 |

toggle 成功写入后的 load 仍可能失败，此时仍是失败结果，不能从“写入完成”推断成功。
toggle 操作失败时保留其 Task reference；如果恢复 load 也失败，主错误仍是操作错误。
成功写入但 load 失败时没有操作 Target；当前 toggle 的错误事件不携带失败文档名。
普通 load 即使带有 Application 错误属性，main 也不发布错误事件。

Reload 强制读取工作日表，随后读取 Task Documents；工作日错误优先于文档错误，
已有失败文档名称仍保留。无工作日强制刷新请求时，load 可使用缓存；
再次进入 `loadWorkdaySchedule(false)` 不代表再次读取文件。

toggle 主进程先发送错误事件再返回 invoke 结果；Reload 先完成 Application 和 Tray 菜单
更新，再发送 changed/error 并返回。上述只是主进程程序次序，不保证 Renderer 收到事件和
invoke 结果的先后。Card Reload 忽略返回视图，changed 订阅清除错误/Target 并 load。
本轮不能以删除 channel 或减少 load 次数作为验收标准。

#### 需要显式选择的现状差异

1. `CONTEXT.md` 将 Banner 描述为下次成功操作清除；当前 Renderer 的成功 toggle
   不清除 Banner 或 Target，成功 Reload 才同时清除。应由用户决定本轮保留源码语义，
   还是另行授权行为修正，不能默默修改。
2. 当前 `error.code || fallback` 可以保留 `ENOENT` 等宿主 code；Renderer 对目录中不存在的
   code 使用既有通用中文文案。本轮不应在结果模型调整中暗自归一化 code。
3. Tray 的 `Reload reminders` 将 `onReloadReminders` 直接用作原生菜单 `click`，
   但 `reloadReminders` 首参是 Completed 分组。项目 Electron 类型声明确认 click 首参是
   `MenuItem`。受控复现中，Completed 下该参数被误作分组，返回
   `REMINDER_LOAD_FAILED`，诊断为 `Unsupported completed reminder grouping: [object Object]`；
   显式传入 `'date'` 成功。本问题不是跨进程事件顺序猜测，也不是 02/03 的工作。
   是否隔离原生菜单参数，需要作为 01 的明确行为例外获得授权。

#### 测试面与已执行验证

执行 `node --test tests\application-services.test.js tests\infrastructure.test.js`：
exit code 0，11 个测试通过，0 失败。这里只是局部既有行为基线，不代表完整回归已通过。

另以现有 `TrayManager`、`ReminderService`、内存文档和受控日期复现上面的
Completed Tray 参数问题；未启动真实 Tray，未读取或写入用户任务。

已读取现有 Electron 测试。fixture 在隔离目录建立 `tasks\`，并以硬链接连接
根目录 `reminders.md` 和 `tasks\reminders.md`，不存在“fixture 未建 tasks 目录”的问题。
现有 Electron 测试覆盖普通/循环操作、Task Note、四视图及 Completed 分组，
但未覆盖操作错误事件、成功操作清除差异、原生 Reload 参数或异步结果交错。
现有 Repository 测试标题虽提到部分失败，正文并没有实际制造一个文档读取失败。
本次尚未运行 Electron 回归，不进行无授权的 fixture 或测试改写。

待设计确定后，新增测试应穿过共享 Task 操作 module 的 interface，观察真实视图、
持久化内容、有限发布结果和允许的发布次序。补齐引用/循环失败、写入失败及部分写入、
成功写入后的重读失败、恢复读取失败、部分文档失败、工作日缓存/强制刷新、
Card/Tray 发布和事件/invoke 两种到达次序。保留有效 Domain、Repository 和 Electron
回归；03 的旧 Repository adapter 及其测试保持不变。

#### 第一轮设计决策树（尚未确认）

- Q1：确定责任归属和共享 seam。
  - 建议 Application 产生完整操作结果，共享 Task 操作 module 集中解释结果及发布协调；
    `main.js` 保留权限侧校验与依赖组合，Renderer 保留呈现和拒绝过时视图。
  - 确认后讨论 module 组织、方法集、结果字段、依赖输入和 interface 测试面。
- Q2：确定对外兼容级别。
  - 建议保留 preload 方法、channel、返回视图和有限事件 payload；
    本轮先收敛内部结果解释，不重新设计 Renderer 状态，也不假定跨进程先后。
  - 确认后固定每个入口的返回/发布次序、失败分支及必要恢复路径。
- Q3：决定是否以当前源码作为错误清除和错误传输的兼容基线。
  - 建议保留成功 toggle 不清除、成功 Reload 清除的源码语义，以及现有 code 优先级、
    Target/文档名差异；同步直接相关说明，不把文档冲突变成未声明的产品修改。
- Q4：决定是否授权 Tray Reload 原生参数隔离这一行为例外。
  - 建议在 01 内显式隔离 `MenuItem` 参数，并按 Tray 已有默认 `'date'` 请求 Reload；
    不将其扩展为 Tray 同步 Renderer 的 Completed 分组状态。

**授权状态：**目前只获准核对和设计，尚未确认上述建议，未获源码实施授权，
未创建实施 ticket。第一轮答复后继续处理被解锁的具体 interface 和时序决策；
全部设计经用户确认且明确授权实施后，才创建单独实施 ticket。

### 2026-11-03 — 第一轮答复与具体 interface 提案

用户对第一轮 Q1、Q2、Q3、Q4 均回答“是”。已确认：

- Application 产生完整操作结果，共享 Task 操作 module 负责结果解释与发布协调；
  `main.js` 保留权限侧校验和组合，Renderer 保留呈现与拒绝过时视图。
- 保留现有 preload 方法、channel、返回视图及事件 payload，不抽取 02 的 Renderer 状态。
- 以当前源码的错误清除、错误优先级、code、Target 和文档名传输差异为兼容基线，
  直接相关文档需要校准。
- 允许将 Tray Reload 隔离原生 `MenuItem` 参数列为 01 的明确行为例外，
  使用现有默认 `'date'`；不增加 Tray 与 Renderer 的分组状态同步。

上述是设计决策，不是源码实施授权。

#### 第二轮提案（尚未确认）

Q5：共享 seam 建议放在 `src\infrastructure\task-operations.js`，
导出 `TaskOperations`。它是 host 操作协调 module，不依赖 Electron/DOM，
不重写 Domain 或 Repository 规则。构造时接收已有 `reminderService`、
`notifyChanged`、`notifyOperationError` 和 `refreshTaskDocumentMenu` 回调；
生产回调连接既有窗口/Tray，测试回调记录有限通知和菜单更新结果。
不建立新的通用 port、命令总线或泛型操作注册机制。

其外部 interface 为：

```text
load(view, completedGrouping = 'date') -> Promise<ReminderView>
toggle(view, reference, completedGrouping = 'date') -> Promise<ReminderView>
reload(view, completedGrouping = 'date') -> Promise<ReminderView>
```

调用前由权限侧验证 view、分组及 Task reference；失败仍在原处拒绝 IPC 请求。
四视图、引用形状、分组合法值与 Repository 的 named/unnamed 兼容不变。
`main.js` 的文档列表仍调用已有 `ReminderService.listTaskDocuments()`，
不为它增加新的转发方法。设置、编辑器错误仍使用既有发布入口，不并入 Task 操作 module。

deletion test：删除 `TaskOperations` 后，toggle/Reload 的错误字段选择、错误/成功事件选择、
返回视图剥离和 Reload 菜单更新先于通知的知识将重新散落到 host 入口；
其价值是隐藏这组协调事实，而不是转发 `ReminderService` 的每个方法。
`ReminderService` 保持其已有 depth。

Q6：建议 `ReminderService.load/toggle/reload` 的内部结果统一为：

```text
{
  view: { groups, ungroupedItems },
  error: null | { code, reference?, documentNames? }
}
```

这是 Application 与 host module 之间的内部 interface；不发送新 envelope 给 Renderer。
不再把操作错误藏在视图的非枚举属性中；`TaskOperations` 负责返回纯视图并选择现有事件字段。
不新增冗余 success 标志、操作 ID、文件快照、重试状态或第二份 Task 状态。
成功写入后的重读失败仍返回 error；操作失败覆盖恢复 load 的 code，同时保留恢复结果的
失败文档名称；Reload 的工作日错误覆盖 load 的 code，仍保留失败名称。
实际异常只在既有 owner 记录，不作为 error envelope 字段，不改变现有 code 的回退规则。

Q7：建议固定以下发布 interface 的时序：

| 请求 | `TaskOperations` 的有序步骤 |
| --- | --- |
| load | 等待 Application，返回 view；不发布 changed/error。 |
| toggle 成功 | 等待完整 Application 结果，返回实际 view；不发布 changed，不清除既有错误。 |
| toggle 失败 | 等待完整 Application 结果，以原来的 code/reference 发布 error，再返回实际 view；不增加文档名称。 |
| Reload 成功 | 等待 Application，等待 Tray 文档菜单刷新，发布 changed，再返回 view。 |
| Reload 失败 | 等待 Application，等待 Tray 文档菜单刷新，以原来的 code/documentNames 发布 error，再返回 view；不发布 changed。 |

生产通知回调沿用同步 `webContents.send`，不新增 await 通知协议；
跨进程到达次序仍不属于 interface 保证。菜单列表读取失败仍记录既有诊断并使用现有空菜单
回退，不暗自将其改成 Task 操作失败。出乎用例预期的异常仍向调用方传播，不新增 broad catch。
Renderer 的错误事件恢复 load、过时 toggle 结果恢复 load 和最新请求校验保持不变。

第一轮解锁了以上具体组织、内部结果和发布次序决策；确认后再固定 interface 测试覆盖、
必要文件清单、文档校准和实施授权。当前未创建实施 ticket，未修改源码。

### 2026-11-03 — 第二轮答复与验收范围提案

用户对 Q5、Q6、Q7 均回答“是”。已确认 `TaskOperations` 的位置、三方法 interface、
依赖回调，Application 的 `{ view, error }` 内部结果，以及上表的发布/返回次序。
`ReminderService` 不依赖 host，`TaskOperations` 不依赖 Electron/DOM；
现有权限侧校验、currentView、文档列表、设置和编辑器职责不迁入它。

#### 第三轮提案（尚未确认）

Q8：建议使用已有 Node 与项目 Electron 测试，不增加框架或浏览器下载。

| 测试面 | 验收观察 |
| --- | --- |
| `TaskOperations` 的三方法 interface | 使用真实 `ReminderService`、临时 Task Documents 或受控 Repository adapter、固定日期和通知记录回调，断言返回视图、文件内容、有限通知及菜单更新先于通知。 |
| Application 内部结果 interface | 保留已有深 module 的聚合、分组和写回测试，调整为显式 envelope；补充错误优先级和完整错误信息，不添加重复的 Domain 规则测试。 |
| Repository 和纯 Domain | 保留现有有效测试，包括 named/unnamed 兼容；必要的部分失败测试真实制造失败，不只依靠测试标题。 |
| 真实 Card / preload / IPC / main | 保留现有 Electron 场景，增加 Task 操作失败、Reload 清除、实际文件变化及有限 payload 断言。 |
| 原生菜单入口 | 在 Electron 中以真实 Menu 的 click 签名调用生产 Reload callback，验证 Completed 下原生参数被隔离；不把自动化回调验证宣称为 Windows Shell 鼠标点击验证。 |
| Renderer 的跨进程到达次序 | 使用真实 Renderer/preload 和测试 Application adapter，以可控未完成 Promise 分别安排事件先到、invoke 先到、视图/分组切换与过时操作交错，断言最新视图和既有 Banner/Target 结果。 |

操作失败至少覆盖：过时引用、无效循环、拒绝写入、部分写入后抛错、写入成功后重读失败、
操作失败且恢复 load 失败、部分文档失败、工作日强制刷新失败及缓存恢复。
只承诺既有受控引用的验证，不把行号/预期状态升级为稳定 ID 或并发冲突检测。
不锁定内部调用树或正常路径的固定 load 次数，不新增排队、锁、重试或并发合并语义。

建议新增 `tests\task-operations.test.js` 和
`tests\e2e\task-operation-ordering.spec.js`；后者用隔离的 Electron 测试入口挂接真实
preload/Renderer，测试 Application adapter 只用于安排结果和事件，不进入生产代码。
其余验收加到直接相关的现有测试中。实施时先运行相关既有 Electron 基线，
再运行新增/调整的局部测试，最后执行现有 `npm test`。

Q9：建议生产改动只涉及 `src\application\reminder-service.js`、`src\main.js`、
新增 `src\infrastructure\task-operations.js`。preload 和 Renderer 的生产源码不修改；
不重构 Domain、Repository、窗口、Tray 或 settings implementation。
Tray 原生参数隔离在 `main.js` 组合回调处完成，而非重写菜单 module。

直接相关文档校准范围为 `CONTEXT.md` 的 Banner 定义、
`docs\implementation-architecture.md` 的当前 module/内部结果说明，以及必要的
`docs\validation-guide.md` 验证说明。本 ticket 和 `..\spec.md` 同步决策、状态与进展，
不把历史背景文字伪装成当前实施状态。

明确获准实施后，按 tracker 的下一顺序创建
`issues\02-task-operation-refactor.md`。该文件是**架构方向 01 的实施 ticket**，
编号 02 仅是同目录 issue 文件顺序，绝不代表开展架构候选 02。
架构候选 02、03 的状态仍为后续 Session、未开展。

**授权状态：**第二轮确认了具体设计，但尚未确认上述验收范围，也尚未取得源码实施授权。

### 2026-11-03 — 第三轮答复与实施前交接

用户对 Q8、Q9 均回答“是”。验收、必要文件和直接相关文档范围已确认。
设计决策树 Q1–Q9 的分支已全部处理，没有剩余未声明的设计假设。

确认的设计为：保留 `ReminderService` 的操作 depth，以显式 `{ view, error }` 表达内部
结果；`TaskOperations` 的三方法 interface 集中解释结果、选择有限发布字段、
协调 Reload 菜单更新与通知；main 保留校验和组合，生产 preload/Renderer 不改。
既有错误清除和恢复语义不变，仅明确修正 Tray 原生参数进入 Completed 分组的问题。
验收穿过 interface 和真实 Electron 接线，不以调用树或 load 数量作为成功标准。

**实施门槛：**下一步需要用户明确确认共享理解并选择是否授权本 Session 实施。
在获得该授权前，不创建实施 ticket、不修改源码；当前记录只是设计确认和接续进展。

### 2026-11-03 — 最终确认与实施授权

用户在 Q10 选择 **“确认设计，授权本 Session 实施”**（`implement`）。
Q1–Q9 共同构成确认设计；本 Session 已明确获准实施该保留行为的重构，
包括先前单独确认的 Tray Reload 原生参数隔离例外。
本设计 ticket 已完成；实施与验证转到 `02-task-operation-refactor.md`。
架构候选 02、03 和编辑界面仍未开展。

### 2026-11-03 — 01 完成交接

确认设计已经落地：`TaskOperations` 集中结果解释与发布协调，Application 使用显式结果，
对外契约与生产 preload/Renderer 保持原样，Tray 原生参数隔离例外已修正。
最终 `npm test` exit code 0：71 项 Node、25 项 Electron 全部通过。
具体文件、测试面、早期失败及修正、环境和未执行项见实施 ticket 的完成记录。
02、03 仍未开展；不再需要为本设计 ticket 重开整体架构评审。
