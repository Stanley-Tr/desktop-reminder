const defaults = {
  window: {
    backgroundColor: '#DCE6F2',
    backgroundOpacity: 0.88,
    cornerRadius: 24,
    outerPadding: 18
  },
  text: {
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI Variable", "Segoe UI", sans-serif',
    itemFontSize: 15,
    itemColor: '#40516B',
    groupFontSize: 17,
    groupColor: '#29405F',
    groupFontWeight: 650
  },
  layout: { groupSpacing: 18, itemSpacing: 8, checkboxTextSpacing: 10 },
  checkbox: { size: 18, accentColor: '#4A79B8', hoverColor: '#315F9E' },
  emptyState: {
    activeTitle: '✓ All done',
    activeMessage: '今天的提醒都完成了',
    completedTitle: 'No completed items',
    completedMessage: '还没有已完成的提醒',
    upcomingTitle: 'No upcoming items',
    upcomingMessage: '没有即将开始的提醒',
    inboxTitle: 'Inbox is clear',
    inboxMessage: '没有未安排的提醒'
  }
};

export function createFrontendPreferences(settings = defaults) {
  return {
    window: {
      backgroundColor: settings.window.backgroundColor,
      backgroundOpacity: settings.window.backgroundOpacity,
      cornerRadius: settings.window.cornerRadius,
      outerPadding: settings.window.outerPadding
    },
    text: { ...settings.text },
    layout: { ...settings.layout },
    checkbox: { ...settings.checkbox },
    emptyState: { ...settings.emptyState }
  };
}
