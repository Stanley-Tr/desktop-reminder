# 01: 保护链接 URL 中的任务 metadata

**What to build:** 按[功能规格](../spec.md)识别有效简单链接，并在任务分类、完成日期、循环和源文件操作中保护链接 URL。此切片不启用可点击链接；用户仍能通过现有视图与任务操作验证结果。

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] 有效简单链接 URL 内的 `start`、`repeat`、`completion` marker 不参与任务 metadata 解析、分类、循环或完成日期分组；URL 外的 marker 维持现有规则。
- [x] 关闭、恢复或推进任务时，URL 原文保持不变，包括 URL 内外有完全相同 marker 的情况；URL 外的对应 metadata 按既有规则更新。
- [x] 按规格识别有效链接及多个链接；无效链接不获得 URL 保护。裸 URL 和没有有效简单链接的任务保留现有行为。
- [x] 独立 Task 和 Sub-task 在现有视图中的显示、分类、引用与勾选操作可端到端验证；不改变 Task Note 正文或用户文件所有权。
- [x] 添加覆盖链接边界、视图分类、完成日期、循环、源文件修改与回归的针对性自动化测试，并运行相关测试。

## Comments

实现提交 `9dedca1`；后续完整套件持续覆盖此功能。最终审查补充了“普通任务文字包含未闭合 `[`，其后仍有有效链接”的边界回归测试，确认 URL metadata 仍不参与分类或源文件改写。
