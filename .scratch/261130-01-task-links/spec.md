---
title: 任务文字中的 Markdown 链接
version: 1.0
date_created: 2026-11-30
tags: [design, tasks, links, browser]
---

# Introduction

为用户维护的 Markdown Task Document 增加简单的任务文字链接展示和打开能力。本文记录已确认的首版范围；不授权额外功能或技术迁移。

## 1. Purpose & Scope

在 Windows 桌面卡片的任务文字中，将简单的带说明 Markdown 链接显示为可操作的说明文字，并使用应用配置的浏览器打开。本文供实现和测试人员使用。

包含独立 Task、Sub-task、Main Task，以及 Active、Completed、Upcoming、Inbox 中的对应展示。Task Note 正文不支持链接；仅其标题的任务文字使用无交互的说明文字展示。

不包含裸 URL 自动识别、无说明链接图标、完整 Markdown 渲染、链接编辑、系统默认浏览器回退、新的 Action Panel、云服务或数据迁移。

## 2. Definitions

- **Task Document**：用户维护的 `tasks\` 目录下直接包含的 Markdown 文件，是任务数据的唯一事实来源。
- **Task / Sub-task / Main Task**：分别为 checkbox 任务、Main Task 下的直接 checkbox 任务，以及为 Sub-task 提供上下文的无 checkbox 列表项。
- **Task Note**：紧随合格 Note Host 的只读多行纯文本；正文不进行 Markdown 解析。
- **简单链接**：符合本规格语法的 `[说明](URL)`；说明为显示文本，URL 为浏览器目标。
- **任务 metadata**：任务行中现有的 lowercase `start`、`repeat`、`completion` 标记，决定现有分类、循环或完成日期行为。
- **配置浏览器**：应用 settings 指定的浏览器可执行文件，而非 Windows 系统默认浏览器。

## 3. Requirements, Constraints & Guidelines

### 链接识别与展示

- **REQ-001**：识别任务文字中的一个或多个简单链接，仅显示各自的说明；普通文字的顺序和内容保持不变。
- **REQ-002**：说明必须非空且不能仅含空白，不包含换行、`[` 或 `]`。URL 必须是绝对 HTTP 或 HTTPS URL，有非空 host，不包含空白、换行或未编码的 `(`、`)`。URL 中允许方括号和百分号编码。URL 的有效性必须经实际 URL 解析验证。
- **REQ-003**：裸 URL、空说明、其他协议、无效 URL、图片语法 `![说明](URL)`、reference-style link、嵌套、复杂转义和带 title 的链接不作为本功能的链接；保留既有普通文本和 metadata 处理行为。用户可对 URL 中有歧义的字符使用百分号编码。
- **REQ-004**：链接显示在现有任务文字位置，不增加常驻图标；适用于独立 Task、Sub-task 和可见 Main Task，不改变四视图的成员、顺序或任务树规则。
- **REQ-005**：Task Note 正文继续逐字作为纯文本；阅读框标题中的简单链接仅显示说明，不提供打开链接的交互。
- **REQ-006**：点击说明文字只打开对应链接，不切换 checkbox；点击任务行原有可切换的非链接文字仍切换 checkbox。Main Task 保持不可切换。
- **REQ-007**：链接可以通过 Tab 聚焦和 Enter 激活，具有可见焦点指示；hover 显示对应完整 URL。多个链接分别独立操作。链接交互不改变 Task 状态或源文件。

### metadata 与源文件

- **REQ-008**：有效简单链接的 URL 内出现的 `[start::...]`、`[repeat::...]`、`[completion::...]` 均属于 URL 原文，不参与 metadata 识别、计数、分类、校验、完成日期分组或循环判断。链接以外的 metadata 保持现有规则。
- **REQ-009**：完成、恢复和推进循环任务时，不得删除、替换或改写有效简单链接的 URL 内任何内容，即使其中的 marker 文本与 URL 外实际需要修改的 marker 完全相同。完成和循环操作对 URL 外的 metadata 仍遵循现有行为。
- **CON-001**：没有符合本规格链接的 Task Document 保持现有行为；无效链接不获得 URL 保护，仍按既有 metadata 规则处理。
- **CON-002**：Task Document 的所有权、手动 Reload、以文件名、行号和预期 checkbox 状态定位的任务引用，以及现有最小写入规则不变。打开链接不写入任何 Task Document。

### 浏览器配置与错误

- **REQ-010**：在现有 `data\settings.json` 中提供浏览器可执行文件路径配置，参见第 4 节。缺省使用 `C:\Program Files\Google\Chrome\Application\chrome.exe`；用户可配置其他浏览器 exe。
- **REQ-011**：仅在配置字段缺失时使用默认路径；字段存在但为空、类型无效或路径不可用时不得静默替换成默认 Chrome、先前浏览器或 Windows 默认浏览器。
- **REQ-012**：启动和 `Reload settings` 时检查可发现的配置错误，包括路径无效、文件不存在或路径指向目录。发生错误时禁用链接打开并显示可恢复错误；其他设置仍按现有规则加载。修复配置并重新执行 `Reload settings` 后恢复打开能力。
- **REQ-013**：路径检查不能保证进程启动成功；实际启动失败时显示可恢复错误并记录诊断，不回退到其他浏览器，不修改任务。
- **SEC-001**：在主进程边界重新验证 URL 为有效绝对 HTTP/HTTPS URL；拒绝其他协议和无效输入并明确报告错误，不依赖 Renderer 验证。
- **SEC-002**：以配置的可执行文件和单独的 URL 参数直接启动，不通过 shell 拼接命令。向浏览器传入原始 URL；浏览器自身可能对 URL 进行规范化。
- **CON-003**：维持现有 Electron 隔离边界，不向 Renderer 暴露 filesystem、进程启动或任意 shell 能力。

## 4. Interfaces & Data Contracts

### Settings

新增语义字段 `browser.command`，为 Windows 浏览器 exe 路径字符串。例如：

```json
{
  "browser": {
    "command": "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"
  }
}
```

`browser` 或 `browser.command` 缺失使用默认值；显式空值、非字符串、空字符串和不可用路径为错误，不按现有通用字段合并逻辑静默回退。`Reload settings` 更新有效浏览器状态，并按现有可恢复操作错误机制反馈。

### 浏览器操作

- Renderer 通过受控 backend 能力请求打开一个 URL；具体 IPC 名称和错误代码由实现遵循现有命名与错误目录约定。
- 请求只包含 URL，不接受可执行文件路径、命令参数或 shell 命令。主进程读取已验证配置并重新验证 URL。
- 不要求把 URL 或浏览器路径加入 Task reference；Task reference 和勾选操作契约保持不变。
- Renderer 的 production 和 fake backend 均需实现相同语义；可恢复错误通过现有操作错误通道呈现，底层诊断写入日志。
- Task 数据可继续携带源任务文字或使用等价的结构化表示；无论采用何种表示，显示、打开和 metadata 处理必须使用一致的简单链接边界。

## 5. Acceptance Criteria

- **AC-001**：Given `- [ ] 阅读 [文档](https://example.com/doc)`，When 任务出现在任一视图，Then 显示 `阅读 文档`，点击 `文档` 将原 URL 传给配置浏览器，任务不被完成或恢复。
- **AC-002**：Given 一条任务有两个有效链接，When 分别用鼠标或键盘激活，Then 各自只打开自己的 URL；点击剩余的可切换文字仍切换 checkbox。
- **AC-003**：Given 裸 URL、空说明、`mailto:`、图片语法或不符合第 3 节的链接，When 任务显示，Then 不创建对应的可操作链接，既有 metadata 行为不变。
- **AC-004**：Given 带链接的 Main Task 和 Sub-task，When 它们按既有规则出现在对应视图，Then 两者分别支持链接，Main Task 不获得 checkbox。
- **AC-005**：Given Note Host 的任务文字含简单链接且 Task Note 正文含相同语法，When 打开 Task Note，Then 标题只显示说明且不可点击，正文仍显示原始文字。
- **AC-006**：Given `- [ ] 阅读 [文档](https://example.com/[start::2026-12-01])` 且 URL 外没有 start marker，When 加载，Then URL 原文不变，该任务按无 start marker 分类；打开时传入完整原始 URL。
- **AC-007**：Given URL 内含 `[start::...]`、`[repeat::...]` 或 `[completion::...]`，以及 URL 外含有效相同类型 metadata，When 分类、计算循环或完成日期、关闭、恢复或推进该任务，Then 只处理 URL 外的 marker，URL 内文本字节保持不变；尤其要覆盖内外 marker 文本完全相同的情况。
- **AC-008**：Given settings 中没有浏览器字段，When 打开有效链接，Then 使用指定的默认 Chrome 路径而非系统默认浏览器。
- **AC-009**：Given 浏览器字段存在但为空、类型错误、文件不存在或指向目录，When 启动或 Reload settings，Then 显示错误且禁用打开，不静默使用其他浏览器；修复后 Reload settings 可恢复。
- **AC-010**：Given 配置路径通过检查但浏览器启动失败，When 激活链接，Then 显示错误并记录诊断，不回退浏览器且不修改任务。
- **AC-011**：Given 不可信调用传入非 HTTP/HTTPS 或无效 URL，When 主进程收到打开请求，Then 拒绝并报告错误，不启动浏览器或 shell。
- **AC-012**：Given 原有不含有效简单链接的任务和 Task Note，When 加载、切换、关闭、恢复或推进，Then 既有显示、引用、metadata 与写入行为保持不变。

## 6. Test Automation Strategy

- **Domain unit**：覆盖简单语法、多个链接、无效输入、URL 中各类 marker、内外相同 marker、分类、完成日期、循环校验和最小写入。
- **Settings / infrastructure**：覆盖缺省、显式无效字段、缺失文件、目录、配置修复、参数原样传递、无 shell 启动和启动失败；使用临时目录或受控替身，不启动真实浏览器。
- **Renderer / adapter**：覆盖链接说明、非链接文本、键盘与 tooltip、点击隔离、Main Task、Task Note 标题与纯文本正文，以及 production/fake contract。
- **Electron integration**：验证配置 Reload、错误反馈、实际 IPC 边界及任务操作隔离；以受控浏览器替身验证 URL 参数和启动行为。
- 使用项目现有 Node test runner 和 Playwright；先运行相关测试，再按结果决定是否扩大回归。无需新增覆盖率阈值、性能基准或 CI 配置。

## 7. Rationale & Context

任务行目前以纯文本展示；链接嵌在 checkbox label 中时，必须隔离链接与 checkbox 的激活。Task Note 本来就是纯文本，因此不扩展其正文语义。

最佳体验与最佳适配在本范围内均采用现有 Electron 卡片中的直接链接和配置的外部浏览器：保留用户熟悉的任务操作，避免无证据支持的框架迁移。React 或 WebView2 等迁移的额外成本及体验收益未验证，本规格不要求迁移。

用户提供的 [TickTick Markdown Quick Start](https://blog.ticktick.com/2019/11/15/ticktick-markdown-quick-start/)（2019-11-15，Windows/Web 任务详情）支持描述链接，但不证明任务标题行为。用户提供的 [Raycast Windows 截图](https://static0.howtogeekimages.com/wordpress/wp-content/uploads/2026/01/raycast-clipboard-links.png?q=49&fit=contain&w=1103&h=700&dpr=2)（第三方，2026）仅作为列表视觉参考，不证明 inline link 的外观或交互。本规格不宣称复刻任一产品的任务标题行为；上述来源基于用户提供的研究，未在本次独立核验。

## 8. Dependencies & External Integrations

- **EXT-001**：用户配置的 Windows 浏览器 exe，接收一个 HTTP/HTTPS URL 参数；无需网络服务或系统默认浏览器。
- **INF-001**：现有 Electron 主进程、隔离 Renderer、受控 backend 和可恢复错误通道。
- **DAT-001**：用户维护的 UTF-8 Task Documents 和本地 settings；数据只在现有启动或手动 Reload 工作流中读取。
- **PLT-001**：Windows 桌面运行环境和现有 Electron 应用；不要求框架迁移。
- **SVC-001 / COM-001**：无新增第三方服务或已知新增合规依赖。

## 9. Examples & Edge Cases

```markdown
- [ ] 阅读 [产品文档](https://example.com/docs) 与 [问题](https://example.com/issues)
- [ ] 普通地址 https://example.com/docs
- [ ] 链接中的 marker [文档](https://example.com/[start::2026-12-01]) [start::2026-12-01]
- [ ] 不支持的协议 [邮箱](mailto:person@example.com)
```

第一行显示两个独立的说明链接；第二行的裸 URL 原样显示；第三行只把 URL 外的 start marker 当作 metadata，修改任务时不得改写 URL 内的相同文本；第四行不成为可点击链接。

## 10. Validation Criteria

实现须满足全部 acceptance criteria，相关自动化测试通过，并更新面向用户的来源语法、浏览器设置和错误说明。测试应覆盖真实主进程边界及源文件修改结果，不仅检查 Renderer 文本。

## 11. Related Specifications / Further Reading

- [Desktop Reminder 产品定位](../../PRODUCT.md)
- [Desktop Reminder 当前行为参考](../../docs/desktop-reminder-reference.md)
- [Task Notes 规格](../260930-01-task-notes/spec.md)
- [Domain vocabulary](../../CONTEXT.md)
