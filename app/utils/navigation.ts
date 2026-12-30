// @unocss-include（图标类名写在这个 .ts 里，要让 UnoCSS 扫到）
// 全站导航的唯一来源：侧栏和命令面板都从这里取
export interface NavItem {
  label: string
  to: string
  icon: string
  /** 命中这些路径（精确）时算当前项；不给则用 to 精确匹配 */
  match?: string[]
  /** 以这些前缀开头也算当前项 */
  prefixes?: string[]
  /** 命令面板里的补充关键词 */
  keywords?: string
}

export interface NavGroup {
  label: string
  items: NavItem[]
}

export const navGroups: NavGroup[] = [
  {
    label: '概览',
    items: [
      { label: '首页', to: '/', icon: 'i-jannchie-home', keywords: 'home 主页' },
    ],
  },
  {
    label: '哔哩哔哩',
    items: [
      { label: 'UP 主', to: '/bilibili', icon: 'i-jannchie-users', prefixes: ['/bilibili/author/'], keywords: 'bilibili 搜索 观测 up' },
      { label: '我的关注', to: '/bilibili/follows', icon: 'i-jannchie-user-check', keywords: '关注 收藏 follow' },
      { label: '粉丝总榜', to: '/bilibili/rank', icon: 'i-jannchie-trophy', match: ['/bilibili/rank', '/bilibili/rank/fans/desc'], keywords: '排行 粉丝 总榜' },
      { label: '涨粉榜', to: '/bilibili/rank/rate7/desc', icon: 'i-jannchie-trending-up', match: ['/bilibili/rank/rate7/desc', '/bilibili/rank/rate1/desc'], keywords: '排行 涨粉 增长' },
      { label: '掉粉榜', to: '/bilibili/rank/rate7/asc', icon: 'i-jannchie-trending-down', match: ['/bilibili/rank/rate7/asc', '/bilibili/rank/rate1/asc'], keywords: '排行 掉粉 流失' },
      { label: '直播收入榜', to: '/bilibili/live/rank', icon: 'i-jannchie-gift', prefixes: ['/bilibili/live/rank/'], keywords: '直播 收入 礼物 大航海 舰长 SC 排行' },
    ],
  },
  {
    label: '社区',
    items: [
      { label: '观测者榜', to: '/rank', icon: 'i-jannchie-binoculars', keywords: '经验 用户 排行' },
      { label: '赞助者', to: '/sponsors', icon: 'i-jannchie-heart', keywords: '赞助 支持' },
    ],
  },
]

// 侧栏底部的站点项
export const navFooterItems: NavItem[] = [
  { label: '更新日志', to: '/changelog', icon: 'i-jannchie-history', keywords: 'changelog 版本' },
  { label: '关于本站', to: '/open-letter', icon: 'i-jannchie-info', keywords: '公开信 about' },
  { label: '设置', to: '/settings', icon: 'i-jannchie-settings', keywords: '主题 外观' },
]

// 不在导航里、但命令面板能搜到的页面
export const extraPages: NavItem[] = [
  { label: '积分规则', to: '/credits', icon: 'i-jannchie-info', keywords: '积分 经验 获取 签到 登录奖励' },
  { label: '个人资料', to: '/me', icon: 'i-jannchie-user-circle', prefixes: ['/me/'], keywords: '账号 资料 安全 密码' },
  { label: '登录', to: '/login', icon: 'i-jannchie-login' },
  { label: '注册', to: '/register', icon: 'i-jannchie-user-plus' },
  { label: '找回密码', to: '/forgot-password', icon: 'i-jannchie-key' },
  { label: '重置密码', to: '/reset-password', icon: 'i-jannchie-key' },
  { label: '邮箱验证', to: '/verify-email', icon: 'i-jannchie-mail' },
  { label: '服务条款', to: '/terms', icon: 'i-jannchie-file-text', keywords: '条款 协议' },
  { label: '隐私政策', to: '/privacy', icon: 'i-jannchie-shield-check', keywords: '隐私' },
]

export function isNavItemActive(item: NavItem, path: string): boolean {
  if (item.match) {
    if (item.match.includes(path)) {
      return true
    }
  }
  else if (path === item.to) {
    return true
  }
  return item.prefixes?.some(prefix => path.startsWith(prefix)) ?? false
}

/** 登录页地址，登录完回到 path */
export function loginLink(path: string): string {
  return `/login?redirect=${encodeURIComponent(path)}`
}
