export const operationErrorMessages = Object.freeze({
  RECURRENCE_TASK_NOT_INDEPENDENT: '循环 Task 只支持独立 Task。移除 repeat 标签后重试。',
  RECURRENCE_START_MARKER_INVALID: '循环 Task 必须且只能包含一个有效的 [start::YYYY-MM-DD]。',
  RECURRENCE_REPEAT_MARKER_INVALID: '循环 Task 必须且只能包含一个支持的 [repeat::workday|workday:N|week|month]，其中 N 是正整数。',
  WORKDAY_SCHEDULE_INVALID: '中国工作日表必须是严格升序且无重复的有效日期数组。',
  WORKDAY_SCHEDULE_EXHAUSTED: '中国工作日表中没有足够的后续工作日来完成每 N 个工作日循环。',
  REMINDER_TOGGLE_FAILED: '无法保存 Task，已重新读取磁盘内容。',
  REMINDER_LOAD_FAILED: '无法读取 tasks 文件夹。',
  TASK_DOCUMENT_LOAD_FAILED: '部分 Task Document 无法读取。',
  REMINDER_EDITOR_OPEN_FAILED: '无法打开配置的 reminders editor。',
  SETTINGS_RELOAD_FAILED: '无法读取 settings.json，已使用默认设置。',
  FRONTEND_REQUEST_FAILED: '无法更新提醒。请使用 Reload reminders 重试。',
  TASK_DOCUMENT_LIST_FAILED: '无法列出 Task Documents。请检查 Terminal 日志后重试。',
  EXTERNAL_LINK_OPEN_FAILED: '无法使用配置的浏览器打开链接。请检查浏览器安装和设置。'
});
