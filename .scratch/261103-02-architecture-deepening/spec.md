---
title: Desktop Reminder 整体架构深化与分 Session 交接
version: "0.10"
date_created: "2026-11-03"
last_updated: "2026-11-03"
tags: [architecture, design, refactoring, handoff]
---

# Introduction

本文件固定用户已确认的架构优化方向，供后续 Session 接续。工作属于保留行为的架构优化，
不是新功能开发。2026-11-03，用户已确认 01 的责任、interface、结果/事件时序、
测试和必要改动范围，并明确授权当时的 Session 实施。01 已完成源码重构与自动化验收，
实施、验证和未执行的 Windows Shell 项目记录在 01 的实施 ticket。
用户随后要求在新 Session 接续 02。本 Session 已核对当前 Renderer/preload 与测试；
用户继而委托采用最佳推荐并直接完成 02。确认设计与新授权见
`issues\03-task-view-state-design.md`。02 已完成保留行为的重构与自动化验收，
实际改动、验证与未执行项见 `issues\04-task-view-state-refactor.md`。
02 的双轴审查已完成，Standards 与 Spec 各 0 finding。
用户随后要求在新 Session 接续 03；设计入口和启动 prompt 已固定到
`issues\05-task-document-contract-design.md`。本轮已核对生产与测试 connected slice，
用户分别在 Q1 确认 named-only 目标 interface 和内部旧兼容取舍，在独立 Q2 明确授权
本 Session 实施 03。03 已完成保留行为重构，104 项 Node 与 32 项 Electron 通过；
实施、验证与未执行项记录在 `issues\06-task-document-contract-refactor.md`。
03 的独立双轴 code review 随后完成，Standards 与 Spec 各 0 finding。
用户随后明确要求将已完成的 01/02/03 架构工作一并提交；
本次合并提交范围和保留的用户改动见第 10 节最新记录。
规范按本仓库的本地 issue tracker 约定保存在 `.scratch/`。

## 1. Purpose & Scope

**总体目标：**深化有真实协调摩擦的 module，让相关知识、改动和验证获得 locality，
而不是为了目录整齐增加转发或抽象。

用户已确认：

- 优化针对整体架构。未来编辑界面只是检验改动局部化的例子，不把项目划分为“编辑”和“成熟”两类。
- 按下表顺序在不同 Session 中推进；01/02/03 已完成，本 Session 未开展其他方向。
- 先讨论、确认设计，再由用户批准源码重构；01 已完成确认、授权、源码重构与自动化验收。

| 顺序 | 已接受的候选方向 | 当前状态 |
| --- | --- | --- |
| 01 | 深化 Task 操作与结果协调 module | 已完成；71 项 Node、25 项 Electron 通过；双轴审查各 0 finding，见 `issues\02-task-operation-refactor.md` |
| 02 | 深化 Task 视图的短暂状态 module | 已完成；默认 Node runner 92 项、Electron 32 项通过；双轴审查各 0 finding，见 `issues\04-task-view-state-refactor.md` |
| 03 | 收敛 Task Document 读写约定 | 已完成；104 项 Node、32 项 Electron 通过；双轴审查各 0 finding；设计与独立授权见 05，实施与未执行项见 `issues\06-task-document-contract-refactor.md` |

候选属于同一整体方向，不是三个互斥方案。选择顺序不代表全部候选都必须实施。

## 2. Definitions

领域术语以根目录 `CONTEXT.md` 为准，单上下文约定见 `docs\agents\domain.md`。

| 术语 | 本次交接中的含义 |
| --- | --- |
| Task Document | 用户维护、位于 `tasks\` 目录中的直接 `.md` 文档；任务内容与完成状态的唯一来源 |
| Close a Task | 普通 Task 完成，或 Recurring Task 推进 Schedule Anchor 而保持未完成 |
| Operation Error Banner / Target | 可关闭的操作错误横幅，以及可选、受控的 Task 引用 |
| module / interface | 一组实现及调用方必须知道的全部使用事实；interface 不只指函数参数 |
| depth / leverage / locality | interface 提供的能力、调用方获得的复用收益、维护知识与验证的集中程度 |
| seam / adapter | interface 所在的可替换位置，以及满足该 interface 的具体实现角色 |
| IPC | Electron 进程间通信；Renderer 通过 preload 的有限 interface 访问主进程 |

使用 `codebase-design` 的词汇及 deletion test。一个未来假设的 adapter 不构成已经存在的
第二个 adapter；不得仅凭未来编辑器需求建设泛用扩展框架。

## 3. Requirements, Constraints & Guidelines

- **REQ-001**：从现有 Card、Tray 及 Task 操作协调事实深化 module，减少调用方必须共同理解的结果与恢复次序。
- **REQ-002**：编辑呈现将来可以局部替换；共享 Task Document、Task Tree、Task Note、循环与视图规则保持单一实现。
- **REQ-003**：各方向的设计、实施授权、源码实施和验证分别完成并记录。
  01/02/03 已完成；03 的目标设计和独立实施授权已明确，实施与验证分别记录。
- **REQ-004**：02 从现有 Renderer 的视图/分组选择、异步请求和操作错误协调切入，
  先核对 connected slice，再由用户确认责任、interface、状态/事件/结果时序及测试面。
  不以搬走全局变量、创建一个 class 或减少 load 数量代替 depth。
- **REQ-005**：03 先核对生产 named Task Document 约定、应用内 unnamed 兼容、
  测试 adapter、受控引用和读写/实际重读，再确认责任、interface、旧兼容取舍与测试面。
  不以删除旧类、增加 Repository 转发层或去掉所有形状分支代替 depth。
- **CON-001**：纯 Domain 不依赖 Electron、DOM、文件 I/O 或子进程；日期、工作日表和文档作为显式输入。
- **CON-002**：保留当前文档名、行号、预期 checkbox 状态的受控引用；保留未知文本和原始换行约定。
- **CON-003**：操作先读当前磁盘，再验证/变换/写回，最终以重新读取的实际内容构建结果；失败明确记录诊断，不伪装成功。
- **CON-004**：保存文件本身不自动刷新卡片；保留显式 Reload、现有错误恢复及操作语义。
- **CON-005**：设置与 China Workday Schedule 由用户维护且只读；`state.json` 只保存窗口边界。
- **SEC-001**：主进程保留输入验证及有限错误传输；Renderer 不获得文件系统、原始 IPC、任意路径、command 或 shell。
- **CON-006**：保留四个视图、Completion-Date Grouping、普通完成/恢复、Recurring Close、Task Note 和 Windows 行为。
- **CON-007**：本次不开发编辑界面，不引入 watcher、scheduler、数据库、稳定 ID、并发合并或新的保存语义。
- **GUD-001**：现有 Markdown Domain、Task Document 文件策略、窗口、Tray、配置及外部编辑 adapter 已承担真实复杂度，按实际耦合判断改动，不一并推倒重写。
- **CON-008**：01 保留现有 preload 方法、channel、返回视图、错误 code/优先级、
  Target/文档名传输差异与 Renderer 恢复逻辑。成功 checkbox 操作不清除 Banner/Target，
  成功 reminder Reload 自动清除；主动关闭的兼容语义见 02 interface。
  以源码为兼容基线校准原有描述差异。
- **FIX-001**：用户明确授权的唯一行为例外是 main 原生 Reload 回调隔离 `MenuItem`
  参数，以已有默认 `'date'` 请求用例；不增加 Tray 与 Renderer 分组状态同步。
- **CON-009**：02 以已完成的 01 和当前 Renderer 行为为起点，不重做 01、不顺带推进 03。
  保留 01 的有限操作契约和业务 owner；任何可观察状态或时序变化都需说明并单独确认。
  01 的实施授权不延续为 02 的实施授权。
- **CON-010**：03 以已完成 01/02 的当前工作树为起点；保留其内部结果、有限事件和
  Renderer 状态时序。不把应用内旧 adapter 兼容解释为生产旧文件来源，不新增用户数据
  fallback、创建或迁移。01/02 的授权与 02 的委托不延续为 03 的实施授权。
- **CON-011**：03 的 Application 只使用 named 四方法 interface；停止 ReminderService
  的隐式 unnamed adapter 与缺失列表方法空结果兼容。FileReminderRepository 及有效测试
  保留，用户数据布局不变；不新增 module、构造时 schema 校验或通用 framework。

## 4. Interfaces & Data Contracts

**对外语义保持原有契约；以下 01 的内部 interface 已由用户确认，
是 02 的兼容基线，不是 02 的目标 state interface。**

| 现有入口 | 当前责任 |
| --- | --- |
| `reminders.load` / `reminders:load` | 返回读取与解析后的视图 |
| `reminders.toggle` / `reminders:toggle` | 验证输入，执行 Task 操作，返回实际视图；可能另发 `operation:error` |
| `reminders.reload` / `reminders:reload` | 刷新文档与工作日数据；成功发 `reminders:changed`，失败发有限错误 |
| `view:changed` / `settings:changed` | 传播既有视图或设置变化；Renderer 有对应的重新加载逻辑 |
| `operation:error` | 仅传稳定 code、受控可选 Task 引用或文档名；详细异常留在诊断日志 |

`ReminderService.load/toggle/reload` 内部统一返回：

```text
{ view: { groups, ungroupedItems }, error: null | { code, reference?, documentNames? } }
```

不再将操作错误放在 view 的非枚举属性上。操作失败的 code 优先于恢复 load 的 code，
并保留恢复 load 的失败文档名称；Reload 的工作日 code 优先，同样保留失败名称。
成功写入后的重读失败不报告成功，也不附加原操作 Target。异常对象与 stack 不传给 UI。

`src\infrastructure\task-operations.js` 导出 `TaskOperations`，构造时注入已有
`reminderService`、`notifyChanged`、`notifyOperationError`、`refreshTaskDocumentMenu`。
外部 interface 仅有 `load(view, completedGrouping = 'date')`、
`toggle(view, reference, completedGrouping = 'date')`、
`reload(view, completedGrouping = 'date')`，均返回 `Promise<ReminderView>`。
main 保留输入验证、currentView、文档列表及组合；01 未修改生产 preload/Renderer。

| 操作 | 有序发布与返回 |
| --- | --- |
| load | 等待 Application，返回 view，不发布 changed/error。 |
| toggle 成功 | 返回实际 view，不发布 changed，不清除既有错误。 |
| toggle 失败 | 完成恢复读取后以 code/reference 发布 error，再返回 view；不增加文档名。 |
| Reload 成功 | 完成 Application 和 Tray 文档菜单刷新，发布 changed，再返回 view。 |
| Reload 失败 | 完成 Application 和 Tray 文档菜单刷新，以 code/documentNames 发布 error，再返回 view。 |

发布使用同步 host 回调，不保证跨进程事件与 invoke 结果的到达先后。
Renderer 的错误恢复 load、过时 toggle 结果恢复 load 与最新请求校验保持不变。
不新增操作 ID、队列、重试、锁、并发合并、第二份 Task 状态或通用命令框架。

### 02 的已实现 interface

`createTaskViewState` 在一次运行内保存 view、Completed 分组、请求版本和 Error Target；
Renderer 保留菜单可见性、Banner 文案与可见性、Task Note dialog/focus、settings 和控件 ID
等 DOM 状态。这些状态不写入 Task Documents、settings 或窗口 state。

main 持有原生 View 选择，Renderer 通过 `view:changed` 更新自身选择；
Completed 分组仍只在 Renderer 保存。加载和 checkbox 操作均推进请求版本：
过时 load 结果丢弃，过时 toggle 结果则重新 load 当前视图/分组，
因为该操作可能已经改写磁盘。两种过时结果不能未经确认合并成同一规则。

错误事件更新 Banner/Target 并 load；成功 reminders changed 清除错误/Target 并 load；
成功 toggle 不清除。settings 或外部编辑器错误也使用同一操作错误 Banner。
关闭错误立即清 Banner/文案/内存 Target，但不 load/render；旧 DOM 高亮到下一次被接受的
实际 render 才消失。这是保留现有 click Event 真值效果，不是新增即时高亮清除。
每次实际 render 关闭 Task Note dialog 且不恢复已被重建的 trigger 焦点；
用户关闭阅读框则按现有规则恢复仍连接的 trigger 焦点。

02 已采用 `createTaskViewState` 闭包 factory，集中选择、请求失效与共享错误恢复；
菜单、Task Note 与 settings DOM 仍在 Renderer。完整 interface、时序、depth 说明及
用户委托/授权原话见 `issues\03-task-view-state-design.md` 的已采用设计。
新 module 不预设抽走所有 `let`、固定 state class 或泛用 reducer，
也不改变原有 preload、TaskOperations 或 Task Document owner。

### 03 的已确认 interface

生产 main 注入 `TaskDocumentRepository(<dataDirectory>\tasks)`，其现有 interface 为
`readAll()`、`list()`、`read(name)`、`write(name, markdown)`。
`readAll` 返回 `{ documents: [{ name, markdown }], failedDocumentNames: [...] }`；
目录读取失败 reject，单文档失败记日志并隔离，空目录返回空文档结果。
Repository 只发现直接 `.md` 常规文件；文件名/路径和 UTF-8 策略不属于纯 Domain。

Application 统一使用上述 named interface。`readAll` 提供批量健康文档与失败名称；
`list` 提供现有菜单所需名称；`read/write` 只访问受控引用指定的目标文档。
没有 `readAll` 时不调用 unnamed `read()`，不根据引用真值猜测参数形状；
没有 `list` 不默认为空列表。有效文档项的 Task reference 必须补全文档名，
Main Task context 仍不成为可操作引用。

这是已获批的内部兼容收窄，不是新生产数据行为：FileReminderRepository 及其
独立 UTF-8 测试保留，但不再隐式接入 ReminderService；两个 unnamed Application
测试迁移 named adapter 并保留原业务断言。生产不读取 `data\reminders.md` fallback。
只读测试可用小范围 fake；共享 named 测试 adapter 支持完整四方法。
不增加新 module 或扩大到编辑器/通用文件 framework，各入口校验责任保持。

目录失败 reject，空目录不是失败；单文档失败记录日志并保留健康文档与失败名称。
目标读写失败后加载实际内容，操作 code 优先且保留恢复失败名称；
写回成功后的重读失败仍为加载错误，不附原操作 Target。
列表失败仍由已有 caller 诊断或传播，不添加排序、缓存、锁、重试或保存语义。
责任、depth、替代方案、用户确认与独立授权见设计 ticket，实际实施见 06。

## 5. Acceptance Criteria

- **AC-001**：设计能解释每种现有 Task 操作的读、写、错误、结果发布和刷新由谁负责，调用方不再各自解释同一操作语义。
- **AC-002**：使用现有 Card 与 Tray 入口说明收益；未来编辑器仅作为 locality 检验，不作为已实现能力。
- **AC-003**：给出 scope 01 的责任变化和必要文件清单；02、03 的独立优化不混入。
- **AC-004**：明确 implementation 的内部调整与对外行为变化；后者必须单独经用户确认。
- **AC-005**：实施获批后，现有行为与新增 interface 级验收都通过，文档与实际结果一致；不能以文件变少或少一次 load 代替架构收益。
- **AC-006**：原生 Completed Reload 忽略 Electron 菜单参数，Card 保持自己的 Completed 分组并刷新。
- **AC-007**：事件先到、invoke 先到和过时结果交错均保持实际视图、当前分组与既有 Banner/Target 语义。
- **AC-008**：02 的设计能够解释选择、请求失效、错误/Target、实际 render 及相关 DOM 生命周期
  的 owner 和协作次序；新 interface 为调用方和测试提供同一个 seam。
- **AC-009**：02 只有在设计和实施授权均明确后才修改源码；对应状态交错、错误清除和
  Task Note 回归保留，且不扩展产品功能或持久化短暂状态。
- **AC-010**：03 的设计说明真实生产/test adapter 的责任与完整使用事实，
  明确 unnamed 兼容的用途、保留或移除依据及对应测试迁移；不丢失有效行为覆盖。
- **AC-011**：03 获批实施后，正确文档写回、非目标文本/文档不变、健康文档部分结果、
  目录/目标/读写/重读失败及 01/02 兼容回归通过；无未经确认的数据或权限行为变化。

## 6. Test Automation Strategy

实施时读取 `package.json` 和 `docs\validation-guide.md`，使用已有 Node 测试与
Playwright Electron 回归，不增加新的测试框架或浏览器下载依赖。

测试应穿过被确认的 interface，断言可观察结果与实际 Task Document 内容，
覆盖正常操作、验证失败、写入失败、重读失败、多个入口的结果发布及异步次序。
使用临时文档和受控依赖，保留纯 Domain 和实际 Electron 的有效回归。

01 的 interface 验收使用真实 `ReminderService`、临时文档及受控文件 adapter；
Electron 的异步次序测试使用真实 preload/Renderer 和隔离测试 Application adapter。
生产代码不包含测试入口。此前 HTML 的渲染验证不能作为运行时行为基线。
实际命令、结果和未执行项记录到实施 ticket。

02 优先复用 `tests\e2e\task-operation-ordering.spec.js` 的受控结果/事件和回复观察器，
以及 `tests\e2e\desktop-reminder.spec.js` 的视图、分组、Banner/Target 和 Task Note 场景。
该次序测试已穿过真实 Renderer 和原样生产 preload 源码；不要为了测试新内部调用树将其删除。
02 增补关闭错误、非 Task 错误、settings、分组保留及 Task Note render 生命周期回归，
另以受控 Promise 直接测试同一个 state interface；不新增框架或任意时长 sleep。

03 从 Application/Infrastructure/TaskOperations 的现有临时文档与失败 fixture 起步，
补充 named interface 直接读写、空目录与目录失败、列表传播以及同文字/行号的
两文档目标隔离验收。非目标文档用原始字节对比，不以合并 view 代替写回检查。
迁移两个 unnamed Application 测试时保留其写回、错误优先级和工作日覆盖，
保留旧 FileReminderRepository 的 UTF-8 与嵌套工作日子测试。
实际 main 与真实 preload/Renderer 的有效回归继续保留。

## 7. Rationale & Context

当前生产分层已存在，问题不是“没有架构”：`ReminderService` 已集中读盘、业务变换、
循环协调、写回与实际结果恢复，具有 depth。01 聚焦其外围分散的操作结果解释与发布协调，
不是把它拆成更多导出的 shallow module。

原架构评审将 01 标为 Strong、02 和 03 标为 Worth exploring。用户接受了顺序，
并要求由于上下文限制逐 Session 推进；随后用户在 01 设计 ticket 的 Q1–Q9 确认
具体方案，在 Q10 明确授权实施。选择 host 协调 module 而不是通用命令框架，
是为了把既有发布知识集中到可测试 seam，同时保持 `ReminderService` 的 depth。

02 的原始评价仍是 Worth exploring，不是已证实需要某个固定 state class。
用户按既定顺序在本 Session 接续该方向，随后委托采用最佳推荐并直接完成。
本轮从源码、已有测试和交错场景确认 depth，选择无 DOM 的请求/错误协调闭包，
而非重新生成整体架构候选、搬走全部状态或构建泛用框架。

暂存 HTML 仅为辅助材料：
`C:\Users\u0039689\AppData\Local\Temp\architecture-review-20261103-131514.html`。
该文件可能被清理；本文和 01 ticket 必须足够独立接续。

## 8. Dependencies & External Integrations

- **PLT-001**：当前 Electron / Node.js 运行模型；本次不换框架或进程模型。
- **DAT-001**：用户维护的 Task Documents、设置、工作日表及应用维护的窗口状态，所有权不变。
- **EXT-001**：现有配置外部编辑器与 Windows 窗口、Tray、快捷键能力保持现状。
- **INF-001**：现有文件及测试 adapter；不为未来假设新增通用 port。

## 9. Examples & Edge Cases

01 应讨论与验证：

1. Card 勾选 Task 后，结果已读回；错误事件与待完成的 invoke 同时影响 Renderer 的请求版本。
2. Tray 或 Card 请求 Reload，成功事件导致 Renderer 再 load；必要的外部入口通知不能被优化掉。
3. 写入失败不保证文件保持原内容，后续读盘仍可能失败；保持实际错误结果与有限诊断传输。
4. `loadWorkdaySchedule(false)` 可以返回缓存：再次进入函数不等于再次读取工作日文件。
5. 文档描述与当前源码行为如有不一致，先记录并确认基线，不在架构重构中默默改产品行为。

## 10. Validation Criteria

新 Session 首先检查 HEAD 与相关工作树变化。历史评审基线为
`f694bc3f456a3b0c94cbf3e21e37e22c7ef9e578`；源代码和当前项目约束优先于历史图稿。
基线有变化时，只重新核对相关操作链，不自动重做整个评审。

设计阶段已完成：关键责任、对外兼容性、错误/事件/返回值时序、测试面和 scope 已明确，
用户已确认并明确授权。`issues\02-task-operation-refactor.md` 是架构方向 01 的实施
ticket；编号 02 仅指 issue 文件顺序，不代表开展架构候选 02。

实施阶段完成条件：获批设计落地、对应行为验证通过、直接相关文档更新、无无关源码或私有数据修改。

01 已满足上述源码与自动化门槛：`npm test` exit code 0，71 项 Node 和 25 项 Electron
通过，保护的生产 module 未改动。未进行 Windows Shell 鼠标点击/Tray 可见性等手工检查；
原生 Reload 的语义由真实 Menu callback 自动化验证，不将其等同于 Shell 手工结果。

### 02 接续时的工作树基线

2026-11-03 本次交接观察到 HEAD 仍为上述历史基线；01 的已完成重构尚未提交，
`TaskOperations`、新增测试和本 feature 目录仍是未跟踪文件。01 的实现位于当前工作树，
不能只凭 `git diff <baseline>...HEAD` 为空就判断 01 尚未实施。
原有 `.gitignore` 和用户正常 Exit 后的 `data\state.json` 修改保留。
新 Session 先检查实际 HEAD、tracked diff 和未跟踪文件，不 reset、clean 或回退这些改动。

以下 Git blob 指纹用于识别本次观察到的源码，不是锁定未来提交或禁止合理后续改动：

| 文件 | `git hash-object` |
| --- | --- |
| `src\application\reminder-service.js` | `d241bcb0ce483629e89789c0906923997d557062` |
| `src\infrastructure\task-operations.js` | `a8b43fd79f149fd76ed55a1f0ce712d978096db0` |
| `src\main.js` | `a552150702886f3e859f0e6530ff8cd581878c87` |
| `src\preload.js` | `64598ec4c6be7457573adb5472b8f6351e6e1ba1` |
| `src\renderer\renderer.js` | `cf71ae2a37cc61eec5662e853ea102fd2f4b6a9f` |
| `tests\e2e\task-operation-ordering.spec.js` | `7c29d1434431cb8d4fd202aa712e9df814e7730a` |

01 的双轴 code review 使用该历史基线与实际工作树/新增文件，Standards 与 Spec 各 0
finding；这只是审查结果，不是不存在缺陷的证明。上表是 02 启动前的交接指纹，
不是下述 02 完成后的 Renderer/次序测试版本。

02 设计门槛已在本 Session 满足：用户委托采用最佳推荐并直接完成本方向，
设计与授权记录在 `issues\03-task-view-state-design.md`，实施 ticket 已建立。
先在未重构 Renderer 上验证原五项及新增五项兼容场景，10 项通过。
新 interface 的 21 项局部验收通过，重构后同一 10 项 Electron 场景通过；
最终 `node --test` exit code 0，92 项通过；`npx playwright test --reporter=line`
exit code 0，32 项通过。分别执行了项目默认 test script 的两段 runner，
没有将其写成未运行过的 `npm test` 命令。
实际生产文件、测试、保护指纹和未执行的 Windows Shell 项目见
`issues\04-task-view-state-refactor.md`。02 已完成；01 和用户改动保留，HEAD 未改变。
02 的双轴审查随后完成，Standards 与 Spec 各 0 finding；完整范围与基线说明见其实施
ticket 的最后一条 Comments。审查结论不等于无缺陷证明。

### 03 接续时的工作树基线

2026-11-03，本次交接重新检查 HEAD、tracked diff 与完整未跟踪文件：
HEAD 仍为 `f694bc3f456a3b0c94cbf3e21e37e22c7ef9e578`。
01/02 的生产实现、测试和 feature 目录尚未提交；原 `.gitignore` 与
`data\state.json` 用户改动保持。不要 reset、clean、回退，或仅凭 HEAD 的空 diff
判断 01/02 尚未实施。

以下是本次观察到的当前指纹，不是不可更改的提交锁定：

| 文件 | `git hash-object` |
| --- | --- |
| `src\application\reminder-service.js` | `d241bcb0ce483629e89789c0906923997d557062` |
| `src\infrastructure\task-document-repository.js` | `06708801dde210aae5dde03fb2f0d2717883cbea` |
| `src\infrastructure\file-reminder-repository.js` | `ea96624c9243265d29feba4a0a42bb5920b72170` |
| `src\infrastructure\task-operations.js` | `a8b43fd79f149fd76ed55a1f0ce712d978096db0` |
| `src\main.js` | `a552150702886f3e859f0e6530ff8cd581878c87` |
| `src\preload.js` | `64598ec4c6be7457573adb5472b8f6351e6e1ba1` |
| `src\renderer\renderer.js` | `590859da487ed3aa25795f9168ef40394e4981d6` |
| `src\renderer\task-view-state.mjs` | `78c73128d9dc4cfcddb9cb16270aebcd7f6c6bb1` |
| `tests\application-services.test.js` | `5c5000423fcaec4eb888cd0be3a5d85b16d1b2eb` |
| `tests\infrastructure.test.js` | `02b463338afc02dce819c5cb9d19355f6ffda517` |
| `tests\task-operations.test.js` | `e777c43bb8a90b86aec57b56b3adf448cc624ea3` |
| `tests\task-view-state.test.mjs` | `f4fe590731d89b111fd370121c77359529dcee2d` |
| `tests\e2e\task-operation-ordering.spec.js` | `f479edc6476114eaf20545f5fc84074e1d338ae8` |

最新运行时验证仍为 02 的 92 项 Node、32 项 Electron 通过，未执行的 Windows Shell
项目见 02 实施 ticket。本次 03 交接只读相关源码/测试并写文档，没有重跑应用回归、
修改生产源码、确认目标 Repository interface 或取得源码实施授权。
03 设计完成后另建实施 ticket；不会因为接受总体顺序而跳过本方向的授权。

### 03 本轮设计确认与独立授权

在前述基线之后，本轮已再次核对 HEAD、tracked diff、完整非忽略未跟踪文件与十三个
源码/测试指纹。当前未重构 Node 基线命令为
`node --test --test-reporter=spec tests\application-services.test.js tests\infrastructure.test.js tests\task-operations.test.js tests\task-view-state.test.mjs`，
exit code 0，59 项通过。第一轮确认曾因工具无人回应暂停；未据此实施。
用户恢复交互后，在 Q1 和独立 Q2 分别回答 `true`，确认设计与本方向源码授权。
`issues\05-task-document-contract-design.md` 已解决，
`issues\06-task-document-contract-refactor.md` 已在源码实施前建立。
本 Session 只推进 03，不提交 Git commit；重构后结果不能由上述基线或历史验收代替。

### 03 完成后的工作树与验证

本轮仅重构 ReminderService 的 named 接线，并修改 Application/Infrastructure/
TaskOperations 三个相关测试文件；两个旧 unnamed 测试迁移且原业务断言保留，
新增十二项 named、列表传播、目录/路径和两文档原始字节隔离验收。
FileReminderRepository 与其有效测试保留，TaskDocumentRepository 和文件保存语义未改。

`node --test --test-reporter=spec` exit code 0，104 项通过；
`npx playwright test --reporter=line` exit code 0，32 项通过；
`git diff --check` 与保护文件 diff 检查均 exit code 0。
实际 command 与未执行的 Windows Shell 手工项见 06；没有另运行 `npm test`。
实施完成时尚未运行 03 双轴审查；后续本轮独立审查结果见下节，
01/02 的审查结论不作为 03 的审查结果。

HEAD 未改变，无新 commit；main/preload、TaskOperations、Renderer/index/state、
state/ordering 测试与用户 `.gitignore`/`data\state.json` 均保持起点指纹。
03 当前 Application/测试指纹如下，01/02 未被回退：

| 文件 | `git hash-object` |
| --- | --- |
| `src\application\reminder-service.js` | `dcde218b4ea3441f75f9e743adf5ee202d0e78cd` |
| `tests\application-services.test.js` | `6b9b465f628e6572e31c172a53e71f3911bf220a` |
| `tests\infrastructure.test.js` | `e5ec84363bb0d753ad44579bbbb42d990077e6e9` |
| `tests\task-operations.test.js` | `84ad96f0b798aa97ee60e9be23bd3fa806ffa5e8` |

实施与审查完成时，01/02/03 与本 feature 记录仍位于未提交工作树，后续先核对实际变化及完整非忽略
未跟踪文件；不自动开展新方向、编辑界面、再次重构或 Git 提交。

### 03 的独立双轴 code review

用户明确选择只审查 03，以实施前已完成 01/02 的工作树为基线。
HEAD 的三点 committed diff 和 commit list 为空；本轮恢复四份代码/测试基线并精确匹配
原指纹，使用九文件非空 snapshot diff 审查，不把空 committed diff 当作审查结果。
两个独立前台 sub-agent 分别执行 Standards 与 Spec 轴，各报告 0 finding；
完整基线、diff 证据和限制记录在 06 的最后一条 Comments。
审查后源码/测试和保护指纹未改变，未重跑测试、未创建 commit。
零 finding 只代表本次审查未报告问题，不代表不存在缺陷。

### 01/02/03 合并提交授权与范围

2026-11-03，用户明确要求：“当前 improve-codebase-architecture 的工作都完成了，
一并全部提交了吧。”该请求是在各方向实施与审查完成后新增的 Git 提交授权，
不修改此前各阶段未提交的历史记录。

本次合并提交包含三个方向的生产接线、新 module、全部相关测试、CONTEXT、
架构/验证参考以及本 feature 的 spec 与六个 ticket。
提交类型为 `refactor(architecture)`，保留此前 104 项 Node、32 项 Electron 和
各方向双轴审查记录；提交前源码/测试指纹与已验证版本一致，不声称再次运行测试。
原有 `.gitignore` 和 `data\state.json` 用户改动不属于架构工作，保持在工作树中，
不带入本提交。没有用户私有 Task Documents、设置、Session artifacts 或依赖文件。
只创建本地 commit，不 push，不 amend，不修改 Git 配置或跳过 hooks。

## 11. Related Specifications / Further Reading

- **03 的确认设计与独立授权：**`issues\05-task-document-contract-design.md`，保留启动 prompt。
- **03 的实施与验证：**`issues\06-task-document-contract-refactor.md`。
- **02 的确认设计：**`issues\03-task-view-state-design.md`，其中保留原始启动 prompt。
- **02 的实施与验证：**`issues\04-task-view-state-refactor.md`。
- **01 的确认设计：**`issues\01-task-operation-design.md`。
- **01 的已完成实施与验证：**`issues\02-task-operation-refactor.md`。
- **领域语言：**根目录 `CONTEXT.md`；`docs\agents\domain.md`。
- **当前契约与选择：**`docs\implementation-architecture.md`、`docs\desktop-reminder-reference.md`、`docs\design-rationale.md`。
- **本地追踪：**`docs\agents\issue-tracker.md`、`docs\agents\triage-labels.md`。
- **现状图稿（辅助，不是目标设计）：**`.archify\architecture-stable-implementation-20261103-114725\candidate.json`、
  `.archify\workflow-primary-user-journey-20261103-114725\candidate.json`、
  `.archify\sequence-reminder-creation-handling-20261103-114725\candidate.json`。
