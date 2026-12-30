import type { FollowedAuthor } from '~~/lib/follows'
import type { AuthorItemRow } from '~~/server/utils/author-item'
import { sql } from 'drizzle-orm'
import { authorInfoMaster, authorLatestFans } from '~~/drizzle/schema'
import { userFollows } from '~~/lib/database/auth-schema'
import { db } from '~~/server/index'
import { parseNumberOrNull } from '~~/server/utils/parsers'
import { requireUserId } from '~~/server/utils/request'
import { getTableIdentifier } from '~~/server/utils/table'

interface FollowRow extends AuthorItemRow {
  rate7: string | number | null
  rate1: string | number | null
}

// 当前用户关注的全部 UP 主，新关注的在前。
// 名字头像先取 author_search_mv（千粉以上，每天刷新），没有的才查资料表：那是 100 个分区，冷读一位要几十毫秒。
// limit 1 不能省：没有它 PG 会把子查询并成普通连接，每位都先读一遍资料表再丢掉
export default defineEventHandler(async (event): Promise<{ items: FollowedAuthor[] }> => {
  const userId = await requireUserId(event)
  const result = await db.execute<FollowRow>(sql`
    select
      u.mid::text as mid,
      coalesce(p.name, i.name) as name,
      coalesce(p.face, i.face) as face,
      f.fans, f.rate7, f.rate1
    from ${getTableIdentifier(userFollows)} as u
    left join author_search_mv as p on p.mid = u.mid
    left join ${getTableIdentifier(authorLatestFans)} as f on f.mid = u.mid
    left join lateral (
      select name, face from ${getTableIdentifier(authorInfoMaster)} where mid = u.mid and p.mid is null limit 1
    ) as i on true
    where u.user_id = ${userId}
    order by u.created_at desc, u.mid
  `)
  return {
    items: result.rows.map(row => ({
      mid: row.mid,
      name: row.name,
      face: row.face,
      fans: parseNumberOrNull(row.fans),
      rate7: parseNumberOrNull(row.rate7),
      rate1: parseNumberOrNull(row.rate1),
    })),
  }
})
