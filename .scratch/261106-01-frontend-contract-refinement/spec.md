# Frontend contract 与主界面精修

Status: done

## 目标

保留 Electron 与普通 JavaScript/HTML/CSS，依据已提供的 Raycast Windows 页面截图精修主界面，
并使 Renderer 可通过同一语义 contract 使用 production adapter 或 fake adapter 独立开发、测试。
不运行 `/to-spec`，不生成 tickets。

## 范围

- 复用已有任务、应用命令、事件和 IPC channels；主进程继续验证引用并执行受控文件操作。
- Renderer 注入 backend contract，移除对生产全局 bridge 的隐式依赖；外观设置是独立 Frontend 输入。
- contract 不含 CSS、颜色、间距、原始 IPC、文件路径、编辑器命令或 Backend implementation。
- fake adapter 提供四视图、Completed 分组、父子任务、备注、长内容、空状态、延迟与异常场景。
- 使用现有 Electron 独立运行 fake 预览，不接入生产 main、preload、文件操作或 HTTP server。
- 弱化分组/日期/备注与装饰，统一对齐与控件，恢复外观配置作用，改善既有菜单键盘可用性。
- 可恢复错误不遮挡列表；读取中的状态与空状态分开，Promise rejection 不伪装为成功。

## 保持不变

主题选择、四视图及分类/源顺序、日期标签点击、只读备注、手动 Reload、受控三字段引用、
最小写入、原生 Tray/右键菜单、普通非置顶窗口、已有显示快捷键。
不新增搜索、Ctrl K、Action Panel、列表选择模型、折叠、文件监听或技术迁移。
截图仅证明静态视觉；未确认的 Windows hover/Action Panel 焦点生命周期不作为实现依据。

## 验收

- Renderer 不导入 Electron、Backend concrete implementation、filesystem/database 或原始 IPC。
- 两个 adapters 在同一 contract 上可替换；外观设置与 task contract 分离。
- fake 预览无需生产 Backend 或用户数据，可操作正常任务并显示主要异常状态。
- 独立 Frontend 测试和现有真实 Backend/IPC 回归均通过。
- 默认与最小尺寸的列表、错误、菜单、长内容和备注不遮挡或水平溢出。
- 现有请求/事件次序、旧结果丢弃、错误高亮与清除语义不变；失败可见且不产生虚假成功。

## 结果

实现 transport-free contract、production/fake adapters、注入式 Renderer 和独立 fake 预览；
外观配置提取、列表/控件精修、菜单键盘操作与请求/错误呈现留在 Frontend。
生产 main、preload、Application/Infrastructure、IPC channels 与用户数据均未修改。

全部 140 个 Node 测试通过；既有 Electron 生产/ordering 回归和新增 fake Frontend 场景已验证。
第一次 fake 恢复测试使用 `uncheck` 在已移除的 checkbox 上等待；改为实际 click 后验证投影，
该场景及最终 20 个相关 Electron 场景通过。默认和最小窗口完成两轮有界视觉检查，
包括长标题、备注实际可读高度、错误不遮挡内容和菜单在窗口内。
IDE diagnostics 无错误；机械检测的 html/body clipping 警告属于固定 native 窗口限制，
已通过菜单几何与内容溢出检查核对，不将其当成外部弹层需求。

没有引入依赖、HTTP server、React、额外 Backend 规则、tickets 或用户未确认的新功能。

## Code review 修正

两轴审查发现旧读取 rejection 会覆盖已确认的新视图并设为不可操作。
真实 Renderer/preload 回归先复现 `content.inert` 应为 false、实际为 true。
修正为由 state module 按请求版本决定失败呈现；原始 rejection 与诊断保留，
过时启动读取、load、toggle、Reload 不再覆盖新内容，当前失败仍明确提示。
未改变 Backend contract、IPC channels 或视觉方案。

本次相关 65 个 Node 测试与 25 个 Electron 场景通过，覆盖旧读取/启动读取/toggle/Reload
拒绝不冻结新视图、旧失败保留日志、当前失败仍可见、原始 rejection 传播与既有错误恢复次序。
