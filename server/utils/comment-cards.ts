import { sql } from 'drizzle-orm'
import { authorFansStatMaster, authorInfoMaster } from '~~/drizzle/schema'
import { cardKey, type CommentCard, listCommentCards, MAX_COMMENT_CARDS } from '~~/lib/comment-cards'
import { db } from '~~/server/index'
import { parseNumberOrNull } from '~~/server/utils/parsers'
import { getTableIdentifier } from '~~/server/utils/table'

interface CardRow extends Record<string, unknown> {
  mid: string
  date: string
  name: string | null
  face: string | null
  data_date: string | null
  fans: string | number | null
  rate1: string | number | null
}

/** 一次查出这批评论里所有卡片的数据；每张卡只按 (mid, created_at) 索引取一行 */
export async function loadCommentCards(contents: (string | null)[]): Promise<CommentCard[]> {
  const refs = new Map<string, { mid: string, date: string }>()
  for (const content of contents) {
    for (const { mid, date } of listCommentCards(content ?? '').slice(0, MAX_COMMENT_CARDS)) {
      if (date) {
        refs.set(cardKey(mid, date), { mid, date })
      }
    }
  }
  if (refs.size === 0) {
    return []
  }

  const values = sql.join([...refs.values()].map(ref => sql`(${ref.mid}::bigint, ${ref.date}::date)`), sql`, `)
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
