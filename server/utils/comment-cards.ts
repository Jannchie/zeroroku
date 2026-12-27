import { sql } from 'drizzle-orm'
import { authorFansStatMaster, authorInfoMaster } from '~~/drizzle/schema'
import { cardKey, type CommentCard, listCommentCards, MAX_COMMENT_CARDS } from '~~/lib/comment-cards'
import { db } from '~~/server/index'
import { parseNumberOrNull } from '~~/server/utils/parsers'
import { getTableIdentifier } from '~~/server/utils/table'

interface CardRef {
  mid: string
  date: string
}

interface CardRow extends Record<string, unknown> {
  mid: string
  date: string
  name: string | null
  face: string | null
  data_date: string | null
  fans: string | number | null
  rate1: string | number | null
}

// 历史数据几乎不变，评论栏又在每个页面都有，所以缓存一段时间；键由用户输入决定，要限制条数
const CACHE_TTL_MS = 10 * 60 * 1000
const CACHE_MAX_ENTRIES = 1000
const cache = new Map<string, { card: CommentCard, expiresAt: number }>()

function remember(card: CommentCard): void {
  const key = cardKey(card.mid, card.date)
  // 先删再加，Map 的顺序就是写入的先后，超出时丢最早的
  cache.delete(key)
  cache.set(key, { card, expiresAt: Date.now() + CACHE_TTL_MS })
  if (cache.size > CACHE_MAX_ENTRIES) {
    cache.delete(cache.keys().next().value!)
  }
}

/** 取这批评论里所有卡片的数据，没缓存的用一条 SQL 查齐 */
export async function loadCommentCards(contents: (string | null)[]): Promise<CommentCard[]> {
  const cards: CommentCard[] = []
  const missing = new Map<string, CardRef>()
  for (const content of contents) {
    for (const { mid, date } of listCommentCards(content ?? '').slice(0, MAX_COMMENT_CARDS)) {
      if (!date) {
        continue
      }
      const key = cardKey(mid, date)
      const cached = cache.get(key)
      if (cached && cached.expiresAt > Date.now()) {
        cards.push(cached.card)
      }
      else {
        missing.set(key, { mid, date })
      }
    }
  }
  if (missing.size > 0) {
    const loaded = await queryCards([...missing.values()])
    loaded.forEach(remember)
    cards.push(...loaded)
  }
  return cards
}

// 每张卡只按 (mid, created_at) 索引取一行
async function queryCards(refs: CardRef[]): Promise<CommentCard[]> {
  const values = sql.join(refs.map(ref => sql`(${ref.mid}::bigint, ${ref.date}::date)`), sql`, `)
  const result = await db.execute<CardRow>(sql`
    select
      r.mid::text as mid,
      r.day::text as date,
      i.name as name,
      i.face as face,
      (s.created_at at time zone 'Asia/Shanghai')::date::text as data_date,
      s.fans::bigint as fans,
      s.rate1::bigint as rate1
    from (values ${values}) as r(mid, day)
    left join ${getTableIdentifier(authorInfoMaster)} as i on i.mid = r.mid
    left join lateral (
      select f.fans, f.rate1, f.created_at
      from ${getTableIdentifier(authorFansStatMaster)} as f
      where f.mid = r.mid
        and f.created_at < ((r.day + 1)::timestamp at time zone 'Asia/Shanghai')
      order by f.created_at desc
      limit 1
    ) as s on true
  `)

  return result.rows.map(row => ({
    mid: row.mid,
    date: row.date,
    name: row.name,
    face: row.face,
    dataDate: row.data_date,
    fans: parseNumberOrNull(row.fans),
    rate1: parseNumberOrNull(row.rate1),
  }))
}
