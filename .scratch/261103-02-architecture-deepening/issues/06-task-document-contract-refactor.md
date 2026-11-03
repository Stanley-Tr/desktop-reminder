# 架构方向 03 — Task Document named 约定重构

Type: task
Status: resolved
Spec: `..\spec.md`
Design: `05-task-document-contract-design.md`
Baseline: `f694bc3f456a3b0c94cbf3e21e37e22c7ef9e578` + 已完成但尚未提交的 01/02

文件编号 06 是 issue 顺序。本 ticket 仅实施架构方向 **03**。
01/02 的实现与用户改动保持；不重新整体评审、不开发编辑界面。
实施与审查阶段未提交 Git commit；后续用户新增的合并提交授权见最后一条 Comments。

## 授权与采用设计

用户在 Q1 回答 `true`，确认 named 四方法 interface 及停止 ReminderService 隐式
unnamed 接法的内部兼容取舍；在独立 Q2 再回答 `true`，明确授权本 Session 实施 03。
问题内容、保护范围与回复记录见设计 ticket 最新 Comments。
本轮授权不来自 01/02，也不扩展数据、权限或产品行为范围。

采用既有 seam 的小范围收敛，不新增 module、通用 Repository framework、
构造时 schema 校验或转发层。Application 接收：

```text
readAll() -> { documents: [{ name, markdown }], failedDocumentNames }
list() -> documentNames
read(name) -> markdown
write(name, markdown) -> 完成或 reject
```

Repository 保留现有直接 `.md` 常规文件、UTF-8、发现顺序、目录/路径拒绝、
单文档失败隔离与诊断。Application 保留纯 Domain 变换、错误优先级和实际重读；
TaskOperations 保留有限结果/发布；createTaskViewState 与 DOM 保留原有生命周期。
FileReminderRepository 与其有效独立测试保留，但不再是 ReminderService 的隐式 adapter。
不删除、创建或迁移用户 Task Documents，不添加其他 Task 来源。

## 实施与验收范围

- ReminderService 直接使用 named 方法，移除能力/参数形状猜测与 unnamed view 特例。
- 将两个旧 Application 测试迁移 named adapter，保留业务与错误优先级断言。
- 补充 named 直接读写、空目录、目录失败、列表失败传播和目标隔离验收。
- 两个文档具有相同 Task 文字/行号时只写目标；另一个文档原始字节不变。
- 保留未知文本、UTF-8 与已有换行；无效引用、目标消失、写入失败、
  部分写入、写后重读失败、部分恢复与工作日错误覆盖不丢失。
- 保留 main/preload、TaskOperations、Renderer、外部编辑器与所有 01/02 行为。
- 使用既有 Node 与 Electron runner；更新直接相关文档并记录实际命令、结果与未执行项。

## Comments

### 2026-11-03 — 已授权，开始实施

源码实施前已记录独立授权并建立本 ticket。HEAD 和核心 01/02 保护指纹与共享 spec
基线一致，`.gitignore` 和 `data\state.json` 用户改动未回退。
当前 Node 基线为同 Session 已执行的 59 项通过，详见设计 ticket；
这不是重构后验收。本 ticket 暂不声明完成。

### 2026-11-03 — named interface 接线

ReminderService 已直接调用 `readAll()`、`list()`、
`read(reference.taskDocumentName)` 与 `write(reference.taskDocumentName, markdown)`。
移除三个旧参数/能力适配 helper、缺失列表方法空结果特例，
以及 view 补全时的 unnamed 分支；没有新增 module 或改写 constructor。

Application 的 Domain 调用、工作日缓存、显式 `{ view, error }`、操作/工作日错误优先级、
catch 中实际恢复、成功写后重读与 Target 选择未改。生产 named Repository、
FileReminderRepository、main/preload、TaskOperations、Renderer/DOM 与外部编辑器未改。
直接相关架构参考和验证指南已补充 named interface 与对应测试说明。
测试迁移和目标隔离验收正在实施，尚未声明重构后测试通过。

### 2026-11-03 — 真实 Electron 兼容回归

源码接线完成后执行 `npx playwright test --reporter=line`，
实际 exit code 0，32 项通过。该结果来自本轮运行，不引用历史 02 结果。
覆盖实际 main/IPC、普通写回、受控输入、原生 Completed Reload、Task Note，
以及真实 preload/Renderer 的事件/invoke 次序、拒旧/重读、分组和 Banner/Target 生命周期。
回归前确认没有运行中的 Electron 实例，未终止任何共享或日常进程。

三个 Node 测试文件的 named 迁移与十二项补充已完成初版；
当前仍在确认 fixture 沿用原有临时目录策略，随后统一执行 Node 验收。
Electron 回归没有修改测试或生产 Renderer/preload，也不代替未执行的 Windows Shell 手工项。

### 2026-11-03 — 完成、测试迁移与验证证据

03 已按 Q1 确认设计与独立 Q2 实施授权完成。实际改动仅为：

- 生产：`src\application\reminder-service.js` 的 named interface 接线与旧形状分支删除。
- 测试：`tests\application-services.test.js`、`tests\infrastructure.test.js`、
  `tests\task-operations.test.js`；保留所有原有有效验收，新增十二项。
- 文档：架构参考、验证指南、共享 spec、05 设计 ticket 与本实施 ticket。

没有新生产 module、Repository framework、构造 schema 校验、依赖或测试框架。
旧 FileReminderRepository 及其 UTF-8 测试和嵌套 China Workday Schedule 测试保留。
用户 Task Documents 未读取、删除、创建或迁移；fixture 继续使用原有
`os.tmpdir()` 临时目录策略与精确 teardown，不改变用户数据或 `.gitignore`。

测试迁移与新增验收：

| 测试面 | 已落地的可观察验收 |
| --- | --- |
| Application | 两个 unnamed 业务测试迁移完整四方法 named helper，保留成功 toggle 的实际 view 和无效 workday count 优先级，并验证目标名称。新增五项覆盖各 view 的 Sub-task 引用/Main Task 非操作 context、列表发现顺序委托、列表失败传播、旧 unnamed load 的诊断错误及旧 unnamed list 的明确拒绝。 |
| Infrastructure | 保留直接文件发现与单文档失败隔离，扩充大小写扩展、常规文件与非递归验收。新增三项验证 named UTF-8 读写的准确路径、空目录与目录失败区别，以及无效名称读写拒绝。 |
| TaskOperations | 新增 LF、CRLF、CR 三项两文档隔离场景：相同 Task 文字与行号，关闭/恢复后目标实际内容正确，另一文档 Buffer 原始字节不变，未知文本与 UTF-8 保留。另增无文档名直接引用的拒绝/恢复验收，两个文件都不写入。 |

原有目标消失、过时/无效引用、写入拒绝、部分写入、写后重读失败、
部分健康结果与失败名称、操作/工作日优先级、工作日缓存和 Reload 菜单发布次序全部保留。
main 仍校验文档名与行状态，Repository 仍校验自己的路径，外部编辑器仍校验自己的入口；
没有共享校验重构或纯 Domain 的 Node 路径依赖。

最终 owner 不变：Repository 提供文件发现、named I/O 和单文档隔离；
ReminderService 提供 Domain 编排、实际结果和恢复；TaskOperations 提供有限通知；
createTaskViewState 提供选择、拒旧/重读与共享错误次序；DOM 提供 Banner/Target、
菜单和 Task Note 生命周期。此次 depth 收益来自同一个既有 seam 上的单一文档形状，
不是新增转发层，也不是把业务/错误 owner 放入 Repository。

| 命令 / 检查 | 本轮实际结果 |
| --- | --- |
| 重构前，四个相关 Node 测试文件的 `node --test --test-reporter=spec` 选择器 | exit code 0，59 项通过；作为本轮当前工作树兼容基线。 |
| `node --check src\application\reminder-service.js` | exit code 0。 |
| `node --test --test-reporter=spec` | exit code 0，104 项通过，0 失败/跳过；默认发现全部既有和新增 Node 测试。 |
| `npx playwright test --reporter=line` | exit code 0，32 项通过；实际 main/文件与真实 preload/Renderer 两种 suite 均通过。 |
| `git diff --check` | exit code 0。 |
| 保护文件 `git diff --exit-code` | Domain、TaskDocumentRepository、FileReminderRepository、外部编辑器、window/tray、SettingsService、preload、styles 无变更，exit code 0。 |

分别执行了项目默认 test script 的 Node 和 Electron runner，未另运行 `npm test`，
不将分开执行记录成该命令。没有安装依赖、下载浏览器、添加 sleep 或生产测试入口。
未执行 Windows Shell 实际鼠标菜单、Tray 可见性、Win+D、Taskbar/Alt+Tab、
拖动等手工项；这些 implementation 未改，自动化结果不冒充 Shell 手工结果。
未执行 03 的双轴 code review，不借用 01/02 的零 finding 结论声称本轮已审查。

保护核对：HEAD 仍为 `f694bc3f456a3b0c94cbf3e21e37e22c7ef9e578`，没有 staged diff
或新增 commit。main、preload、TaskOperations、Renderer/index/state、state 测试与
ordering Electron 测试均保持 03 起点指纹；01/02 相关文件未回退。
`.gitignore` 为 `8d4bc930012f40f3924aad0e0458d8efe86eedf9`，
`data\state.json` 为 `87ffe847590c42a4282ff66d5973d4b9ba2e8faf`，用户改动保持。
完整非忽略未跟踪文件相较起点只新增本 06 ticket；不存在残留的仓库内测试 fixture。

03 完成后的源码/测试指纹：

| 文件 | `git hash-object` |
| --- | --- |
| `src\application\reminder-service.js` | `dcde218b4ea3441f75f9e743adf5ee202d0e78cd` |
| `tests\application-services.test.js` | `6b9b465f628e6572e31c172a53e71f3911bf220a` |
| `tests\infrastructure.test.js` | `e5ec84363bb0d753ad44579bbbb42d990077e6e9` |
| `tests\task-operations.test.js` | `84ad96f0b798aa97ee60e9be23bd3fa806ffa5e8` |

没有剩余 03 设计、源码或自动化验收阻塞。后续 Session 保留 01/02/03 的未提交实现，
先检查实际 HEAD、tracked diff 与完整非忽略未跟踪文件，不凭 committed diff 为空判断未实施。
本轮不提出新架构方向或编辑界面工作；如需后续审查或提交，由用户另行指定。

### 2026-11-03 — 03 双轴 code review

用户调用 `/code-review`，并通过确认工具选择“仅审查 03（推荐，使用本轮实施前工作树基线）”。
本轮审查只覆盖 03 的源码、测试和直接文档增量，不重复审查 01/02 或用户改动。
HEAD 仍为 `f694bc3f456a3b0c94cbf3e21e37e22c7ef9e578`；
已执行的三点 committed diff 与 commit list 均为空，不据此声称完成审查。

用户选择的是未提交工作树基线。原四份源码/测试 blob 未存于 Git object database，
因此在 Session artifacts 中逆转本轮 03 patch，恢复实施前快照；
`git hash-object` 精确匹配共享 spec 的四个起点指纹：
ReminderService `d241bcb0ce483629e89789c0906923997d557062`、
Application tests `5c5000423fcaec4eb888cd0be3a5d85b16d1b2eb`、
Infrastructure tests `02b463338afc02dce819c5cb9d19355f6ffda517`、
TaskOperations tests `e777c43bb8a90b86aec57b56b3adf448cc624ea3`。
架构参考与验证指南恢复指纹的前缀 `a246ff3`、`4c5e396`
也匹配本 Session 首次观察的 diff；spec 和 05 按本 Session patch/追加历史恢复，
06 是新增文件。没有覆盖仓库源码或回退工作树。

实际审查以 `git diff --no-index --no-ext-diff --ignore-cr-at-eol --text --exit-code`
比较两个 Session 快照目录，捕获九个文件的非空 03-only diff；
`--exit-code` 为 1 表示存在差异，snapshot `diff --check` 为 0。
完整证据保存在本 Session `files\review-03\review-03.diff`。

两个独立的前台 code-review sub-agent 同时执行两轴：

| 审查轴 | 结果 |
| --- | --- |
| Standards | documented-standard 硬违例 0；Fowler baseline 的 possible smell judgement call 0。 |
| Spec | 需求遗漏/不完整 0；未批准 scope creep 0；错误实现 0。 |

Standards 使用现行项目/领域/架构/验证约定与完整 smell baseline，
归档原则只作背景，不压过已批准的 named-only 规则。
Spec 使用共享 spec、05 的 Q1/Q2 和本 ticket；不把已批准的内部 unnamed 兼容收窄
解释为新产品行为，也不以历史或当前测试通过替代源码审查。
两轴分别汇总，不合并或跨轴排序。各 0 finding 是本次审查结论，不是无缺陷证明。

审查没有修改生产源码、测试或用户数据，也没有重新运行测试；
104 项 Node、32 项 Electron 仍为前述本轮实施的实际验证记录。
完成后核对四个 03 指纹及 01/02/main/preload/Renderer、`.gitignore` 和 `data\state.json`
保护指纹，均保持不变；HEAD 未移动，未创建 commit。

### 2026-11-03 — 用户授权一并提交 01/02/03

用户在所有架构方向及双轴审查完成后要求：
“当前 improve-codebase-architecture 的工作都完成了，一并全部提交了吧。”
本轮据此合并提交 01/02/03 的源码、测试、相关参考与本 feature 记录，
不再沿用实施阶段“不提交”的限制。没有增加新功能或重做审查。

提交前核对当前源码/测试指纹，均与已验证的 104 项 Node、32 项 Electron 版本一致。
原有 `.gitignore` 和 `data\state.json` 是无关用户改动，保持原样、不纳入架构提交；
不包含私有 Task Documents、设置或 Session 审查快照。只创建本地 commit，
不 push、不 amend、不修改配置、不绕过 hooks。提交结果由 Git commit 和会话最终结果确定。
