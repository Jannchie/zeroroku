import { isAdminUid } from './admin'
import { chinaDate } from './china-date'

interface Badge {
  label: string
  icon: string
  /** 评论里直接写出来的短文字；没有的只显示图标 */
  short?: string
}

// 徽章的唯一来源：新增一种徽章，在 definitions 里加一项即可。
// 席位按观测者榜的实时名次算，被超过就让出；注册年份的徽章由注册时间算出。站长只看 UID。这几类都不落库。
// 人工发放的记在 user_badges 表，由站长在 /me/badges 页发放
const definitions = {
  'owner': { label: '站长', short: '站长', icon: 'i-jannchie-badge-check' },
  'seat-1': { label: '首席观测者', short: '首席', icon: 'i-jannchie-crown' },
  'seat-2': { label: '第二席', short: '2 席', icon: 'i-jannchie-medal' },
  'seat-3': { label: '第三席', short: '3 席', icon: 'i-jannchie-medal' },
  'seat-4': { label: '第四席', short: '4 席', icon: 'i-jannchie-medal' },
  'seat-5': { label: '第五席', short: '5 席', icon: 'i-jannchie-medal' },
  'seat-6': { label: '第六席', short: '6 席', icon: 'i-jannchie-medal' },
  'seat-7': { label: '第七席', short: '7 席', icon: 'i-jannchie-medal' },
  'seat-8': { label: '第八席', short: '8 席', icon: 'i-jannchie-medal' },
  'seat-9': { label: '第九席', short: '9 席', icon: 'i-jannchie-medal' },
  'seat-10': { label: '第十席', short: '10 席', icon: 'i-jannchie-medal' },
  'founder-2018': { label: '2018 创始观测者', icon: 'i-jannchie-telescope' },
  'veteran-2019': { label: '2019 元老观测者', icon: 'i-jannchie-binoculars' },
  'sponsor': { label: '赞助者', icon: 'i-jannchie-heart' },
} satisfies Record<string, Badge>

export type BadgeKey = keyof typeof definitions

export const badges: Record<BadgeKey, Badge> = definitions

// 只有这些可以人工发放
export const grantableBadges: readonly BadgeKey[] = ['sponsor']

export const MAX_BADGE_NOTE_LENGTH = 200

// 赞助者来这里领取徽章
export const BADGE_QQ_GROUP = '540153356'

// 按注册时间而不是 UID 分：早期导入的账号，UID 顺序和注册先后对不上
const yearBadges: Record<string, BadgeKey> = {
  2018: 'founder-2018',
  2019: 'veteran-2019',
}

function isBadgeKey(key: string): key is BadgeKey {
  return Object.hasOwn(badges, key)
}

interface BadgeSource {
  uid: number
  createdAt: Date | string | null
  /** 人工发放的徽章 */
  granted?: readonly string[]
  /** 观测者榜名次，从 1 开始 */
  rank?: number
}

export function listBadges({ uid, createdAt, granted = [], rank }: BadgeSource): BadgeKey[] {
  const seat = `seat-${rank}`
  const date = createdAt ? new Date(createdAt) : null
  const byYear = date && !Number.isNaN(date.getTime()) ? yearBadges[chinaDate(date).slice(0, 4)] : undefined
  return [
    ...(isAdminUid(uid) ? ['owner' as const] : []),
    ...(isBadgeKey(seat) ? [seat] : []),
    ...(byYear ? [byYear] : []),
    // 库里可能留有已经下线的徽章，跳过
    ...grantableBadges.filter(key => granted.includes(key)),
  ]
}
