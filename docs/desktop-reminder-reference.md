# Desktop Reminder 参考

Desktop Reminder 是用于用户自行维护的 Markdown checklist 的轻量级 Windows 桌面卡片。这是完整的、可观察的产品契约，与实现技术无关。如需操作步骤，请参阅[使用 Desktop Reminder](use-desktop-reminder.md)。

## 术语和数据

- **Task（任务）**：一条已识别的 checklist 行。
- **独立 Task**：不属于 Task tree 的 Task。
- **Main Task（主任务）** 与 **sub-task（子任务）**：树的父节点及其直接子节点。
- **Today（今天）**：本地 Windows 日期，格式为 `YYYY-MM-DD`。
- **数据目录**：通常为 `data\`，其中包含 `reminders.md`、`china-workdays.json`、`settings.json` 和 `state.json`。

Task 文本不是标识符；允许重复文本。checkbox 操作通过当前文档行及其预期 checked 状态进行识别。过时的引用必须失败，绝不能切换同名 Task。

## 卡片、窗口和生命周期

| 区域 | 必需行为 |
| --- | --- |
| 卡片 | 无边框、半透明、圆角、可调整大小的卡片。背景透明度不得使文字透明。 |
| 位置 | `state` 缺失、无效或位于屏幕外时，使用配置的尺寸，放置在主显示器工作区右下角，并遵守配置的边距。 |
| 拖动和缩放 | 可拖动背景、标题、空白区域或空状态。可从边缘/角落缩放。Checkbox、文本、按钮、菜单、banner 和 dialog 不可拖动。文本可选择/复制。 |
| 窗口存在方式 | 不 Always-on-Top；普通窗口可以覆盖它。它不出现在 Taskbar 中，并且在 Windows 允许时不应出现在 `Alt+Tab` 中。 |
| 滚动/布局 | 文本换行，不出现水平滚动条。溢出时使用普通垂直滚动条；checkbox 与文本第一行对齐。 |
| 恢复快捷键 | 注册 `settings.shortcut.show`，默认 `CommandOrControl+Alt+R`（Windows 上为 `Ctrl+Alt+R`）。它会恢复最小化卡片、显示隐藏卡片，或聚焦已可见卡片。配置的注册失败时，尝试默认值；仍失败则记录日志并继续。 |
| 实例/退出 | 仅允许一个实例。第二次启动不创建第二张卡片/Tray icon，而是将现有卡片带到前台。`Exit` 和关闭卡片会保存边界、移除 Tray 并终止。 |
| 显示器 | 恢复时使用主显示器。部分可见的已保存边界保留；仅完全不重叠的边界才回退。 |

Tray icon 是尽力提供的菜单入口，在某些 Windows 环境中可能不可见。单击它不执行任何操作；不存在 Tray `Hide`/`Show` 命令。`Win+D` 可能隐藏卡片；请使用全局快捷键恢复它。

## 控件、菜单和键盘交互

| 控件 | 行为 |
| --- | --- |
| `Edit` | 使用配置的 editor executable 打开固定的 `data\reminders.md`。 |
| View selector | 显示当前 view，并直接选择 `Active`、`All open` 或 `Completed`。选中的 card-menu item 具有 accent 状态。 |
| Completed grouping | 仅在 Completed 中出现；选择 `By date` 或 `By type`。初始为 `By date`，且仅在当前 app run 中保持。 |
| `...` | 仅包含 `Reload reminders`、`Reload settings`、分隔线和 `Exit`。 |

打开一个 card menu 会关闭其他 card menu。单击触发器、卡片外部或按 `Escape` 会关闭 card menus；`Escape` 不会关闭 banner 或 completion dialog。处于最小宽度时，控件会换行，Completed grouping menu 仍保留在卡片内。

在卡片任意位置右键（包括文本、checkbox、标题、空白区域和空状态）会抑制 browser menu 并打开：

```text
Edit reminders
View > Active / All open / Completed
Reload reminders
Reload settings
────────────
Exit
```

原生 `View` submenu 恰有一个 native checkmark。可用的 Tray 使用相同菜单。右键绝不切换 checkbox。每次启动均从 `Active` 开始；view 和 grouping 均不存储。

## Reminder Markdown（`data\reminders.md`）

`reminders.md` 是唯一的 reminder-content 和 completion-state 来源，以 UTF-8 存储。加载/重新加载绝不修复、重排或规范化它。Checkbox 只更改受控 checklist line，保留未知行及顺序，并保留已有的 `CRLF`、`LF` 或 `CR` 行结尾。

| 源形式 | 含义 |
| --- | --- |
| `## Heading` | 仅当位于第 1 列、恰为 `##` 后接一个空格时才是 group heading。它作用于之后的已识别 Task，直到下一个 heading。允许空 heading。 |
| `- [ ] Text` | Open Task。 |
| `- [x] Text`、`- [X] Text` | Completed Task。App 写入时使用小写 `x`。 |
| 支持的 checklist 前的 leading whitespace | 已识别的 Task，通常是独立 Task；写入时保留缩进。 |
| 其他所有内容 | 保留但不显示：paragraph、其他 heading level、malformed checklist、不支持的 checkbox 值及其他 Markdown。 |

一条 checklist 必须严格为 `- `、`[ ]`/`[x]`/`[X]`，再跟一个空格；文本可以为空。heading 之前的 Tasks 没有分组，并显示在 heading groups 之前。

### Task trees

树仅以第 1 列的 checklist 开始。其 children 只能是后续紧邻的、恰好缩进一个 Tab 或四个空格的 checklist 行。空行、普通行、heading、top-level Task、两/八个空格缩进、更深缩进或 malformed 行均会结束该连续区间。树只有一个 child level。

```markdown
- [ ] Plan
	- [ ] First
    - [x] Second

  - [ ] Two spaces
        - [ ] Eight spaces
```

`Plan`、`First` 和 `Second` 构成一棵树；最后两项是独立 Task。

## Inline metadata

只有小写 metadata 具有特殊含义。所有已识别 metadata 都从 Task 文本中隐藏；移除时也会移除相邻的水平分隔空白，以免可见词语之间出现双空格。不同大小写的形式（例如 `[Start::2026-09-01]`）仍作为可见普通文本。

| Marker | 识别规则 | 写入行为 |
| --- | --- | --- |
| `[completion::anything]` | 每一个小写 marker，无论位置/值为何。 | 完成时移除全部并追加一个当前 marker；恢复时移除全部。 |
| `[start::anything]` | 从左到右第一个小写 marker 提供 start 值；所有小写 start 都隐藏。 | 普通切换时原位保留。 |
| `[repeat::anything]` | 所有小写 repeat marker 都隐藏。仅 `workday`、`week`、`month` 是受支持的 recurrence 值。 | 只有有效 recurrence 才会替换其唯一的 start marker。 |

完成普通 open Task 会生成 `- [x]`，移除所有小写 completion markers，并为 Today 追加 `[completion::YYYY-MM-DD]`。恢复会生成 `- [ ]` 并移除所有小写 completion markers，因此不保留历史。Start/repeat/unknown 文本、缩进、顺序和行结尾保持不变。空 Task 会变为 `- [x] [completion::YYYY-MM-DD]`。没有 metadata 的历史 completed lines 仍可恢复。加载绝不回填日期。

## Views

除 Completed date sections 外，所有 views 都保留源顺序。Heading 仅当其有可见 Tasks 时显示。空 view 保持卡片打开，并显示该 view 配置的 empty-state title/message。

### Active

- 仅显示 open 独立 Tasks。
- 仅当独立 Task 的第一个小写 start 值具有 `YYYY-MM-DD` 形式，且按字典序晚于 Today 时才隐藏它。这里刻意不要求真实日期：`2026-99-99` 不会被过滤。
- 一个 open tree 在至少有一个未完成 child 未被 future-filtered 时显示，**或者**在所有 children 均已完成时显示。
- 可见树包含 Main 和所有 direct children，包括 completed/future children。Main 的 start metadata 不决定树是否可见。

### All open

显示每个 open 独立 Task，包括 future Tasks。只要 Main 未完成，就显示该 open tree 及所有 direct children，不考虑 child completion/start；completed Main 会隐藏整棵树。Completed 独立 Tasks 被隐藏。

### Completed

显示 completed 独立 Tasks，且仅当 Main 已完成时显示整棵树。Open Main 的 completed child 不会独立显示。Start metadata 不过滤此 view。

`By date` 是默认方式：

1. 独立 Task 必须恰有一个包含真实日历日期的小写 `[completion::YYYY-MM-DD]`。
2. 树使用其 Main 的日期，绝不使用 child 的日期。
3. 有效日期按从新到旧排序；每个日期内保留源顺序。
4. 缺失、无效、重复、历史或不同大小写的 completion markers 都归入最后的 `No recorded date`。

`By type` 使用当前 `##` headings 和源顺序；未分组的 completed Tasks 位于 heading groups 之前。改变 grouping 绝不改变 Markdown。

## Tree checkbox actions

| 操作 | 结果 |
| --- | --- |
| 切换 sub-task | 普通单行切换，但下方恢复规则除外。 |
| 完成带有 0–1 个未完成 child 的 open Main | 完成 Main 及每个原本未完成的 direct child，使用同一个 Today 日期。已有的 completed children 不变。 |
| 完成带有 2+ 个未完成 child 的 open Main | 显示 modal `Complete task?`；它会阻止卡片交互。`Cancel` 不写入。`Confirm` 会重新读取/验证，再批量完成。 |
| 恢复 completed Main | 只恢复 Main；children 保持不变。 |
| 恢复 completed tree 的 child | 恢复该 child 和 Main；其他 children 保持不变。 |

携带小写 repeat marker 的 Main 或 sub-task 会被阻止，不按普通 completion 处理。

## Start dates 和 recurrence

Start dates 仅影响 Active filtering。它们不重排 Tasks，不影响 All open/Completed，也不会自行显示。

有效 recurring Task 是同时满足下列条件的 **open 独立 Task**：恰有一个包含真实日历日期的小写 start marker，且恰有一个值为 `workday`、`week` 或 `month` 的小写 repeat marker。它在 Active/All open 中于 Task 文本后显示原始 start 作为 Schedule Anchor，使用 item font size 和较浅颜色。Anchor 不换行，且可以整体移至下一行。Completed、normal、invalid、Main 和 sub-task items 不显示 anchor。

```markdown
- [ ] Weekly review [start::2026-08-24] [repeat::week]
```

单击有效 recurring checkbox 时保留 `- [ ]`，不创建 completion marker，并且仅替换其唯一 start marker：

| Repeat | 下一个 start |
| --- | --- |
| `week` | 七个日历日之后。 |
| `month` | 下个月同一天，或该月月末（`2026-01-31` → `2026-02-28`）。 |
| `workday` | 严格晚于当前 start 的第一个列出的 workday。当前 start 不必是 workday。 |

每次单击推进一个周期。得到的已到期/逾期 start 保持在 Active 中，并可再次单击。任何携带小写 repeat marker 的 open Task 都会进入 recurrence validation。缺失/重复/无效的 starts、重复/不支持的 repeats、用于 tree、无效 workdays 或没有后续 workday 时，都会阻止写入——绝不猜测，也绝不按普通方式完成。

## China workdays（`data\china-workdays.json`）

这个由用户维护的只读文件服务于 `[repeat::workday]`：

```json
[
  "2026-08-24",
  "2026-08-25",
  "2026-08-26"
]
```

它必须是非空 JSON array，其中包含严格递增且无重复的真实 `YYYY-MM-DD` strings。无效日期、非 strings、重复/降序日期、空/非 array JSON、无法读取的 JSON，或没有晚于 Task start 的日期，都会使 workday recurrence 无效。未列出的日期不是 workdays。App 绝不下载、生成、修复或写入此文件。`Reload reminders` 会重新读取它。

## Settings（`data\settings.json`）

Settings 是一个 JSON object。未知 fields 被忽略。缺失/无效的 individual fields 回退到 defaults，而有效 siblings 仍会应用；整体 JSON 无法读取/无效时使用全部 defaults。Application 不会重写用户 settings。

| Field | 有效输入 | Default |
| --- | --- | --- |
| `window.defaultWidth`、`defaultHeight`、`minimumWidth`、`minimumHeight` | finite number `> 0` | `360`、`480`、`260`、`180` |
| `window.initialPosition` | `"bottom-right"` | `"bottom-right"` |
| `window.screenMargin` | finite number `>= 0` | `24` |
| `window.backgroundColor` | 六位 hex color | `"#DCE6F2"` |
| `window.backgroundOpacity` | finite `0..1` | `0.88` |
| `window.cornerRadius`、`outerPadding` | finite number `>= 0` | `24`、`18` |
| `text.fontFamily` | non-empty string | `-apple-system, BlinkMacSystemFont, "Segoe UI Variable", "Segoe UI", sans-serif` |
| `text.itemFontSize`、`groupFontSize`、`groupFontWeight` | finite number `> 0` | `15`、`17`、`650` |
| `text.itemColor`、`groupColor` | 六位 hex color | `"#40516B"`、`"#29405F"` |
| `layout.groupSpacing`、`itemSpacing`、`checkboxTextSpacing` | finite number `>= 0` | `18`、`8`、`10` |
| `checkbox.size` | finite number `> 0` | `18` |
| `checkbox.accentColor`、`hoverColor` | 六位 hex color | `"#4A79B8"`、`"#315F9E"` |
| `emptyState.activeTitle`、`activeMessage`、`allOpenTitle`、`allOpenMessage`、`completedTitle`、`completedMessage` | string；允许为空 | `"✓ All done"`、`"今天的提醒都完成了"`、`"All clear"`、`"No open reminders"`、`"No completed items"`、`"还没有已完成的提醒"` |
| `editor.command` | non-empty executable path string | `"C:\\Program Files\\Notepad++\\notepad++.exe"` |
| `shortcut.show` | non-empty host shortcut string | `"CommandOrControl+Alt+R"` |

`Reload settings` 会立即应用 appearance、empty text、editor command、shortcut 和 minimum size。它不会移动/缩放已有卡片；default size/position 仅在创建且 state 不可用时才有意义。

## Runtime state（`data\state.json`）

`state.json` 是可丢弃的状态，由系统在 `Exit` 时自动维护：

```json
{
  "window": { "x": 1200, "y": 500, "width": 360, "height": 480 }
}
```

四个成员都必须是 finite JSON numbers；width/height 必须大于零。保存的 dimensions 会提高到当前 minimums。缺失、malformed、无效或完全位于主显示器工作区外的 state 会回退到 default bounds。删除它是安全的。它不存储 Tasks、settings、view、grouping、errors 或 history。

## Reload、持久化和 errors

没有 file watchers。保存后需显式 reload 以实现可预测刷新；view changes 和成功的 checkbox actions 也会重新读取磁盘 reminders。`Reload reminders` 重新读取 reminders 和 workdays；`Reload settings` 仅重新读取 settings。

Checkbox 会重新读取、验证其受控目标、写入 UTF-8，然后在更新卡片前重新解析持久化内容。写入失败时，它会记录 `console.error()`、重新读取磁盘，并且绝不显示虚假的成功。不存在 locking、merge 或 conflict resolution。

可恢复的 user-command errors 会记录日志，并显示带有稳定 code 和中文指引的可关闭 inline banner。当受控目标存在时，它会显示为 red/bold。关闭 banner 会保留 highlight；成功的 `Reload reminders` 会清除 banner/highlight。没有目标的 errors 不高亮任何 Task。

| Code | 结果 |
| --- | --- |
| `RECURRENCE_TASK_NOT_INDEPENDENT` | Main/sub-task 上存在 repeat marker；不写入。 |
| `RECURRENCE_START_MARKER_INVALID` | 并非恰有一个真实的小写 start date；不写入。 |
| `RECURRENCE_REPEAT_MARKER_INVALID` | 并非恰有一个受支持的小写 repeat；不写入。 |
| `WORKDAY_SCHEDULE_INVALID` | Workday contract 失败；不执行 workday 写入。 |
| `WORKDAY_SCHEDULE_EXHAUSTED` | 没有后续 workday；不写入。 |
| `REMINDER_TOGGLE_FAILED` | 写入/reference 失败；重新加载磁盘状态。 |
| `REMINDER_LOAD_FAILED` | Reminder 读取失败；受影响的 load 为空；显式 reload 会报告它。 |
| `REMINDER_EDITOR_OPEN_FAILED` | 配置的 editor 不可用；不使用 fallback editor。 |
| `SETTINGS_RELOAD_FAILED` | Settings 读取失败；应用 defaults。 |

## 限制和非目标

- 没有 in-card editor、Settings UI、search、date picker、completion history、automatic reload 或 persisted grouping。
- 没有完整 Markdown display；没有超过 direct children 的 tree depth；没有 progress/automatic parent state。
- 没有 start/repeat metadata repair、automatic scheduling、date download、workday generation、calendar regions，或 workday/week/month 以外的 recurrence。
- 没有 file locks、merge/conflict handling 或 concurrent-edit safety。
- 没有 Always-on-Top、WorkerW desktop embedding、custom scrollbar、multi-display placement contract、installer、auto-start/update 或保证 Tray visibility。
