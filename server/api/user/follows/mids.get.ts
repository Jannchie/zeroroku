import { eq } from 'drizzle-orm'
import { userFollows } from '~~/lib/database/auth-schema'
import { db } from '~~/server/index'
import { requireUserId } from '~~/server/utils/request'

// 只有 MID：给关注按钮判断状态用，不查 UP 主资料
export default defineEventHandler(async (event): Promise<{ mids: string[] }> => {
  const userId = await requireUserId(event)
  const rows = await db.select({ mid: userFollows.mid }).from(userFollows).where(eq(userFollows.userId, userId))
  return { mids: rows.map(row => row.mid.toString()) }
})
