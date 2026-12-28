import { and, eq } from 'drizzle-orm'
import { createError, getQuery } from 'h3'
import { userBadges } from '~~/lib/database/auth-schema'
import { db } from '~~/server/index'
import { requireAdmin } from '~~/server/utils/admin'

export default defineEventHandler(async (event): Promise<{ ok: true }> => {
  await requireAdmin(event)
  const query = getQuery(event)
  const userId = Number(query.userId)
  if (!Number.isSafeInteger(userId) || userId <= 0 || typeof query.badge !== 'string') {
    throw createError({ statusCode: 400, statusMessage: 'Invalid badge grant.' })
  }
  await db.delete(userBadges).where(and(eq(userBadges.userId, userId), eq(userBadges.badge, query.badge)))
  return { ok: true }
})
