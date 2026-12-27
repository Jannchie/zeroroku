import { sql } from 'drizzle-orm'
import { createError, getRouterParam } from 'h3'
import { authorFansSchedules, authorInfoSchedules, authorVideoSchedules } from '~~/drizzle/schema'
import { auth } from '~~/lib/auth'
import { type CreditChange, OBSERVE_COST, OBSERVE_EXP } from '~~/lib/credit'
import { db } from '~~/server/index'
import { applyCreditChange } from '~~/server/utils/credit'
import { parseUnsignedBigInt } from '~~/server/utils/parsers'
import { getTableIdentifier } from '~~/server/utils/table'

interface ObserveResponse {
  ok: boolean
  creditChange: CreditChange
}


function parseUserId(value: unknown): number | null {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) {
    return value
  }
  if (typeof value === 'string' && /^\d+$/.test(value)) {
    const parsed = Number(value)
    if (Number.isSafeInteger(parsed) && parsed > 0) {
      return parsed
    }
  }
  return null
}

export default defineEventHandler(async (event): Promise<ObserveResponse> => {
  const session = await auth.api.getSession({
    headers: event.headers,
  })
  const userId = parseUserId(session?.user?.id)
  if (!userId) {
    throw createError({
      statusCode: 401,
      statusMessage: '未登录。',
    })
  }

  const midParam = getRouterParam(event, 'mid')
  const numericMid = parseUnsignedBigInt(midParam)
  if (numericMid === null) {
    throw createError({
      statusCode: 400,
      statusMessage: '无效的 MID。',
    })
  }

  const now = new Date()
  const priorityTime = new Date(0)
  const fansScheduleTable = getTableIdentifier(authorFansSchedules)
  const videoScheduleTable = getTableIdentifier(authorVideoSchedules)
  const infoScheduleTable = getTableIdentifier(authorInfoSchedules)

  const result = await db.transaction(async (tx) => {
    const creditResult = await applyCreditChange(tx, {
      userId,
      creditDelta: -OBSERVE_COST,
      expDelta: OBSERVE_EXP,
      text: '观测',
      createdAt: now,
      data: {
        type: 'observe',
        mid: numericMid.toString(),
      },
    })

    await tx.execute(sql`
      insert into ${fansScheduleTable} (mid, next, updated_at)
      values (${numericMid}, ${priorityTime}, ${now})
      on conflict (mid) do update
      set next = excluded.next, updated_at = excluded.updated_at
    `)

    await tx.execute(sql`
      insert into ${videoScheduleTable} (mid, next, updated_at)
      values (${numericMid}, ${priorityTime}, ${now})
      on conflict (mid) do update
      set next = excluded.next, updated_at = excluded.updated_at
    `)

    await tx.execute(sql`
      insert into ${infoScheduleTable} (mid, next, updated_at)
      values (${numericMid}, ${priorityTime}, ${now})
      on conflict (mid) do update
      set next = excluded.next, updated_at = excluded.updated_at
    `)

    return creditResult
  })

  return {
    ok: true,
    creditChange: result,
  }
})
