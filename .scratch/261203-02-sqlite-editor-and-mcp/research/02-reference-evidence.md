# TickTick、Todoist 与 Raycast 编辑工作流及视觉参考取证报告

> **取证基准声明**
> - **核验日期**：2026-12-03（所有一手网页、图片与视频资源均于当日通过官方站点抓取并校验 HTTP 200 可访问性，视觉结论均经逐帧/逐图目视核对）。
> - **参考角色边界（遵循 `AGENTS.md` 与 `PRODUCT.md`）**：
>   - **TickTick（滴答清单）**与 **Todoist** 仅作为**功能与任务工作流参考**（组织层级、快速录入与编辑、开始/计划日期与循环周期、子任务管理、键盘/鼠标高效路径）。
>   - **Raycast** 仅作为**外观与桌面壳层首要参考**（排版、留白、视觉层次、列表/详情/表单控件状态、操作面板收敛与焦点快捷键规律）。
>   - 引用上述产品**不等于批准**超出本产品范围的特性（如云同步、多人协作、超过单层 `Task Tree` 的多级子任务、优先级/标签/评论体系、富文本块编辑器或日历/看板视图）。
> - **未核实处理原则**：凡官方一手资料未公开或仅提供移动端/macOS 截图而缺失 Windows 桌面端直接证据的细节，均在对应条目及文末台账中明确标注为**未核实（Unverified）**，绝不推导编造。

---

## 一、TickTick（滴答清单）功能与编辑工作流取证

### 1.1 清单（List）与分组（Section）组织层级及桌面导航形态

1. **五级组织模型与职责切分**
   - **功能声明**：TickTick 官方定义 `Folder（文件夹） → List（清单） → Section（分组） → Task（任务） → Subtask（子任务）` 五级结构。其中 `Folder` 用于归拢相似清单；`List` 是承载同类目标任务的常规容器；`Section` 是单个清单内部的小分类（如项目阶段或会议类别）。此外提供跨清单聚合的 `Smart List（智能清单）`，内建 `Today`、`Tomorrow`、`Next 7 Days`、`Inbox`（临时中转站，不可隐藏或删除）与 `Assigned to Me`，智能清单支持 `Show`、`Hide`、`Show if not empty` 三态显隐配置；桌面端悬停左侧 `Lists` 标题右侧点击 `+` 即可创建常规清单（可设名称、颜色、前缀 Emoji 图标与所属文件夹）。
   - **来源与日期**：
     - [How to Manage Numerous Tasks - TickTick Help Center](https://help.ticktick.com/articles/7055782309420597248)（文档创建 `2023-04-23`，最近更新 `2026-10-10`；适用平台：All platforms / Windows & macOS Desktop & Web & Mobile）
     - [Manage Tasks with Lists - TickTick Help Center](https://help.ticktick.com/articles/7055782283059396608)（文档创建 `2023-04-23`，最近更新 `2026-11-29`；适用平台：Desktop 分页明确标注桌面端操作路径）

2. **分组（Section）创建约束与分组排序正交机制**
   - **功能声明**：**仅用户自建的 `Regular List` 支持自定义 `Section` 管理**，`Smart List`（如 Today、Next 7 Days）不支持创建自定义 Section。在桌面端打开任意常规清单后，点击列表区右上角 `...` 菜单选择 `+ Add Section` 即可在当前清单内新增分组；同时点击列表右上角排序图标可配置 `Group by`（自定义分组 / 按清单 / 按时间 / 按优先级 / 按标签 / 按创建时间）与组内 `Sort by`（按日期 / 优先级 / 创建时间 / 修改时间），排序仅在各分组内部生效而不破坏分组归属。
   - **来源与日期**：[Manage Tasks with Group & Sort - TickTick Help Center](https://help.ticktick.com/articles/7056594711640801280)（文档创建 `2023-04-25`，最近更新 `2026-11-05`；适用平台：Desktop 分页明确区分桌面端与移动端）
   - **桌面视觉与布局证据**：
     - 官方桌面端截图（[TickTick Desktop 添加 Section 界面截图](https://pull.ticktick.app/hc/all/10c337903bda2d43d2aa45d4f68bf6fa.png)，出自上文 Desktop 分页，2026-11-05；另参看 [TickTick Desktop 斜杠菜单全局四栏截图](https://pull.ticktick.app/hc/all/905c7a9b40a239a9abe40c98b2c45c2c.png)，2026-10-21）展示其桌面主窗口采用**常驻多栏主从架构**：
       1. **最左侧窄图标轨（Module Rail）**：蓝色或浅灰底纵向放置头像与核心模块图标（任务、日历、四象限、专注、习惯、搜索），底部放置同步与帮助 `?` 入口；
       2. **左侧清单导航栏（Sidebar）**：上半区固定智能清单（`All`、`Today`、`Tomorrow`、`Next 7 Days`、`Inbox`），水平细分隔线下方为 `Lists` 树（文件夹可展开/折叠子清单，每行左侧为 Emoji/图标，右侧为彩色圆点与未完成计数），底部固定 `Completed` 与 `Trash`；
       3. **中栏任务列表区（Task List Pane）**：顶部为折叠侧栏按钮 + 清单标题 + 右侧排序 `⇅` 与 `...` 菜单；其下紧跟全宽圆角背景的 `+ Add task` 快速输入框；下方按分组（如折叠箭头 `⌄` + 粗体分组名 + 浅灰任务计数）纵向排列单行任务（复选框 + 标题 + 右侧所属清单/备注小图标/日期文本）；
       4. **右栏常驻任务详情面板（Task Detail Pane）**：无需弹窗遮挡列表，选中中栏任意任务即在右侧面板实时载入该任务的完整编辑态；未选中任务时显示留白底纹。

---

### 1.2 任务快速创建与行内录入工作流

- **功能声明**：
  1. **列表顶部快速添加条（Task Addition Bar）**：在列表页顶部的添加框输入标题按 `Enter` 立即创建任务；录入标题时按 **`Shift + Enter` 可直接在添加框内展开 `Description` 描述输入区**，一次性录完标题与备注后按 `Command + Enter`（macOS）/ 桌面提交快捷键完成创建；输入框右侧下拉与底部工具栏支持预设日期、优先级、移动目标清单与模板，且支持切换精简/展开两种输入框样式。
  2. **自然语言日期识别（Smart Date Parsing）**：标题中输入日期时间词（如 `tomorrow`）会自动高亮并解析为任务日期；若不希望被提取为日期，直接按 `Delete` 键或点击已识别词即可取消解析并保留为普通标题文本（亦可在 `Settings → General → Smart Recognition → Smart Date Parsing` 中全局关闭）。
  3. **桌面全局唤起快捷键**：Windows 与 macOS 桌面端默认提供全局快捷键 **`Shift + Alt + A`**，在不切换当前工作窗口的情况下直接呼出快速添加浮条。
- **来源与日期**：
  - [Add Tasks - TickTick Help Center](https://help.ticktick.com/articles/7055782422935240704)（文档创建 `2023-04-23`，最近更新 `2026-11-28`；适用平台：Desktop / Windows / macOS）
  - [Updates in 2024 - TickTick Help Center](https://help.ticktick.com/external/articles/7301088783166865408)（2024 年度功能更新汇总；适用平台：Desktop）
- **桌面视觉与布局证据**：
  - [TickTick Desktop 紧凑型顶部添加框截图](https://pull.ticktick.app/hc/all/95a948d4e40c5abcb96e6227645e8840.png)（出自《Add Tasks》Desktop 分页，2026-11-28）：展示单行蓝色聚焦描边输入框，左侧输入任务标题 `Team meeting`，右侧内嵌日历图标与展开箭头 `⌄`。
  - [TickTick Desktop 展开态含 Description 添加框截图](https://pull.ticktick.app/hc/all/e2e24d4c5bfe0d8ca00871a97e5e1e78.png)（同上，2026-11-28）：展示按 `Shift + Enter` 后框体向下展开为两层——首行为 `What would you like to do?` 标题行，次行为浅色占位符 `Description` 输入区，第三行为左对齐属性图标组（日历、旗帜、移动清单、标签、`...`）与右下角蓝色 `Add` 按钮（框外右下角微字提示快捷键 `Command+↵ Add task`）。
- **未核实项说明**：《Add Tasks》Desktop 分页原文与配图右下角微字均写作 `Command + Enter` / `Command+↵`（截取自 macOS 桌面端），根据《Desktop Interaction Tips》声明的 `Ctrl (Windows) = Command (Mac)` 映射惯例推测 Windows 端对应 `Ctrl + Enter`，但官方未单独提供 Windows 端该提示字的实机截图，Windows 端精确键位提示文案记为**未核实**。

---

### 1.3 右侧详情面板编辑流（标题、备注、日期/时间段、自定义循环、子项管理）

1. **右侧详情面板整体分区结构**
   - **视觉与功能证据**：综合官方桌面端详情系列截图（[日期面板截图](https://pull.ticktick.app/hc/all/5fa249d38ea5aa5e49ad13f8052ee5f5.png)、[检查项切换截图](https://pull.ticktick.app/hc/all/df9573c2df3e75effb5e1d2bf6a421c7.png)、[子任务菜单截图](https://pull.ticktick.app/hc/all/910772a426cdc3ef7dfefa4821818a95.png)、[底部格式栏截图](https://pull.ticktick.app/hc/all/811bb2cad1af9fe1660dbdffac3d090c.png)），右侧详情区固定采用**三段式纵向结构**：
     - **顶部状态与日期栏**：左起为完成复选框（或检查项模式图标）、浅色竖线分隔符 `|`、带日历图标的 `Due Date` 按钮（已设日期时高亮显示蓝色如 `Today, Dec 24`），最右侧对齐优先级旗帜按钮，底带全宽浅色水平分隔线；
     - **中部主编辑画布**：首行为粗体大字号任务标题（行内直接点击编辑）与右上角「描述 / 检查项模式」切换图标；标题下方为多行正文描述编辑区、检查项列表或标签胶囊；
     - **底部归属与操作栏**：左下角固定显示当前所属清单图标与名称（点击可搜索并移动到其他清单），右下角并列排版工具栏开关 `A`、评论图标与 `...` 更多操作菜单（内含 `Add Subtask`、`Pin`、`Won't Do`、`Tags`、`Upload Attachment`、`Task Activities`、`Duplicate`、`Copy Link`、`Delete` 等）。
   - **来源与日期**：[Task Details - TickTick Help Center](https://help.ticktick.com/articles/7055782408586526720)（文档创建 `2023-04-23`，最近更新 `2026-11-27`；适用平台：Desktop 分页）

2. **备注正文（Body / Description）编辑与纯文本粘贴保护**
   - **功能声明**：正文区同时支持可视化格式栏（点击右下角 `A` 浮出圆角底部工具栏：`H`、`B`、高亮笔、复选框、无序/有序列表）、Markdown 键入即时转换（需在符号后加空格触发，如 `# `、`## `、`- `、`1. `、`- [ ] `、`> `、`**text** `、`==text== `）以及输入 `/` 呼出斜杠命令菜单（支持 `↑ / ↓` 与 `Enter` 免鼠插入各级标题、列表、检查项、附件或子任务）。**纯文本粘贴保护机制**：从记事本等纯文本工具粘贴内容时保留原文本与换行，识别 `# `、`- `、`**text**` 与 URL，但**刻意保留单个星号 `*text*` 原样不转为斜体**，防止将普通正文中的 `*` 误伤篡改。
   - **来源与日期**：
     - [Editing and Formatting - TickTick Help Center](https://help.ticktick.com/articles/7507338582718152704)（文档创建 `2026-09-20`，最近更新 `2026-10-10`；适用平台：Desktop 分页）
     - [Desktop Interaction Tips - TickTick Help Center](https://help.ticktick.com/articles/7351523697951244288)（文档创建 `2025-07-17`，最近更新 `2026-10-21`；适用平台：Windows & macOS Desktop）
   - **桌面视觉证据**：
     - [TickTick Desktop 底部悬浮排版工具栏截图](https://pull.ticktick.app/hc/all/811bb2cad1af9fe1660dbdffac3d090c.png)（出自《Editing and Formatting》Desktop 分页，2026-10-10）
     - [TickTick Desktop 斜杠 `/` 命令菜单截图](https://pull.ticktick.app/hc/all/905c7a9b40a239a9abe40c98b2c45c2c.png)（出自《Desktop Interaction Tips》，2026-10-21）

3. **日期、起止时间段（Duration）与自定义循环（Custom Repeat）设置**
   - **日期与开始日期表达方式**：TickTick 任务默认使用单一 `Due Date`；当任务存在明确**开始日期/时间与结束日期/时间**时，不在主表单长期铺开两个日期框，而是在点击详情顶部 `Due Date` 弹出的日历浮层顶部提供 **`Date | Duration` 二选一分段切换器**。切换到 `Duration` 后显示 `Start`（开始日期 + 时间）与 `End`（结束日期 + 时间）两行双列输入框及 `All Day` 跨天开关（此外亦可在任务列表右键菜单 `Date` 中一键点选今天/明天/下周/自定义日期）。
   - **循环周期（Repeat & Custom Repeat）分类**：在日期弹窗底部点击 `Repeat`，预设提供 `Daily`、`Weekly`、`Monthly`、`Yearly`、`Every Weekday` 及 `Custom`。`Custom Repeat（自定义循环）` 核心划分为三大计算基准：
     1. **`By Due Dates`（按计划到期日循环）**：严格按设定的固定日程推算下一周期（即使本次延迟完成，下次仍锚定原计划节奏）；
     2. **`By Completion Date`（按实际完成日循环）**：下一次周期从上一次实际勾选完成的日期起向后顺延固定步长（例如每 3 天运动一次，周二推迟到周六才完成，则下一期自动变为下周二）；
     3. **`By Specific Dates`（按特定自定义日期循环）**：自由勾选单日或多日组合循环。
     - **循环终止条件**：默认无限循环，支持配置 `Repeat Ends On`（指定结束日期）或 `Repeat Ends After xx times`（指定重复次数）；清除循环只需在日期设置页点击 `Repeat` 右侧 `✖` 按钮。
   - **来源与日期**：
     - [Task Details - TickTick Help Center](https://help.ticktick.com/articles/7055782408586526720)（最近更新 `2026-11-27`；适用平台：Desktop 分页）
     - [Set Up Recurring Tasks - TickTick Help Center](https://help.ticktick.com/articles/7055782206349770752)（文档创建 `2023-04-23`，最近更新 `2026-10-14`；适用平台：All platforms）
   - **视觉证据与平台区分**：
     - **Desktop 已核实截图**：[TickTick Desktop Date 日历弹出框截图](https://pull.ticktick.app/hc/all/5fa249d38ea5aa5e49ad13f8052ee5f5.png) 与 [TickTick Desktop Duration 起止日期弹出框截图](https://pull.ticktick.app/hc/all/e302c05a8efaeba95d596ec949a86465.png)（均出自《Task Details》Desktop 分页，2026-11-27），清晰展示右上浮层顶部的 `Date | Duration` 分段切换、4 个快捷日期图标、月历网格、底部折叠行 `Time / Reminder / Repeat` 以及底栏左右并置的 `Clear` 与蓝色 `OK` 按钮。
     - **Mobile 辅助截图与 Desktop 未核实说明**：《Set Up Recurring Tasks》一文中的 8 张官方配图经逐一下载核验均为移动端（iOS）截图（如 [Custom Repeat 三类基准选择移动端截图](https://pull.ticktick.app/hc/all/1560829bd74cf296e6eb4c170e7a9cfc.png) 与 [Repeat Ends 按日期/按次数结束移动端截图](https://pull.ticktick.app/hc/all/94d35e241fd1bacdaf5e0dc4cbc93b86.png)，2026-10-14）。因此，自定义循环的三类语义与结束条件有官方全平台正文依据，但 **Windows / Desktop 客户端点击 `Repeat → Custom` 后的二级弹窗精确像素排布属未核实项**。

4. **双轨子项模型：`Check Items`（轻量检查项）vs `Subtask`（完整子任务）**
   - **轨道 A：`Check Items`（任务内轻量检查项列表）**
     - **操作流**：点击右侧详情面板标题右上角的列表切换按钮，可将正文区从「文本描述模式」切换为「检查项模式」（该模式下左侧任务列表行复选框也会变为列表图标以示区分）；在检查项中输入内容按 `Enter` 连续新增下一项，直接点击文字行内改名，点击行右侧删除按钮移除，按住右侧 `≡` 手柄上下拖拽重排。
     - **父子联动契约**：检查项完成数会自动换算为父任务进度百分比，且**当所有 Check Items 勾选完成时，父任务会被自动标记为完成**。
   - **轨道 B：`Subtask`（树状多级子任务，最多 5 层）**
     - **桌面端创建与重排流**：① 点击右侧详情面板右下角 `... → Add Subtask`；② 在中栏任务行右键选择 `Add Subtask`（输入首个子任务后按 `Enter` 连续创建同级子任务）；③ 在 `Inbox` 或常规清单中悬停任务左侧拖拽手柄，将其拖至目标父任务右下方直接转为子任务（注：`Today`、`Next 7 Days` 等智能清单中禁止拖拽转子任务）；④ 多选任务后右键或点 `...` 执行 `Link Parent Task` 批量挂载父任务，悬停已关联父任务点击 `Unlink` 或 `✖` 解除父子关系。
     - **与 Check Items 的关键差异**：每条 `Subtask` 拥有与普通任务完全相同的独立属性面板（可独立设日期、详情、优先级等），列表右侧带箭头展开/折叠子任务，但**子任务的完成不会影响父任务进度条，也不会在全部完成时自动完成父任务**（官方 FAQ 明确说明同时存在时仅 Check Items 触发父任务自动完成）。
   - **来源与日期**：
     - [Task Details - TickTick Help Center](https://help.ticktick.com/articles/7055782408586526720)（最近更新 `2026-11-27`；Desktop 分页）
     - [Multilevel Tasks - TickTick Help Center](https://help.ticktick.com/articles/7055782219767349248)（文档创建 `2023-04-23`，最近更新 `2026-10-10`；Desktop 分页）
   - **桌面视觉证据**：
     - [TickTick Desktop Check Items 模式切换与列表截图](https://pull.ticktick.app/hc/all/df9573c2df3e75effb5e1d2bf6a421c7.png)（2026-11-27）
     - [TickTick Desktop 详情右下角 `... → Add Subtask` 截图](https://pull.ticktick.app/hc/all/910772a426cdc3ef7dfefa4821818a95.png) 与 [任务右键菜单 `Add Subtask` 截图](https://pull.ticktick.app/hc/all/3f07c0240529d3b555df65ec2c191452.png)（2026-10-10）

5. **桌面端键盘导航与批量编辑效率路径**
   - `↑ / ↓` 方向键在任务列表或清单列表间无鼠上下移动焦点；
   - `Ctrl + Click` 多选离散任务、`Shift + Click` 或 `Shift + ↑ / ↓` 范围连选、或鼠标拖拽框选多条任务，右侧详情区即切换为批量编辑工具栏（支持快捷键如 `Ctrl + 0` 批量设为今天）；
   - `Ctrl + K` 在 Windows 桌面端呼出 `Command Menu` 快速跳转功能模块（官方文档明确标注 macOS 客户端暂不支持该命令菜单）；按 `?` 查看全局快捷键表。
   - **来源与日期**：
     - [Desktop Interaction Tips - TickTick Help Center](https://help.ticktick.com/articles/7351523697951244288)（最近更新 `2026-10-21`；Windows & macOS Desktop，附批量框选截图 [ed76578c3ea8e6b391a907394be81504.png](https://pull.ticktick.app/hc/all/ed76578c3ea8e6b391a907394be81504.png)）
     - [Desktop Shortcuts - TickTick Help Center](https://help.ticktick.com/articles/7055780449171275776)（文档创建 `2023-04-23`，最近更新 `2026-10-21`；Windows Desktop，附 `Ctrl+K` 命令菜单动图 [4103f7285aa591a1298db69dbab750c6.gif](https://pull.ticktick.app/hc/all/4103f7285aa591a1298db69dbab750c6.gif)）

---

## 二、Todoist（Windows 10/11 / macOS / Web）功能与编辑工作流取证

### 2.1 项目（Project）与分组（Section）组织方式

1. **项目（Project）与侧边栏导航**
   - **功能声明**：Todoist 侧边栏分置系统视图（`Inbox`、`Today`、`Upcoming`、`Filters & Labels`）与个人项目列表 `My Projects`（快捷键 `Alt + P` 在 Windows 新建项目，`M` 显隐侧边栏）。个人项目支持颜色标识、最多 16,383 字符的项目描述（在项目标题下方显示为单行预览）、嵌套子项目（Sub-projects）以及**无独立拖拽手柄的整行直接上下拖拽排序**（注：个人项目不支持按创建或修改时间自动排序）。
   - **来源与日期**：[Introduction to projects - Todoist Help](https://www.todoist.com/help/todoist/features/introduction-to-projects-TLTjNftLM)（最近更新 `2026-11-20`；适用平台：`Web, macOS, Windows 10/11` 分页）

2. **分组（Section）在项目与 Inbox 内的组织及操作流**
   - **功能声明**：每个项目（以及 `Inbox`）内部最多可创建 **20 个 `Section`**，将长任务列表切分为逻辑阶段或类别：
     - **三种桌面端创建入口**：① 在项目列表视图右上角点击 `... → Add section`；② 在项目内直接按单键快捷键 **`S`**；③ 将鼠标悬停在任务列表顶部、底部或段落间隙，出现横贯全宽的橙红色细线与居中 `Add section` 提示按钮时点击即地插入。
     - **重排、跨项目迁移与归档**：列表布局下点击 Section 标题左侧拖拽手柄可在项目内上下移动（或用键盘 `Shift + Space` 拾起无鼠移动）；点击 Section 右侧 `...` 菜单可执行 `Edit`（重命名）、`Move to...`（连同组内任务整体迁移至另一项目）、`Duplicate`、`Archive`（归档后默认隐藏，开启已完成显示时呈置灰态且组内任务标为完成）与 `Delete`；点击 Section 标题下方可添加单行预览的分组描述。
     - **组内局部排序规则**：对项目应用排序（如按日期 `D`、按优先级 `P`、按名称 `N`）时，**任务仅在各自所属 Section 内部排序**，不会跨 Section 打乱分组边界；按 `Ctrl + Alt + 0`（Windows）可一键折叠或展开项目内所有 Section 与父任务。
   - **来源与日期**：
     - [Introduction to sections - Todoist Help](https://www.todoist.com/help/todoist/features/introduction-to-sections-rOrK0aEn)（最近更新 `2026-09-24`；适用平台：`Web, macOS, Windows 10/11` 分页）
     - [Use the Inbox in Todoist - Todoist Help](https://www.todoist.com/help/todoist/get-started/use-the-inbox-in-todoist-HwHvYErS)（最近更新 `2026-11-20`；All platforms）
     - [Sort or group tasks in Todoist - Todoist Help](https://www.todoist.com/help/todoist/features/sort-or-group-tasks-in-todoist-WFWD0hrb)（最近更新 `2026-11-23`；All platforms）
   - **桌面/Web 视觉证据**：
     - [Todoist 列表间隙悬停横线 `Add section` 截图](https://res.cloudinary.com/imagist/image/fetch/q_auto,f_auto,c_scale,w_800/https%3A%2F%2Fget.todoist.help%2Fhc%2Farticle_attachments%2F17494655135004)（出自《Introduction to sections》，2026-09-24）：展示极克制的单栏任务流——无卡片外框包裹，任务行间以极浅水平分隔线隔开，每个分组末行保留轻量 `+ Add task` 按钮，鼠标移至组间空白处浮现细红线与居中 `Add section` 文字触发器。

---

### 2.2 行内创建/编辑卡片与任务详情弹窗（Task View）字段排布

Todoist 在桌面端（Windows 10/11、macOS、Web 共享同一布局模型）严格区分**「轻量行内编辑卡片 / Quick Add 浮层」**与**「双栏模态详情弹窗（Task View）」**两级深度：

1. **第一级：Quick Add 浮层与列表行内编辑卡片（Inline Editor）**
   - **触发路径**：
     - 全局唤起（Windows 桌面端最小化时可用）：默认 **`Ctrl + Space`** 呼出独立 Quick Add（显隐主窗口默认 `Win + Alt + S`）；
     - 应用内唤起：按 **`Q`** 打开居中 Quick Add 浮层；按 **`A`** 在当前列表底部展开行内新建卡片，按 **`Shift + A`** 在列表顶部（看板首列顶部）展开行内新建卡片；
     - 行内修改已有任务：方向键聚焦任务后按 **`Ctrl + E`**（Windows）或 **`Alt + Click`** 直接将该任务行原地展开为行内编辑卡片，无需打开重型详情弹窗。
   - **字段排布与键盘流（经官方桌面截图核验）**：
     - 卡片呈圆角白底轻量框，**首行**为粗体任务标题输入区（实时对自然语言日期/循环词套上浅珊瑚色底块高亮，如 `every Monday at 10am`；支持内联键入 `#项目名`、`/分组名`、`p1–p4`、`%标签`）；
     - **次行**默认折叠或弱化，按 `↓` 方向键或点击 `+` 号即紧贴标题下方展开无边框 `Description` 输入区（上限 16,384 字符）；
     - **第三行**为紧凑圆角胶囊按钮行（如已联动变为紫色的 `[📅 Monday]` 日期按钮与 `[...]` 更多属性按钮）；
     - **底栏**以一条浅灰水平分隔线隔开，左下角为 `# 项目 / 分组 ⌄` 归属选择器，右下角并置浅灰底 `Cancel` 与醒目红底 `Add task`（编辑态为 `Save`）。
     - **连续录入与跳转**：新建态按 `Enter` 保存并自动在正下方开启下一条新建框；编辑已有任务时按 `Ctrl + Enter` 保存收起，`Shift + Enter` 保存并在下方新建，`Ctrl + Enter`（新建态）保存在上方新建，`Ctrl + ↑ / Ctrl + ↓` 在不退出编辑态的情况下直接切换到上一条/下一条任务继续改，`Esc` 放弃关闭。
   - **来源与日期**：
     - [Use Task Quick Add in Todoist - Todoist Help](https://www.todoist.com/help/todoist/features/use-task-quick-add-in-todoist-va4Lhpzz)（最近更新 `2026-11-23`；`Web, macOS, Windows 10/11` 分页，附官方演示动图 [quick add 2.0.gif](https://get.todoist.help/hc/article_attachments/28577172182044)）
     - [Add a task description in Todoist - Todoist Help](https://www.todoist.com/help/todoist/features/add-a-task-description-in-todoist-rOryWIHn)（最近更新 `2026-09-18`；`Web, macOS, Windows 10/11` 分页）
     - [Use keyboard shortcuts in Todoist - Todoist Help](https://www.todoist.com/help/todoist/features/use-keyboard-shortcuts-in-todoist-Wyovn2)（最近更新 `2026-11-30`；明确列出 `Windows 10/11` 全部快捷键列）
   - **桌面/Web 视觉证据**：
     - [Todoist Web/Desktop 行内/Quick Add 展开 Description 卡片截图](https://res.cloudinary.com/imagist/image/fetch/q_auto,f_auto,c_scale,w_800/https%3A%2F%2Fget.todoist.help%2Fhc%2Farticle_attachments%2F16956457723548)（2026-09-18）
     - [Todoist Web/Desktop Quick Add 自然语言循环词高亮截图](https://res.cloudinary.com/imagist/image/fetch/q_auto,f_auto,c_scale,w_800/https%3A%2F%2Fget.todoist.help%2Fhc%2Farticle_attachments%2F17494468463772)（2026-11-25）

2. **第二级：任务详情视图（Task View 双栏模态卡片）**
   - **触发与关闭**：鼠标点击任务行空白处，或键盘聚焦任务后按 **`Enter`** 打开 `Task View`；内部按 `Tab / Shift + Tab` 在各控件间移动焦点，按 **`Esc`** 关闭回到列表。
   - **双栏布局与字段排布（经官方桌面截图核验）**：
     - **顶栏（Header Bar）**：左侧显示所属 `Project`（及 `Section`）面包屑链接（点击可直达该项目/分组；若当前查看的是子任务，标题上方还会显示父任务面包屑以便一键跳回父任务视图）；右侧依次排列上一条 `^`、下一条 `v` 切换按钮、`...` 任务菜单（含 `Duplicate`、`Copy link to task`、显隐已完成子任务、`Delete`）与关闭 `×`，底带全宽浅灰水平分隔线。
     - **左主栏（约占宽 68%，承载非结构化文本与子任务列表）**：
       1. 顶部左置圆形完成复选框 + 大字号粗体任务标题（点击原地编辑）；
       2. 标题正下方为 `Description` 多行描述区（空值时仅显示三横线图标 + 弱化 `Description` 占位符，点击展开输入并按 `Ctrl + Enter` 或点 `Save` 保存）；
       3. 其下为可折叠 `⌄ Sub-tasks` 区块：标题右侧紧跟饼状进度图标与 `已完成/总数` 计数（如 `2/5`），行末右对齐 `Hide completed / Show completed` 切换文字；子任务逐行以浅灰底线分隔，未完成子任务下方紧接 `+ Add sub-task` 行内按钮，已完成子任务带删除线置底；
       4. 最下方为可折叠 `Comments` 区。
     - **右属性边栏（Metadata Sidebar，约占宽 32%，浅灰底色或竖线分隔）**：以「上方小字号粗体灰标签 + 下方带图标交互行 + 组间浅水平分隔线」纵向排布结构化元数据：`Project` → `Due date`（按计划紧迫度着色：逾期红、今日绿、明日棕、未来 2–7 天紫、8 天以上无色）→ `Deadline`（付费版）→ `Priority` → `Labels` → `Reminders`。
   - **来源与日期**：
     - [Use the task view to manage tasks in Todoist - Todoist Help](https://www.todoist.com/help/todoist/features/use-the-task-view-to-manage-tasks-in-todoist-eDeRDO0C)（最近更新 `2026-08-28`；`Web, macOS, Windows 10/11` 分页）
     - [Schedule a date and time for your Todoist tasks - Todoist Help](https://www.todoist.com/help/todoist/features/schedule-a-date-and-time-for-your-todoist-tasks-q7VobO)（最近更新 `2026-11-23`；All platforms）
   - **桌面/Web 视觉证据**：[Todoist Web/Desktop Task View 双栏详情弹窗完整截图](https://res.cloudinary.com/imagist/image/fetch/q_auto,f_auto,c_scale,w_800/https%3A%2F%2Fget.todoist.help%2Fhc%2Farticle_attachments%2F5740162969618)（出自《Use the task view to manage tasks in Todoist》，2026-08-28）

---

### 2.3 开始日期立场、日期与循环（Recurring Dates）双轨交互及子任务管理

1. **开始日期（Start Date）官方产品决策**
   - **功能声明**：Todoist 官方明确声明**不支持「在到达开始日期前将任务隐藏」的独立 `Start Date` 字段**（官方设计理由是避免任务信息被隐藏后难以随时查阅管理），官方推荐替代工作流是使用带起始锚点的循环日期语法（如 `every day starting may 3` 或 `every day starting may 3 and ending may 6`），使任务从指定起始日进入 `Today` 视图，最终完成时按住 `Shift` 点击复选框（或菜单选 `Complete forever`）彻底归档该循环任务。
   - **来源与日期**：[Does Todoist support start dates? - Todoist Help](https://www.todoist.com/help/todoist/troubleshooting/does-todoist-support-start-dates-qhqlgZhk)（最近更新 `2026-08-28`；All platforms）

2. **循环规则的自然语言输入与图形化 `Custom repeat` 选择器**
   - **路径一：自然语言精确表达（上限 150 字符）**
     - 区分 **`every`（锚定计划日期）** 与 **`every!`（锚定实际完成日期）**：例如 `every 3 months` 即使晚几天完成，下一期仍按原定月份日计算；而 `every! 2 months`（或键入 `after 10 days` 自动转为 `every! 10 days`）则从实际点击完成当天起算下一期；支持工作日语法如 `every weekday`、`every 3 workday`、`every last workday`，以及起止范围 `everyday from 10 May until 20 May`。
   - **路径二：Scheduler 浮层与 `Custom repeat` 二级弹窗**
     - 在列表悬停点击日历图标、聚焦任务按单键 **`T`**（移除日期为 **`Shift + T`**），或在 Task View 右侧点击 `Date` 弹出 `Scheduler` 浮层：顶部为自然语言日期文本框（编辑该框并按 `Enter` 会**修改整个未来循环规则**），其下为快捷日期项（`Today` / `Tomorrow` / `This weekend` / `Next week` / `No date`）与连续滚动月历（直接点击月历某一天**仅改期下一次到期日**而不破坏原循环规则），底部为 `Time` 与 `Repeat` 按钮；
     - 点击 `Repeat` 展开预设菜单（`Never`、`Daily`、`Weekly on ...`、`Weekdays (Mon - Fri)`、`Monthly on ...`、`Yearly on ...`、`Custom`）；
     - 选择 `Custom` 弹出简洁白底 `Custom repeat` 小窗，自上而下排布四组表单项：
       1. **`Based on` 单选组**：`Scheduled date`（对应 `every`） vs `Completed date`（对应 `every!`）；
       2. **`Every` 步长行**：数字微调输入框（如 `1`）+ 单位下拉框（`Day / Week / Month / Year`）；
       3. **`On` 星期多选行**：横向排列 `Mon`–`Sun` 七个复选框；
       4. **`Ends` 终止条件单选组**：`Never` vs `On date`。
   - **来源与日期**：[Introduction to recurring dates - Todoist Help](https://www.todoist.com/help/todoist/features/introduction-to-recurring-dates-YUYVJJAV)（最近更新 `2026-11-25`；`Web, macOS, Windows 10/11` 分页）
   - **桌面/Web 视觉证据**：
     - [Todoist Web/Desktop Scheduler 展开 Repeat 预设菜单截图](https://res.cloudinary.com/imagist/image/fetch/q_auto,f_auto,c_scale,w_800/https%3A%2F%2Fget.todoist.help%2Fhc%2Farticle_attachments%2F21810363365020)（2026-11-25）
     - [Todoist Web/Desktop Custom repeat 自定义循环弹窗截图](https://res.cloudinary.com/imagist/image/fetch/q_auto,f_auto,c_scale,w_800/https%3A%2F%2Fget.todoist.help%2Fhc%2Farticle_attachments%2F21810360794268)（2026-11-25）

3. **子任务（Sub-tasks）管理、全键盘层级操作与已知缺陷警示**
   - **功能声明**：
     - **增删改查**：在 Task View 内点击 `+ Add sub-task` 行内新建、点击子任务旁编辑图标修改、点击子任务右侧 `...` 执行复制/移动/删除（不可从回收站恢复），或按住 `Shift` 连选多条子任务通过底部多选栏批量删除；在 Web 与桌面端（Windows / macOS），`Today`、`Upcoming`、项目、筛选器与搜索结果均支持点击子任务计数或按 **`Shift + E`** 展开/折叠子任务列表，且客户端在本地记住每条父任务的展开状态。
     - **键盘与拖拽升降级**：在未开启排序或分组的项目列表布局中，可拖拽任务手柄至父任务下方并向右拖动缩进为子任务（向左拖动还原为父任务），或完全用键盘操作：`J / K` 或 `↑ / ↓` 选中任务后，按 **`Ctrl + ]`** 增加缩进转为子任务，按 **`Ctrl + [`** 减少缩进升为父任务（Todoist 最多支持 4 级缩进，但本产品契约严格限定单层子任务）。
     - **官方记录的顺序丢失缺陷（工程警示）**：官方文档明确提示——当完成一条循环父任务并自动重置其子任务时，或者将某条子任务完成再取消完成（Uncomplete）时，**Todoist 不会保留子任务原有的排列顺序**，用户只能手动重新拖拽排序。
   - **来源与日期**：
     - [Use sub-tasks in Todoist - Todoist Help](https://www.todoist.com/help/todoist/features/use-sub-tasks-in-todoist-kMamDo)（最近更新 `2026-11-30`；`Web, macOS, Windows 10/11` 分页）
     - [Use keyboard shortcuts in Todoist - Todoist Help](https://www.todoist.com/help/todoist/features/use-keyboard-shortcuts-in-todoist-Wyovn2)（最近更新 `2026-11-30`；`Windows 10/11` 分页）
   - **桌面/Web 视觉证据**：[Todoist Web/Desktop 列表展开缩进子任务截图](https://res.cloudinary.com/imagist/image/fetch/q_auto,f_auto,c_scale,w_800/https%3A%2F%2Fget.todoist.help%2Fhc%2Farticle_attachments%2F18241433506716)（2026-11-30，展示父任务左侧独立折叠箭头 `⌄`、标题下方彩色日期标签、子任务向右缩进对齐父任务标题文本左边缘，每行以细淡横线分隔）

---

## 三、Raycast 视觉规范、组件排版与键盘交互规律取证（优先 Windows 客户端，严格区分平台与 SDK）

### 3.1 跨平台架构、原生桌面体验铁律与 Windows vs macOS 壳层差异

1. **Raycast 2.0 跨平台壳层与多窗口分工（Windows vs macOS）**
   - **官方技术事实**：Raycast 2.0 采用「平台原生宿主壳层（**Windows 端为 C# + .NET 8 + WPF 包裹 WebView2**，支持 Windows 10 21H2+ 与 Windows 11；**macOS 端为 Swift + AppKit 包裹 WKWebView**）+ **双端共享的同一套 React + TypeScript 前端代码库** + 共享长驻 Node.js 后端 + Rust 核心层」架构。其 Web 前端按窗口职责构建独立入口（`Launcher`、`Notes`、`AI Chat`、`Settings` 等各自作为**独立原生窗口**运行，而非在浮框内塞入网页式大弹窗或侧边抽屉）。
   - **「像原生桌面应用而非网页」的显式工程准则**：
     1. **禁用手型指针**：交互控件上**不设置 `cursor: pointer`**（官方指出手型光标会立刻暴露“这是一个网站”）；
     2. **克制悬停高亮**：不在绝大多数按钮与列表项上套用网页式泛滥 hover 背景高亮（macOS 端明确禁用常规列表 hover 高亮；Windows 端焦点态始终由键盘选中行主导）；
     3. **弹层不裁切**：下拉框、气泡提示、操作面板作为独立浮层/原生窗口层级渲染，避免被窄容器边缘生硬截断；
     4. **零白屏闪烁与加载态防抖**：Windows 端显式控制 WebView2 初始化参数消除启动白块；数据未返回时在搜索栏正下方显示细线加载指示器（`isLoading`），**严禁在数据尚未返回前先渲染空的 `"No results"` 空状态导致画面跳闪**（Windows 端 Changelog 亦专门修复了 Clipboard History / Emoji Picker 加载期空状态闪现问题）；预期内的可恢复错误优先使用底部非阻断 `Toast` 提示而不打断当前视图流。
   - **来源与日期**：
     - [A Technical Deep Dive Into the New Raycast - Raycast Blog](https://www.raycast.com/blog/a-technical-deep-dive-into-the-new-raycast)（发布于 `2026-05-14`；适用平台：Windows & macOS 双端对比）
     - [Raycast for Windows: Free Launcher for Windows 10 and 11](https://www.raycast.com/windows)（核验日版本 `v2.15.0.0`，`2026-12-03`；适用平台：Windows 10 21H2+ / Windows 11）
     - [Windows Changelog - Raycast](https://www.raycast.com/changelog/windows)（最近更新 `2026-12-03`；适用平台：Windows 客户端）
     - [Best Practices - Raycast API](https://developers.raycast.com/information/best-practices)（最近更新 `2026-01-08`；适用平台：Extension SDK）
     - [Prepare an Extension for Store - Raycast API](https://developers.raycast.com/basics/prepare-an-extension-for-store)（最近更新 `2026-11-17`；适用平台：Extension SDK）

2. **Windows 客户端 vs macOS 客户端核心视觉差异（同源官方实机图核对）**
   - **视觉对比证据**：对比《A Technical Deep Dive Into the New Raycast》（`2026-05-14`）并列发布的 **[Raycast 2.0 Windows 11 官方实机图](https://www.raycast.com/uploads/blog-technical-deep-dive-new-raycast/raycast-2-windows.png)** 与 **[Raycast 2.0 macOS Tahoe 官方实机图](https://www.raycast.com/uploads/blog-technical-deep-dive-new-raycast/raycast-2-mac.png)**：
     - **Windows 客户端（首要视觉基准）**：
       - **窗口材质与轮廓**：适配 Windows 11 几何的适中圆角（约 8–10px），深色半透明 **Acrylic 亚克力背景模糊**材质，外缘环绕 1px 低对比度微亮描边，在深浅壁纸上均保持清晰边界；
       - **结构分隔线**：顶部搜索栏下方、以及底部状态/操作栏（Footer Bar）上方，各有一条**贯穿窗口全宽的 1px 水平细分隔线**，将窗口清晰划分为「顶栏输入区 / 中部滚动内容区 / 底栏上下文与动作提示区」三层；
       - **底栏（Footer Bar）与键帽样式**：底栏采用平铺条设计（非悬浮胶囊），左侧放置菜单图标或当前命令图标+名称，右侧紧凑排列 `主动作名 [↵] | Actions [Ctrl][K]`；快捷键采用**圆角矩形独立键帽徽章**，修饰键渲染为可读英文词 **`Ctrl`**、**`Alt`**、**`Shift`**、**`Tab`**（而非苹果符号）。
     - **macOS Tahoe 客户端（仅作区分对照，不直接照搬材质）**：采用更大圆角与 Apple `Liquid Glass` 玻璃折射材质，取消上下全宽水平分隔线，底栏改为左右两个半透明悬浮胶囊容器，键帽使用 `⌘`、`⌥`、`⇧`、`⇥` 符号。

---

### 3.2 `List` 与 `List + Detail`（列表 + 右侧详情分栏）视觉层次与留白规律

1. **单栏 `List` 与顶栏 `Dropdown`（`searchBarAccessory`）**
   - **排版与视觉层次**：
     - **顶栏（Header / Search Bar）**：左侧为圆角返回小按钮 `←`（进入子命令时出现）+ 无外框大字号搜索输入框（始终带明确占位符如 `Search files...`），右侧内嵌次级筛选下拉框（`List.Dropdown`，在 SDK 中通过 `searchBarAccessory` 挂载，宽度克制，显示当前筛选项文本 + 右侧 `⌄` 箭头）。
     - **下拉菜单展开态（Windows 实机视频核验）**：点击顶栏右侧下拉框（或按快捷键）向下浮出圆角深色面板，**首行固定为无边框 `Search...` 过滤输入框**，细水平线下方列出筛选项（可带分组标题或彩色圆点图标），高亮选中项采用左右内缩的圆角浅灰半透明填充条。
     - **列表分组与行内层级**：`List.Section` 标题采用小字号、次要灰白色文本，上方留出明显呼吸间距且不加粗重背景条；列表行保持紧凑单行高度，从左至右依次为：`图标` → `主标题（高对比纯白/亮白）` → `副标题 subtitle / 关键字胶囊（紧跟主标题右侧，次要灰字或圆角灰底微胶囊）` → 右侧弹性留白 → `右对齐 Accessories（状态图标、半透明同色系描边/底色胶囊如 Approved、日期文本、头像）`；当前焦点行整行包裹**距离窗口左右内壁留有安全边距的圆角半透明高亮底块**。
   - **来源、日期与视觉证据**：
     - **Windows 客户端视频与截图**：
       - [Raycast for Windows 官方文件搜索演示视频 `file-search.mp4`](https://misc-assets.raycast.com/x-onboarding/file-search.mp4)（`Last-Modified: 2025-11-05`，内嵌于 [raycast.com/windows](https://www.raycast.com/windows)，核验于 `2026-12-03`）：**`00:02–00:04`** 完整展示 Windows 端顶栏右侧 `Any ⌄` 下拉框展开、键入 `ima` 实时过滤并选中 `Image` 的外观与交互；
       - [Raycast for Windows 官方片段管理演示视频 `snippets.mp4`](https://misc-assets.raycast.com/x-onboarding/snippets.mp4)（`Last-Modified: 2025-11-05`，内嵌于 [raycast.com/windows](https://www.raycast.com/windows)）：**`00:03–00:04`** 展示带彩色圆点分类项的 `All Snippets ⌄` 下拉面板；
       - [Raycast for Windows 扩展多视图官方合集图 `extensions.jpeg`](https://www.raycast.com/uploads/blog-windows/extensions.jpeg)（出自 [Raycast for Windows - Raycast Blog](https://www.raycast.com/blog/raycast-for-windows)，`2025-11-20`）：左上图与中上图展示 Windows 端扩展 `List` 的分组间距、行内胶囊与底栏。
     - **Extension SDK 文档与截图**：[List - Raycast API](https://developers.raycast.com/api-reference/user-interface/list)（最近更新 `2026-11-04`；适用平台：Extension SDK，附 SDK 示意图 [list.webp](https://2922539984-files.gitbook.io/~/files/v0/b/gitbook-x-prod.appspot.com/o/spaces%2F-Me_8A39tFhZg3UaVoSN%2Fuploads%2Fgit-blob-ef0c2a2a59e68fd1551a56da3739814699492eab%2Flist.webp?alt=media) 与 [list-item-accessories.webp](https://2922539984-files.gitbook.io/~/files/v0/b/gitbook-x-prod.appspot.com/o/spaces%2F-Me_8A39tFhZg3UaVoSN%2Fuploads%2Fgit-blob-26aa39fce313c6cafbe55083cf44b479a8be53ee%2Flist-item-accessories.webp?alt=media)）。

2. **`List + Detail`（主从双栏视图）信息密度与分割法则**
   - **排版与信息降噪法则**：
     - **非对称黄金比例分割**：启用详情分栏后，顶栏与底栏依然保持全宽贯通，中部内容区由一条 **1px 垂直细分隔线**切分为**左窄列表栏（约占窗口宽度 38%–40%）**与**右宽详情栏（约占窗口宽度 60%–62%）**；
     - **左栏去噪铁律**：Raycast 官方 API 文档明确规定——当开启右侧 `List.Item.Detail`（`isShowingDetail={true}`）时，**不建议在左侧 `List.Item` 上继续堆叠右侧 `accessories`**，而应将附加属性收敛至右侧详情区展示，防止左窄栏文字挤压截断；
     - **右栏上下两段式排布**：右侧详情区上半部为带充裕内边距的正文/预览区（渲染 Markdown 文本或媒体预览），下半部为结构化元数据区（`Metadata` / `Information`）：先以小字号弱化灰字打出区块小标题，其下每一行采用**「左侧次要灰字属性名 `Label` + 右侧右对齐亮色属性值 `Value`（或半透明彩色背景文字胶囊 `TagList`）」**的两端对齐键值对排布，行与行之间以极低对比度的 1px 水平细线（`Separator`）轻柔分隔。
   - **来源、日期与视觉证据**：
     - **Windows 客户端视频证据**：
       - [`file-search.mp4`](https://misc-assets.raycast.com/x-onboarding/file-search.mp4)（`2025-11-05`，Windows 客户端）**`00:00–00:01`、`00:05–00:07`、`00:24–00:26`**：清晰展示 Windows 端左列表 + 1px 竖线 + 右侧预览与底部 `Metadata`（`Name / Where / Type / Size` 水平细线分隔表）；
       - [`snippets.mp4`](https://misc-assets.raycast.com/x-onboarding/snippets.mp4)（`2025-11-05`，Windows 客户端）**`00:00–00:02` 与 `00:23–00:26`**：清晰展示 Windows 端左列表（仅保留图标 + 标题 + 触发词短胶囊）+ 右侧上半纯文本正文预览 + 右侧下半 `Information` 元数据键值表（含 `Customer Support` 橙色半透明胶囊标签）。
     - **Extension SDK 文档与截图**：[List - Raycast API](https://developers.raycast.com/api-reference/user-interface/list)（`2026-11-04`，Extension SDK，附 [list-detail-metadata-split.webp](https://2922539984-files.gitbook.io/~/files/v0/b/gitbook-x-prod.appspot.com/o/spaces%2F-Me_8A39tFhZg3UaVoSN%2Fuploads%2Fgit-blob-e8099f4169a19fa5788d22cf43a23ac91df88949%2Flist-detail-metadata-split.webp?alt=media)；另参看独立 `<Detail>` 视图文档 [Detail - Raycast API](https://developers.raycast.com/api-reference/user-interface/detail)，`2026-07-02`，其独立详情页将 `Detail.Metadata` 置于窗口右侧栏，见 [detail-metadata.webp](https://2922539984-files.gitbook.io/~/files/v0/b/gitbook-x-prod.appspot.com/o/spaces%2F-Me_8A39tFhZg3UaVoSN%2Fuploads%2Fgit-blob-4902627cb6aecc574071685c050b47885e30bde1%2Fdetail-metadata.webp?alt=media)）。

---

### 3.3 `Form` 表单视图及输入控件排版（区分 Extension SDK 标准表单 vs Windows 内建双栏编辑器）

核查一手证据后，Raycast 在 Windows 客户端上呈现**两种互补的官方表单布局范式**，需明确区分其来源边界：

1. **范式一：Extension SDK 标准单列居中对齐表单（`<Form>`）**
   - **整体网格与留白（Windows 实机图与 SDK 图双重核验）**：
     - 顶栏仅保留左上角返回按钮 `←`（无搜索输入框），由全宽水平细线分隔；
     - 表单主体在窗口中央采用**「左标签列（右对齐、小字号次要灰字）+ 右控件列（固定统一宽度、左对齐圆角线框控件）」**的双列网格，上下字段行距克制均匀，四周保留大面积深色留白呼吸区；不同逻辑字段组之间可用 `Form.Separator` 插入水平细线分隔。
   - **各核心控件形态与交互状态**：
     - **`Form.TextField`（单行文本）与 `Form.TextArea`（多行文本）**：深色微透明底 + 1px 细描边圆角框；**当前聚焦控件描边提亮为高对比浅白/纯白聚焦环**（无刺眼外扩霓虹光晕）；所有文本域均推荐配置说明性 `placeholder`（如 `Add some details (supports Markdown, e.g. **bold**)`）；`TextArea` 开启 `enableMarkdown` 时支持语法高亮与快捷键。
     - **校验与行内错误呈现（Validation）**：官方规范要求在 **`onBlur` 失焦时触发校验**、在 **`onChange` 修改时立即清除错误提示**（或提交拦截时展示）；当某字段存在 `error` 时，**该控件外框变为红色描边，并在控件右侧紧邻处显示红色三角感叹号图标 + 红色简短错误文本**，且表单存在任何错误时 `Action.SubmitForm` 不会触发提交（此外 Windows Changelog 记录：在 Action Panel 内联小输入框提交空值时会触发窗口轻微抖动反馈）。
     - **`Form.Dropdown`（表单下拉选择）**：收起态与 `TextField` 完全等宽等高（左侧显示当前项图标 + 标题，右侧对齐 `⌄` 箭头）；展开后在控件正下方浮出等宽圆角深色面板，首行为 `Search...` 实时过滤框，下方按 `Form.Dropdown.Section` 分组展示带图标选项。
     - **`Form.DatePicker`（日期时间选择器）**：支持 `Date`（仅年月日）与默认 `DateTime`（含时分秒）两种粒度及 `min / max` 边界。收起态左侧带时钟图标，未选值时显示弱化 `No Date`；展开后浮出等宽圆角面板，**首行内建自然语言表达式输入框**（占位符 `Enter expression: tomorrow at 10am`），细分隔线下方纵向列出快捷语义项（`No Date`、`Now`、`Today`、`Tomorrow`、`Yesterday`、`in 1 week`，左列高亮语义名、右列对齐解析后的具体日期文本）。
     - **未保存草稿保护（Drafts）**：根级 `<Form enableDrafts>` 支持在用户意外退出视图时自动暂存已填字段，待提交成功后清除草稿。
   - **来源、日期与视觉证据**：
     - **Windows 客户端实机证据**：[Raycast for Windows 扩展合集图 `extensions.jpeg`](https://www.raycast.com/uploads/blog-windows/extensions.jpeg)（`2025-11-20`，Windows 客户端）**中下图（Linear `Create Issue` 表单）**：直接展示 Windows 客户端上 `Team (Dropdown)`、`Title (聚焦态 TextField)`、`Description (多行 TextArea)`、`Status (Dropdown)`、`Priority (Dropdown)` 的对齐比例与底部 `Create Issue [Ctrl][↵] | Actions [Ctrl][K]` 状态栏；
     - **Extension SDK 文档与控件详图**：[Form - Raycast API](https://developers.raycast.com/api-reference/user-interface/form)（最近更新 `2026-07-02`；适用平台：Extension SDK，注意以下 GitBook 官方控件详图截取自 macOS 宿主：
       - 表单整体与下拉：[example-doppler-share-secrets.webp](https://2922539984-files.gitbook.io/~/files/v0/b/gitbook-x-prod.appspot.com/o/spaces%2F-Me_8A39tFhZg3UaVoSN%2Fuploads%2Fgit-blob-358f85a5607195e3ebeb881773b5ebb27e5f21a0%2Fexample-doppler-share-secrets.webp?alt=media)
       - 红色描边与右侧校验错误态：[form-validation.webp](https://2922539984-files.gitbook.io/~/files/v0/b/gitbook-x-prod.appspot.com/o/spaces%2F-Me_8A39tFhZg3UaVoSN%2Fuploads%2Fgit-blob-91e186f0c50d27c6eb50f774be9877ed77d89902%2Fform-validation.webp?alt=media)
       - `DatePicker` 自然语言与快捷项展开态：[form-datepicker.webp](https://2922539984-files.gitbook.io/~/files/v0/b/gitbook-x-prod.appspot.com/o/spaces%2F-Me_8A39tFhZg3UaVoSN%2Fuploads%2Fgit-blob-3e78d9396bcf56325ca2d0e2aca16e5c9c67e9cc%2Fform-datepicker.webp?alt=media)
       - `Dropdown` 搜索分组展开态：[form-dropdown.webp](https://2922539984-files.gitbook.io/~/files/v0/b/gitbook-x-prod.appspot.com/o/spaces%2F-Me_8A39tFhZg3UaVoSN%2Fuploads%2Fgit-blob-6f6bc4e808bd684f297b67db8ae626fa1a17d798%2Fform-dropdown.webp?alt=media)）
     - **未核实项说明**：`Form.DatePicker` 展开态浮层目前仅有上述 SDK 官方文档截图（macOS 宿主截取），官方尚未单独发布 Windows 宿主下 `Form.DatePicker` 展开态截图，其在 Windows 客户端上的像素级一致度记为**未核实（待核实细节）**。

2. **范式二：Raycast Windows 客户端内建双栏编辑器表单（Built-in Two-Column Editor）**
   - **视觉与布局证据**：在官方 Windows 演示视频 [`snippets.mp4`](https://misc-assets.raycast.com/x-onboarding/snippets.mp4)（`2025-11-05`，Windows 客户端）**`00:07–00:22`（`Create Snippet` 界面）**中，当创建/编辑对象包含较长正文时，Raycast Windows 客户端内建功能并未使用窄单列 `<Form>`，而是采用**左右双栏协同编辑布局**：
     - **左栏（约占宽 50%–52%）**：顶置小字号灰白标签 `Snippet`，下方铺满高尺寸圆角多行文本编辑框（框内底部左侧内嵌轻量图标工具条）；
     - **右栏（约占宽 48%–50%）**：纵向堆叠结构化属性字段，每个字段均采用**「标签居左上方（小字号次要色）+ 圆角输入/下拉控件居下全宽」**的紧凑纵向排布（依次为 `Name` 单行框、`Icon` 带搜索过滤的下拉框 `00:18`、`Tags` 胶囊输入框 `00:20–00:22`）；
     - **底栏**：左下角显示命令标识 `Create Snippet`，右下角单一收敛为 `Save Snippet [Ctrl][↵]`。

---

### 3.4 `Action Panel`（操作菜单）收敛原则与全局焦点/快捷键规律

1. **操作层级收敛与 `Action Panel` 视觉规范**
   - **三级操作收敛模型**：Raycast 界面从不在列表行或表单周围平铺一排排次要按钮，而是将所有操作严格收敛为三级：
     1. **主操作（Primary Action）**：常驻底栏右侧首位提示，在 `List / Detail` 中直接按 **`Enter`** 触发；在 **`Form` 视图中自动改为 `Ctrl + Enter`（Windows）/ `⌘ + Enter`（macOS）**，避免与多行文本框换行冲突；
     2. **次操作（Secondary Action）**：在 `List / Detail` 中默认分配 **`Ctrl + Enter`**（`Form` 中为 `Ctrl + Shift + Enter` / `⌘ + ⇧ + ↵`）；
     3. **全部上下文操作（Action Panel）**：统一收纳进 **`Ctrl + K`（Windows）/ `⌘ + K`（macOS）** 呼出的右下角浮动操作面板。
   - **面板内部视觉与文案规范（Windows 视频与 SDK 规范核验）**：
     - 浮出位置锚定在窗口右下角底栏上方，圆角深色面板配 1px 细描边；
     - 面板顶部首行以小字号弱化灰字显示当前作用对象标题（如文件名或任务号），防止误操作上下文；
     - 动作项按语义分组（`ActionPanel.Section`），组间以 1px 细水平线分隔；若某个分组内已有动作带图标，则同组动作**必须统一配备左侧图标**，严禁有无图标混排；动作名称遵循 **Title Case** 动词短语（如 `Copy to Clipboard`），打开二级子菜单（`ActionPanel.Submenu`）的动作末尾**必须带省略号 `…`**（如 `Set Priority…`，且子菜单项不再重复父级动词，直接写 `High / Medium / Low`）；破坏性动作（如 `Delete`）置于独立末尾分组并以红色图标与红字警示，执行前弹出居中双按钮确认框（`Cancel` / 红色 `Delete`）；每行右侧对齐独立圆角键帽显示直达快捷键。
     - **面板内搜索过滤框位置差异记录（据实并列两处官方证据）**：在 Windows 官方视频 [`file-search.mp4`](https://misc-assets.raycast.com/x-onboarding/file-search.mp4) **`00:08–00:09`**（`2025-11-05`）与 SDK 文档截图 [action-panel.webp](https://2922539984-files.gitbook.io/~/files/v0/b/gitbook-x-prod.appspot.com/o/spaces%2F-Me_8A39tFhZg3UaVoSN%2Fuploads%2Fgit-blob-a1bf254ceb4ad9679111270a8a123946d5538877%2Faction-panel.webp?alt=media)（`2025-04-07`）中，`Search for actions…` 过滤输入框位于面板**最底部**；而在 `2026-08-20` 更新的 [Action Panel | Raycast Manual](https://manual.raycast.com/action-panel)（Raycast v2 手册）正文中则描述为“位于面板顶部（at the top）”，输入关键词时所有匹配动作合并为单层扁平列表实时过滤。

2. **全局焦点模型与标准键盘快捷键表（Windows vs macOS 对照）**
   - **双焦点协同（Search Input + Selected Row）**：在 `List` 与 `List + Detail` 视图中，打开瞬间输入光标默认落在顶部搜索框（支持即开即搜；搜索框为空时按 `Backspace` 返回上一级视图），同时列表第一项保持选中态，因此用户无需按 `Tab` 切出搜索框即可直接用 `↑ / ↓`（或默认启用的 Emacs 键位 `Ctrl + N / Ctrl + P`）上下移动选中项，右侧 Detail 与底部 Action Panel 随选中项实时联动刷新。
   - **官方标准快捷键映射（经 `Raycast Manual` 核验）**：

| 交互场景 | 操作语义 | Windows 客户端快捷键 | macOS 客户端快捷键 |
| :--- | :--- | :--- | :--- |
| **全局与导航栈** | 单步返回 / 清空搜索 / 关闭面板 | `Esc` | `Esc` |
| **全局与导航栈** | 直接退回根视图（Pop to Root） | `Shift + Esc` | `⌘ + Esc` |
| **全局与导航栈** | 关闭窗口 / 打开设置 | `Ctrl + W` / `Ctrl + ,` | `⌘ + W` / `⌘ + ,` |
| **列表与分组移动** | 上下移动选中项 | `↑ / ↓`（或 `Ctrl + P / N`） | `↑ / ↓`（或 `⌃ + P / N`） |
| **列表与分组移动** | 跳至上一分组 / 下一分组 | `Ctrl + ↑` / `Ctrl + ↓` | `⌘ + ↑` / `⌘ + ↓` |
| **列表与分组移动** | 上一页 / 下一页 | `Alt + ↑` / `Alt + ↓` | `⌥ + ↑` / `⌥ + ↓` |
| **操作面板与主次动作** | 打开 / 关闭 Action Panel | `Ctrl + K` | `⌘ + K` |
| **操作面板与主次动作** | 列表/详情执行主操作 / 次操作 | `Enter` / `Ctrl + Enter` | `Enter` / `⌘ + Enter` |
| **表单（Form）** | 提交表单 / 切换上、下字段 | `Ctrl + Enter` / `Shift + Tab`、`Tab` | `⌘ + Enter` / `⇧ + Tab`、`Tab` |
| **通用条目高频动作** | 编辑选中条目（Edit item） | `Ctrl + E` | `⌘ + E` |
| **通用条目高频动作** | 显隐详情面板（Show info / details） | `Ctrl + I` | `⌘ + I` |
| **通用条目高频动作** | 复制条目（Duplicate） / 置顶（Pin） | `Ctrl + D` / `Ctrl + .` | `⌘ + D` / `⌘ + .` |
| **通用条目高频动作** | 删除选中条目（Delete item） | `Ctrl + X`（部分内置视图亦用 `Ctrl + D`，见 `file-search.mp4` `00:09`） | `⌃ + X` |

   - **来源与日期**：
     - [Action Panel | Raycast Manual](https://manual.raycast.com/action-panel)（最近更新 `2026-08-20`；Windows & macOS 双端通用手册）
     - [Search Bar | Raycast Manual](https://manual.raycast.com/search-bar)（最近更新 `2026-11-12`；Windows & macOS 双端通用手册）
     - [Keyboard Shortcuts | Raycast Manual](https://manual.raycast.com/keyboard-shortcuts)（最近更新 `2026-11-25`；明确并列 Windows 与 macOS 快捷键）
     - [Action Panel - Raycast API](https://developers.raycast.com/api-reference/user-interface/action-panel)（最近更新 `2025-04-07`；Extension SDK）

---

## 四、横向总结与面向本产品独立编辑窗口的参考对照表

> **说明**：下表仅归纳三款参考产品经核验的设计事实及其与本产品边界（本地 SQLite 单一事实来源、双窗口分工、仅支持单层父子任务、无优先级/标签/云协作）的对照关系，具体方案取舍留待后续 `grilling` 与 `prototype` 决策票拍板。

| 核心维度 | TickTick（功能工作流参考） | Todoist（功能工作流参考） | Raycast Windows（外观与壳层参考） |
| :--- | :--- | :--- | :--- |
| **编辑窗口主架构** | 常驻多栏主从（左清单树 + 中任务列表 + 右常驻详情编辑面板），切换任务零弹窗阻塞 | 列表单栏为主 + 双级编辑：轻量修改用行内展开卡片（`Ctrl+E`），完整编辑用居中双栏模态弹窗（`Enter`） | 浏览检索用 `List + Detail`（左 ~39% 去噪列表 + 1px 竖线 + 右 ~61% 正文与底部键值表）；编辑用单列 `<Form>` 或双栏 `Create Snippet` 编辑器 |
| **分组（Section）管理** | 仅常规清单支持右上角 `... → Add Section`，排序在分组内局部生效 | 项目/Inbox 内支持最多 20 个 Section，悬停组间红线、`S` 键或菜单新建，左侧手柄拖拽排序 | `List.Section` 小字号弱化灰字组头 + 充足上边距留白；`Ctrl + ↑/↓` 快速跨组跳转 |
| **快速新建流** | 列表顶部常驻输入框，`Enter` 极速建标题，`Shift+Enter` 原地展开描述框 | `Q` 呼出浮层或 `A / Shift+A` 行内插入，`Enter` 连续向下新建，`↓` 展开描述框 | 搜索栏聚焦即搜，新增通常由动作快捷键推入子表单或行内触发 |
| **开始日期与循环周期** | 日期浮层内通过 `Date \| Duration` 分段切换表达跨度；自定义循环区分按计划日、按完成日、按特定日期及按日期/次数终止 | **不支持隐藏式开始日期**；支持自然语言（`every` vs `every!`、`every N workday`）与图形化四项 `Custom repeat` 弹窗双轨并存 | `Form.DatePicker` 首行内置自然语言输入框，下方列出 `No Date / Today / Tomorrow / in 1 week` 快捷语义列表 |
| **单层子任务编辑与排序** | 区分自动推进父进度的 `Check Items`（`≡` 拖拽、行内直改）与完整多级 `Subtask`（`Enter` 连续同级新建、右下拖拽挂载） | Task View 左栏内嵌可折叠 `Sub-tasks` 区（显示 `2/5` 进度、显隐已完成、`+ Add sub-task` 行内连建）；**警示：完成重置或反勾选会丢失子任务原顺序** | 无内建子任务业务概念；提供行内列表键盘上下移（如 Notes 中 `Move List Item Up/Down` 收敛于 Action Panel） |
| **按钮收敛与快捷键哲学** | 详情顶/底栏常驻核心属性入口，次要操作放入右下 `...` 菜单；`Ctrl+K` 打开桌面命令菜单 | 行内卡片仅留 `Cancel / Save` 与胶囊芯片；列表单键快捷键丰富（`E` 完成、`T` 日期、`Ctrl+E` 编辑） | **极致收敛**：主界面零冗余按钮，底栏固定揭示 `主操作 [↵/Ctrl+↵] \| Actions [Ctrl][K]`，桌面控件禁用 `cursor: pointer`，`Esc` 严格逐级出栈 |

---

## 五、未核实事项台账（Unverified Ledger）

为严格履行 `AGENTS.md` 证据追溯纪律，以下缺乏官方一手 Windows 桌面端实证的细节均保持未决，不得在后续设计提案中当作既成事实引用：

1. **TickTick Windows 桌面端 `Custom Repeat` 二级弹窗精确视觉排布（未核实）**：官方《Set Up Recurring Tasks》（`2026-10-14`）全文 8 张配图均为 iOS 移动端截图；虽然桌面端《Task Details》（`2026-11-27`）已证实日期浮层底部存在 `Repeat >` 入口且全平台共享三类自定义循环规则，但点击进入 `Custom` 后的 Windows 桌面端二级对话框像素级控件排布暂无官方截图佐证。
2. **TickTick Windows 桌面端展开态添加框快捷键微字提示（未核实）**：《Add Tasks》（`2026-11-28`）Desktop 分页截图截取自 macOS 客户端（显示 `Command+↵ Add task`），Windows 客户端对应位置的具体提示文案与组合键暂无独立 Windows 官方截图。
3. **Raycast Windows 客户端下 Extension `Form.DatePicker` 展开态浮层细节（未核实）**：`Form.DatePicker` 展开态（自然语言输入框 + 快捷日期列表）目前仅有 Extension SDK 文档截图（截取自 macOS 宿主，`2026-07-02`）；Windows 客户端下该扩展组件展开态是否包含月历网格或存在样式差异，暂无独立 Windows 官方截图或视频帧。
4. **Raycast v2 Windows 客户端最新 `Action Panel` 搜索框上下位置（存在版本演进差异，待实机确认）**：`2025-11-05` 的 Windows 官方演示视频 `file-search.mp4`（`00:08–00:09`）显示 `Search for action...` 位于面板**底部**，而 `2026-08-20` 更新的 Raycast v2 Manual 正文描述 `Search for actions…` 位于面板**顶部**（手册该页无配图）；Windows 最新版客户端是否已随 v2 同步移至面板顶部留作待确认细节。
