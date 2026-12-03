# TickTick、Todoist 与 Raycast 编辑工作流及视觉参考取证

Type: research
Status: resolved

## Question

围绕独立任务管理/编辑窗口的核心场景，从官方一手文档、更新日志及可核验界面截图/演示视频中调研并整理三款参考产品的证据（每项声明须包含来源链接、日期、适用平台；视觉与布局声明须包含可查看的截图、图片 URL 或视频时间戳）：

1. **TickTick（滴答清单，Windows / Desktop / Web）功能与工作流**：
   - 清单（List）与分组（Section）的组织层级及导航形态
   - 任务快速创建与详情面板编辑（标题、纯文本/描述备注、开始日期选择、自定义循环周期设置、单层子任务列表增删改排）的操作流
2. **Todoist（Windows / Desktop / Web）功能与工作流**：
   - 项目（Project）与分组（Section）的组织方式
   - 行内编辑弹窗/详情抽屉中的任务字段排布（标题、描述、日期与循环设置、子任务管理）及高效键盘/鼠标交互路径
3. **Raycast（优先 Windows 客户端，区分 macOS / 扩展 SDK）视觉与交互层级**：
   - 表单视图（Form）、列表加右侧详情（List with Detail）、下拉选择（Dropdown）、日期控件及操作菜单（Action Panel）的排版、留白、视觉层次与焦点/快捷键规律

## Answer

已完成三款参考产品的官方一手文档、博客、更新日志与实机截图/视频逐帧核验，完整证据链与未核实事项台账见 [02-reference-evidence.md](../research/02-reference-evidence.md)。核心结论如下：

1. **TickTick（桌面端常驻多栏主从编辑流）**：
   - 采用「最左模块窄轨 + 左清单树侧栏 + 中间任务列表 + 右侧常驻详情面板」多栏架构，切换任务即刻在右侧载入详情，无弹窗遮挡；仅用户自建 `Regular List` 支持 `Add Section` 自定义分组，排序在分组内局部生效。
   - 列表顶部常驻快速添加框（`Enter` 建任务，`Shift + Enter` 原地展开描述框，桌面全局快捷键 `Shift + Alt + A`）；右侧详情面板分顶栏（完成框 + `Due Date` + 优先级）、中部画布（标题 + 描述/检查项切换 + 正文）、底栏（所属清单选择 + 格式栏开关 + `...` 菜单）。
   - 起止时间跨度收纳在日期浮层的 `Date | Duration` 分段切换中，不在主面板平铺双日期框；自定义循环区分按计划日（`By Due Dates`）、按完成日（`By Completion Date`）与按特定日期（`By Specific Dates`）三类基准；子项拆分为自动推进父进度的轻量 `Check Items`（`Enter` 连建、`≡` 拖拽排序）与完整树状 `Subtask`（右键或 `...` 新建、拖拽至右下方挂载）。
2. **Todoist（Windows / Desktop / Web 双级编辑流与显式排序警示）**：
   - 项目与 `Inbox` 内均支持最多 20 个 `Section`（悬停组间红线、按 `S` 键或菜单创建，排序仅在组内生效）。
   - 编辑分为两级深度：① **轻量行内编辑卡片 / Quick Add**（`A / Shift + A / Q` 新建，`Ctrl + E` 或 `Alt + Click` 原地改任务，`↓` 展开描述，`Enter` 连续向下新建，`Ctrl + ↑/↓` 编辑态跨任务切换）；② **双栏模态详情弹窗 `Task View`**（`Enter` 打开、`Esc` 关闭；左主栏 ~68% 纵向排布复选框+标题、描述、带 `2/5` 进度与显隐已完成开关的 `Sub-tasks` 列表及 `+ Add sub-task` 行内入口；右侧栏 ~32% 纵向排布归属项目、日期等结构化键值行）。
   - 官方明确**不支持隐藏式 `Start Date` 字段**；循环设置兼具自然语言（`every` 锚定计划日 vs `every!` 锚定完成日、支持 `every N workday`）与简洁四项 `Custom repeat` 弹窗（`Based on` / `Every` / `On` / `Ends`）。**重要工程警示**：Todoist 官方文档承认循环父任务重置或子任务反勾选时会丢失子任务原有顺序，印证本产品 SQLite 存储必须为子任务维护显式稳定排序字段。
3. **Raycast（Windows 客户端优先的外观质感与操作收敛规律）**：
   - **Windows vs macOS 壳层边界**：Raycast 2.0 Windows 客户端（WPF + WebView2）采用适中圆角、深色半透明 Acrylic 亚克力材质、顶栏下与底栏上各一条**全宽 1px 水平细分隔线**，以及平铺底栏 + 文字修饰键帽（`Ctrl`、`Alt`、`Shift`），区别于 macOS Tahoe 的无分隔线 `Liquid Glass` 悬浮胶囊底栏；桌面端统一禁用交互控件 `cursor: pointer`，避免加载期空状态闪现。
   - **主从分栏与双表单范式**：`List + Detail` 以 1px 竖线按约 `39% : 61%` 分割，开启右侧详情时强制移除左列表行右侧冗余 `accessories`，右栏采用「上半正文 + 下半水平细线分隔的键值 `Metadata` 表」；表单兼具 Extension SDK 单列居中对齐 `<Form>`（左列右对齐弱化标签 + 右列等宽线框控件，`onBlur` 校验红框+右侧红字报错）与 Windows 内建 `Create Snippet` 双栏编辑器（左大尺寸正文框 + 右纵向堆叠属性控件）两种官方范式。
   - **操作收敛与焦点铁律**：主界面零冗余次要按钮，列表主操作绑 `Enter`、表单提交绑 `Ctrl + Enter`，其余全部收纳至右下角 `Actions [Ctrl + K]` 浮动面板（分组呈现、Title Case 命名、子菜单带 `…`、红色危险项配确认框）；搜索框聚焦与列表选中行联动，`Esc` 严格逐层出栈。

