# 架构方向 02 — 深化 Task 视图的短暂状态 module

Type: grilling
Status: resolved
Spec: `..\spec.md`
Predecessor: `02-task-operation-refactor.md` (resolved)
Baseline: `f694bc3f456a3b0c94cbf3e21e37e22c7ef9e578` + 已完成 01 的当前工作树

文件编号 03 是本目录的 issue 顺序；本 ticket 处理架构方向 **02**，
不是开展架构候选 03。交接时的 `needs-info` 表示目标设计待用户确认，不是总体方向未定。
交接起点只获准建立设计上下文。2026-11-03 本 Session 的后续用户指示已委托采用
最佳推荐并直接完成 02；确认设计与本方向实施授权见 Comments。

## 已确认方向与本 Session 范围

用户已接受推进顺序 01、02、03。01 已完成重构、自动化验收和双轴 code review，
下一 Session 只推进 02：从 Renderer 现有协作簇深化 Task 视图的短暂状态 module，
让调用方获得 leverage、维护与验证获得 locality。

不重新开展整体架构评审或生成更多候选/HTML，不重做 01，不顺带推进 03，
不开发编辑界面。未来编辑能力只作为 locality 检验，不建设泛用 state framework。
本 ticket 记录 02 的源码入口、未定设计和接续步骤；
共享范围、领域语言、01 兼容契约与工作树指纹只维护在 `..\spec.md`。

## 启动步骤与完成条件

1. 读取本 ticket、`..\spec.md`、`CONTEXT.md` 及 spec 指定的当前契约/设计选择，
   读取 01 实施 ticket 的完成记录。检查 HEAD、tracked diff 和未跟踪文件。
   完成条件：明确 01 已实现但交接时尚未提交，不误回退其新增 module/测试或用户改动。
2. 从下列入口核对 connected slice，区分当前选择、异步请求/结果、错误/Target、
   实际 render 与菜单/Task Note DOM 生命周期。
   完成条件：责任表和具体交错场景基于当前源码，而不是只列出全局变量。
3. 调用 `codebase-design` 和 `grilling`，按有前置依赖的决策轮次确认 scope、
   module/interface、时序、错误模式与测试面，并解释 deletion test。
   完成条件：用户确认共同理解；不是仅同意一个目录、class 或字段清单。
4. 将确认设计写入 Comments，取得本方向的明确实施授权，再按 tracker 创建单独实施 ticket。
   01 的授权不延续为 02 的授权；未经授权不修改生产源码。

## 当前源码与测试入口

行号对应本次观察到的工作树，只用于定位；新 Session 应核对实际源码。

| 文件 / 范围 | 需要核对的事实 |
| --- | --- |
| `src\renderer\renderer.js:16–45,169–200` | 默认选择、请求版本、事件订阅、初始化、load 拒旧与 render 生命周期。 |
| `src\renderer\renderer.js:89–139,215–273` | View/Completed 分组的请求与本地选择，Card Reload，菜单开关及 aria 状态。 |
| `src\renderer\renderer.js:275–330` | Target 投影、checkbox 禁用、请求版本与 toggle 的 view/分组输入。 |
| `src\renderer\renderer.js:363–460` | Task Note dialog、trigger、焦点恢复、Escape/Tab/backdrop 与每次 render 的关闭规则。 |
| `src\renderer\renderer.js:487–566` | Banner/Target、未知 code 文案、文档名称、关闭错误、过时 mutation 恢复及当前 settings。 |
| `src\preload.js:1–36` | 有限 invoke、四类事件订阅、取消订阅；不向 Renderer 暴露原始 IPC。 |
| `src\main.js:102–122,143–172` | 原生 View 的 owner、共享 Reload、settings/error 发布；不是 Renderer 状态的第二份业务实现。 |
| `src\infrastructure\task-operations.js` | 已完成 01 的结果选择与发布次序；不要再次放回 Renderer。 |
| `src\renderer\index.html`、`src\renderer\styles.css` | DOM、菜单、Banner、Task Note 呈现 adapter；只有必要接线才进入，不能顺带重设计界面。 |
| `tests\e2e\task-operation-ordering.spec.js` | 原样生产 preload/真实 Renderer、受控 Promise、事件/invoke 两种到达次序及视图/分组交错。 |
| `tests\e2e\desktop-reminder.spec.js:99–180,245–361` | Task Note/焦点、Completed 分组、Banner/Target、无效 IPC、原生 Reload 等已有可观察回归。 |
| `tests\task-operations.test.js` | 01 的实际文件结果、有限发布、菜单等待和错误优先级回归。 |

仅为确认某条视图规则而追踪纯 Domain；02 不重写 Task 分类、Completed 日期分组、
Task Tree、Task Note 文本模型或 Recurring Close。Task Documents 与文件策略不进入本轮 state 重构。

## 交接起点已核对的协调事实

- main 通过 `view:changed` 传播原生 View 选择，Renderer 更新自身选择并 load。
  Completed 分组由 Renderer 在运行内保存，默认 `'date'`；离开 Completed 后仍保留，
  控件只在 Completed 可见。不同进程持有各自用途的选择不自动构成需要删除的重复状态。
- load 与 toggle 都推进 `reminderRequestVersion`。过时 load 忽略，
  过时 toggle 则 load 当前 view/分组；后者可能已写入磁盘，不能未经确认改成只忽略。
- `operation:error` 更新 Banner/Target 并 load；成功 `reminders:changed`
  清除 Banner/Target 后 load。成功 toggle 不清除。
  settings 与外部编辑器错误也进入同一 Banner，不仅是 Task toggle 的错误。
- Card Reload 忽略 invoke 返回 view，依赖 changed/error 事件处理；
  settings changed 应用设置并 load。初始化、settings 操作也有加载路径，
  不能只按表面调用次数认定多余或统一删除。
- Banner 可见性/文案在 DOM，Target 引用在变量，高亮在 render 时投影。
  关闭按钮直接把 `clearOperationError` 当事件 listener：
  它收到的 Event 是真值，因此也清除内存 Target，但不立即移除现有 DOM class；
  下次 render 才按新引用投影。这是需核对并明确兼容选择的源码事实，
  不在交接中修复，也不先验宣称关闭按钮仅改变 Banner 或立即移除高亮。
- 每次 render 关闭 Task Note dialog，不恢复即将重建的 trigger 焦点；
  用户主动关闭则在 trigger 仍连接时恢复焦点。阅读框正文、滚动重置、焦点约束
  与 Task 引用/文件内容互不替代。
- 菜单的 visible/aria 状态和 Task Note dialog/trigger 是已有 DOM 协作，
  不因它们都是短暂状态就必然属于新的同一 module。

本次交接只核对源码和已有测试文本，未新增运行时行为验证。

## 交接起点的未定分支（本 Session 已解决）

- **scope 与 owner：**哪些状态共同变化，哪些是 DOM adapter 的局部状态？
  是否从 view/分组、请求失效和错误/Target 切入？菜单和 Task Note 是否只保留必要协作信号？
  不预设把所有全局变量塞进一个容器。
- **interface 与 seam：**纯状态转移、异步请求协调和 render 通知由谁拥有？
  调用方须知道哪些使用事实？是否存在真实生产/test adapter？新 module 删除后，
  哪些协调知识会重新散落，而非只有变量声明返回原文件？
- **时序与结果：**初始化、View/分组选择、load/toggle、changed/error、settings、
  主动关闭错误和实际 render 分别怎样转移状态？怎样区分过时 load 和过时 toggle？
  怎样在两种 IPC 到达次序下保持实际视图、当前分组和正确 Target？
- **错误与生命周期：**有限操作错误事件与 invoke rejection 怎样分工？
  Banner、Target、DOM 高亮的 owner 是否一致？Task Note 关闭/焦点如何保持？
  若 module 拥有订阅，初始化和释放如何避免重复 listener，而不引入假设的多窗口框架？
- **兼容与测试：**哪些只是 implementation 调整，哪些改变可观察语义？
  如需变更，先解释并单独授权；新 interface 如何覆盖同一行为，而不是要求测试读内部版本号？

这些分支需要在新 Session 用源码事实和 `grilling` 的 frontier 决策推进；
module 名称、文件、方法、state 字段和目标时序尚未确认。

## 范围与验证门槛

02 可以涉及 Renderer 的短暂状态/请求协调、必要 DOM 接线及直接相关测试和文档；
不改变 Task Document 所有权、业务规则或高权限能力。
01 的 `{ view, error }` 内部结果、TaskOperations 和有限对外契约是兼容基线；
不是让 Renderer 重新解释 Application 错误优先级或控制 Tray 发布。

实施获批后，先确认对应既有行为，再穿过新 interface 验证选择/分组保留、
过时 load 拒旧、过时 toggle 实际重读、两种到达次序、错误/Target 清除与 Task Note 生命周期。
保留真实 Electron 回归；必要测试替换要说明同等或更强的行为覆盖。
测试应使用临时文档、固定日期和受控未完成结果，结果已被 Renderer 消费后再断言；
不锁定内部调用树，不用任意 sleep，不以减少 load 数量或文件行数作为验收。

最后一次完成的 01 验证为 `npm test` exit code 0：71 项 Node、25 项 Electron 通过。
此数值是交接基线，不是新 Session 的通过证明；Windows Shell 手工项仍未执行。
日常实例会阻挡使用项目主进程的 Electron 单实例测试，需用户正常 Exit；
不能擅自终止共享进程。01 已通过双轴 review，各 0 finding，不代表可以跳过 02 的验证。

交接时将确认设计、实施授权、实际改动、验证结果和未解决问题写回；
保持架构候选 03 为未开展状态。

## 原始 New Session Prompt（历史记录，02 已完成）

```text
请接续 @.scratch\261103-02-architecture-deepening\issues\03-task-view-state-design.md，
并读取其中引用的 spec.md。

本 Session 只推进架构方向 02：深化 Task 视图的短暂状态 module。
issue 文件编号 03 不代表开展架构候选 03。01 已完成，03 未开展。

先检查 HEAD、工作树及未跟踪文件，保留已完成但交接时尚未提交的 01 改动和无关用户改动。
调用 codebase-design 和 grilling，先核对当前 Renderer/preload 与相关测试，
确认责任、interface、状态/事件/结果时序及测试面；我确认设计并明确授权后，
再实施保留行为的重构。01 的实施授权不延续到 02。

不重新开展整体架构评审，不重做 01，不顺带推进 03，不开发编辑界面。
保留 01 的 TaskOperations 契约、显式 Reload、过时 load 拒旧和过时 toggle 重读，
并核对 Banner/Target、关闭错误及 Task Note 生命周期的实际兼容语义。
不要预设抽走所有全局变量或固定 state class；通过 interface 说明 depth 和测试收益。

将确认设计、实施授权、进展和验证记录到交接文档。
```

## Comments

### 2026-11-03 — 新 Session 交接起点

用户要求固定必要上下文并提供启动 prompt，以在新 Session 接续 02。
本次只读取相关源码/测试、记录工作树基线并更新交接文档；
未讨论或确认目标 state interface，未授权实施，未修改生产源码，未重新运行应用回归。
01 已完成；03 与编辑界面未开展。源码指纹和未提交状态见共享 spec 的验证章节。

### 2026-11-03 — 本 Session 核对与授权更新

本 Session 已调用 `codebase-design` 与 `grilling`，读取本 ticket、共享 spec、
01 实施记录、领域语言、当前架构/产品参考及设计取舍。HEAD 仍为
`f694bc3f456a3b0c94cbf3e21e37e22c7ef9e578`。已检查 tracked diff 和完整未跟踪文件；
spec 的六个源码/测试 blob 指纹全部一致。01 的实现仍在未提交工作树，
`.gitignore` 与 `data\state.json` 是需保留的用户变化；没有回退、提交或清理这些文件。

已直接核对整个 Renderer/preload connected slice、main 的 View/settings/错误发布、
`TaskOperations` 和相关 Electron 测试。未重新开展整体架构评审。
现有五项受控时序测试已运行：`npx playwright test task-operation-ordering.spec.js --reporter=line`，
exit code 0，5 项通过。其证明事件/invoke 两种到达次序与过时 load/toggle 的既有规则；
没有现成断言证明 dismiss 后延迟移除高亮、等待/拒旧期间 Task Note 保持、
settings 错误共享 Banner 或离开后分组保留，需补足这些直接相关的兼容测试。

用户随后明确指示：

> 在 grill 的过程中，主动使用最佳推荐就好。我又不懂这个架构的东西，我唯有相信你，所以，你直接处理完就好啦

本 Session 据此采用下述推荐设计，并将“直接处理完”作为 **02 的明确实施授权**。
这是本次新授权，不继承 01 的授权。用户委托本 Session 作出后续设计决定，
因此不再要求逐轮回答架构问题；不将委托解释为其他方向或行为修复的授权。

### 2026-11-03 — 已采用的设计决策树

1. **Scope / owner。** 深化选择、异步请求失效和错误恢复这个共同变化的协作簇。
   新 module 不拥有 DOM、Task 内容副本、菜单开关、Task Note dialog/trigger/focus、
   settings 外观或文件策略。main 仍拥有原生 View，Renderer 只接受 `view:changed`
   后更新本地选择；Completed 分组留在 Renderer 的一次运行内。
2. **Seam / interface。** 采用闭包 factory `createTaskViewState`，不是固定 state class，
   不采用泛用 reducer/event bus 或要求 caller 执行 effect 的框架。
   factory 注入现有 `reminders` interface 与三个同步呈现回调：
   `onSelectionChanged(selection)`、`onOperationErrorChanged(errorOrNull)`、
   `onRender(reminderView, context)`。生产 adapter 使用有限 preload 与实际 DOM；
   测试 adapter 使用受控 Promise 和呈现记录。module 不导入 Electron、DOM 或 Domain。
3. **操作 interface。** 仅提供现有意图的八个入口：
   `load()`、`toggle(reference)`、`reload()`、`changeView(view)`、
   `changeCompletedGrouping(grouping)`、`showOperationError(payload)`、
   `remindersChanged()`、`dismissOperationError()`。
   caller 不传请求版本、当前 view/分组给 load/toggle，也不判断过时结果。
   `changeView` 只消费已经确认的 host 选择，不代替 preload 的 `changeView` 命令。
   factory 同步呈现默认 Active/By date；选择入口先同步呈现选择，再发 load。
4. **结果与时序。** load/toggle 发起时推进同一内部请求版本并捕获当前选择。
   只有最新 load/toggle 返回值可触发 `onRender`；旧 load 不产生呈现，
   旧 toggle 必须重新 load 当前 view/分组。Promise 完成表示本次结果已处理；
   旧 toggle 的 Promise 还等待它发起的恢复 load，但不保证其他并发请求已完成。
   Reload 不推进版本、不使用 invoke 返回视图、不主动清错；仅等有限 host 请求，
   changed/error 事件保持独立。错误事件先呈现 Banner/更新 Target，再 load；
   reminders changed 先清 Banner/Target，再 load。成功 toggle 不清错误。
5. **错误与呈现。** module 保留 Renderer 现有 code fallback、文档名过滤和引用形状验证，
   不增强权限侧验证、不重新解释 Application 错误优先级。错误呈现回调收到
   `{ code, documentNames }` 或 `null`；中文 catalog 和字符串拼接仍属于 DOM adapter。
   render context 是 `{ view, completedGrouping, errorReference }` 的当前快照，
   不暴露可写状态、请求版本或 live getter。Target 的三字段精确匹配仍为呈现投影。
   settings/编辑器等非 Task 错误同样替换共享 Banner/Target，不过滤成仅 Task 错误。
   invoke rejection 向 caller 传播，不伪造视图、不清错误、不重试；
   既有命令/初始化日志和权限侧拒绝契约保持。
6. **关闭错误与 Task Note。** 将原 click Event 的真值效果明确为
   `dismissOperationError()`：立刻隐藏 Banner/清文案/清内存 Target，
   不请求 load、不重建内容、不立即移除旧 DOM 高亮。下一次被接受的实际 render
   才移除高亮。Task Note 在请求发起或拒旧时不关闭；每次实际 render 前由 DOM
   adapter 关闭且不恢复 trigger 焦点，再重建内容。用户主动关闭仍按连接状态恢复焦点，
   Escape/Tab/backdrop、正文和滚动规则保持。不借本次重构改变这些兼容语义。
7. **生命周期与接线。** 四类 preload 事件继续在 Renderer 注册一次，
   settings changed 继续先 applySettings 再 load；初始化和 Reload settings 的
   invoke 路径继续 applySettings 再 load。不去重事件/invoke 的现有加载，
   不新增自动订阅、dispose、多窗口框架或 preload 能力。
   使用原生 ESM 将 Renderer 接入 `task-view-state.mjs`，Node 测试直接 import 同一个
   module；不加构建工具、依赖或生产测试入口。catalog 仍先于 Renderer 加载。
8. **测试面。** 先在真实 Renderer/preload 的受控 Electron suite 固定上述缺口，
   再通过新 interface 断言选择、请求输入、呈现结果和恢复读取，不读取内部版本号。
   继续保留原五项跨进程时序与实际 main/文档回归，不为新 module 删除真实 IPC 验收。
   新测试不使用固定 sleep；无独立旧 state 单元测试需要机械删除。

**Depth / deletion test。** 八个具体意图不是八个字段 setter：它们共同隐藏选择捕获、
load/toggle 不同失效策略、Reload 的事件权威、错误替换/清除和同步呈现次序。
删掉 module 后，这些知识会重新散落于四个事件 listener、分组选择、checkbox、
Reload 和初始化路径，而不是只返回几条变量声明。DOM caller 和测试跨同一个 seam；
测试能用少量受控结果覆盖交错，无须搭建 Electron 才判断请求恢复。
菜单、Task Note 和 settings 的 DOM 知识留在原处，是有意保留的 locality。

设计分支已按用户委托采用推荐方案，未静默扩大产品范围。单独实施 ticket：
`04-task-view-state-refactor.md`。本 ticket 解决的是设计；实施和最终证据写入该 ticket。

### 2026-11-03 — 设计落实与本轮交接

确认设计已实现；`04-task-view-state-refactor.md` 已完成并记录实际验证。
新 state interface 的 21 项验收、默认 Node runner 的 92 项验收和全部 32 项 Electron
回归通过。关闭错误的延迟高亮、Task Note 的等待/拒旧/实际 render 和两条 settings 路径
均有直接断言，未将期望行为当成源码事实。

本轮没有剩余 02 设计或实施阻塞。01 的未提交实现和无关用户改动保留，
架构候选 03 与编辑界面未开展。上面的启动 prompt 仅为历史记录，不用于重新实施 02；
后续若推进 03，需要单独核对、确认设计及取得对应授权。
