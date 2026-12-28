import { eq } from 'drizzle-orm'
import { createError, readBody } from 'h3'
import { grantableBadges, MAX_BADGE_NOTE_LENGTH } from '~~/lib/badges'
import { user, userBadges } from '~~/lib/database/auth-schema'
import { db } from '~~/server/index'
import { requireAdmin } from '~~/server/utils/admin'
import { parseUserId } from '~~/server/utils/parsers'

// 发放徽章。已经有的不改动，保留原来的时间和备注
export default defineEventHandler(async (event): Promise<{ ok: true }> => {
  await requireAdmin(event)
  const body = await readBody<{ userId?: unknown, badge?: unknown, note?: unknown } | undefined>(event)
  const userId = parseUserId(body?.userId)
  const badge = grantableBadges.find(key => key === body?.badge)
  const note = typeof body?.note === 'string' ? body.note.trim().slice(0, MAX_BADGE_NOTE_LENGTH) : ''
  if (userId === null || !badge) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid badge grant.' })
  }
  const [target] = await db.select({ id: user.id }).from(user).where(eq(user.id, userId))
  if (!target) {
    throw createError({ statusCode: 404, statusMessage: 'User not found.' })
  }
  await db.insert(userBadges).values({ userId, badge, note: note || null }).onConflictDoNothing()
  return { ok: true }
})
