# 02: 在任务文字中打开链接

**What to build:** 用户在各视图中直接通过简单链接的说明打开对应 URL，暂使用规格中指定的默认 Chrome 路径。沿用已建立的链接识别与 metadata 保护，完整交付安全打开、交互和错误反馈。

**Blocked by:** 01: 保护链接 URL 中的任务 metadata

**Status:** resolved

- [x] 独立 Task、Sub-task、可见 Main Task 在全部四个视图中将有效简单链接显示为说明，不增加常驻图标；多个链接独立打开，裸 URL 和不支持的语法不成为链接。
- [x] 鼠标点击和 Tab、Enter 可激活链接，焦点可见且 hover 显示完整 URL；激活链接不切换 checkbox，其他可切换任务文字保留原有行为。
- [x] Task Note 标题中的简单链接仅显示说明且不可点击；正文仍为纯文本。
- [x] 默认 Chrome 缺失或不可用时显示可恢复错误并禁用打开；实际启动失败显示错误并记录诊断，不回退到系统默认浏览器，也不更改任务。
- [x] 主进程重新验证绝对 HTTP/HTTPS URL，拒绝无效输入；以独立 URL 参数直接启动浏览器，不通过 shell，保持 Renderer 隔离和 Task reference 契约。
- [x] production 和 fake backend 提供一致的打开语义；添加针对性 Renderer、主进程边界及 Electron 自动化测试，使用受控浏览器替身验证 URL 参数和任务操作隔离。
- [x] 更新用户文档，说明支持的链接语法、裸 URL 的处理及打开方式。

## Comments

实现包括共用的简单 Markdown link 识别、独立的 external browser opener、受控 preload/backend 能力及卡片交互。Raycast Windows v0.70 仅作为“Markdown links 显示为蓝色”的有限参考；下划线、hover、focus 和键盘行为按 Desktop Reminder 自身的可访问性需求实现。
