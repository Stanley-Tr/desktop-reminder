# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

使用本地 Markdown 管理待办的 Windows 个人用户。他们在日常工作流中快速查看并完成当前相关任务。

## Product Purpose

Desktop Reminder 将用户维护的 Markdown Task Documents 呈现为轻量级 Windows 桌面卡片。产品帮助用户按当前状态聚焦任务，并在不离开既有工作流的情况下完成或恢复任务。

## Positioning

私有、本地优先的桌面任务视图。Markdown 文件始终是用户拥有的唯一事实来源，Desktop Reminder 不接管任务数据。

## Operating Context

用户在数据目录的 `tasks\` 中维护 UTF-8 Markdown Task Documents。应用合并其中直接包含的 `.md` 文件，并通过 Active、Completed、Upcoming 和 Inbox 视图呈现任务。用户可在配置的外部编辑器中修改源文件，再手动重新加载内容或设置。

## Capabilities and Constraints

- 当前参考实现为 Electron 桌面应用，面向 Windows 用户。
- 支持受限的 Markdown 标题、checkbox Task、单层 Main Task/Sub-task 与日期、循环 metadata。
- 任务操作以文档文件名、行号和预期 checkbox 状态定位；不以任务文本定位。
- 本地文件由用户控制；不增加云同步、协作、自动排程或未经允许的数据迁移。
- 不监听文件变化；用户触发 Reload reminders 后才读取 Task Documents。

## Brand Commitments

产品名称为 Desktop Reminder。界面是轻量的桌面卡片，并保留 Windows 原生 Tray 和右键菜单交互。

### Design Reference

Raycast 是用户已确认的前端设计首要参考。目标是视觉舒适、精致且操作快捷的桌面浮框，重点参考排版、留白、视觉层次、列表状态和操作层级。

目标界面是在右下角、有限空间内持续查看的任务卡片，保留现有产品功能与数据契约。主题、具体布局、新快捷键及窗口行为尚未获批；选择参考产品不等于批准这些细节。

### Functional Reference

TickTick 是用户已确认的功能设计参考，重点关注任务组织、状态流转、日期与循环及补充信息等任务工作流。该参考用于评估适合本产品的功能方案，不替代 Raycast 的外观与桌面浮框参考角色。

本产品仍以用户拥有的本地 Markdown 为唯一事实来源。选择 TickTick 作为参考不等于批准新增功能、云同步、协作或改变现有数据契约。

## Evidence on Hand

已提供应用代码、`assets\tray-icon.png`、示例 Markdown 格式与可配置的本地 settings。没有可用于宣传的客户、案例、指标或第三方证明；后续工作不得编造这些内容。

## Product Principles

1. 用户文件优先于应用状态。
2. 当前可执行任务优先于完整任务堆积。
3. 每项写入都必须最小、可追溯且安全。
4. 本地、私有且可恢复的工作流优先。
5. 常用操作保持直接，扩展操作放入原生菜单。
