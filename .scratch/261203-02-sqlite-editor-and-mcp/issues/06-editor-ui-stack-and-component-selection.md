# 编辑窗口前端技术栈与成熟组件库选型

Type: grilling
Status: resolved
Blocked by: 01, 02

## Question

秉持“不重复造轮子”原则并遵循 `AGENTS.md` 跨技术栈对比规则，结合[受控任务领域模型与核心编辑工作流边界](01-domain-model-and-controlled-workflows.md)与[TickTick、Todoist 与 Raycast 编辑工作流及视觉参考取证](02-reference-workflows-and-visual-evidence.md)，敲定前端工程底座：

1. **前端框架与成熟组件库选型**：针对独立编辑窗口所需的表单受控校验、日期选择器、自定义循环配置器、下拉/命令面板（Popover / Command / Dropdown）、单层子任务列表与拖拽排序、键盘无障碍焦点管理，仅给出**最佳体验方案**与**最佳契合方案**（如两者一致则合并），对比组件完备度、视觉定制贴合度（Raycast 风格）、构建链引入成本、Windows 便携包体积影响与长期维护风险。
2. **双窗口前端栈关系**：桌面常驻小卡片是继续保持零开销轻量页面（仅切换底层 IPC 数据契约），还是与新编辑窗口共享同一套前端构建与基础样式 Token？

## Comments

### 2026-12-03 第一轮决策（用户全部接受推荐）

1. **前端框架与成熟组件库（最佳体验方案）**：React + TypeScript + Vite + Tailwind CSS + Radix UI（shadcn/ui 源码模式）+ React DayPicker + `cmdk` + `@dnd-kit`，编译为静态产物打入 `app.asar`（约 150–300 KB，零原生模块）。
2. **双窗口前端栈关系**：双窗口解耦，桌面常驻小卡片保留现有轻量原生 HTML/CSS/JS（仅替换底层 IPC 数据源与清单/分组展示），新前端栈仅用于独立编辑窗口。
3. **安全边界与测试**：编辑窗口严格沿用 `contextIsolation: true`、`nodeIntegration: false`、严格 CSP 与窄语义 `preload` IPC；端到端交互沿用 Playwright Electron 套件。

## Answer

编辑窗口前端工程底座已拍板：

1. **选定方案（最佳体验方案）**：独立编辑窗口采用 **React + TypeScript + Vite + Tailwind CSS + Radix UI（shadcn/ui 源码归仓模式）+ React DayPicker + `cmdk` + `@dnd-kit`**。
   - 所有复杂交互（弹窗/下拉/焦点陷阱、日历日期选择、Raycast 风格 `Ctrl+K` 命令与动作面板、清单/分组/子任务无障碍拖拽排序）全部复用成熟组件，零手搓基础轮子；
   - 样式归属本仓，可精准贴合 Raycast Windows 1px 细线与克制桌面质感；
   - 静态打包产物约 `150–300 KB` 随 `app.asar` 分发，零原生模块，完全兼容 Windows x64 绿色便携包。
2. **双窗口解耦策略**：桌面常驻小卡片保持现有轻量原生 HTML/CSS/JS，仅切换至新的受控 SQLite IPC 契约与“清单 → 分组”投影，保护既有 Playwright 回归测试并控制交付风险。
3. **安全边界不变**：编辑窗口仅加载 Vite 静态产物，坚守 `contextIsolation: true`、`nodeIntegration: false`、零内联脚本 CSP 及受控窄语义 `preload` IPC。
