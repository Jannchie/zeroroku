import { sql } from 'drizzle-orm'
import { authorFansSchedules, authorInfoSchedules, authorVideoSchedules } from '~~/drizzle/schema'
import { type CreditChange, OBSERVE_COST, OBSERVE_EXP } from '~~/lib/credit'
import { db } from '~~/server/index'
import { applyCreditChange } from '~~/server/utils/credit'
import { requireMid, requireUserId } from '~~/server/utils/request'
import { getTableIdentifier } from '~~/server/utils/table'

interface ObserveResponse {
  ok: boolean
  creditChange: CreditChange
}


export default defineEventHandler(async (event): Promise<ObserveResponse> => {
  const userId = await requireUserId(event)
  const numericMid = requireMid(event)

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
