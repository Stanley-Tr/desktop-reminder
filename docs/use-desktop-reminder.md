# 使用 Desktop Reminder

这些端到端操作指南面向技术型 Windows 用户和维护者。它们提供具体输入、操作和预期结果。完整行为契约请参阅 [Desktop Reminder 参考](desktop-reminder-reference.md)。

## 启动会话并恢复卡片

### 使用本地 reminder data 启动

1. fresh checkout 后，创建本地数据：

   ```powershell
   Copy-Item data\reminders.example.md data\reminders.md
   ```

2. 双击 `Start Desktop Reminder.vbs`。

**预期：**恰好打开一张卡片，不会持续显示 Terminal，且 Desktop Reminder 不显示 Taskbar button。初始 view 为 `Active`。

如需 diagnostic run，请使用：

```powershell
npm start
```

**预期：**打开相同的卡片，同时 `console.error()` diagnostics 保留在 Terminal 中。

### 恢复隐藏/最小化的卡片

1. 最小化卡片，或按 `Win+D`。
2. 按默认的 `CommandOrControl+Alt+R`，即 `Ctrl+Alt+R`。

**预期：**最小化卡片会恢复；隐藏卡片会出现；已可见卡片会获得 focus。如果已更改 `settings.shortcut.show`，请使用该快捷键。

### 验证 single-instance 行为

1. 保持卡片运行。
2. 再次运行 `npm start` 或启动 `Start Desktop Reminder.vbs`。

**预期：**不打开第二张卡片或 Tray icon；现有卡片会被带到前台。

## 创建并重新加载分组 reminders

1. 选择 `Edit`，或者在 UTF-8 editor 中打开 `data\reminders.md`。
2. 保存以下内容：

   ```markdown
   ## Work
   - [ ] Prepare release notes
   - [x] Send status [completion::2026-08-25]

   ## Personal
   - [ ] Buy milk
   ```

3. 选择 `...` > `Reload reminders`。

**预期：**Active 在对应 headings 下显示 `Prepare release notes` 和 `Buy milk`。`Send status` 被隐藏。Completion metadata 不会显示。选择 `Completed` 可查看它。

只有 `## Heading`、`- [ ] Text`、`- [x] Text` 和 `- [X] Text` 会显示。不支持的 Markdown 会保留但不可见。

## 完成和恢复一个 Task

### 完成

使用这一行：

```markdown
- [ ] Submit report [start::2026-08-26]
```

1. 在 `Active` 中单击其 checkbox（而不是文本）。
2. 检查 `reminders.md`。

**预期：**Task 会立即消失，且变为：

```markdown
- [x] Submit report [start::2026-08-26] [completion::YYYY-MM-DD]
```

`YYYY-MM-DD` 是今天的本地 Windows 日期。Start marker 保持原位置。单击文本只会选中文本。

### 恢复

1. 选择 `Completed`。
2. 取消选中 `Submit report`。
3. 返回 `Active`。

**预期：**文件行变为 `- [ ] Submit report [start::2026-08-26]`；所有小写 completion markers 均被移除；Task 离开 Completed 并出现在 Active 中。

## 关闭并重新打开 Task tree

1. 保存并重新加载以下输入：

   ```markdown
   ## Release
   - [ ] Publish release
       - [ ] Final review
       - [ ] Notify stakeholders
       - [x] Archive draft [completion::2026-08-24]
   ```

2. 单击 `Publish release`。
3. 在 `Complete task?` 中单击 `Cancel`。
4. 再次单击 `Publish release`，然后单击 `Confirm`。

**预期：**Cancel 不改变任何内容。Confirm 使用同一个当前日期完成 Main 和两个原本 open 的 children；`Archive draft` 保持不变。该树离开 Active 并出现在 Completed 中。

5. 在 Completed 中取消选中 `Final review`。

**预期：**`Final review` 和 `Publish release` 会重新打开；`Notify stakeholders` 和 `Archive draft` 保持各自状态。整棵树在 Active 中可见。

保持 children 紧随 Main，并使用一个 Tab 或恰好四个空格缩进。空行/插入行、两个空格、八个空格或更深缩进会改为创建独立 Tasks。

## 使用 views 和 completed grouping

1. 添加并重新加载：

   ```markdown
   - [ ] Next quarter planning [start::2099-01-01]
   ```

2. 选择 `Active`，再选择 `All open`。

**预期：**它在 Active 中隐藏，在 All open 中可见。Malformed `[start::invalid]` 保持在 Active 中。

3. 选择 `Completed`。
4. 确认新 selector 显示 `By date`；选择 `By type`。

**预期：**By date 按有效 completion dates 从新到旧列出，并以 `No recorded date` 结束，包含缺失/无效/重复/不同大小写的 dates。By type 按 `##` heading 分组。Grouping selector 在 Completed 外隐藏；选择仅持续到退出。

## 推迟和循环 Task

### 推迟

1. 添加并重新加载：

   ```markdown
   - [ ] Submit tax form [start::2099-04-01]
   ```

**预期：**它不在 Active 中，在 All open 中可见，并且不显示日期。无需更改文件，到达或超过其 start 后它会出现在 Active 中。

### 每周和每月 recurrence

1. 添加并重新加载：

   ```markdown
   - [ ] Weekly review [start::2026-08-24] [repeat::week]
   - [ ] Month-end close [start::2026-01-31] [repeat::month]
   ```

2. 分别单击每个 checkbox 一次。

**单击前预期：**Active/All open 显示 `Weekly review 2026-08-24` 和 `Month-end close 2026-01-31`；metadata brackets 被隐藏。

**单击后预期：**两项均保持 unchecked。Start dates 变为 `2026-08-31` 和 `2026-02-28`；不会添加 completion marker。如果下一个日期已逾期，请再次单击以恰好再推进一个周期。

### Workday recurrence

1. 写入 `data\china-workdays.json`：

   ```json
   [
     "2026-08-25",
     "2026-08-26",
     "2026-08-27"
   ]
   ```

2. 添加并重新加载：

   ```markdown
   - [ ] China workday review [start::2026-08-24] [repeat::workday]
   ```

3. 单击 checkbox。

**预期：**Task 保持 unchecked，其 start 变为 `2026-08-25`，即严格晚于旧 start 的第一个列出日期。

### 修复 recurrence error

1. 添加并重新加载：

   ```markdown
   - [ ] Ambiguous review [start::2026-08-24] [start::2026-08-25] [repeat::week]
   ```

2. 单击其 checkbox。
3. 移除一个 start marker，保存并选择 `Reload reminders`。
4. 再次单击它。

**预期：**第 2 步不写入，显示 `RECURRENCE_START_MARKER_INVALID`，并将此 Task 标记为 red/bold。仅关闭 banner 会保留 highlight。成功 reload 会清除 banner/highlight；下一次单击会将唯一 start 推进七天。对无效 repeat markers、tree recurrence、无效 workday JSON 和 exhausted workdays 采用相同的 fix-save-reload-retry 流程。

## 更改 settings、editor 和 shortcut

1. 保存以下部分 `data\settings.json`：

   ```json
   {
     "window": { "backgroundColor": "#FFF3D9", "backgroundOpacity": 0.9, "cornerRadius": 20 },
     "text": { "itemFontSize": 16 },
     "editor": { "command": "C:\\Program Files\\Notepad++\\notepad++.exe" },
     "shortcut": { "show": "CommandOrControl+Shift+R" }
   }
   ```

2. 选择 `...` > `Reload settings`。
3. 隐藏卡片并按 `Ctrl+Shift+R`。

**预期：**有效的已提供 fields 与 defaults 合并，visual changes 会应用，新 shortcut 可以恢复卡片。`Edit` 恰好使用配置的 executable 与固定 reminders file 启动。缺失 executable 会给出 `REMINDER_EDITOR_OPEN_FAILED`，绝不改用其他 editor。

错误的 individual fields 使用其文档化 defaults。Malformed/unreadable whole JSON 会给出 `SETTINGS_RELOAD_FAILED` 并应用所有 defaults。Reload 会改变 minimum size，但不会重新定位或缩放现有卡片。

## 保存和重置卡片位置

1. 从背景或 heading 拖动，并从边缘/角落缩放。
2. 选择 `...` > `Exit`。
3. 再次启动。

**预期：**恢复最后的位置和尺寸。

要重置 bounds，请关闭 app 并删除 state：

```powershell
Remove-Item data\state.json
```

**预期：**下一张卡片使用配置的 default dimensions，位于主显示器工作区右下角。Invalid state 具有相同回退行为，并在 diagnostic Terminal run 中记录日志。

## Reload、使用菜单和诊断 errors

1. 保存 `reminders.md` 或 `china-workdays.json`；选择 `...` > `Reload reminders`。
2. 保存 `settings.json`；选择 `...` > `Reload settings`。

**预期：**仅保存不会触发 watcher。成功的 reminder reload 会清除显示的 operation errors 和 Task highlights。

若 checkbox 写入失败，卡片会重新读取实际磁盘内容，而非假装成功。修正 error code 指出的输入，reload 后重试。详细诊断请使用：

```powershell
npm start
```

复现问题并检查 `console.error()` output。

最后，在卡片任意位置右键。**预期：**browser menu 被抑制，原生 `View` 恰有一个 checkmark。若 Tray 可见，其右键菜单相同；单击它不执行任何操作。从任一 native menu 或 `...` 中选择 `Exit`，以保存 bounds 并终止。
