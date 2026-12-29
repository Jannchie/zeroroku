import type { AuthorConnection } from '~~/lib/author-connection'
import { sql } from 'drizzle-orm'
import { createError, getQuery, getRouterParam } from 'h3'
import { countMutuals, findMutualPaths } from '~~/lib/mutual-graph'
import { db } from '~~/server/index'
import { getMutualGraph } from '~~/server/utils/mutual-graph'
import { parseNumberOrNull, parseUnsignedBigInt } from '~~/server/utils/parsers'
import { enforceIpRateLimit } from '~~/server/utils/rate-limit'

interface AuthorRow extends Record<string, unknown> {
  mid: string
  name: string | null
  face: string | null
  fans: string | number | null
}

interface FollowRow extends Record<string, unknown> {
  source: string
}

// 2 度只列中间那个人，可以多给几位
const COMMON_LIMIT = 20
const PATH_LIMIT = 5

/** 名字、头像和粉丝数；没进搜索视图的（粉丝不到 1000）都为空 */
async function loadAuthors(mids: string[]) {
  const list = sql.join(mids.map(mid => sql`${mid}::bigint`), sql`, `)
  const result = await db.execute<AuthorRow>(sql`
    select mid::text as mid, name, face, fans from author_search_mv where mid in (${list})
  `)
  const found = new Map(result.rows.map(row => [row.mid, row]))
  return (mid: string) => {
    const row = found.get(mid)
    return { mid, name: row?.name ?? null, face: row?.face ?? null, fans: parseNumberOrNull(row?.fans) }
  }
}

/** 两人之间的单向关注，返回关注方的 mid */
async function loadFollows(from: string, to: string): Promise<Set<string>> {
  const result = await db.execute<FollowRow>(sql`
    select source::text as source from author_follows
    where (source = ${from}::bigint and target = ${to}::bigint)
      or (source = ${to}::bigint and target = ${from}::bigint)
  `)
  return new Set(result.rows.map(row => row.source))
}

export default defineEventHandler(async (event): Promise<AuthorConnection> => {
  const from = parseUnsignedBigInt(getRouterParam(event, 'mid'))?.toString()
  const to = parseUnsignedBigInt(String(getQuery(event).to ?? ''))?.toString()
  if (!from || !to || from === to) {
    throw createError({ statusCode: 400, statusMessage: 'Two different mids are required.' })
  }
  await enforceIpRateLimit(event, 'connection', 30, 60_000)

  const graph = await getMutualGraph()
  const fromIndex = graph.indexByMid.get(Number(from))
  const toIndex = graph.indexByMid.get(Number(to))
  const found = fromIndex === undefined || toIndex === undefined
    ? null
    : findMutualPaths(graph, fromIndex, toIndex, COMMON_LIMIT)
  const paths = (found?.paths ?? []).slice(0, found?.degree === 2 ? COMMON_LIMIT : PATH_LIMIT).map(path => path.map(String))

  const [author, follows] = await Promise.all([
    loadAuthors([...new Set([from, to, ...paths.flat()])]),
    loadFollows(from, to),
  ])
  return {
    from: { ...author(from), mutualCount: countMutuals(graph, fromIndex), follows: follows.has(from) },
    to: { ...author(to), mutualCount: countMutuals(graph, toIndex), follows: follows.has(to) },
    degree: found?.degree ?? null,
    pathCount: found?.pathCount ?? 0,
    paths: paths.map(path => path.map(author)),
  }
})
