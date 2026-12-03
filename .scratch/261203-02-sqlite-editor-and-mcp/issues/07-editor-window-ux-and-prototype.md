# 编辑窗口信息架构、交互流与可交互原型验证

Type: prototype
Status: resolved

## Question

结合[受控任务领域模型与核心编辑工作流边界](01-domain-model-and-controlled-workflows.md)、[TickTick、Todoist 与 Raycast 编辑工作流及视觉参考取证](02-reference-workflows-and-visual-evidence.md)及[编辑窗口前端技术栈与成熟组件库选型](06-editor-ui-stack-and-component-selection.md)，拍板独立编辑窗口的布局与交互细节，并通过可交互原型验证手感：

1. **整体布局与编辑流**：采用“左导航栏（四视图 + 清单树 + 回收站）+ 中任务列表（含顶部快速新建与分组）+ 右常驻详情编辑面板”的 TickTick/Raycast 主从分栏，还是列表 + 抽屉/双栏弹窗？
2. **Raycast Windows 视觉与操作收敛落地**：顶栏搜索与筛选、全宽 1px 分隔线、无手型光标、`Ctrl+K` Action Panel 操作面板、底栏快捷键提示及编辑冲突非侵入提示如何呈现？
3. **核心表单与子任务体验**：开始日期选择器（含今天/明天/清空）、四种循环规则配置、纯文本备注、标题受限链接、单层 `Main Task / Sub-task` 升降级与拖拽排序在界面上如何做到零学习成本？
4. **双窗口协同**：从桌面小卡片打开编辑窗口（如点击“管理任务”或双击/右键定位到某条具体任务）的跳转与窗口位置/尺寸记忆规则。

## Comments

### 2026-12-03 原型验证结论

- 方向确认：同意生成变体 A/B 双方案交互原型、首期聚焦 Raycast Windows 深色克制主题、支持从小卡片定位到单条任务编辑并记忆窗口位置尺寸。
- 交互试用手感拍板：用户最终选择 **变体 A（三栏主从常驻：TickTick 编辑流 + Raycast Windows 视觉质感）**。
- 原型资产：[editor-window.prototype.html](../prototypes/editor-window.prototype.html)

## Answer

独立编辑窗口的信息架构、视觉基调与双窗口联动已通过可交互原型（[editor-window.prototype.html](../prototypes/editor-window.prototype.html)）验证并拍板：

1. **选定布局（变体 A — 三栏主从常驻）**：
   - **左导航栏**：四视图（`Active / Upcoming / Inbox / Completed` 含计数）+ `Lists` 清单树（含新建入口）+ 底部 `Trash` 回收站。
   - **中任务列表**：顶栏搜索与 `Completed` 分组切换、顶部常驻快速新建框（支持写入期实时校验拦截）、按“清单 → 分组”排列的紧凑列表（开启右侧详情时严格去噪，不堆砌多余胶囊）。
   - **右常驻详情编辑面板**：选中任务即在右侧无遮挡编辑标题、纯文本备注（`Task Note`）、单层子任务（含 `Main Task` 升降级）、清单/分组归属、开始日期（含今天/明天/清空快捷项）与四种循环规则；外部 MCP 并发修改时顶部浮现非侵入冲突提示条（不覆盖用户输入）。
2. **Raycast Windows 视觉与操作收敛**：
   - 首期专注深色克制桌面主题：全宽 `1px` 水平与垂直细分隔线、适中圆角与低对比微亮外描边、交互控件禁用网页手型光标；
   - 顶栏提供“复制 MCP 配置”（JSON/TOML 便携路径片段），底栏平铺展示 Windows 文字键帽与 `Actions [Ctrl+K]` 动作面板，`Ctrl+Enter` 保存，`Esc` 逐层关闭弹层。
3. **双窗口协同与状态记忆**：
   - 支持从小卡片菜单、Tray 菜单或快捷键整体打开编辑窗口，亦支持在小卡片上直接定位单条任务到编辑窗口（不干扰单击勾选）；
   - 编辑窗口自动记忆关闭时的位置与尺寸（复用多显示器最小可见交集安全校验），关闭编辑窗口不影响桌面小卡片常驻。
