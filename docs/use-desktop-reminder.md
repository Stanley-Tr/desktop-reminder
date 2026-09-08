# 使用 Desktop Reminder

此操作指南面向 Windows 用户。完整规则见 [Desktop Reminder 参考](desktop-reminder-reference.md)。

## 启动与编辑 Task Documents

1. 在数据目录创建 `tasks\`，并在其中创建一个 UTF-8 `.md` 文件，例如 `data\tasks\work.md`。
2. 双击 `Start Desktop Reminder.vbs`，或从项目目录运行 `npm start` 以查看诊断日志。
3. 用 `Edit` 选择要打开的 Task Document；保存后选择 `...` > `Reload reminders`。

卡片每次启动默认显示 `Active`。`Ctrl+Alt+R`（或 `settings.shortcut.show`）恢复隐藏或最小化的卡片。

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
```

循环仅可用于独立未完成 Task，且必须有唯一真实 lowercase start 和唯一 `workday`、`week` 或 `month` marker。关闭它会推进 start 而不完成。Sub-task 或无效循环声明会被阻止；修正文件后执行 `Reload reminders` 再试。

`[repeat::workday]` 使用只读的 `data\china-workdays.json` 中严格晚于当前 start 的第一个日期。

## 更改设置与诊断

`data\settings.json` 的 `emptyState` 支持 Active、Completed、Upcoming 和 Inbox 各自的 `Title`/`Message` 字段：例如 `upcomingTitle`、`upcomingMessage`、`inboxTitle`、`inboxMessage`。

保存 settings 后选择 `...` > `Reload settings`。操作失败会显示稳定错误代码和中文提示；使用 `npm start` 查看详细 `console.error()` 诊断。
