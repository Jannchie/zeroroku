import { desc, eq } from 'drizzle-orm'
import { user, userBadges } from '~~/lib/database/auth-schema'
import { db } from '~~/server/index'
import { requireAdmin } from '~~/server/utils/admin'

export interface BadgeGrant {
  userId: number
  name: string
  badge: string
  grantedAt: Date
  note: string | null
}

// 人工发放过的徽章，新的在前
export default defineEventHandler(async (event): Promise<{ items: BadgeGrant[] }> => {
  await requireAdmin(event)
  const items = await db
    .select({
      userId: userBadges.userId,
      name: user.name,
      badge: userBadges.badge,
      grantedAt: userBadges.grantedAt,
      note: userBadges.note,
    })
    .from(userBadges)
    .innerJoin(user, eq(user.id, userBadges.userId))
    .orderBy(desc(userBadges.grantedAt))
  return { items }
})
