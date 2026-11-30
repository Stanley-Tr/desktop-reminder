# 使用 Desktop Reminder

此操作指南面向 Windows 用户。完整规则见 [Desktop Reminder 参考](desktop-reminder-reference.md)。

## 启动与编辑 Task Documents

1. 在数据目录创建 `tasks\`，并在其中创建一个 UTF-8 `.md` 文件，例如 `data\tasks\work.md`。
2. 双击 `Start Desktop Reminder.vbs`，或从项目目录运行 `npm start` 以查看诊断日志。
3. 用 `Edit` 选择要打开的 Task Document；保存后选择 `...` > `Reload reminders`。

卡片每次启动默认显示 `Active`。双击 Tray 图标，或按 `Ctrl+Alt+R`（或 `settings.shortcut.show`），恢复隐藏或最小化的卡片；已显示时聚焦已有卡片。单击 Tray 无动作。

## 编写 Task 与 Main Task

```markdown
## Release
- [ ] Prepare notes [start::2026-09-08]
- Release checklist
    - [ ] Ship [start::2026-09-08]
    - [ ] Announce [start::2026-09-10]
```

普通 checkbox 项均可单独切换。`Release checklist` 是 plain Main Task，只在它的匹配 Sub-task 出现的视图中作为无 checkbox 的 context 出现。Sub-task 只能紧跟 Main，缩进一个 Tab 或四个空格；只支持一层。

不要使用旧语法 `- [ ] Main` 加缩进 checkbox：它现在表示两个独立 Task，应用不会转换或改写它。没有直接 Sub-task 的普通 bullet 也不显示。

单击 checkbox 完成时仅修改该行并追加当天 `[completion::YYYY-MM-DD]`；在 Completed 中取消选择会移除 lowercase completion metadata。

任务文字支持 `[说明](https://example.com/path)` 和 HTTP 链接：卡片显示说明，点击后默认使用 `C:\Program Files\Google\Chrome\Application\chrome.exe` 打开。裸 URL 和不支持的 Markdown 链接保持普通文字；Task Note 正文仍按纯文本显示。若浏览器不可用，卡片会报告错误并禁用链接。

有效链接 URL 中即使包含 `[start::...]`、`[repeat::...]` 或 `[completion::...]`，这些文字也不会作为任务 metadata 处理或在切换任务时被改写；链接之外的 metadata 继续按原规则处理。

## 为 Task 添加 Task Note

Task Note 用于保存不适合放在短 Task 文本中的背景、理由和约束。它只能跟在一个独立 checkbox Task 或 plain Main Task 的下一物理行；`[note]` 与 `[/note]` 必须都是第 1 列、全小写且独占一行。

```markdown
- [ ] Prepare launch brief [start::2026-09-08]
[note]
说明这项工作的目标、约束或决策背景。

空行会在阅读框中形成新的段落。
[/note]
```

要为整个 Task Tree 写 Note，请将它放在 Main Task 与直接 Sub-task 之间：

```markdown
- Release checklist
[note]
这段说明属于整棵 Task Tree，而不是某一个 Sub-task。
[/note]
    - [ ] Ship
```

Note 至少要有一行非空内容，每个 Note Host 最多有一个有效 Note。Sub-task 不能承载 Note。Note 正文始终是普通文本：即使其中包含 heading、`- [ ] checkbox`、metadata、链接或其他 Markdown，也不会被解析、显示为可操作 Task，或写回 Task Document。

保存 Task Document 后，选择 `...` > `Reload reminders`。有效 Note Host 的文本后会出现紧凑标记；若该 Task 有显示日期，标记在日期之前。点击标记会在卡片内打开只读阅读框。Main Task 仅在其匹配 Sub-task 出现在当前视图时显示标记。

空正文、重复 Note、缺少结束行、错误缩进或 Sub-task 后的 Note 都无效：应用不会显示标记、警告或修复源文件，而是继续按现有规则读取其他内容。关闭或恢复带有效 Note 的 checkbox Task 时，只会改写 checkbox 所在行，Note 保持原样。

## 使用四个视图

通过卡片、Tray 或右键菜单选择以下固定顺序的视图：

1. **Active**：未完成且首个 lowercase `[start::...]` 是今天或过去的真实日期。
2. **Completed**：所有完成 checkbox Task；可选 `By date`（默认）或 `By type`。
3. **Upcoming**：未完成且首个 lowercase start 是未来真实日期。每行显示这个日期。
4. **Inbox**：未完成且首个 lowercase start 缺失、为空、格式错误或不是真实日期。

首个 lowercase start 决定分类；后续 start 不改变结果，`[Start::...]` 之类大小写不同的文本只是可见文字。一个 Sub-task 仅在其所属视图显示，Main context 可在多个视图重复。

Active 只为有效独立循环 Task 显示 Schedule Anchor；Inbox 不显示日期。Completed By date 仅在标题显示日期；By type 不显示完成日期。

## 循环 Task

```markdown
- [ ] Weekly review [start::2026-09-08] [repeat::week]
- [ ] Review every three Workdays [start::2026-09-08] [repeat::workday:3]
```

循环仅可用于独立未完成 Task，且必须有唯一真实 lowercase start 和唯一 `workday`、`workday:N`、`week` 或 `month` marker。`N` 必须是正整数。关闭它会推进 start 而不完成。Sub-task 或无效循环声明会被阻止；修正文件后执行 `Reload reminders` 再试。

`[repeat::workday]` 使用只读的 `data\china-workdays.json` 中严格晚于当前 start 的第一个日期。`[repeat::workday:N]` 每 N 个工作日推进到严格晚于当前 start 的第 N 个日期；`N=1` 与 `workday` 相同。工作日表不足 N 个后续日期时，应用不会修改 Task。

## 更改设置与诊断

`data\settings.json` 的 `emptyState` 支持 Active、Completed、Upcoming 和 Inbox 各自的 `Title`/`Message` 字段：例如 `upcomingTitle`、`upcomingMessage`、`inboxTitle`、`inboxMessage`。

`browser.command` 可指定打开任务链接的浏览器 exe；省略时使用默认 Chrome：

```json
{
  "browser": {
    "command": "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"
  }
}
```

配置路径必须指向可用的浏览器可执行文件。显式空值、错误类型、路径不存在或目录不会回退到默认 Chrome 或系统默认浏览器；卡片会显示错误并禁用链接，其他有效设置仍会应用。修正路径后选择 `...` > `Reload settings` 即可重新检查并恢复链接。若程序在检查后仍无法启动，点击链接时会显示错误。操作失败会显示稳定错误代码和中文提示；使用 `npm start` 查看详细 `console.error()` 诊断。
