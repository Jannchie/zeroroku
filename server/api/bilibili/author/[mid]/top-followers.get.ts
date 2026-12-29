import { sql } from 'drizzle-orm'
import { createError, getRouterParam } from 'h3'
import { TOP_FOLLOWERS_LIMIT } from '~~/lib/author-connection'
import { db } from '~~/server/index'
import { type AuthorItem, type AuthorItemRow, toAuthorItem } from '~~/server/utils/author-item'
import { parseUnsignedBigInt } from '~~/server/utils/parsers'
import { enforceIpRateLimit } from '~~/server/utils/rate-limit'
import { createSwrCache } from '~~/server/utils/swr-cache'

// 关注列表 7 天才采完一轮，缓存一天不损失什么
const CACHE_TTL_MS = 24 * 60 * 60_000
const CACHE_ENTRIES = 5000

// 先只用索引排出前几名，再取名字头像：关注者几千人的作者也不用逐行读表
const getTopFollowers = createSwrCache<AuthorItem[]>(CACHE_TTL_MS, async (mid) => {
  const result = await db.execute<AuthorItemRow>(sql`
    select a.mid::text as mid, a.name, a.face, a.fans::bigint as fans
    from (
      select s.mid, s.fans
      from author_follows f
      join author_search_mv s on s.mid = f.source
      where f.target = ${mid}::bigint
      order by s.fans desc
      limit ${TOP_FOLLOWERS_LIMIT}
    ) top
    join author_search_mv a on a.mid = top.mid
    order by a.fans desc
  `)
  return result.rows.map(toAuthorItem)
}, CACHE_ENTRIES)

export default defineEventHandler(async (event): Promise<{ items: AuthorItem[] }> => {
  const mid = parseUnsignedBigInt(getRouterParam(event, 'mid'))
  if (mid === null) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid mid.' })
  }
  await enforceIpRateLimit(event, 'top-followers', 60, 60_000)
  return { items: await getTopFollowers(mid.toString()) }
})
