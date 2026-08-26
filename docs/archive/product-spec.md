# Archived: Desktop Reminder 产品规格

## 1. 产品概述

Desktop Reminder 是一个运行在 Windows 11 桌面上的轻量提醒控件。它通过分组 Checklist 显示用户主动维护的提醒，帮助用户在查看桌面时看到尚未完成的事项。

它不是完整的任务管理系统。产品重点是友好、轻量、可控，并与用户现有的 Notepad++ 编辑习惯协作。

## 2. 核心使用场景

1. 用户手动启动应用。
2. 提醒卡片显示在桌面右下角，不占用 Taskbar。
3. 打开 VS Code、SAP GUI 或浏览器后，普通应用窗口能够覆盖提醒卡片。
4. 用户返回桌面时可以看到提醒卡片。
5. 用户点击 Checkbox 完成事项，事项立即从 Active view 消失。
6. 用户可以切换到 Completed view，查看和恢复已完成事项。
7. 用户使用 Notepad++ 编辑 `reminders.md`，保存后手动执行 `Reload reminders`。
8. 不再需要该控件时，用户通过卡片或 Tray 右键菜单执行 `Exit`。
9. 卡片被最小化或暂时不可见时，用户按配置的全局快捷键恢复并聚焦卡片；默认快捷键为 `Ctrl+Alt+R`。

## 3. 功能需求

### 3.1 窗口与桌面行为

- 主窗口为无系统标题栏的半透明圆角卡片。
- 不设置 Always on Top。
- 不在 Taskbar 显示应用窗口。
- 尽量不出现在 `Alt + Tab` 中。
- 程序注册全局显示快捷键；默认值为 `Ctrl+Alt+R`，可在 `settings.json` 配置并通过 `Reload settings` 应用。
- 卡片已隐藏或最小化时，快捷键恢复、显示并聚焦卡片；卡片已显示时，快捷键不执行操作。
- Tray icon 是可用时的菜单入口；其可见性不作为 v0.1 交付条件，也不用于最小化或隐藏卡片。
- 第一版只支持单显示器。
- 第一次运行时显示在主屏幕右下角，并保留可配置边距。

### 3.2 移动和缩放

- 卡片可拖动。
- 卡片可通过边缘和四角缩放。
- 背景、分组标题及项目间空白区域可以拖动窗口。
- Checkbox 和提醒文字区域不可用于拖动。
- 用户可选择和复制提醒文字。
- 保存上次窗口的 `x`、`y`、`width`、`height`。
- 下次启动恢复上次位置与尺寸。
- 如果状态不存在、无效或窗口完全不可见，则回退到默认尺寸和主屏幕右下角。
- 内容超出高度时使用 Chromium 默认垂直滚动条；不使用水平滚动条。

### 3.3 提醒内容格式

`reminders.md` 是提醒内容和完成状态的唯一数据源。

仅支持以下最小格式：

```markdown
## 英语

- [ ] 每天至少学习 5 个新词
- [x] 完成今日复习

## 工作

- [ ] 先完成可运行版本
```

解析规则：

- `## ` 开头的二级标题表示分组；
- `- [ ] ` 表示未完成事项；
- `- [x] ` 和 `- [X] ` 表示已完成事项；
- 顶格 Checklist 行后连续的 Tab 或 4 个空格缩进 Checklist 行是该行的一级 sub-task；空行、标题、其他内容或下一个顶格 Checklist 行结束该任务树；
- 2 个或 8 个空格、多级缩进、或没有紧邻顶格 Checklist 行的缩进 Checklist 行仍按独立 Task 处理；
- 空行忽略；
- 其他内容不显示；
- 应保留不支持的原始内容，不得在切换 Checkbox 时主动删除或重排；
- 某个分组在当前视图没有事项时，不显示该分组标题。
- 事项行中的 `[completion::...]` 是 completion metadata，不显示在提醒文字中。
- 事项行中的 `[start::...]` 是 start metadata，不显示在提醒文字中；仅有效、未完成、独立的循环 Task 在 `Active` 或 `All open` 中会额外显示其 Schedule Anchor 日期。

Completion metadata 规则：

- 仅 Renderer checkbox 实际切换事项时维护；
- 将事项设为完成时，删除该行全部符合 `\[completion::[^\]]*\]` 的小写标记和由其产生的多余分隔空格，再在行末写入一个使用 Windows 本地日期的 `[completion::YYYY-MM-DD]`；
- 取消完成时，删除该行全部上述标记，不保留完成历史；
- 加载、刷新和解析不会自动添加、更新或删除标记；
- 已存在标记不要求日期有效，也不要求位于行末。

Start metadata 规则：

- 仅小写 `[start::...]` 标记生效；解析时取同一行从左到右的第一个标记值作为 start date，并从提醒文字中移除全部小写 start 标记；
- Active view 中，未完成事项无 start tag、start value 不符合 `YYYY-MM-DD`，或 start value ≤ Windows 本地当天日期时显示；标准格式且值 > 当天时隐藏；
- Completed view 不检查 start date；
- 应用不自动添加、更新或删除 start tag；Checkbox 切换保留 start tag 原位置。

Repeat metadata 规则：

- 仅小写 `[repeat::workday]`、`[repeat::week]`、`[repeat::month]` 生效，且不显示在 Task 文字中；其他大小写形式是可见普通文字。
- Repeat 仅支持未完成的独立 Task。循环 Task 必须恰好包含一个真实日历日期的 `[start::YYYY-MM-DD]` 和一个支持的 repeat tag。
- 点击有效循环 Task 的 Checkbox 时，Checkbox 继续保持 `- [ ]`，仅就地更新其唯一 start tag；不写入或删除 completion metadata。
- `[repeat::week]` 将 start date 加 7 个日历日；`[repeat::month]` 推进到下一月同日，下一月无该日时取月末。
- `[repeat::workday]` 从 `data/china-workdays.json` 取严格晚于当前 start date 的第一个中国工作日。start date 本身不要求是工作日。
- 如果推进后的日期仍不晚于 Windows 本地当天，Task 继续显示在 Active view，用户可再次关闭以逐次追赶遗漏周期。
- 带 repeat tag 的 main-task 或 sub-task、缺失/重复/无效 start 或 repeat tag、无效工作日表或表中无后续工作日均阻止此次写入；用户修复数据并 `Reload reminders` 后重试。
- 已完成且带 repeat tag 的独立 Task 在 Completed view 继续按普通 Task 的恢复规则处理，不执行循环推进。
- 有效循环 Task 在 `Active` 或 `All open` 显示时，将其唯一真实日历日期的 start value 作为紧跟任务文字的 `YYYY-MM-DD` Schedule Anchor。日期与任务文字同字号、使用由 `settings.text.itemColor` 推导的较浅颜色；日期本身不可拆分，空间不足时整体换行。普通、无效、已完成或任务树中的 Task 不显示该日期。

嵌套 Task 规则：

- 未完成 main-task 的 Active view 可见性仅取决于 sub-task：存在未完成且非 future 的 sub-task 时显示；全部 sub-task 已完成时也显示，以便关闭整体；
- Active view 中可见的任务树始终显示 main-task 与全部直接 sub-task，包括已完成和 future sub-task；main-task 自身的 start metadata 不参与此判定；
- Completed view 仅在 main-task 已完成时显示完整任务树；main-task 未完成时，其中已完成的 sub-task 不单独显示；
- sub-task Checkbox 只切换该行；但在已完成任务树中恢复已完成 sub-task 时，同时恢复 main-task，其他 sub-task 不变。点击未完成 main-task 时，main-task 与全部原本未完成 sub-task 一起完成；2 个或更多未完成 sub-task 时先确认。点击已完成 main-task 时只恢复 main-task；
- 本次整体关闭中变为完成的行使用同一 Windows 本地日期写入 completion metadata，原本已完成的 sub-task 保持不变。

### 3.4 Active view

- 每次启动默认进入 Active view。
- 独立 Task 仅显示未完成事项；任务树按“嵌套 Task 规则”显示。
- 只有 Checkbox 可点击，点击文字不切换状态。
- 点击独立 Task Checkbox 后：
  1. 将对应 Markdown 行从 `- [ ]` 改为 `- [x]`，并写入当天的 completion metadata；
  2. 以 UTF-8 保存文件；
  3. 写入成功后立即从当前视图隐藏事项。

### 3.5 Completed view

- 通过右键菜单或卡片内的 `Show completed items` 进入。
- 当前卡片显示已完成独立 Task 与已完成 main-task 的完整任务树。
- 菜单项变为 `Show active items`。
- 点击已完成独立 Task Checkbox 后：
  1. 将 `- [x]` 或 `- [X]` 改为 `- [ ]`，并删除该行 completion metadata；
  2. 保存文件；
  3. 事项立即从 Completed view 消失。
- 不记住退出前的视图。每次启动仍进入 Active view。

### 3.6 All open view

- `All open` 显示所有未完成独立 Task，不因 future start date 隐藏。
- 未完成 main-task 显示完整直接任务树；已完成 main-task 隐藏整棵树。
- 显示的任务树可包含已完成或 future sub-task。
- Checkbox、main-task confirmation、completion metadata 与写入失败后的 reload 行为和现有视图相同。

### 3.7 空状态

当当前视图没有可显示事项时，显示友好空状态，而不是空白卡片或自动隐藏窗口。

默认 Active view 文案示例：

```text
✓ All done
今天的提醒都完成了
```

文案及样式应可通过 `settings.json` 配置。

### 3.8 内容编辑与重新加载

- 右键菜单或卡片内的笔形按钮 `Edit reminders` 使用 Notepad++ 打开 `reminders.md`。
- Notepad++ executable 路径由 `settings.json` 明确配置。
- 不自动搜索 Notepad++。
- 不使用系统默认 Markdown 编辑器作为 fallback。
- 不开发应用内编辑器。
- 不监听文件变更。
- 用户保存文件后，通过 `Reload reminders` 手动刷新卡片。
- Checkbox 操作写入成功后立即刷新，不需要手动 Reload。
- Active view 每次加载或刷新时按 Windows 本地当天日期重新计算 start date 可见性。
- `Reload reminders` 同时重新读取 `reminders.md` 与 `data/china-workdays.json`；不监听这两个文件的变更。

### 3.9 外观配置

全部主动配置集中在 `settings.json`，不开发 Settings UI。

至少支持：

- 默认窗口尺寸、最小尺寸；
- 初始位置和屏幕边距；
- 背景颜色、透明度、圆角、外边距；
- 分组字体、字号、字重和颜色；
- 事项字体、字号和颜色；
- 分组间距、事项间距、Checkbox 与文字间距；
- Checkbox 尺寸、强调色和 Hover 色；
- 空状态文案及样式；
- Notepad++ command 路径。
- 全局显示快捷键。

Checkbox 的结构和勾选图形由程序固定，不建设通用主题引擎。

修改 `settings.json` 后，通过 `Reload settings` 手动应用。

### 3.10 卡片与菜单命令

- 卡片底部显示 `Edit`、当前 view 的直接选择 button 与 `...` More button。
- view pop-up 提供 `Active`、`All open` 与 `Completed`，当前项使用 accent-color 状态。
- `...` 仅提供 `Reload reminders`、`Reload settings` 与 `Exit`。
- 卡片右键与 Tray 菜单保留完整入口，并使用带原生 checkmark 的 `View` submenu。

### 3.11 右键菜单

卡片任意区域右键均打开应用菜单，同时禁用浏览器默认菜单。

卡片与 Tray 使用相同完整菜单：

```text
Edit reminders
View > Active / All open / Completed
Reload reminders
Reload settings
Exit
```

Tray icon 单击不执行操作。

### 3.12 启动、单实例与退出

- 只允许一个应用实例。
- 第二次启动不得创建第二个窗口或 Tray icon。
- 第二实例尝试启动时，使现有窗口回到可见位置。
- 开发和诊断使用 `npm start`。
- 日常使用通过无持续 Terminal 的静默启动器启动。
- 第一版不打包，不生成安装程序或独立 EXE。
- 只有 `Exit` 真正结束应用。
- 退出时保存窗口状态、移除 Tray icon 并结束 Electron 进程。

## 4. 错误处理

采用最简单的日志与回退策略：

- 不弹出错误 message box；
- 错误通过 `console.error()` 输出，使用 `npm start` 时可在 Terminal 查看；
- 用户直接触发的可恢复错误（Checkbox、Reload、Edit reminders）同时在卡片内显示可关闭的 inline error banner。banner 显示稳定 error code 和源码内映射的中文提示；成功 `Reload reminders` 清除当前 banner。
- 若 operation error 包含受控 Task reference，卡片同时将该 Task 文字显示为红色加粗；关闭 banner 不清除高亮，成功 `Reload reminders` 后恢复常规样式。无 Task reference 的错误只显示 banner。
- `settings.json` 无效时记录错误并使用内置默认值；
- `state.json` 无效时记录错误并使用默认位置与尺寸；
- `reminders.md` 无法读取或无有效内容时记录错误并显示空状态；
- 不支持的 Markdown 行忽略；
- Checkbox 写入失败时记录错误，并重新读取磁盘内容，不能让 UI 假装写入成功；
- Notepad++ 路径无效时记录错误且不执行操作；
- 非致命错误不应导致应用退出。

## 5. v1 Non-goals

第一版明确不实现：

- Always on Top；
- 真正嵌入 Windows WorkerW 桌面层；
- 自动刷新文件；
- 文件锁、冲突检测和自动合并；
- 每日、每 N 天、每季度、每年或定时自动重置；
- 其他地区、联网下载或自动维护的工作日历；
- 多显示器适配；
- 应用内编辑器；
- 完整 Markdown parser；
- 普通段落、链接、粗体、嵌套列表等 Markdown 展示；
- 自定义滚动条；
- React、Vue、TypeScript 或数据库；
- 打包、安装、自动启动和自动升级；

## 6. 产品级完成标准

- 用户能以静默方式启动应用，且不保留 Terminal；
- Taskbar 不显示 Desktop Reminder 窗口；
- 配置的全局快捷键能恢复、显示并聚焦已隐藏或最小化的卡片；
- 提醒卡片持续显示在桌面且不置顶；
- Active / Completed view、Checkbox 和 Markdown 写入正确；
- Notepad++ 编辑与手动 Reload 可用；
- 位置、尺寸和外观配置可以保存与恢复；
- 单实例和 Exit 行为正确；
- `npm test` 的 `node:test` 与 Playwright Electron 自动测试通过；Playwright 只使用项目 Electron，不自动下载浏览器；
- 手工验收清单全部完成；
- README、Architecture、Decisions 和迭代文档与实现一致。
