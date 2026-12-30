import { and, eq } from 'drizzle-orm'
import { userFollows } from '~~/lib/database/auth-schema'
import { db } from '~~/server/index'
import { requireMid, requireUserId } from '~~/server/utils/request'

export default defineEventHandler(async (event): Promise<{ ok: true }> => {
  const userId = await requireUserId(event)
  const mid = requireMid(event)
  await db.delete(userFollows).where(and(eq(userFollows.userId, userId), eq(userFollows.mid, mid)))
  return { ok: true }
})
