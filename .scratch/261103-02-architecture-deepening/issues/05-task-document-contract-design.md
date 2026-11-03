# 架构方向 03 — 收敛 Task Document 读写约定

Type: grilling
Status: resolved
Spec: `..\spec.md`
Predecessor: `04-task-view-state-refactor.md` (resolved)
Baseline: `f694bc3f456a3b0c94cbf3e21e37e22c7ef9e578` + 已完成 01/02 的当前工作树

文件编号 05 是本目录的 issue 顺序；本 ticket 处理架构方向 **03**。
01/02 已完成，且交接时尚未提交。03 的目标 interface、旧兼容取舍与本方向独立
源码实施授权均已由用户确认。实施与验证另见 `06-task-document-contract-refactor.md`。

本轮接续已完成生产/测试核对，用户已接受 named-only 最佳推荐，详见最新 Comments。
第一轮曾因确认工具无人回应暂停；用户现已恢复交互并分别确认设计、独立授权。
设计阶段未改源码；获批后的 03 已完成，104 项 Node 与 32 项 Electron 通过，
实际改动、保护指纹和未执行项见 06 实施 ticket。

## 范围与启动步骤

读者是下一 Session 的工程 agent。目标是从现有生产与测试的 Task Document
读写协作事实确定必要的收敛，而不是机械删除旧类、增加转发层或开发新功能。

1. 读取本 ticket、共享 spec、`CONTEXT.md`、当前架构/产品参考，
   以及 `04-task-view-state-refactor.md` 的完成与双轴审查记录。
   检查 HEAD、tracked diff、完整未跟踪文件，并按 spec 的当前指纹核对基线。
   不能用空的 committed diff 判断 01/02 尚未实施；保留这些未提交实现与用户改动。
2. 核对下表 connected slice，区分生产 named 文档约定、应用内旧单文档兼容、
   测试 adapter、纯 Domain 行引用和用户维护的文件布局。
   完成条件是说明谁实际使用哪一种 interface，以及失败如何诊断、恢复和传递，
   不是只统计 `read`/`write` 或列出重复名称校验。
3. 调用 `codebase-design` 和 `grilling`，主动给出最佳推荐并说明替代方案的代价。
   用户偏好由 agent 提供架构判断，不要求用户自己选择技术细节；
   但本方向的目标设计、旧兼容取舍和实施授权仍需新确认。
   不从 01/02 的授权或 02 的“直接处理完”委托继承 03 的实施权限。
4. 把确认设计写入 Comments，取得本方向明确实施授权后，按 tracker 建立独立实施 ticket。
   如果现状不足以证明新的 seam 有 depth，应明确给出不抽取或较小收敛的建议，
   不为“第三个方向必须有新 module”增加无收益的抽象。

本轮不重新开展整体架构评审，不重做 01/02，不开发编辑界面；
不引入文档管理 UI、递归目录、自动创建/迁移、watcher、稳定 ID、缓存副本、
数据库、写入锁、并发合并或新的文件保存语义。

## 当前源码与测试入口

行号对应本次观察到的工作树，仅作定位。新 Session 应重新核对实际内容。

| 文件 / 范围 | 需核对的事实 |
| --- | --- |
| `src\main.js:44–66,104–130,153–160,233–260` | 生产只组合 `TaskDocumentRepository(tasksPath)`；文档列表、编辑入口与权限侧 name/reference 校验。 |
| `src\application\reminder-service.js:21–86,129–150,186–207` | 批量读取/解析/组合、目标文档读写、实际重读、部分失败；三个形状分支、list 缺失时返回空列表、引用补全文档名。 |
| `src\infrastructure\task-document-repository.js:9–55` | `readAll/list/read(name)/write(name, markdown)`；直接文件发现、单文档失败隔离和诊断、目录/路径策略。 |
| `src\infrastructure\file-reminder-repository.js:3–17` | 固定单文件 `read()/write(markdown)`；当前源码搜索只见 infrastructure 测试导入，生产 main 不使用。 |
| `src\infrastructure\external-editor.js:15–31` | 编辑器有自己的直接 `.md` 文件名校验、固定目录路径和 access 检查；仅为核对同名概念，不自动纳入重构。 |
| `src\domain\markdown-reminders.js:418–435,460–464` | 纯 Domain 以行号与预期完成状态查找当前文档；不负责路径、文档发现或跨文档 I/O。 |
| `tests\application-services.test.js:7–103,117–127` | named `readAll` fake、旧 unnamed `read/write` fake、部分恢复与工作日错误优先级。 |
| `tests\infrastructure.test.js:11–59` | 单文件 adapter 与 named Repository 的现有验收；直接 `.md`/非递归、UTF-8、单文档失败和日志。 |
| `tests\task-operations.test.js:11–305,311–353` | 真实 named Repository、临时 Task Documents、固定日期、实际写回/恢复、部分失败、有限发布和 Reload 菜单次序。 |
| `tests\e2e\desktop-reminder.spec.js:268–361,377–426` | 实际 main/IPC、有限错误、原生 Reload；fixture 的两个 `reminders.md` 路径通过 hard link 指向相同内容。 |
| `src\infrastructure\task-operations.js` | 已完成 01：有限结果/发布 owner，不能把 Application 的错误优先级或 host 事件选择放回 Repository。 |
| `src\renderer\task-view-state.mjs`、`tests\task-view-state.test.mjs`、`tests\e2e\task-operation-ordering.spec.js` | 已完成 02：视图选择、请求拒旧/重读和错误生命周期；仅作为兼容回归，不重新设计。 |

旧 `.scratch\260903-01-task-documents\spec.md` 可用于理解多文档选择的来由，
但其中 `proposed` 状态、旧视图和旧文案不是本轮的现状或授权来源。
当前源码、`CONTEXT.md` 和现行产品/架构契约优先。

## 本次已核对的事实

- 生产以 `<dataDirectory>\tasks\` 中直接 `.md` 常规文件为 Task 来源，
  main 没有组合 `FileReminderRepository`。旧应用 adapter 的存在不代表生产有
  `data\reminders.md` fallback，也不代表本轮可以迁移用户文件。
- `TaskDocumentRepository.list()` 保留 `fs.readdir` 的发现结果；
  `readAll()` 并行读取并按该列表对应次序组合，不在此层排序。
  当前跨文档顺序不应借重构新增排序契约；现有 Upcoming 源顺序和 Completed 日期排序仍需保持。
- 目录读取失败会 reject，进入 `ReminderService.load` 的整体错误路径；
  单文档读取失败则记日志并返回失败名称，其他健康文档仍进入 view。
  空目录不是目录读取失败。不能把这些情况统一成无日志空结果。
- Application 的 `readTaskDocuments` 根据是否有 `readAll` 分支：
  缺少时调用 `read()`，包装成 `{ name: null, markdown }`。
  目标读写又根据 `reference.taskDocumentName` 的真值选择 named/unnamed 参数形状；
  `qualifyReminderView` 仅在文档名存在时补全受控引用。
- `listTaskDocuments()` 另按是否有 `list` 返回列表或 `[]`。
  三种能力/形状判定并不是一个已经统一的 Repository 契约；
  必须核对真实 adapter 与测试使用，再决定保留、收敛或显式隔离旧兼容。
- 当前旧 unnamed 应用路径仍由 Application 测试实际使用；`FileReminderRepository`
  本身由 infrastructure 测试使用。不能先删类或 fallback，再把失去的测试当作无关失败。
- main 的 IPC 校验、Repository 的路径校验、编辑器的名称校验分别保护各自入口。
  相同判断不自动意味着可删除其中一处；若建议共享规则，必须保留各入口的校验责任、
  拒绝语义与受控错误传输，不把 Node 路径规则放进纯 Domain。
- `tests\infrastructure.test.js` 的 China Workday Schedule 测试当前嵌套在
  单文件 Repository 测试中。若后续获批删除或改写该测试，应保留这项独立有效覆盖，
  不能因删除父测试顺带丢失子测试。这里只记录事实，不修正或重组测试。
- Electron fixture 在临时目录建立 `reminders.md` 与 `tasks\reminders.md` 的 hard link。
  旧路径上的读写断言不证明生产支持两个 Task 来源；必要测试调整应保留实际内容的验收。

本次只核对源码与已有测试文本，未新增运行时实验、未重跑应用测试、未修改生产源码。

## 未定设计分支

- **责任与兼容：**是否把 named 文档约定作为唯一 Application interface？
  unnamed adapter 是仍需支持的调用方，还是仅需迁移的测试支撑？
  如果保留旧形状，兼容知识应位于哪里才有 locality，而不是继续散落能力检测？
- **Interface 与 depth：**批量结果、列表、单文档读写分别需要调用方知道哪些使用事实？
  应收敛既有 adapter、增加真实 seam，还是无需新的 module？
  通过真实生产/test adapter 与 deletion test 说明收益，不用文件数或分支数代替 depth。
- **错误与实际结果：**空目录、目录失败、单文档失败、目标消失、无效引用、
  写入/部分写入、成功写入后重读失败分别怎样保留诊断与最终实际 view？
  01 的 code/reference/documentNames 选择、恢复和发布次序不得暗改。
- **名称与路径：**权限侧引用、Repository name、Domain 行引用如何协作？
  共享名称规则是否必要，是否扩大到编辑器？这不是默认范围；
  任何安全或可观察行为变化须说明并单独确认。
- **测试与迁移：**若移除内部旧形状，哪些测试 fake 要迁移，哪些有效行为需换成
  named interface 验收？怎样证明正确文档写回、非目标文档不变和失败隔离，
  而不是机械改测试让新 interface 通过？

## 兼容与验证门槛

共享行为约束以 spec 为准。03 特别保留：

- Task Documents 的唯一来源、直接 `.md` 文件与 UTF-8、未知文本/已有换行；
  受控文档名、行号、预期 checkbox 状态与只写目标文档。
- 先读当前磁盘，再验证/变换/写回，最后重读实际内容；失败不伪装成功。
- 01 的显式 `{ view, error }` 内部结果、TaskOperations 的纯 view 与有限事件契约，
  部分失败的可见 view/文档名称，以及操作/工作日错误优先级。
- 02 的显式 Reload、旧 load 拒旧、旧 toggle 实际重读、运行内分组、
  Banner/Target 清除和 Task Note 的实际 render/主动关闭语义。
- 不添加自动数据创建/迁移、文件 watcher、额外存储或 Renderer 高权限能力。

实施获批后，从 `tests\application-services.test.js`、`tests\infrastructure.test.js`
与 `tests\task-operations.test.js` 的相关选择器起步，再运行必要的真实 Electron 回归。
使用临时文档、固定日期和受控失败；保持独立 Domain 与实际文件结果的有效覆盖。
替换旧 adapter 测试时说明同等或更强覆盖，不新增测试框架或任意 sleep。

最近完成的 02 验证为：`node --test` exit code 0，92 项通过；
`npx playwright test --reporter=line` exit code 0，32 项通过。
01/02 的 Standards 与 Spec 双轴审查均各 0 finding。
这是历史交接基线，不是 03 已通过的证明，也不代表不存在缺陷。
Windows Shell 手工项未执行，限制见 02 实施 ticket。
实际 main 的单实例测试若被日常实例阻挡，应请用户正常 Exit，不能擅自终止共享进程。

## New Session Prompt

```text
请接续 @.scratch\261103-02-architecture-deepening\issues\05-task-document-contract-design.md，
并读取其中引用的 spec.md。

本 Session 只推进架构方向 03：收敛 Task Document 读写约定。
issue 文件编号 05 只是顺序；01/02 已完成，03 仅固定交接，尚未确认目标 interface 或授权实施。

先检查 HEAD、工作树及完整未跟踪文件，保留 01/02 尚未提交的实现与无关用户改动。
调用 codebase-design 和 grilling，核对生产 named Repository、应用内 unnamed 兼容、
测试 adapter、受控引用、读写/重读和错误恢复；区分内部旧形状与用户数据布局。
主动给出最佳推荐，说明责任、interface、depth、旧兼容取舍和测试收益；
不要把架构判断推给不懂架构的用户。确认设计并取得本方向明确实施授权后，再保留行为重构。
01/02 的授权和 02 的“直接处理完”委托不延续为 03 的授权。

不重新开展整体架构评审，不重做 01/02，不开发编辑界面；
不预设删除 FileReminderRepository、全部 fallback 或新增通用 Repository 框架。
保留 tasks 目录唯一来源、受控目标写回、健康文档的部分结果和失败诊断；
保留 TaskOperations 与 createTaskViewState 的现有契约、显式 Reload、旧结果拒旧/重读、
Banner/Target 和 Task Note 生命周期。不得新增用户数据迁移或 Renderer 高权限能力。

将确认设计、实施授权、实际进展和验证记录到交接文档。
```

## Comments

### 2026-11-03 — 新 Session 交接起点

用户要求固定下一 Session 接续 03 的必要上下文与 prompt，并确认沿用现有交接结构。
本次检查 HEAD、tracked diff、完整未跟踪文件，核对 Task Document connected slice，
更新共享 spec 并建立本设计 ticket。当前指纹见共享 spec 的 03 接续基线。
没有确认 03 目标 interface、旧兼容取舍或实施授权，没有修改源码或重跑应用测试。
01/02 已完成且受保护；03 的设计与实施留到下一 Session。

### 2026-11-03 — 03 本轮核对、推荐设计与确认门槛

用户在新 Session 要求只推进 03，并委托 agent 给出最佳架构判断。用户同时明确要求
“确认设计并取得本方向明确实施授权后，再保留行为重构”，且 01/02 授权不延续。
因此，“按你认为的最优方案来处理就好”用于形成推荐，不作为尚未说明的旧兼容收窄
或源码实施的自动授权。本轮已调用 `codebase-design` 与 `grilling`；
以下是待用户确认的推荐，不是已批准设计。

#### 起点与实际证据

HEAD 为 `f694bc3f456a3b0c94cbf3e21e37e22c7ef9e578`，无 staged diff。
已读取 tracked 源码及相关文档 diff，并通过
`git ls-files --others --exclude-standard` 完整列出非忽略的未跟踪文件：
本 feature 的六份文档、TaskOperations、task-view-state 及三个新增测试文件。
共享 spec 的 03 接续表中全部十三个 blob 指纹一致；另外核对
`index.html` 为 `4f3b14569b7d32a39d191e89d9aa96fdab20757c`，
`.gitignore` 为 `8d4bc930012f40f3924aad0e0458d8efe86eedf9`，
`data\state.json` 为 `87ffe847590c42a4282ff66d5973d4b9ba2e8faf`。
未回退或覆盖 01/02 的未提交实现与用户改动。

生产 connected slice 已核对：main 只组合 named `TaskDocumentRepository`；
Card/Tray 文档列表、目标文档读写与外部编辑都使用文档名。
Repository 负责直接 `.md` 常规文件发现、UTF-8、固定目录与路径拒绝、
批量单文档失败隔离和日志；Application 负责组合 view、受控引用补全、
读当前文档后调用纯 Domain 验证/变换、写回及实际重读。
TaskOperations 继续选择有限通知，Renderer state module 继续解释请求拒旧与恢复。

测试事实由独立只读探索核对，不将测试文本当作运行结果：

- Application 两项 unnamed 测试验证成功 toggle 实际结果，以及无效 workday count
  优先于不可用工作日表。它们使用 `createReminderRepository` 的 `read()/write(markdown)`；
  Task reference 从 unnamed view 取得，因此没有 `taskDocumentName`。
- 其余 Application fake 多数只有 `readAll`，部分失败 fake 另有 `read`，
  并不构成四方法 named interface 的完整 adapter。
- 真实 named Repository 的 TaskOperations 测试已覆盖写入拒绝、目标消失、
  部分写入、写后重读失败、部分加载与工作日优先级。
  当前没有独立的“操作后另一 named 文档原始字节不变”断言。
- Infrastructure 的 named Repository 测试主要通过 `readAll` 验收；
  旧 FileReminderRepository 的 UTF-8 round-trip 不等于 named `read/write` 验收。
  嵌套 China Workday Schedule 测试仍有价值，本推荐不删除其父测试。
- 实际 main 的 Electron fixture 中两个 `reminders.md` 路径是 hard link，
  不证明生产有旧路径 fallback。受控 ordering suite 验证真实 preload/Renderer，
  不能代替实际 main 的文件读写验收。

当前产品参考写“以文件名排序”，而 Repository 保留发现顺序；
本轮以已有源码和 spec 固定的行为为基线，不借 03 新增排序或修正其他产品描述。

#### 最佳推荐：收紧既有 seam，不新增 module

Application 只接收 named Task Document interface：

```text
readAll() -> { documents: [{ name, markdown }], failedDocumentNames }
list() -> documentNames
read(name) -> markdown
write(name, markdown) -> 完成或 reject
```

所有方法可以异步失败。文档名来自受控直接 `.md` 名称；批量健康文档与失败名称按
现有发现顺序组合。目录失败与空目录不同；目标读写失败不伪造成功；写回成功后仍
重新读取实际内容。`list()` 失败继续交给现有 caller 诊断/传播，不将缺失方法默认为空列表。
不增加构造时通用 schema 校验、结果缓存、操作方法或新的 Repository framework。

唯一拟收窄的旧兼容是：`ReminderService` 不再隐式接收 unnamed `read()/write(markdown)`，
也不根据引用真值猜测方法参数形状。旧 `FileReminderRepository` 及其有效独立测试保留；
生产组合不变，用户旧文件不删除、不迁移，也不成为额外 Task 来源。
两个 unnamed Application 测试改为 named adapter，保留原业务断言并验证实际目标名称。
只读 fake 可按测试需要保留小范围替身，但共享 named 测试 adapter 应支持完整四方法，
不让“只有 readAll 所以假装支持列表/写入”成为生产兼容约定。

`ReminderService` 已是有 depth 的 module：调用方用少数意图获得业务变换、
实际磁盘结果与恢复。此次收益是调用方与测试只学习一种文档形状，
故障与参数知识获得 locality，而不是创造第三个新 module。
文件 Repository 与 named 测试 adapter 是现有真实 seam 的两种 adapter。
删除新转发层不会使复杂度重新出现于调用方，因此不增加这种 shallow module。

替代方案是显式集中 unnamed 兼容；它可保留旧 constructor 用法，但需继续维护第二种
身份/读写约定，且当前没有生产调用方使用它，收益不足以承担新增 adapter。
维持现状改文档最省改动，但继续保留测试与生产的形状差异。
基于实际用途，推荐小范围 named-only 收敛；只有用户明确接受上述内部兼容取舍后才实施。

#### 保护范围与测试收益

权限侧、Repository、外部编辑器仍各自校验自己的输入，不因相似校验删除入口责任；
纯 Domain 仍只验证行号与预期 checkbox 状态，不引入 Node 路径规则。
不改 main/preload、TaskOperations、Renderer state/DOM、外部编辑器或文件保存语义。
Application 的错误 code/Target/documentNames 优先级、成功写后重读不附 Target、
显式 Reload、拒旧/重读、Banner/Target 与 Task Note 生命周期全部保持。

获批后补充同 seam 的 named 验收：直接 named 读写、空目录与目录失败、
列表失败传播、两个文档有相同行号/文字时只写正确目标、
另一文档原始字节不变、未知文本与换行保持、目标消失与无效引用、
写入/部分写入及写后重读失败。保留已有错误恢复与工作日验收，
不删除有效 Domain、FileReminderRepository 或 01/02 回归，不新增测试框架。

#### 本轮已运行的验证与当前状态

`node --test --test-reporter=spec tests\application-services.test.js tests\infrastructure.test.js tests\task-operations.test.js tests\task-view-state.test.mjs`
实际 exit code 0，59 项通过，0 失败。这是未重构源码的当前 Node 兼容基线，
不是 03 实施完成证明。`git diff --check` exit code 0。
本轮未运行 Electron 或 Windows Shell 手工验证；历史 32 项 Electron 结果不冒充本轮结果。

下一步先让用户确认推荐与旧兼容取舍，再单独取得 03 明确源码实施授权。
当前没有 03 源码改动，没有建立实施 ticket，也没有获得该授权；Status 保持 needs-info。

### 2026-11-03 — 确认工具无人回应，停在授权门槛

本轮已通过 `ask_user` 提交第一轮 Q1，完整说明 named-only 推荐、
停止 ReminderService 隐式 unnamed 接法的内部兼容取舍、保留旧 Repository 和用户数据、
不新增 module、测试收益与保护范围。问题明确只确认设计，实施授权留到下一轮。
工具返回用户当前无法回应、稍后审阅；这不是用户同意，也没有获得 03 实施授权。
未将用户的架构判断委托或 autopilot 状态解释为越过明确授权门槛。

本轮可自主完成的核对、推荐、当前 Node 基线和交接记录已完成；
源码重构、独立实施 ticket、重构后验收均未开展。01/02 和用户改动保持原样。
后续先请用户确认上条推荐及旧兼容取舍；确认后单独请求明确授权本方向实施。
取得授权时记录原话，再创建 `06-task-document-contract-refactor.md`；
不需重做整体评审或重复已经完成的 01/02。

### 2026-11-03 — Q1 设计与旧兼容取舍已确认

用户恢复交互并要求“我现在确认，给我问题吧”。本轮通过 `ask_user` 重新提交
Q1，说明完整 named 四方法 interface、取消 ReminderService 隐式 unnamed 接法、
迁移两个旧测试但保留业务断言、保留 FileReminderRepository 及其测试、
不删除/迁移用户文件、不增加 module/framework，以及 01/02 和所有行为保护范围。
问题明确“这轮只确认设计；确认后再单独询问 03 实施授权”。
用户回答为 `true`，确认上述推荐及内部旧兼容取舍。

采用本 ticket 的 named-only 推荐。此回答不扩大数据、权限、文件保存或产品行为范围，
也不自动视为源码实施授权；下一轮单独请求 03 的明确实施授权。
截至本条记录，生产源码和测试尚未修改，独立实施 ticket 尚未创建。

### 2026-11-03 — Q2 独立实施授权已取得

Q1 确认后，本轮单独通过 `ask_user` 提交 Q2：
“是否明确授权实施架构方向 03？”范围为按刚确认的设计重构 ReminderService 的文档
接法、迁移相关测试、补充 named 读写与目标隔离验收、运行必要 Node/Electron 回归，
并更新 spec 与独立实施 ticket。问题明确只推进 03，保留 01/02 和用户改动，
不开发编辑界面、不迁移用户数据、不新增 framework、不改变已确认产品行为，
且本轮不提交 Git commit。用户回答为 `true`。

本条是 03 的新明确实施授权，不继承 01/02 或先前委托。设计 frontier 已为空，
本设计 ticket 已解决；在源码实施前建立 `06-task-document-contract-refactor.md`。
授权后再次核对 HEAD、完整非忽略未跟踪文件及核心保护指纹，均保持原基线，
没有与本方向冲突的用户改动。

### 2026-11-03 — 03 实施已完成

06 实施 ticket 已解决，采用本 ticket 确认设计与独立授权。
ReminderService 已统一 named interface，旧单文件 Repository 与有效测试保留；
新增十二项验收且迁移两项旧测试，104 项 Node 和 32 项 Electron 实际通过。
完整改动、命令、保护指纹与未执行项见 06；没有提交 Git commit 或开展其他方向。
