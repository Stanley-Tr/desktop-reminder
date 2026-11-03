# 架构方向 02 — Task 视图短暂状态重构

Type: task
Status: resolved
Spec: `..\spec.md`
Design: `03-task-view-state-design.md`
Baseline: `f694bc3f456a3b0c94cbf3e21e37e22c7ef9e578` + 已完成但尚未提交的 01

本文件编号 04 是 issue 顺序。本 ticket 只实施架构方向 **02**；
01 已完成且受保护，架构候选 03 和编辑界面不进入本轮。

## 授权与确认设计

用户在本 Session 核对期间委托采用最佳推荐并“直接处理完”，授权本 Session
完成 02。责任、interface、状态/事件/结果次序、兼容选择、测试面与授权原话
见 `03-task-view-state-design.md` 的 Comments；共享约束见 spec。
本轮授权不来自 01，不包括改变可观察行为。

## 实施范围与验收

- 新增闭包 factory，集中选择、请求失效和共享操作错误恢复；不暴露请求版本或可写状态。
- Renderer 使用相同 preload 与 DOM 呈现接线；不改变 TaskOperations/main/Domain。
- 保留显式 Reload、旧 load 拒旧、旧 toggle 实际重读与两种 IPC 到达次序。
- 保留 dismiss 的延迟高亮语义和 Task Note 的实际 render/主动关闭生命周期。
- 保留 settings 事件与 invoke 路径、非 Task 错误和运行内 Completed 分组。
- 通过新 interface 验证可观察输入/呈现；保留真实 Renderer/preload 与实际 main 回归。
- 更新直接相关文档，记录命令、结果、保护范围与未执行项。

## Comments

### 2026-11-03 — 开始实施

已完成源码和当前工作树核对；六个交接指纹一致，01 和用户改动未回退。
当前先扩充 Renderer/preload 的兼容断言并在未重构的 Renderer 上运行，
再实施已采用的 module/interface。没有访问用户私有 Task Documents。

### 2026-11-03 — 兼容基线与 module 接线

先给原样 Renderer 增加五项真实 Electron 兼容场景：
dismiss 延迟高亮、非 Task/未知错误、settings changed、Task Note 等待/拒旧/实际 render、
Completed 分组离开保留。原五项时序与这五项新增场景共 10 项，在重构前全部通过。

随后实现 `src\renderer\task-view-state.mjs` 和 Renderer 的八个意图入口接线，
`index.html` 仅将 Renderer script 改为原生 ESM；未改 preload/main/TaskOperations/Domain、
菜单或 Task Note implementation、styles、settings 与文件策略。
旧 toggle 的新 interface Promise 等待其恢复 load；这是 module 自身的完成契约，
不改变 DOM 的事件处理、请求输入或旧结果拒旧规则。

局部验收：`node --test tests\task-view-state.test.mjs` exit code 0，21 项通过；
重构后的同一 10 项真实 Renderer/preload 场景再次全部通过。
Node 验收覆盖同选择拒旧、load/toggle 互相失效、两个 toggle、事件/invoke 顺序、
Reload 不失效、不使用 invoke 视图、dismiss 不 load/render、不失效、
共享错误与原引用形状、快照隔离、invoke/恢复 rejection 传播。
没有内部版本号或 live state 测试入口。

继续补充 Reload settings 两种到达次序与当前 view 的空状态文案回归，
明确保留事件和 invoke 两条应用设置并 load 的路径，而不是将其去重。
最终相关回归与保护范围检查尚在执行，暂不声明本项完成。

### 2026-11-03 — 完成与验证证据

02 已按用户委托的推荐设计和本轮新授权完成。实际改动：

- 生产：新增 `src\renderer\task-view-state.mjs`，
  修改 `src\renderer\renderer.js` 与 `src\renderer\index.html` 的必要接线。
- 测试：新增 `tests\task-view-state.test.mjs`；
  在 01 的既有 `tests\e2e\task-operation-ordering.spec.js` 上增加七项兼容场景，
  保留原五项时序及生产 preload 源码的下一任务回复观察器。
- 文档：更新 `docs\implementation-architecture.md`、`docs\validation-guide.md`、
  共享 spec、本设计 ticket 和本实施 ticket；未重写 01 的设计/实施记录。

最终 owner：

| owner | 责任与不变项 |
| --- | --- |
| main / TaskOperations / Application | 原生 View、权限校验、实际文件结果、有限发布和业务错误优先级；01 的契约和 implementation 未改。 |
| preload | 原有有限 invoke、四类事件与取消订阅；未新增 capability 或 channel。 |
| Task view state module | 运行内选择、请求捕获/拒旧、过时 toggle 重读、共享 Error Target 与清除/恢复次序；没有 Task 内容副本或 DOM 引用。 |
| Renderer DOM adapter | 选择控件、中文 Banner、Target 精确投影、菜单 visible/aria、Task Note/focus/scroll、settings 外观与空状态；不再解释请求版本。 |

| 命令 / 检查 | 实际结果 |
| --- | --- |
| 原 Renderer：`npx playwright test task-operation-ordering.spec.js --reporter=line` | 原 5 项先通过；新增五项兼容基线后，10 项通过，exit code 0。 |
| `node --test tests\task-view-state.test.mjs` | 21 项通过，exit code 0。 |
| 重构后：`npx playwright test task-operation-ordering.spec.js --reporter=line` | 同一 10 项通过，exit code 0。 |
| `node --test tests\task-view-state.test.mjs tests\task-operations.test.js` | 46 项通过，exit code 0；02 interface 和 01 契约均通过。 |
| `npx playwright test --reporter=line` | 全部 32 项通过，exit code 0；包括新增 settings event/invoke 两种次序、真实 main/文档、原生 Reload 和 Task Note 主动关闭/焦点/滚动。 |
| `node --test` | 92 项通过，exit code 0；确认项目默认 Node runner 自动发现新的 `.test.mjs`。 |
| `git diff --check` | exit code 0。 |
| 保护文件 `git diff --exit-code` | Domain、现有 Task Document Repository、window/tray、SettingsService、styles 未改，exit code 0。 |

项目默认 test script 的两个 runner 分别通过；没有另行执行 `npm test`，
没有将分开执行记录成该命令。当前环境为 Windows，Node.js v24.19.0、Electron 43.2.0。
fixture 使用临时隔离目录、固定输入和受控 Promise，既有 teardown 负责清理；
没有访问日常私有 Task Documents、安装依赖、下载浏览器、添加构建工具或测试框架。
没有生产测试入口、watcher、编辑界面或持久化短暂状态。

保护核对：HEAD 仍为本 ticket 的 baseline，未创建 commit。
`ReminderService`、`TaskOperations`、main、preload 的 blob 与共享 spec 的 01 指纹一致。
`CONTEXT.md`、01 的 Application/Infrastructure/实际 main Electron 测试也未被本轮修改。
`.gitignore` 仍为 `8d4bc930012f40f3924aad0e0458d8efe86eedf9`；
`data\state.json` 在最终相关回归前后均为 `87ffe847590c42a4282ff66d5973d4b9ba2e8faf`，
用户改动未回退。01 的 module/测试和 feature 目录仍是未跟踪文件；
下一 Session 必须检查实际工作树，不能只看 HEAD。

02 完成后的源码指纹：

| 文件 | `git hash-object` |
| --- | --- |
| `src\renderer\renderer.js` | `590859da487ed3aa25795f9168ef40394e4981d6` |
| `src\renderer\index.html` | `4f3b14569b7d32a39d191e89d9aa96fdab20757c` |
| `src\renderer\task-view-state.mjs` | `78c73128d9dc4cfcddb9cb16270aebcd7f6c6bb1` |
| `tests\task-view-state.test.mjs` | `f4fe590731d89b111fd370121c77359529dcee2d` |
| `tests\e2e\task-operation-ordering.spec.js` | `f479edc6476114eaf20545f5fc84074e1d338ae8` |

未执行项：Windows Shell 实际鼠标原生菜单、Tray 可见性、Win+D、Taskbar/Alt+Tab、
窗口拖动的手工验证未执行。这些 implementation 未改；真实 Menu callback 的自动化结果
不等同于 Shell 手工结果。未另做双轴 code review，不借 01 的审查结论声称 02 已审查。

没有剩余 02 设计、源码或自动化验收阻塞。本 ticket 已解决；
01 不重做，架构候选 03 与编辑界面保持未开展，也不从本轮委托继承实施授权。

### 2026-11-03 — 双轴 code review

用户调用 `/code-review`。本轮未提供新基线，澄清工具提示用户当前不可回应；
因此采用已记录的 `f694bc3f456a3b0c94cbf3e21e37e22c7ef9e578` 与当前工作树，
仅审查 02 的变更及新增文件。HEAD 未移动，三点 committed diff 与 commit list 为空，
不将空 diff 当作已审查，也不重复审查未提交的 01 或用户 `.gitignore`/窗口状态变化。

两个独立的前台 sub-agent 分别完成 Standards 与 Spec 轴，各报告 **0 finding**。
审查范围包括 state module、Renderer/index 接线、interface 测试、02 新增的受控 Electron
场景和直接相关文档。01 的原次序测试快照经重建，其 blob 精确匹配交接记录
`7c29d1434431cb8d4fd202aa712e9df814e7730a`，据此隔离 02 的新增 diff。
没有据此修改生产源码；没有把 01 的审查结果当作本轮结果。
0 finding 是审查结论，不是不存在缺陷的证明。

### 2026-11-03 — 后续 Session 接续 03

用户要求固定下一 Session 优化 03 的必要上下文，并确认推荐交接结构。
设计入口已建立为 `05-task-document-contract-design.md`，共享 spec 已同步；
05 是 issue 文件顺序，目标为架构方向 03。本次只核对 Task Document 相关源码/测试并
写交接文档，未修改生产源码、重跑应用回归或确认 03 的目标 interface/实施授权。
02 保持已完成状态，当前未提交实现与用户改动保留，不重做本项。
