import { desc, or, sql } from 'drizzle-orm'
import { getQuery } from 'h3'
import type { BadgeKey } from '~~/lib/badges'
import { user } from '~~/lib/database/auth-schema'
import { db } from '~~/server/index'
import { requireAdmin } from '~~/server/utils/admin'
import { loadBadges } from '~~/server/utils/badges'

export interface AdminUser {
  id: number
  name: string
  image: string | null
  createdAt: Date
  badges: BadgeKey[]
}

const LIMIT = 10

// 按 UID 或用户名找人，UID 完全一致的排在最前
export default defineEventHandler(async (event): Promise<{ items: AdminUser[] }> => {
  await requireAdmin(event)
  const { q } = getQuery(event)
  const keyword = typeof q === 'string' ? q.trim() : ''
  if (!keyword) {
    return { items: [] }
  }
  const isUid = sql<boolean>`${user.id}::text = ${keyword}`
  const rows = await db
    .select({ id: user.id, name: user.name, image: user.image, createdAt: user.createdAt })
    .from(user)
    .where(or(isUid, sql`strpos(lower(${user.name}), lower(${keyword})) > 0`))
    .orderBy(desc(isUid), desc(user.exp))
    .limit(LIMIT)
  const badges = await loadBadges(rows.map(row => row.id))
  return { items: rows.map(row => ({ ...row, badges: badges.get(row.id) ?? [] })) }
})
