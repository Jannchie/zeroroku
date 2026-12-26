import { eq, sql } from 'drizzle-orm'
import { getRouterParam } from 'h3'
import { authorLatestFans } from '~~/drizzle/schema'
import { db } from '~~/server/index'
import { parseNumberOrNull, parseUnsignedBigInt } from '~~/server/utils/parsers'
import { createSwrCache } from '~~/server/utils/swr-cache'

interface AuthorRankingItem {
  fansRank: number | null
  fansTotal: number | null
  rate7Rank: number | null
  rate7Total: number | null
  rate1Rank: number | null
  rate1Total: number | null
}

interface AuthorRankingResponse {
  item: AuthorRankingItem | null
}

type RankingColumn = 'fans' | 'rate7' | 'rate1'

interface DistributionRow extends Record<string, unknown> {
  value: string | number
  count: string | number
}

/** 某一列的全站分布：不同的值从大到小排，ranks[i] 是 values[i] 的名次 */
interface Distribution {
  values: Float64Array
  ranks: Float64Array
  total: number
}

const DISTRIBUTION_TTL_MS = 30 * 60_000

const loadDistribution = createSwrCache<Distribution>(DISTRIBUTION_TTL_MS, async (key) => {
  const column = authorLatestFans[key as RankingColumn]
  const result = await db.execute<DistributionRow>(sql`
    select ${column} as value, count(*) as count
    from ${authorLatestFans}
    where ${column} is not null
    group by 1
    order by 1 desc
  `)
  const values = new Float64Array(result.rows.length)
  const ranks = new Float64Array(result.rows.length)
  let total = 0
  for (const [index, row] of result.rows.entries()) {
    values[index] = Number(row.value)
    ranks[index] = total + 1
    total += Number(row.count)
  }
  return { values, ranks, total }
})

/** 名次 = 比它大的人数 + 1，数值相同的并列 */
function findRank({ values, ranks, total }: Distribution, value: number | null): number | null {
  if (value === null) {
    return null
  }
  let low = 0
  let high = values.length
  while (low < high) {
    const middle = (low + high) >>> 1
    if (values[middle]! > value) {
      low = middle + 1
    }
    else {
      high = middle
    }
  }
  return ranks[low] ?? total + 1
}

export default defineEventHandler(async (event): Promise<AuthorRankingResponse> => {
  const midParam = getRouterParam(event, 'mid')
  const numericMid = parseUnsignedBigInt(midParam)
  if (numericMid === null) {
    return { item: null }
  }

  const [[author], fans, rate7, rate1] = await Promise.all([
    db
      .select({ fans: authorLatestFans.fans, rate7: authorLatestFans.rate7, rate1: authorLatestFans.rate1 })
      .from(authorLatestFans)
      .where(eq(authorLatestFans.mid, numericMid))
      .limit(1),
    loadDistribution('fans'),
    loadDistribution('rate7'),
    loadDistribution('rate1'),
  ])

  return {
    item: {
      fansRank: findRank(fans, parseNumberOrNull(author?.fans)),
      fansTotal: fans.total,
      rate7Rank: findRank(rate7, parseNumberOrNull(author?.rate7)),
      rate7Total: rate7.total,
      rate1Rank: findRank(rate1, parseNumberOrNull(author?.rate1)),
      rate1Total: rate1.total,
    },
  }
})
