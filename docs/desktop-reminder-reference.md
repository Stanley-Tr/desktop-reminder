# Desktop Reminder 参考

Desktop Reminder 是显示用户维护的 Markdown Task Document 的 Windows 桌面卡片。本文件是当前可观察行为的产品契约；操作步骤见[使用 Desktop Reminder](use-desktop-reminder.md)。

## Task Document、Task 与引用

数据目录 `tasks\` 中每个直接 `.md` 文件都是一个 **Task Document**。应用以文件名排序后合并显示它们，不显示持久的来源分区；每个可操作 Task 的原生悬浮提示显示其 Task Document 名。

| 源形式 | 含义 |
| --- | --- |
| `## Heading` | 第 1 列的 `## ` 标题，作用到下一个标题。 |
| `- [ ] Text` | 未完成的可操作 Task。 |
| `- [x] Text`、`- [X] Text` | 已完成的可操作 Task。写入使用小写 `x`。 |
| `- Main` 后紧邻直接 Sub-task | 非操作的 Main Task context。 |
| 其他内容 | 保留、不显示、不自动修复。 |

Task 文本不是标识符。操作仅通过 Task Document 文件名、当前行号与预期 checkbox 状态定位；过时引用必须失败，绝不能按文本匹配另一项。

### Main Task 与 Sub-task

**Main Task** 必须是没有 checkbox、位于第 1 列的普通 `- Main` 列表项，并且其后紧邻一项或多项直接缩进的 checkbox Sub-task。直接缩进只能是一个 Tab 或恰好四个空格，且连续区间在空行、其他行、标题、顶层项、两/八个空格或更深缩进时结束。只支持一层。

```markdown
- Release
    - [ ] Ship
	- [x] Announce [completion::2026-09-08]
```

Main Task 仅提供 context：没有 checkbox、完成状态、日期分类、循环、Task reference 或操作。一个视图显示匹配 Sub-task 时，会在它们上方重复显示这个 Main context；只显示匹配的 Sub-task。没有直接 checkbox Sub-task 的普通 bullet 被忽略。

旧的 checkbox Main 语法不再是树：

```markdown
- [ ] Old parent
    - [ ] Not its Sub-task
```

这两项都是独立可操作 Task。应用绝不改写此输入；请手动转换为 plain Main syntax。

### Task Note

**Task Note** 是附在一个 **Note Host** 上的多行普通文本。Note Host 只能是独立 checkbox Task 或 plain Main Task；Sub-task 不能承载 Task Note。一个有效 Task Note 紧跟其 Note Host，使用第 1 列、全小写、独占一行的 `[note]` 和 `[/note]`：

```markdown
- [ ] Coordinate launch [start::2026-09-08]
[note]
Record the rationale and constraints here.

Blank lines separate paragraphs.
[/note]
```

Main Task 的 Note 必须位于 Main Task 与直接 Sub-task 之间。有效 Note 至少有一行非空正文，每个 Note Host 最多一个有效 Note。正文逐行作为普通文本保留；其中的 heading、checkbox、metadata、链接和其他 Markdown 均不参与 Task、Task Tree 或 metadata 解析。

空正文、重复 delimiter、缺少结束 delimiter、非零缩进 delimiter，或位于 Sub-task 后的候选内容均不是有效 Task Note。它们不阻止加载或 Reload、不显示警告、不自动修复文件，并继续适用既有普通 Markdown 解析规则。

有效 Note Host 在可见时于文本后显示紧凑标记；独立 Task 的标记位于任何显示日期之前。Main Task 仅在至少一个匹配 Sub-task 出现在当前视图时投影，因此其标记也只在这些视图出现。标记打开卡片内的只读普通文本阅读框；打开、关闭或滚动阅读框均不改变 Task、视图成员、引用或源文件。关闭或恢复 checkbox Task 只改写其 checkbox 行，相邻有效 Task Note 保持字节不变。

## 行内 metadata、完成与循环

只有小写 metadata 有特殊含义，且都从 checkbox Task 的可见文本中隐藏。大小写不同的形式（如 `[Start::2026-09-01]`）保留为普通可见文本。有效简单 Markdown 链接 URL 中的 metadata 样式文本属于 URL，不参与分类、完成或循环，也不会被隐藏或改写；URL 以外的 metadata 仍按原规则处理。

### Task text links

Task、Sub-task 和可见 Main Task 支持简单的 `[说明](https://example.com/path)` 与 `[说明](http://example.com/path)`。卡片只显示说明；单击说明使用配置浏览器打开目标。链接可用 Tab 聚焦并用 Enter 打开，hover 显示完整 URL。链接文字不触发 checkbox；任务文字其他部分保留原有 checkbox 操作。多个链接分别独立操作。

裸 URL、空说明、其他协议、无效地址、图片语法、嵌套/转义链接及带 title 的 Markdown 链接不转换，按原文字显示。Task Note 正文始终为纯文本；Task Note 标题里的链接只显示说明，不可点击。`settings.json` 的 `browser.command` 指定打开链接的浏览器可执行文件；缺少该字段时默认使用 `C:\Program Files\Google\Chrome\Application\chrome.exe`。显式无效值、路径不存在或目标为目录时，卡片显示错误并禁用链接，不回退到 Chrome、先前浏览器或系统默认浏览器；修正配置后使用 `Reload settings` 重试。实际启动失败时，在激活链接后显示错误。

| 标记 | 规则 |
| --- | --- |
| `[completion::value]` | 完成时删除全部 lowercase completion marker 并追加一个当天真实日期；恢复时删除全部。 |
| `[start::value]` | 首个 lowercase marker 是分类依据；后续 marker 仍隐藏但不影响分类。 |
| `[repeat::value]` | 仅允许 `workday`、`workday:N`、`week`、`month`；`N` 为正整数。必须恰有一个有效 lowercase start 与一个支持的 repeat。 |

普通 checkbox 切换只改该行、保留未知文本、顺序、缩进和已有 CRLF/LF/CR。完成写入 `[completion::YYYY-MM-DD]`；恢复移除 lowercase completion marker。加载和 Reload 从不修复或规范化 Task Document。

循环仅适用于独立、未完成的 checkbox Task。关闭有效循环 Task 仅将唯一 start 推进一个 interval，保持未完成：week 为七日，month 为下月同日或月底，workday 为 `china-workdays.json` 中严格晚于当前 anchor 的第一个日期，workday:N 为每 N 个工作日推进到严格晚于当前 anchor 的第 N 个工作日。`N=1` 与 workday 等效。带有 repeat marker 的 Sub-task 不会降级为普通 completion，而会以 `RECURRENCE_TASK_NOT_INDEPENDENT` 失败。

## 四个视图

视图顺序为 `Active`、`Completed`、`Upcoming`、`Inbox`，每次启动默认 `Active`。除 Completed By date 外，源顺序和 `##` 分组顺序保留；只有有可见项目的标题才显示。

每个可操作 Task 恰属一个视图：

| 条件 | 视图 |
| --- | --- |
| checkbox 已完成 | Completed |
| 未完成；第一个 lowercase start 是真实日期且不晚于 Today | Active |
| 未完成；第一个 lowercase start 是真实日期且晚于 Today | Upcoming |
| 未完成；第一个 lowercase start 缺失、空、格式错误或日历无效 | Inbox |

Today 是本地 Windows `YYYY-MM-DD` 日期。日期必须是实际日历日期；例如 `2026-02-30` 不有效。Main context 不参与此 MECE 分类。

### 日期呈现

- **Upcoming**：每个 Task 显示其首个有效 start，作为 Task 文本后的 inline `YYYY-MM-DD`。Upcoming 循环 Task 也只显示这一个日期。
- **Active**：普通 Task 不显示 start。有效独立循环 Task 显示其 Schedule Anchor。
- **Inbox**：不显示日期。
- **Completed By date**：只在分组标题显示完成日期，不在行中重复。
- **Completed By type**：不显示完成日期。

### Completed 分组

Completed 的默认模式为 `By date`，可在本次运行内切换到 `By type`。分组控件只在 Completed 可见。

By date 中，独立 completed Task 必须有恰好一个真实 lowercase completion 日期。一个含有 completed Sub-task 的 Task Tree 使用其 completed Sub-task 中最新的有效 completion 日期；树可以部分完成。没有有效日期的 Task 或树均进入最后的 `No recorded date`。有效日期降序，每个日期内保留源顺序。By type 使用 `##` 标题和源顺序。

## 控件、菜单、设置与错误

卡片视图选择器与原生 Tray/右键 `View` 菜单均提供 `Active / Completed / Upcoming / Inbox`，且仅当前项有勾选/强调。Completed 分组菜单只提供 `By date / By type`。`...` 仅有 Reload reminders、Reload settings 和 Exit。

双击 Tray 图标会恢复最小化的卡片、显示隐藏的卡片，或聚焦已显示的卡片；始终使用已有窗口，不改变当前视图。单击 Tray 无动作，右键菜单保持不变；全局显示快捷键仍可独立恢复卡片。

卡片顶部紧贴边框的低对比拖拽条，是唯一窗口拖拽区域；Task 滚动区、标题、空白区、控件和菜单均不触发窗口拖拽。拖拽条高 18px，鼠标移入显示移动光标。

已有卡片菜单打开后将焦点移入当前项或第一项；方向键、Home/End 在菜单中移动，
Escape 关闭并恢复触发按钮焦点。Tab 离开菜单，不增加列表导航或全局快捷键。
任务行只在已有 checkbox/备注按钮的键盘焦点下显示轻量背景，不增加持久 selection。
外观继续使用用户设置的颜色、透明度、字体、间距与 checkbox 配色，不切换主题。

`emptyState` 可配置的 string 字段为 `activeTitle`、`activeMessage`、`completedTitle`、`completedMessage`、`upcomingTitle`、`upcomingMessage`、`inboxTitle`、`inboxMessage`。

`editor.command` 与 `browser.command` 均支持绝对路径、Windows `%环境变量%` 展开（如 `%LOCALAPPDATA%`、`%WINDIR%`）以及相对应用目录的相对路径（未定义的环境变量保持原样并触发路径不存在错误）。缺少 `browser` 或 `browser.command` 时使用默认 Chrome 路径。显式空值或错误类型不会被替换为默认值。浏览器路径不可用时，链接被禁用并显示错误，不回退到其他浏览器；其他有效设置仍会应用。修正路径并选择 `Reload settings` 后会重新检查并恢复链接。

`Reload reminders` 会重新读取 Task Documents 与工作日表，并清除 transient operation error；`Reload settings` 只应用 settings。可恢复错误记录在 `console.error()` 并显示稳定 code。Renderer 不拥有文件、任意 IPC、任意路径或 shell 能力。

读取或 Reload 期间显示低干扰状态，不把未完成读取呈现为空视图。错误提示在内容上方占据
自己的空间，不覆盖第一组 Task。当前仍具呈现权的请求 rejection 明确显示更新失败，
暂时禁止操作未确认内容，直到下一次实际内容呈现；不将保留的旧内容报告为成功刷新。
过时请求失败只保留诊断，不覆盖新视图、当前错误或可操作状态。

## 非目标

不支持自动转换 legacy checkbox Main、超过一层的 Sub-task、Main Task 批量关闭或确认对话框、Task tree 的循环、文件监听、日期编辑、Completed 历史、Upcoming 分组或排序、自动排程和并发编辑合并。
