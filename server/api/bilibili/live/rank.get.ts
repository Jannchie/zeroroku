import type { AnyPgTable } from 'drizzle-orm/pg-core'

import { sql } from 'drizzle-orm'
import { getTableConfig } from 'drizzle-orm/pg-core'
import { getQuery } from 'h3'
import { livers } from '~~/drizzle/schema'
import { db } from '~~/server/index'

interface LiveRankItem {
  roomId: string
  mid: string | null
  name: string | null
  face: string | null
  amount: number
  giftAmount: number
  guardAmount: number
  scAmount: number
}

interface LiveRankResponse {
  windowMinutes: number
  items: LiveRankItem[]
}

interface LiveRankRow extends Record<string, unknown> {
  room_id: string | number | null
  mid: string | number | null
  name: string | null
  face: string | null
  amount: string | number | null
  gift_amount: string | number | null
  guard_amount: string | number | null
  sc_amount: string | number | null
}

type QueryValue = string | number | boolean | null | undefined

const DEFAULT_WINDOW_MINUTES = 60
// 只允许前端提供的几个窗口，避免任意 minutes 绕过缓存反复打库
const MAX_WINDOW_MINUTES = 7 * 24 * 60
const ALLOWED_WINDOW_MINUTES = [60, 360, 1440, MAX_WINDOW_MINUTES] as const
const RANK_LIMIT = 50
const CACHE_TTL_MS = 5 * 60_000

const cachedResults = new Map<number, { data: LiveRankResponse, expiresAt: number }>()
const inFlight = new Map<number, Promise<LiveRankResponse>>()

function parseNumber(value: string | number | null | undefined): number {
  if (value === null || value === undefined) {
    return 0
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0
  }
  const parsed = Number.parseFloat(value)
  return Number.isNaN(parsed) ? 0 : parsed
}

function toText(value: string | number | null): string {
  if (value === null) {
    return ''
  }
  return String(value)
}

function getTableIdentifier(table: AnyPgTable) {
  const config = getTableConfig(table)
  const schemaName = config.schema ?? 'public'
  return sql`${sql.identifier(schemaName)}.${sql.identifier(config.name)}`
}

function normalizeQueryValue(value: unknown): QueryValue {
  if (Array.isArray(value)) {
    const [first] = value
    if (first === null || first === undefined) {
      return null
    }
    return typeof first === 'string' || typeof first === 'number' || typeof first === 'boolean'
      ? first
      : null
  }
  if (value === null || value === undefined) {
    return null
  }
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value
  }
  return null
}

function normalizeMinutes(value: unknown): number {
  const normalized = normalizeQueryValue(value)
  if (normalized === null) {
    return DEFAULT_WINDOW_MINUTES
  }
  const parsed = typeof normalized === 'number'
    ? normalized
    : Number.parseInt(String(normalized), 10)
  if (!Number.isFinite(parsed)) {
    return DEFAULT_WINDOW_MINUTES
  }
  // 取不小于请求值的最小允许窗口；超出上限时取最大窗口
  return ALLOWED_WINDOW_MINUTES.find(allowed => allowed >= parsed) ?? MAX_WINDOW_MINUTES
}

function getCachedResult(minutes: number): LiveRankResponse | null {
  const cached = cachedResults.get(minutes)
  if (!cached) {
    return null
  }
  if (Date.now() >= cached.expiresAt) {
    cachedResults.delete(minutes)
    return null
  }
  return cached.data
}

// 采集端 2026-10 起改写 live_paid_event_aggregations（按 bucket_start 分桶，金额单位为元，
// 含礼物、大航海、SC 三类），旧的 live_room_gift_aggregations 已停止更新
const AGGREGATION_TABLE = sql`${sql.identifier('public')}.${sql.identifier('live_paid_event_aggregations')}`

async function loadRanking(windowMinutes: number): Promise<LiveRankResponse> {
  const liversTable = getTableIdentifier(livers)

  // 先取最新分桶（走 (bucket_start, room_id) 唯一索引），再用具体时间下界做范围聚合
  const latest = await db.execute<{ max_ts: string | null } & Record<string, unknown>>(sql`
    select a.bucket_start::text as max_ts
    from ${AGGREGATION_TABLE} as a
    order by a.bucket_start desc
    limit 1
  `)
  const maxTs = latest.rows[0]?.max_ts ?? null
  if (!maxTs) {
    return { windowMinutes, items: [] }
  }

  // 最新分桶本身也算在窗口内，所以下界是 最新分桶 - 窗口 之后
  const result = await db.execute<LiveRankRow>(sql`
    with ranked as (
      select
        a.room_id,
        sum(a.total_amount) as amount,
        sum(a.gift_amount) as gift_amount,
        sum(a.guard_amount) as guard_amount,
        sum(a.sc_amount) as sc_amount
      from ${AGGREGATION_TABLE} as a
      where a.bucket_start > ${maxTs}::timestamptz - (${windowMinutes}::int || ' minutes')::interval
      group by a.room_id
      order by amount desc nulls last
      limit ${RANK_LIMIT}
    ),
    -- livers.room_id 没有索引：只扫一次表、每个房间取一条主播信息，避免逐行查找和重复行
    room_owner as (
      select distinct on (lv.room_id) lv.room_id, lv.mid, lv.name, lv.face
      from ${liversTable} as lv
      where lv.room_id in (select room_id from ranked)
      order by lv.room_id, lv.mid
    )
    select
      r.room_id::text as room_id,
      r.amount,
      r.gift_amount,
      r.guard_amount,
      r.sc_amount,
      l.mid::text as mid,
      l.name as name,
      l.face as face
    from ranked as r
    left join room_owner as l on l.room_id = r.room_id
    order by r.amount desc nulls last
  `)

  const items = result.rows.map(row => ({
    roomId: toText(row.room_id),
    mid: row.mid === null ? null : toText(row.mid),
    name: row.name,
    face: row.face,
    amount: parseNumber(row.amount),
    giftAmount: parseNumber(row.gift_amount),
    guardAmount: parseNumber(row.guard_amount),
    scAmount: parseNumber(row.sc_amount),
  }))

  return {
    windowMinutes,
    items,
  }
}

export default defineEventHandler(async (event): Promise<LiveRankResponse> => {
  const query = getQuery(event)
  const minutes = normalizeMinutes(query.minutes)

  const cached = getCachedResult(minutes)
  if (cached) {
    return cached
  }

  const existing = inFlight.get(minutes)
  if (existing) {
    return existing
  }

  const promise = loadRanking(minutes)
  inFlight.set(minutes, promise)

  try {
    const result = await promise
    cachedResults.set(minutes, {
      data: result,
      expiresAt: Date.now() + CACHE_TTL_MS,
    })
    return result
  }
  finally {
    inFlight.delete(minutes)
  }
})
