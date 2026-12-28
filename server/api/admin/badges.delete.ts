import { and, eq } from 'drizzle-orm'
import { createError, getQuery } from 'h3'
import { userBadges } from '~~/lib/database/auth-schema'
import { db } from '~~/server/index'
import { requireAdmin } from '~~/server/utils/admin'
import { parseUserId } from '~~/server/utils/parsers'

export default defineEventHandler(async (event): Promise<{ ok: true }> => {
  await requireAdmin(event)
  const query = getQuery(event)
  const userId = parseUserId(query.userId)
  if (userId === null || typeof query.badge !== 'string') {
    throw createError({ statusCode: 400, statusMessage: 'Invalid badge grant.' })
  }
  await db.delete(userBadges).where(and(eq(userBadges.userId, userId), eq(userBadges.badge, query.badge)))
  return { ok: true }
})
