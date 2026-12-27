import { sql } from 'drizzle-orm'
import { createError } from 'h3'
import { auth } from '~~/lib/auth'
import { checkIns } from '~~/lib/database/auth-schema'
import { db } from '~~/server/index'
import { chinaDate } from '~~/lib/china-date'
import { type CreditChange, DAILY_EXP, DAILY_RESET_HOUR, DAILY_REWARD } from '~~/lib/credit'
import { applyCreditChange } from '~~/server/utils/credit'

interface DailyLoginResponse {
  dayKey: string
  // 今天已领过则为 null
  creditChange: CreditChange | null
}

// 奖励日从北京时间 DAILY_RESET_HOUR 点开始，以开始那天的日期为名
function getRewardDayKey(date: Date): string {
  return chinaDate(new Date(date.getTime() - DAILY_RESET_HOUR * 60 * 60 * 1000))
}

function getRewardDayStart(dayKey: string): Date {
  return new Date(`${dayKey}T${String(DAILY_RESET_HOUR).padStart(2, '0')}:00:00+08:00`)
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

export default defineEventHandler(async (event): Promise<DailyLoginResponse> => {
  const session = await auth.api.getSession({
    headers: event.headers,
  })
  const userId = parseUserId(session?.user?.id)

  if (!userId) {
    throw createError({
      statusCode: 401,
      statusMessage: 'Unauthorized.',
    })
  }

  const now = new Date()
  const dayKey = getRewardDayKey(now)
  const dayStart = getRewardDayStart(dayKey)

  const result = await db.transaction(async (tx) => {
    const checkInResult = await tx.execute(sql`
      insert into ${checkIns} (id, updated_at)
      values (${userId}, ${now})
      on conflict (id) do update
      set updated_at = excluded.updated_at
      where ${checkIns}.updated_at is null or ${checkIns}.updated_at < ${dayStart}
      returning id
    `)

    if (checkInResult.rows.length === 0) {
      return null
    }

    return applyCreditChange(tx, {
      userId,
      creditDelta: DAILY_REWARD,
      expDelta: DAILY_EXP,
      text: '登录',
      createdAt: now,
      data: {
        type: 'login',
      },
    })
  })

  return { dayKey, creditChange: result }
})
