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

- Electron 桌面应用，面向 Windows 用户。
- 支持受限的 Markdown 标题、checkbox Task、单层 Main Task/Sub-task 与日期、循环 metadata。
- 任务操作以文档文件名、行号和预期 checkbox 状态定位；不以任务文本定位。
- 本地文件由用户控制；不增加云同步、协作、自动排程或未经允许的数据迁移。
- 不监听文件变化；用户触发 Reload reminders 后才读取 Task Documents。

## Brand Commitments

产品名称为 Desktop Reminder。界面是轻量的桌面卡片，并保留 Windows 原生 Tray 和右键菜单交互。

## Evidence on Hand

已提供应用代码、`assets\tray-icon.png`、示例 Markdown 格式与可配置的本地 settings。没有可用于宣传的客户、案例、指标或第三方证明；后续工作不得编造这些内容。

## Product Principles

1. 用户文件优先于应用状态。
2. 当前可执行任务优先于完整任务堆积。
3. 每项写入都必须最小、可追溯且安全。
4. 本地、私有且可恢复的工作流优先。
5. 常用操作保持直接，扩展操作放入原生菜单。
