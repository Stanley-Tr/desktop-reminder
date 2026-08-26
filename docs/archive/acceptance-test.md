# Archived: Desktop Reminder 手工验收清单

# Desktop Reminder 手工验收清单

> `npm test` 自动覆盖纯逻辑及稳定的 Electron Renderer / Preload / IPC 流程，但不替代本清单。本清单主要验证 Windows Shell 集成：Tray、Taskbar、`Win + D`、`Alt + Tab`、无边框拖动和缩放。运行自动测试前，先通过 `Exit` 关闭日常 Desktop Reminder 实例。

## 1. 环境准备

- 已执行 `npm install`；
- `settings.json` 中 Notepad++ 路径有效；
- `reminders.md` 包含至少两个分组、未完成与已完成事项；
- 应用尚未运行。

## 2. 启动与单实例

### AT-01：开发启动

**Steps**

1. 在项目目录执行 `npm start`。

**Expected**

- Terminal 保持打开并可显示日志；
- 只出现一个提醒卡片；
- 配置的全局快捷键可恢复已隐藏或最小化的卡片。

### AT-02：静默启动

**Steps**

1. 退出应用。
2. 双击 `Start Desktop Reminder.vbs`。

**Expected**

- 不存在持续显示的 Terminal / PowerShell / Command Prompt 窗口；
- 提醒卡片正常显示；
- Taskbar 无 Desktop Reminder 窗口。

### AT-03：单实例

**Steps**

1. 应用运行时再次执行静默启动器或 `npm start`。

**Expected**

- 不创建第二个卡片；
- 不创建第二个 Tray icon；
- 现有卡片处于可见区域。

## 3. Windows 窗口行为

### AT-04：Taskbar 与全局显示快捷键

**Expected**

- Taskbar 无应用窗口；
- 将卡片最小化或通过 `Win + D` 使其不可见后，按配置的快捷键；
- 卡片恢复、显示并获得焦点；卡片已显示时，按快捷键不改变窗口状态。

### AT-05：普通窗口覆盖

**Steps**

1. 打开并最大化 VS Code 或浏览器。

**Expected**

- 普通应用覆盖提醒卡片；
- 卡片不置顶。

### AT-06：返回桌面

**Steps**

1. 按 `Win + D`。

**Expected**

- 可以在桌面看到提醒卡片。

### AT-07：Alt + Tab

**Steps**

1. 按 `Alt + Tab`。

**Expected**

- 提醒卡片尽量不出现在切换列表。

> 如果 AT-04、AT-06 与 AT-07 在目标 Electron/Windows 组合下存在不可同时满足的限制，停止收尾并提交设计偏差报告，不得静默接受。Tray icon 可作为可用时的菜单入口，但其可见性不阻塞 v0.1 交付。

## 4. 位置、尺寸与焦点

### AT-08：首次位置

**Steps**

1. 退出应用并临时移走 `state.json`。
2. 重新启动。

**Expected**

- 使用默认尺寸；
- 出现在主显示器右下角；
- 与屏幕和 Taskbar 保持配置边距。

### AT-09：拖动与缩放

**Steps**

1. 从卡片背景、分组标题或空白区域拖动。
2. 从边缘与四角缩放。
3. 尝试从 Checkbox 和文字区域拖动。

**Expected**

- 非交互区域可拖动；
- 边缘与四角可缩放；
- Checkbox 和文字区域不拖动窗口；
- 文字可选择和复制。

### AT-10：状态恢复

**Steps**

1. 移动并缩放窗口。
2. 执行 Exit。
3. 重新启动。

**Expected**

- 恢复上次位置与尺寸。

### AT-11：无效 state

**Steps**

1. 将 `state.json` 改为无效 JSON。
2. 使用 `npm start` 启动。

**Expected**

- 应用不崩溃；
- Terminal 有错误日志；
- 回退到默认尺寸和右下角。

## 5. Active view

### AT-12：默认视图

**Expected**

- 每次启动只显示 `- [ ]` 项；
- 当前无事项的分组标题不显示。

### AT-13：完成事项

**Steps**

1. 点击一条未完成事项的 Checkbox。

**Expected**

- 事项立即从 Active view 消失；
- `reminders.md` 对应行变为 `- [x]`；
- 其他行、未知 Markdown 和顺序不变。

### AT-14：文字点击

**Steps**

1. 点击提醒文字而不是 Checkbox。

**Expected**

- 状态不变化；
- 可以选择文字。

## 6. Completed view

### AT-15：切换视图

**Steps**

1. 在卡片任意位置右键。
2. 选择 `Show completed items`。

**Expected**

- 只显示完成事项；
- 菜单项变为 `Show active items`。

### AT-16：恢复事项

**Steps**

1. 在 Completed view 取消一条事项的 Checkbox。

**Expected**

- 事项立即从 Completed view 消失；
- Markdown 变为 `- [ ]`；
- 返回 Active view 后可见。

### AT-17：启动不记忆 Completed view

**Steps**

1. 在 Completed view 执行 Exit。
2. 重新启动。

**Expected**

- 启动后进入 Active view。

## 7. 编辑与 Reload

### AT-17a：All open 与 card commands

**Steps**

1. 添加 future 独立 Task、未完成 main-task tree 与已完成 main-task tree。
2. 通过 card view pop-up 选择 `All open`，再打开 `...`。

**Expected**

- 显示 future 独立 Task 与完整未完成 main-task tree，隐藏已完成 main-task tree；
- 当前 view label 为 `All open`，view pop-up 当前项有 accent state；
- `...` 仅显示 `Reload reminders`、`Reload settings` 与 `Exit`；
- `Edit`、view pop-up 与 `...` 均不拖动卡片。

### AT-17b：native View submenu

**Steps**

1. 在 All open 打开 card right-click menu 和 Tray menu。

**Expected**

- `View` submenu 显示 `Active`、`All open` 与 `Completed`；
- 仅 `All open` 有 native checkmark；
- 选择任一项后 card 与 Tray 状态同步。

### AT-18：打开 Notepad++

**Steps**

1. 选择 `Edit reminders`。

**Expected**

- Notepad++ 打开正确的 `data/reminders.md`。

### AT-19：手动 Reload reminders

**Steps**

1. 在 Notepad++ 修改并保存提醒。
2. 观察卡片尚未自动变化。
3. 选择 `Reload reminders`。

**Expected**

- 保存后不自动刷新；
- 手动 Reload 后显示最新内容。

### AT-20：无效 Notepad++ 路径

**Steps**

1. 将 editor command 改为无效路径并 Reload settings。
2. 选择 `Edit reminders`。

**Expected**

- 应用不崩溃；
- 不启动其他编辑器；
- 使用 `npm start` 时可以看到错误日志。

## 8. Settings

### AT-21：Reload settings

**Steps**

1. 修改字体、字号、颜色、圆角、透明度或间距。
2. 选择 `Reload settings`。

**Expected**

- 新配置立即应用；
- 不需要重启应用。

### AT-22：无效 settings

**Steps**

1. 将 `settings.json` 改为无效 JSON。
2. 选择 `Reload settings`。

**Expected**

- 应用不退出；
- 使用内置默认配置；
- Terminal 中有错误日志。

## 9. 内容布局与空状态

### AT-23：长文本

**Expected**

- 长提醒自动换行；
- Checkbox 与第一行顶部对齐；
- 不出现水平滚动条。

### AT-24：内容滚动

**Expected**

- 内容超过窗口高度时出现 Chromium 默认垂直滚动条。

### AT-25：空状态

**Steps**

1. 使当前视图没有事项。

**Expected**

- 显示配置的友好空状态；
- 卡片不隐藏。

## 10. 菜单与退出

### AT-26：全卡片右键

**Expected**

- 背景、标题、文字、Checkbox 和空白区域右键均打开应用菜单；
- 不出现浏览器默认菜单；
- 右键 Checkbox 不切换状态。

### AT-27：Tray 菜单

**Expected**

- Tray 右键菜单与卡片核心菜单一致；
- 单击 Tray icon 无动作；
- 不存在 Hide / Show。

### AT-28：Exit

**Steps**

1. 从卡片或 Tray 选择 `Exit`。

**Expected**

- 卡片关闭；
- Tray icon 消失；
- Electron 进程终止；
- 窗口状态已保存。

## 11. Completion metadata

### AT-29：完成事项时写入并隐藏标记

**Steps**

1. 在 `reminders.md` 添加 `- [ ] Buy milk [completion::old] [completion::2026-08-01]`。
2. 在 Active view 点击其 Checkbox。
3. 检查卡片和 `reminders.md`。

**Expected**

- 卡片不显示任何 `[completion::...]` 文本；
- 对应行是 `- [x] Buy milk [completion::YYYY-MM-DD]`，且只保留一个标记；
- 日期是操作当天的 Windows 本地日期。

### AT-30：取消完成时删除标记

**Steps**

1. 在 Completed view 点击带有一个或多个 `[completion::...]` 标记的事项 Checkbox。
2. 检查 `reminders.md`。

**Expected**

- 对应行的 Checkbox 状态变为 `- [ ]`，并保留原任务文字；
- 该行不保留 completion metadata 或由其产生的多余空格；
- 无 completion metadata 的历史已完成事项也可正常取消完成。

### AT-31：加载不会改写历史事项

**Steps**

1. 在 `reminders.md` 添加 `- [x] Existing completed task`，不含 completion metadata。
2. 启动应用或选择 `Reload reminders`。
3. 检查文件。

**Expected**

- 卡片正常显示事项；
- 文件内容不自动写入 completion metadata。

## 12. Start date metadata

### AT-32：Active view start date 过滤

**Steps**

1. 在 `reminders.md` 添加以下未完成事项：
   ```text
   - [ ] No start date
   - [ ] Available today [start::YYYY-MM-DD]
   - [ ] Available later [start::2099-01-01]
   - [ ] Invalid start value [start::invalid]
   ```
   将 `YYYY-MM-DD` 替换为 Windows 本地当天日期。
2. 执行 `Reload reminders` 并检查 Active view。
3. 切换到 Completed view，并添加或检查一条带未来 start tag 的已完成事项。
4. 完成一条带 start tag 的未完成事项并检查文件。

**Expected**

- Active view 显示无 start tag、当天 start tag 和非标准 start value 的事项；
- Active view 隐藏未来标准 start date 的事项；
- 所有小写 `[start::...]` 标记不显示在任务文字中；
- Completed view 显示带未来 start tag 的已完成事项；
- Checkbox 完成后，start tag 保持原位置，completion metadata 写入行末。

## 13. Nested Task aggregation

### AT-33：Active 与 Completed 任务树

**Steps**

1. 添加一个未完成 main-task，后接已完成、当天 start 和 future start 的 Tab 或 4 空格 sub-task。
2. `Reload reminders`，检查 Active view。
3. 关闭 main-task 后切换 Completed view。

**Expected**

- Active view 显示完整树，包括已完成和 future sub-task；
- 关闭后 Active view 不再显示该树，Completed view 显示完整树；
- main-task 未完成时，已完成 sub-task 不在 Completed view 单独显示。

### AT-34：整体关闭确认与恢复

**Steps**

1. 为未完成 main-task 配置 2 个未完成 sub-task，点击 main-task Checkbox。
2. 选择 `Cancel`，检查文件。
3. 再次点击并选择 `Confirm`，检查文件。
4. 在 Completed view 点击一个 sub-task Checkbox。

**Expected**

- 确认框阻止卡片其余交互；`Cancel` 不写入；
- `Confirm` 将 main-task 与原本未完成 sub-task 写为完成，使用相同 completion 日期；已完成 sub-task 原样保留；
- 恢复 sub-task 时，同时恢复 main-task；其他 sub-task 不变。

## 14. Recurring Task and operation errors

### AT-35：循环 Task 推进

**Steps**

1. 在 `reminders.md` 添加独立未完成 Task，分别使用 `[repeat::workday]`、`[repeat::week]`、`[repeat::month]` 与有效 start date。
2. 在 `china-workdays.json` 准备严格升序的工作日日期 array，并执行 `Reload reminders`。
3. 依次关闭三条 Task。

**Expected**

- workday 使用表中下一个严格更晚日期；week 加 7 天；month 在短月取月末；
- 三条 Task 均保持 `- [ ]`，只更新唯一 start tag；
- 循环 Task 的 repeat/start metadata 不显示在卡片文字中；
- 已逾期的下一日期继续显示在 Active view，可再次关闭。

### AT-36：循环错误与修复 Reload

**Steps**

1. 为独立 Task 写入重复 start tag、未知 repeat tag，或将 repeat tag 写入 main-task/sub-task。
2. 点击对应 Checkbox。
3. 修复 `reminders.md` 或 `china-workdays.json`，执行 `Reload reminders`，再重试。

**Expected**

- 错误时不改写 `reminders.md`；
- 卡片显示可关闭的 inline banner，包含稳定 error code 与中文提示；
- 成功 Reload 后 banner 清除，修复后的 Task 可以正常关闭；
- 其他 Task、视图与卡片操作保持可用。

### AT-37：问题 Task 高亮

**Steps**

1. 为一个可见的独立循环 Task 写入无效循环声明，例如两个 `[start::...]`，保存并 `Reload reminders`。
2. 点击其 Checkbox，观察 banner 和 Task。
3. 关闭 banner。
4. 修复该 Task，保存并成功执行 `Reload reminders`。

**Expected**

- 错误时 banner 显示稳定 code 和中文提示；仅被点击的错误 Task 文字为红色加粗；
- 关闭 banner 后，错误 Task 仍保持红色加粗；
- 成功 Reload 后，banner 消失且 Task 恢复常规样式；
- 无 Task reference 的错误不会高亮任意 Task。

### AT-38：循环 Task Schedule Anchor 显示

**Steps**

1. 添加有效、独立且未完成的循环 Task：`- [ ] Weekly review [start::2026-08-31] [repeat::week]`，执行 `Reload reminders`。
2. 在 `Active` 和 `All open` 检查该 Task；将卡片缩窄以触发日期换行。
3. 添加或切换到带相同 metadata 的已完成 Task，并检查 `Completed`。
4. 添加普通 Task、无效循环声明和带 repeat marker 的 main-task/sub-task。

**Expected**

- `Active` 与 `All open` 中的有效循环 Task 显示 `Weekly review 2026-08-31`，不显示方括号、`start` 或 `repeat`；
- 日期与任务文字同字号且更浅；空间不足时完整日期整体换行，不截断、不在日期字符间断行、无水平滚动条；
- 已完成、普通、无效循环声明和任务树中的 Task 不显示 Schedule Anchor；
- 关闭有效循环 Task 后，若该 Task 在当前 view 仍可见，日期立即显示推进后的 start value。
