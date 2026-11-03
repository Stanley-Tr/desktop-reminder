# 架构方向 01 — Task 操作结果与发布协调重构

Type: task
Status: resolved
Spec: `..\spec.md`
Design: `01-task-operation-design.md`
Baseline: `f694bc3f456a3b0c94cbf3e21e37e22c7ef9e578`

本文件编号 02 是本目录的 issue 顺序。本 ticket 只实施架构方向 **01**，
不是推进架构候选 02；候选 02、03 均保留到后续 Session。

## 授权与确认设计

2026-11-03，用户确认设计 ticket 的 Q1–Q9，并在 Q10 明确选择
“确认设计，授权本 Session 实施”。完整理由、责任表、错误优先级和发布次序
见设计 ticket 的 Comments；共享约束仍以 `..\spec.md` 为准。

## 实施范围

1. `ReminderService.load/toggle/reload` 返回内部 `{ view, error }`，
   保留实际读回、恢复、code 优先级及失败文档信息。
2. 新增 `TaskOperations` 三方法 interface，集中错误字段选择、事件选择、
   返回纯视图及 Reload 菜单更新先于通知的协调。
3. main 保留权限侧校验、currentView 和依赖组合；隔离原生 Tray Reload 的
   `MenuItem` 参数，以已有默认 `'date'` 请求 Reload。
4. 保持生产 preload/Renderer、对外 channel/payload、错误清除与恢复行为；
   不调整 Domain、Repository named/unnamed 兼容、窗口、设置或编辑器实现。
5. 通过已确认 interface 与真实 Electron 接线验收，更新直接相关文档和交接进展。

## 验收

- 正常操作的实际视图与 Task Document 内容一致。
- 引用、循环、写入/部分写入、重读/恢复读取及部分文档失败不伪装成功。
- 工作日缓存与强制刷新、操作/工作日错误优先级不变。
- load、toggle、Reload 的有限字段与发布次序符合确认设计。
- 原生 Completed Reload 不将 MenuItem 当作分组。
- Renderer 在事件/invoke 两种到达次序及过时结果交错后保持正确视图和既有错误状态。
- 相关既有回归与新增验收通过；未执行的 Windows Shell 项目明确记录。

## Comments

### 2026-11-03 — 开始实施

已取得明确实施授权。开始确认既有 Electron 行为基线，随后进行批准的源码、
测试和文档改动。不读取或写入用户私有任务；原有 `.gitignore` 修改保留。

### 2026-11-03 — 源码与局部验收进展

已完成批准的三个生产文件改动：新增 `TaskOperations`，
将 `ReminderService` 的三种操作改为显式内部结果，main 接入共享 module 并隔离
原生 Reload 参数。生产 preload/Renderer、Domain、现有 Repository、窗口、Tray、
settings 和编辑器实现均未修改。

既有 Electron 基线首次因已运行的日常实例在启动阶段退出；用户正常 Exit 后，
四个选定基线场景通过。未擅自终止进程。
退出后工作树新增 `data\state.json` 的窗口状态变化；本 Session 保留该用户变化，
不回退、不将其纳入重构。测试均使用隔离数据目录。

Application/Repository/TaskOperations 局部验收已通过 37 项；
新增 Card/IPC/原生菜单和次序场景已通过 8 项。随后给次序测试增加测试专用
下一任务回复观察器，使用原样生产 preload 源码，避免结果尚未被 Renderer 消费
就进行否定断言；对应五个次序场景再次通过。

期间修正的是新测试假设，而非扩大产品修复范围：原生 MenuItem click 返回 void，
所以从实际 changed/视图观察验收，不断言其返回 view；Banner 覆盖首行时改操作
未遮挡的 Sub-task，不修改生产布局；耗尽工作日测试先 load 初始化缓存，
另用专门 cold-toggle 测试锁定既有冷启动失败/恢复语义。

首次 `npm test` 在新增耗尽工作日 fixture 的缓存初始化缺失处停止（69/70 Node 通过），
未执行 Electron；该测试已修正，局部 37 项通过。
目前准备执行最终完整回归，并补充 Reload 失败分支的菜单等待次序断言。

### 2026-11-03 — 完成与验证证据

批准的重构、测试和直接相关文档已完成。新增/调整文件：

- 生产：`src\application\reminder-service.js`、`src\main.js`，
  新增 `src\infrastructure\task-operations.js`。
- 测试：调整 `tests\application-services.test.js`、`tests\infrastructure.test.js`、
  `tests\e2e\desktop-reminder.spec.js`；新增 `tests\task-operations.test.js`、
  `tests\e2e\task-operation-ordering.spec.js`。
- 文档：`CONTEXT.md`、`docs\implementation-architecture.md`、
  `docs\validation-guide.md`、共享 spec 与本目录设计/实施 ticket。

验收证据：

| 检查 | 最终结果 |
| --- | --- |
| `npm test` | exit code 0；71 项 Node、25 项 Electron 通过，0 失败。 |
| 实际文档与操作结果 | 普通完成/恢复、week/month/workday:N、未知文本与 CRLF 保留；拒绝写入、部分写入、目标文档丢失、重读/恢复失败和部分文档失败均按实际结果返回。 |
| 错误与工作日 | 保留既有 code、Target、文档名和错误优先级；缓存、强制刷新、修复后的显式 Reload，以及 cold-toggle 失败/恢复均有断言。 |
| 有限发布与时序 | load 不发布；toggle 使用 code/reference；Reload 使用 code/documentNames，成功 changed；成功和失败均等待菜单刷新，再通知和返回。 |
| Electron 入口 | 真实 Card/preload/IPC/main 拒绝无效参数，操作错误经成功 toggle 保留、成功 Reload 清除；原生 Menu click 在 Completed 中不泄漏参数，Card 保留自己的 By type。 |
| 跨进程次序 | 事件先到、invoke 先到、视图/分组切换和过时结果交错通过；测试专用回复观察器保证已消费结果后再断言，不依赖固定 load 数量。 |
| 保护范围 | `git diff --exit-code` 确认生产 preload/Renderer、Domain、现有 Task Document Repository、Tray、窗口及 SettingsService 未改；补丁范围 `git diff --check` exit code 0。 |

环境：2026-11-03，Windows NT 10.0.22631.0，Node.js v24.19.0，
项目 Electron 43.2.0。所有文档写入/失败验收使用临时目录和受控输入，
没有读取或写入用户私有任务；测试临时目录由既有 teardown/fixture 清理。
未安装依赖、下载浏览器、添加测试框架、修改生产测试能力或创建 git commit。

未执行项：Windows Shell 的实际鼠标菜单点击、Tray 可见性、Win+D、Taskbar/Alt+Tab
及窗口拖动的手工检查未执行；本轮不修改这些 implementation，不声明已手工验证。
原生菜单语义已经通过生产 Menu callback 自动化验证。

没有剩余 01 设计阻塞。架构候选 02、03、编辑界面仍未开展。
原有 `.gitignore` 和用户正常 Exit 后的 `data\state.json` 变化保留，不属于本次重构。
本 ticket 已解决；后续 Session 应从共享 spec 的 02 状态接续，不再实施本项。

### 2026-11-03 — 双轴审查与后续接续

用户指定基线 `f694bc3f456a3b0c94cbf3e21e37e22c7ef9e578`，
选择审查本项工作树与新增文件，排除 `.gitignore` 和用户窗口状态变化。
Standards 与 Spec 两个独立审查轴均报告 0 finding；没有据此修改源码。
审查没有发现可报告问题，不等同于不存在缺陷的证明。

用户随后要求新 Session 接续架构方向 02。其设计入口已固定为
`03-task-view-state-design.md`，共享 spec 已同步；文件编号 03 仍只是 issue 顺序。
本项已完成，不重做 01；新方向的设计确认和实施授权需重新取得。
