import { sql } from 'drizzle-orm'
import { getRouterParam } from 'h3'
import { authorFansStatMaster } from '~~/drizzle/schema'
import { db } from '~~/server/index'
import { parseNumberOrNull, parseUnsignedBigInt, toIsoString } from '~~/server/utils/parsers'
import { createSwrCache } from '~~/server/utils/swr-cache'
import { getTableIdentifier } from '~~/server/utils/table'

interface TrendPoint {
  createdAt: string
  fans: number | null
}

interface TrendRow extends Record<string, unknown> {
  created_at: string | Date
  fans: string | number | null
}

const TREND_TTL_MS = 6 * 60 * 60_000
const TREND_CACHE_SIZE = 500

// 每月从 1 日起分四段，每段取头尾两条：每月、每季的净增要用月初的粉丝数（lib/fans-gains.ts），
// 月初靠前后两条插值，只取一条会差出好几天的涨跌。
// 逐段走 (mid, created_at) 索引，一段读几个块，不用把几万条原始记录都读出来
const loadTrend = createSwrCache<TrendPoint[]>(TREND_TTL_MS, async (key) => {
  const mid = BigInt(key)
  const historyTable = getTableIdentifier(authorFansStatMaster)
  const result = await db.execute<TrendRow>(sql`
    with first as (
      select min(created_at) at time zone 'Asia/Shanghai' as at from ${historyTable} where mid = ${mid}
    ),
    edges as (
      select (month + make_interval(days => day)) at time zone 'Asia/Shanghai' as edge
      from first
      cross join lateral generate_series(date_trunc('month', first.at), now() at time zone 'Asia/Shanghai', interval '1 month') as month
      cross join unnest(array[0, 7, 14, 21]) as day
    ),
    spans as (
      select edge as lower, coalesce(lead(edge) over (order by edge), 'infinity') as upper from edges
    )
    select distinct point.created_at, point.fans
    from spans
    cross join lateral (
      (select created_at, fans from ${historyTable}
        where mid = ${mid} and created_at >= spans.lower and created_at < spans.upper
        order by created_at limit 1)
      union all
      (select created_at, fans from ${historyTable}
        where mid = ${mid} and created_at >= spans.lower and created_at < spans.upper
        order by created_at desc limit 1)
    ) as point
    where spans.lower <= now() - interval '11 months'
    order by point.created_at desc
  `)
  return result.rows.map(row => ({ createdAt: toIsoString(row.created_at), fans: parseNumberOrNull(row.fans) }))
}, TREND_CACHE_SIZE)

/**
 * 最近一年以前的粉丝走势，每周一两个点，新的在前。只用来画图；每天的明细在 history。
 * 最近一年由 history 的第一页给出，这里只多留一个月和它衔接，缓存旧了也不会断开。
 */
export default defineEventHandler(async (event): Promise<{ items: TrendPoint[] }> => {
  const mid = parseUnsignedBigInt(getRouterParam(event, 'mid'))
  return { items: mid === null ? [] : await loadTrend(mid.toString()) }
})
