import { and, eq, ne, sql } from 'drizzle-orm'
import { createError } from 'h3'
import { authorInfoMaster } from '~~/drizzle/schema'
import { user, userFollows } from '~~/lib/database/auth-schema'
import { FOLLOW_LIMIT } from '~~/lib/follows'
import { db } from '~~/server/index'
import { requireMid, requireUserId } from '~~/server/utils/request'
import { getTableIdentifier } from '~~/server/utils/table'

export default defineEventHandler(async (event): Promise<{ ok: true }> => {
  const userId = await requireUserId(event)
  const mid = requireMid(event)

  const known = await db.execute(sql`select 1 from ${getTableIdentifier(authorInfoMaster)} where mid = ${mid}`)
  if (known.rows.length === 0) {
    throw createError({ statusCode: 404, statusMessage: '未收录该 UP 主。' })
  }

  await db.transaction(async (tx) => {
    // 锁住用户这一行，同时发来的请求排队，不会一起越过上限
    await tx.execute(sql`select 1 from ${getTableIdentifier(user)} where id = ${userId} for no key update`)
    const others = await tx.$count(userFollows, and(eq(userFollows.userId, userId), ne(userFollows.mid, mid)))
    if (others >= FOLLOW_LIMIT) {
      throw createError({ statusCode: 409, statusMessage: `最多关注 ${FOLLOW_LIMIT} 位 UP 主。` })
    }
    await tx.insert(userFollows).values({ userId, mid }).onConflictDoNothing()
  })
  return { ok: true }
})
