import { inArray } from 'drizzle-orm'
import { type BadgeKey, listBadges } from '~~/lib/badges'
import { user, userBadges } from '~~/lib/database/auth-schema'
import { db } from '~~/server/index'
import { getExpRanking } from '~~/server/utils/exp-ranking'

/** 一批用户各自的徽章，没有徽章的用户不在结果里 */
export async function loadBadges(userIds: number[]): Promise<Map<number, BadgeKey[]>> {
  const ids = [...new Set(userIds)]
  if (ids.length === 0) {
    return new Map()
  }
  const [users, grants, ranking] = await Promise.all([
    db.select({ id: user.id, createdAt: user.createdAt }).from(user).where(inArray(user.id, ids)),
    db.select({ userId: userBadges.userId, badge: userBadges.badge }).from(userBadges).where(inArray(userBadges.userId, ids)),
    getExpRanking(),
  ])
  const granted = Map.groupBy(grants, row => row.userId)
  const ranks = new Map(ranking.items.map((item, index) => [Number(item.id), index + 1]))
  return new Map(users
    .map(row => [row.id, listBadges({
      uid: row.id,
      createdAt: row.createdAt,
      granted: granted.get(row.id)?.map(item => item.badge),
      rank: ranks.get(row.id),
    })] as const)
    .filter(([, keys]) => keys.length > 0))
}
