/**
 * 国际化
 *
 * MVP 只有中文，但文案集中管理，避免散落在组件里。
 * 未来加语言：在 dictionaries 里加一份，t() 接受 locale 参数即可。
 */
export type Locale = 'zh-CN' | 'en';

const zh = {
  'nav.home': '首页',
  'nav.games': '游戏',
  'nav.read': '书架',
  'nav.profile': '我的',
  'nav.announcements': '公告',
  'nav.leaderboard': '排行榜',
  'nav.search': '搜索',
  'nav.challenges': '挑战',
  'nav.feedback': '反馈',
  'nav.settings': '设置',
  'action.login': '登录',
  'action.logout': '退出',
  'action.share': '分享',
  'action.retry': '重试',
  'action.save': '保存',
  'action.cancel': '取消',
  'action.delete': '删除',
  'state.loading': '加载中…',
  'state.empty': '这里还什么都没有',
  'theme.light': '日间',
  'theme.dark': '暗色',
  'theme.system': '跟随系统',
  'action.play': '开始',
  'action.pause': '暂停',
  'action.resume': '继续',
  'action.restart': '重新开始',
  'error.generic': '出了点问题，请稍后重试',
  'empty.songs': '曲库还是空的',
  'empty.progress': '还没有阅读记录'
} as const;

export type MessageKey = keyof typeof zh;

const dictionaries: Record<Locale, Record<MessageKey, string>> = {
  'zh-CN': zh,
  en: Object.fromEntries(Object.keys(zh).map((k) => [k, k])) as Record<MessageKey, string>
};

export const DEFAULT_LOCALE: Locale = 'zh-CN';

export function t(key: MessageKey, locale: Locale = DEFAULT_LOCALE): string {
  return dictionaries[locale]?.[key] ?? dictionaries[DEFAULT_LOCALE][key] ?? key;
}

export function messages(locale: Locale = DEFAULT_LOCALE): Record<MessageKey, string> {
  return dictionaries[locale] ?? dictionaries[DEFAULT_LOCALE];
}
