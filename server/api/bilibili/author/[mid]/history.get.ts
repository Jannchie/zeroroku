import { sql } from 'drizzle-orm'
import { createError, getQuery, getRouterParam } from 'h3'
import { authorFansStatMaster } from '~~/drizzle/schema'
import { chinaDate } from '~~/lib/china-date'
import { db } from '~~/server/index'
import { parseNumberOrNull, parseUnsignedBigInt, toIsoString, toText } from '~~/server/utils/parsers'
import { getTableIdentifier } from '~~/server/utils/table'

interface AuthorFansHistoryItem {
  id: string
  mid: string
  fans: number | null
  createdAt: string
  rate1: number | null
  rate7: number | null
}

interface AuthorFansHistoryResponse {
  items: AuthorFansHistoryItem[]
  /** 下一页的 before，YYYY-MM-DD */
  nextBefore: string | null
}

interface AuthorFansHistoryRow extends Record<string, unknown> {
  id: string | number | null
  mid: string | number | null
  fans: string | number | null
  created_at: string | Date
  rate1: string | number | null
  rate7: string | number | null
}

const PAGE_DAYS = 365
const DAY_MS = 86_400_000

const historyTable = getTableIdentifier(authorFansStatMaster)

// 游标是北京时间的日期，不含当天。翻页的边界落在零点，同一天的记录不会被拆到两页
function parseCursor(value: unknown): Date {
  const date = new Date(`${value}T00:00:00+08:00`)
  // 02-30 会顺延成三月，再转回来比对一次
  if (Number.isNaN(date.getTime()) || chinaDate(date) !== value) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid before.' })
  }
  return date
}

/** 从 end 之前最近的一条记录起翻页用的游标，没有记录为 null。中间断档好几年也不会翻到空页 */
async function findCursor(mid: bigint, end?: Date): Promise<string | null> {
  const result = await db.execute<{ created_at: string | Date }>(sql`
    select created_at
    from ${historyTable}
    where mid = ${mid} ${end ? sql`and created_at < ${end}` : sql``}
    order by created_at desc
    limit 1
  `)
  const latest = result.rows[0]?.created_at
  return latest ? chinaDate(new Date(new Date(latest).getTime() + DAY_MS)) : null
}

/**
 * 粉丝历史，每天留最后一条，新的在前。一页是 before 之前的一年，不给 before 从最新的记录算起；
 * nextBefore 传回来取下一页，没有更早的了为 null。
 * 原始记录一个人可达几万条且散在磁盘各处，不要一次查全部：几个这样的查询就能占满连接池，拖慢全站。
 * 几个查询也依次跑，一个请求只占一个连接。
 */
export default defineEventHandler(async (event): Promise<AuthorFansHistoryResponse> => {
  const mid = parseUnsignedBigInt(getRouterParam(event, 'mid'))
  const before = mid === null ? null : getQuery(event).before ?? await findCursor(mid)
  if (mid === null || before === null) {
    return { items: [], nextBefore: null }
  }
  const end = parseCursor(before)
  const start = new Date(end.getTime() - PAGE_DAYS * DAY_MS)

  const day = sql`date_trunc('day', created_at at time zone 'Asia/Shanghai')`
  const result = await db.execute<AuthorFansHistoryRow>(sql`
    select
      distinct on (${day})
      id::text as id,
      mid::text as mid,
      fans::bigint as fans,
      created_at as created_at,
      rate1::bigint as rate1,
      rate7::bigint as rate7
    from ${historyTable}
    where mid = ${mid}
      and created_at >= ${start}
      and created_at < ${end}
    order by ${day} desc, created_at desc, id desc
  `)

  const items = result.rows.map(row => ({
    id: toText(row.id),
    mid: toText(row.mid),
    fans: parseNumberOrNull(row.fans),
    createdAt: toIsoString(row.created_at),
    rate1: parseNumberOrNull(row.rate1),
    rate7: parseNumberOrNull(row.rate7),
  }))
  return { items, nextBefore: await findCursor(mid, start) }
})
