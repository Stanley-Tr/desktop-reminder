# Desktop Reminder 参考

Desktop Reminder 是用于用户自行维护的 Markdown 清单的轻量级 Windows 桌面卡片。这是完整的、可观察的产品契约，与实现技术无关。如需操作步骤，请参阅[使用 Desktop Reminder](use-desktop-reminder.md)。

## 术语和数据

- **Task（任务）**：一条已识别的清单行。
- **独立 Task**：不属于 Task 树的 Task。
- **Main Task（主任务）** 与 **sub-task（子任务）**：树的父节点及其直接子节点。
- **Today（今天）**：本地 Windows 日期，格式为 `YYYY-MM-DD`。
- **数据目录**：通常为 `data\`，其中包含 `reminders.md`、`china-workdays.json`、`settings.json` 和 `state.json`。

Task 文本不是标识符；允许重复文本。复选框操作通过当前文档行及其预期选中状态进行识别。过时的引用必须失败，绝不能切换同名 Task。

## 卡片、窗口和生命周期

| 区域 | 必需行为 |
| --- | --- |
| 卡片 | 无边框、半透明、圆角、可调整大小的卡片。背景透明度不得使文字透明。 |
| 位置 | `state` 缺失、无效或位于屏幕外时，使用配置的尺寸，放置在主显示器工作区右下角，并遵守配置的边距。 |
| 拖动和缩放 | 可拖动背景、标题、空白区域或空状态。可从边缘/角落缩放。复选框、文本、按钮、菜单、提示条和对话框不可拖动。文本可选择/复制。 |
| 窗口存在方式 | 不 Always-on-Top；普通窗口可以覆盖它。它不出现在 Taskbar 中，并且在 Windows 允许时不应出现在 `Alt+Tab` 中。 |
| 滚动/布局 | 文本换行，不出现水平滚动条。溢出时使用普通垂直滚动条；复选框与文本第一行对齐。 |
| 恢复快捷键 | 注册 `settings.shortcut.show`，默认 `CommandOrControl+Alt+R`（Windows 上为 `Ctrl+Alt+R`）。它会恢复最小化卡片或显示隐藏卡片；卡片已可见时不执行操作。配置的注册失败时，尝试默认值；仍失败则记录日志并继续。 |
| 实例/退出 | 仅允许一个实例。第二次启动不创建第二张卡片/Tray 图标，而是将现有卡片带到前台。`Exit` 和关闭卡片会保存边界、移除 Tray 并终止。 |
| 显示器 | 恢复时使用主显示器。部分可见的已保存边界保留；仅完全不重叠的边界才回退。 |

Tray 图标是尽力提供的菜单入口，在某些 Windows 环境中可能不可见。单击它不执行任何操作；不存在 Tray `Hide`/`Show` 命令。`Win+D` 可能隐藏卡片；请使用全局快捷键恢复它。

## 控件、菜单和键盘交互

| 控件 | 行为 |
| --- | --- |
| `Edit` | 使用配置的编辑器可执行文件打开固定的 `data\reminders.md`。 |
| 视图选择器 | 显示当前视图，并直接选择 `Active`、`All open` 或 `Completed`。选中的卡片菜单项具有强调状态。 |
| Completed 分组 | 仅在 Completed 中出现；选择 `By date` 或 `By type`。初始为 `By date`，且仅在当前应用运行期间保持。 |
| `...` | 仅包含 `Reload reminders`、`Reload settings`、分隔线和 `Exit`。 |

打开一个卡片菜单会关闭其他卡片菜单。单击处于关闭状态的选择器会打开其菜单；单击已打开菜单的选择器、卡片菜单容器外部，或按 `Escape` 会关闭所有卡片菜单。`Escape` 不会关闭提示条或完成确认对话框。处于最小宽度时，控件会换行，Completed 分组菜单仍保留在卡片内。

在卡片任意位置右键（包括文本、复选框、标题、空白区域和空状态）会抑制浏览器菜单并打开：

```text
Edit reminders
View > Active / All open / Completed
Reload reminders
Reload settings
────────────
Exit
```

原生 `View` 子菜单恰有一个原生勾选标记。可用的 Tray 使用相同菜单。右键绝不切换复选框。每次启动均从 `Active` 开始；视图和分组均不存储。

## 提醒 Markdown（`data\reminders.md`）

`reminders.md` 是唯一的提醒内容和完成状态来源，以 UTF-8 存储。加载或重新加载绝不修复、重排或规范化它。复选框只更改受控清单行，保留未知行及顺序，并保留已有的 `CRLF`、`LF` 或 `CR` 行结尾。

| 源形式 | 含义 |
| --- | --- |
| `## Heading` | 仅当位于第 1 列、恰为 `##` 后接一个空格时才是分组标题。它作用于之后的已识别 Task，直到下一个标题。允许空标题。 |
| `- [ ] Text` | 未完成 Task。 |
| `- [x] Text`、`- [X] Text` | 已完成 Task。应用写入时使用小写 `x`。 |
| 支持的清单项前的前导空白 | 已识别的 Task，通常是独立 Task；写入时保留缩进。 |
| 其他所有内容 | 保留但不显示：段落、其他级别的标题、格式错误的清单项、不支持的复选框值及其他 Markdown。 |

一条清单项必须严格为 `- `、`[ ]`/`[x]`/`[X]`，再跟一个空格；文本可以为空。标题之前的 Task 没有分组，并显示在标题分组之前。

### Task 树

树仅以第 1 列的清单项开始。其子项只能是后续紧邻的、恰好缩进一个 Tab 或四个空格的清单行。空行、普通行、标题、顶层 Task、两/八个空格缩进、更深缩进或格式错误的行均会结束该连续区间。树只有一个子项层级。

```markdown
- [ ] Plan
	- [ ] First
    - [x] Second

  - [ ] Two spaces
        - [ ] Eight spaces
```

`Plan`、`First` 和 `Second` 构成一棵树；最后两项是独立 Task。

## 行内元数据

只有小写元数据具有特殊含义。所有已识别元数据都从 Task 文本中隐藏；移除时也会移除相邻的水平分隔空白，以免可见词语之间出现双空格。不同大小写的形式（例如 `[Start::2026-09-01]`）仍作为可见普通文本。

| 标记 | 识别规则 | 写入行为 |
| --- | --- | --- |
| `[completion::anything]` | 每一个小写标记，无论位置或值为何。 | 完成时移除全部并追加一个当前标记；恢复时移除全部。 |
| `[start::anything]` | 从左到右第一个小写标记提供开始值；所有小写 start 都隐藏。 | 普通切换时原位保留。 |
| `[repeat::anything]` | 所有小写 repeat 标记都隐藏。仅 `workday`、`week`、`month` 是受支持的循环值。 | 只有有效循环才会替换其唯一的 start 标记。 |

完成普通未完成 Task 会生成 `- [x]`，移除所有小写 completion 标记，并为 Today 追加 `[completion::YYYY-MM-DD]`。恢复会生成 `- [ ]` 并移除所有小写 completion 标记，因此不保留历史。Start/repeat/未知文本、缩进、顺序和行结尾保持不变。空 Task 会变为 `- [x] [completion::YYYY-MM-DD]`。没有元数据的历史已完成行仍可恢复。加载绝不回填日期。

## 视图

除 Completed 日期分区外，所有视图都保留源顺序。标题仅当其有可见 Task 时显示。空视图保持卡片打开，并显示该视图配置的空状态标题和消息。

### Active

- 仅显示未完成独立 Task。
- 仅当独立 Task 的第一个小写 start 值具有 `YYYY-MM-DD` 形式，且按字典序晚于 Today 时才隐藏它。这里刻意不要求真实日期：`2026-99-99` 不会被过滤。
- 一个未完成任务树在至少有一个未完成子项未被未来日期过滤时显示，**或者**在所有子项均已完成时显示。
- 可见树包含 Main 和所有直接子项，包括已完成或未来的子项。Main 的 start 元数据不决定树是否可见。

### All open

显示每个未完成独立 Task，包括未来的 Task。只要 Main 未完成，就显示该未完成任务树及所有直接子项，不考虑子项完成状态或 start；已完成 Main 会隐藏整棵树。已完成独立 Task 被隐藏。

### Completed

显示已完成独立 Task，且仅当 Main 已完成时显示整棵树。未完成 Main 的已完成子项不会独立显示。Start 元数据不过滤此视图。

`By date` 是默认分组方式：

1. 独立 Task 必须恰有一个包含真实日历日期的小写 `[completion::YYYY-MM-DD]`。
2. 树使用其 Main 的日期，绝不使用子项的日期。
3. 有效日期按从新到旧排序；每个日期内保留源顺序。
4. 缺失、无效、重复、历史或不同大小写的 completion 标记都归入最后的 `No recorded date`。

`By type` 使用当前 `##` 标题和源顺序；未分组的已完成 Task 位于标题分组之前。改变分组绝不改变 Markdown。

## Task 树复选框操作

| 操作 | 结果 |
| --- | --- |
| 切换 sub-task | 普通单行切换，但下方恢复规则除外。 |
| 完成带有 0–1 个未完成子项的 Main | 完成 Main 及每个原本未完成的直接子项，使用同一个 Today 日期。已有的已完成子项不变。 |
| 完成带有 2+ 个未完成子项的 Main | 显示模态对话框 `Complete task?`；它会阻止卡片交互。`Cancel` 不写入。`Confirm` 会重新读取并验证，再批量完成。 |
| 恢复已完成 Main | 只恢复 Main；子项保持不变。 |
| 恢复已完成任务树的子项 | 恢复该子项和 Main；其他子项保持不变。 |

携带小写 repeat 标记的 Main 或 sub-task 会被阻止，不按普通 completion 处理。

## 开始日期和循环

开始日期仅影响 Active 过滤。它们不重排 Task，不影响 All open/Completed，也不会自行显示。

有效循环 Task 是同时满足下列条件的**未完成独立 Task**：恰有一个包含真实日历日期的小写 start 标记，且恰有一个值为 `workday`、`week` 或 `month` 的小写 repeat 标记。它在 Active/All open 中于 Task 文本后显示原始 start 作为 Schedule Anchor，使用事项字号和较浅颜色。Schedule Anchor 不换行，且可以整体移至下一行。Completed、普通、无效、Main 和 sub-task 项不显示 Schedule Anchor。

```markdown
- [ ] Weekly review [start::2026-08-24] [repeat::week]
```

单击有效循环 Task 的复选框时保留 `- [ ]`，不创建 completion 标记，并且仅替换其唯一 start 标记：

| 循环 | 下一个 start |
| --- | --- |
| `week` | 七个日历日之后。 |
| `month` | 下个月同一天，或该月月末（`2026-01-31` → `2026-02-28`）。 |
| `workday` | 严格晚于当前 start 的第一个列出的 workday。当前 start 不必是 workday。 |

每次单击推进一个周期。得到的已到期或逾期 start 保持在 Active 中，并可再次单击。任何携带小写 repeat 标记的未完成 Task 都会进入循环校验。缺失、重复或无效的 start，重复或不支持的 repeat，用于任务树、无效 workday 或没有后续 workday 时，都会阻止写入——绝不猜测，也绝不按普通方式完成。

## 中国工作日（`data\china-workdays.json`）

这个由用户维护的只读文件用于 `[repeat::workday]`：

```json
[
  "2026-08-24",
  "2026-08-25",
  "2026-08-26"
]
```

它必须是非空 JSON 数组，其中包含严格递增且无重复的真实 `YYYY-MM-DD` 字符串。无效日期、非字符串、重复或降序日期、空或非数组 JSON、无法读取的 JSON，或没有晚于 Task start 的日期，都会使 workday 循环无效。未列出的日期不是 workday。应用绝不下载、生成、修复或写入此文件。`Reload reminders` 会重新读取它。

## 设置（`data\settings.json`）

设置是一个 JSON 对象。未知字段被忽略。缺失或无效的单个字段回退到默认值，而有效同级字段仍会应用；整体 JSON 无法读取或无效时使用全部默认值。应用不会重写用户设置。

| 字段 | 有效输入 | 默认值 |
| --- | --- | --- |
| `window.defaultWidth`、`defaultHeight`、`minimumWidth`、`minimumHeight` | 有限数字 `> 0` | `360`、`480`、`260`、`180` |
| `window.initialPosition` | `"bottom-right"` | `"bottom-right"` |
| `window.screenMargin` | 有限数字 `>= 0` | `24` |
| `window.backgroundColor` | 六位十六进制颜色 | `"#DCE6F2"` |
| `window.backgroundOpacity` | 有限数字 `0..1` | `0.88` |
| `window.cornerRadius`、`outerPadding` | 有限数字 `>= 0` | `24`、`18` |
| `text.fontFamily` | 非空字符串 | `-apple-system, BlinkMacSystemFont, "Segoe UI Variable", "Segoe UI", sans-serif` |
| `text.itemFontSize`、`groupFontSize`、`groupFontWeight` | 有限数字 `> 0` | `15`、`17`、`650` |
| `text.itemColor`、`groupColor` | 六位十六进制颜色 | `"#40516B"`、`"#29405F"` |
| `layout.groupSpacing`、`itemSpacing`、`checkboxTextSpacing` | 有限数字 `>= 0` | `18`、`8`、`10` |
| `checkbox.size` | 有限数字 `> 0` | `18` |
| `checkbox.accentColor`、`hoverColor` | 六位十六进制颜色 | `"#4A79B8"`、`"#315F9E"` |
| `emptyState.activeTitle`、`activeMessage`、`allOpenTitle`、`allOpenMessage`、`completedTitle`、`completedMessage` | 字符串；允许为空 | `"✓ All done"`、`"今天的提醒都完成了"`、`"All clear"`、`"No open reminders"`、`"No completed items"`、`"还没有已完成的提醒"` |
| `editor.command` | 非空可执行文件路径字符串 | `"C:\\Program Files\\Notepad++\\notepad++.exe"` |
| `shortcut.show` | 非空宿主快捷键字符串 | `"CommandOrControl+Alt+R"` |

`Reload settings` 会立即应用外观、空状态文本、编辑器命令、快捷键和最小尺寸。它不会移动或缩放已有卡片；默认尺寸和位置仅在创建且状态文件不可用时才有意义。

## 运行状态（`data\state.json`）

`state.json` 是可丢弃的状态，由系统在 `Exit` 时自动维护：

```json
{
  "window": { "x": 1200, "y": 500, "width": 360, "height": 480 }
}
```

四个成员都必须是有限 JSON 数字；width/height 必须大于零。保存的尺寸会提高到当前最小值。缺失、格式错误、无效或完全位于主显示器工作区外的状态会回退到默认边界。删除它是安全的。它不存储 Task、设置、视图、分组、错误或历史。

## 重新加载、持久化和错误

没有文件监视器。保存后需显式重新加载以实现可预测刷新；视图变更和成功的复选框操作也会重新读取磁盘 reminders。`Reload reminders` 重新读取 reminders 和 workdays；`Reload settings` 仅重新读取 settings。

复选框会重新读取、验证其受控目标、写入 UTF-8，然后在更新卡片前重新解析持久化内容。写入失败时，它会记录 `console.error()`、重新读取磁盘，并且绝不显示虚假的成功。不存在锁定、合并或冲突解决。

可恢复的用户命令错误会记录日志，并显示带有稳定代码和中文指引的可关闭内嵌提示条。当受控目标存在时，它会显示为红色加粗。关闭提示条会保留高亮；成功的 `Reload reminders` 会清除提示条和高亮。没有目标的错误不高亮任何 Task。

| 代码 | 结果 |
| --- | --- |
| `RECURRENCE_TASK_NOT_INDEPENDENT` | Main/sub-task 上存在 repeat 标记；不写入。 |
| `RECURRENCE_START_MARKER_INVALID` | 并非恰有一个真实的小写 start 日期；不写入。 |
| `RECURRENCE_REPEAT_MARKER_INVALID` | 并非恰有一个受支持的小写 repeat；不写入。 |
| `WORKDAY_SCHEDULE_INVALID` | 工作日契约失败；不执行 workday 写入。 |
| `WORKDAY_SCHEDULE_EXHAUSTED` | 没有后续 workday；不写入。 |
| `REMINDER_TOGGLE_FAILED` | 写入或引用失败；重新加载磁盘状态。 |
| `REMINDER_LOAD_FAILED` | 提醒读取失败；受影响的加载为空；显式重新加载会报告它。 |
| `REMINDER_EDITOR_OPEN_FAILED` | 配置的编辑器不可用；不使用回退编辑器。 |
| `SETTINGS_RELOAD_FAILED` | 设置读取失败；应用默认值。 |

## 限制和非目标

- 没有卡片内编辑器、设置界面、搜索、日期选择器、完成历史、自动重新加载或持久化分组。
- 没有完整 Markdown 渲染；没有超过直接子项的树深度；没有进度或自动父项状态。
- 没有 start/repeat 元数据修复、自动排程、日期下载、workday 生成、日历区域，或 workday/week/month 以外的循环。
- 没有文件锁、合并或冲突处理，也没有并发编辑安全保障。
- 没有 Always-on-Top、WorkerW 桌面嵌入、自定义滚动条、多显示器位置契约、安装程序、自动启动/更新或保证 Tray 可见性。
