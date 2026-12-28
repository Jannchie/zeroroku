import { sql } from 'drizzle-orm'
import { user } from '~~/lib/database/auth-schema'
import { db } from '~~/server/index'
import { parseNumberOrZero, toText } from '~~/server/utils/parsers'
import { getTableIdentifier } from '~~/server/utils/table'

interface UserExpRankItem {
  id: string
  name: string | null
  exp: number
}

export interface UserExpRankResponse {
  items: UserExpRankItem[]
}

interface UserExpRankRow extends Record<string, unknown> {
  id: string | number | null
  name: string | null
  exp: string | number | null
}

const CACHE_TTL_MS = 60_000
const RANKING_LIMIT = 100

let cachedRanking: UserExpRankResponse | null = null
let cacheExpiresAt = 0
let inFlight: Promise<UserExpRankResponse> | null = null

function getCachedRanking(): UserExpRankResponse | null {
  if (!cachedRanking) {
    return null
  }
  if (Date.now() >= cacheExpiresAt) {
    return null
  }
  return cachedRanking
}

async function loadRanking(): Promise<UserExpRankResponse> {
  const userTable = getTableIdentifier(user)
  const result = await db.execute<UserExpRankRow>(sql`
    select
      id,
      name,
      exp
    from ${userTable}
    order by exp desc nulls last, updated_at desc nulls last
    limit ${RANKING_LIMIT}
  `)

  const items = result.rows.map(row => ({
    id: toText(row.id),
    name: row.name,
    exp: parseNumberOrZero(row.exp),
  }))

  return { items }
}

/** 观测者榜，缓存一分钟。榜单接口和席位徽章共用，两处名次一致 */
export async function getExpRanking(): Promise<UserExpRankResponse> {
  const cached = getCachedRanking()
  if (cached) {
    return cached
  }

  if (!inFlight) {
    inFlight = loadRanking()
  }

  try {
    const ranking = await inFlight
    cachedRanking = ranking
    cacheExpiresAt = Date.now() + CACHE_TTL_MS
    return ranking
  }
  finally {
    inFlight = null
  }
}
