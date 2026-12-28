import { sql } from 'drizzle-orm'
import { getQuery } from 'h3'
import { comments } from '~~/drizzle/schema'
import type { BadgeKey } from '~~/lib/badges'
import type { CommentCard } from '~~/lib/comment-cards'
import { user } from '~~/lib/database/auth-schema'
import { db } from '~~/server/index'
import { loadBadges } from '~~/server/utils/badges'
import { loadCommentCards } from '~~/server/utils/comment-cards'
import { parseNumberOrZero } from '~~/server/utils/parsers'
import { getTableIdentifier } from '~~/server/utils/table'

interface CommentReplyTo {
  uid: string | null
  name: string | null
  content: string | null
}

interface CommentItem {
  id: string
  uid: string | null
  name: string | null
  avatar: string | null
  badges: BadgeKey[]
  content: string | null
  replyTo: CommentReplyTo | null
  createdAt: string | null
  likes: number
  dislikes: number
}

interface CommentsResponse {
  path: string
  total: number
  items: CommentItem[]
  // 正文里引用到的粉丝数据卡片
  cards: CommentCard[]
}

interface CommentRow extends Record<string, unknown> {
  id: string | number | null
  parent_id: string | number | null
  uid: string | number | null
  name: string | null
  avatar: string | null
  content: string | null
  reply_id: string | null
  reply_uid: string | null
  reply_name: string | null
  reply_content: string | null
  created_at: string | Date | null
  likes: string | number | null
  dislikes: string | number | null
}

interface CountRow extends Record<string, unknown> {
  count: string | number | null
}

const DEFAULT_LIMIT = 30
const MAX_LIMIT = 100
const QUERY_LIMIT_MULTIPLIER = 3
const MAX_PATH_LENGTH = 512

function normalizeQueryValue(value: unknown): string | null {
  if (Array.isArray(value)) {
    const [first] = value
    if (first === null || first === undefined) {
      return null
    }
    if (typeof first === 'string' || typeof first === 'number' || typeof first === 'boolean') {
      return String(first)
    }
    return null
  }
  if (value === null || value === undefined) {
    return null
  }
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }
  return null
}

function normalizePath(value: unknown): string | null {
  const raw = normalizeQueryValue(value)
  if (!raw) {
    return null
  }
  const trimmed = raw.trim()
  if (!trimmed) {
    return '/'
  }
  if (trimmed.length > MAX_PATH_LENGTH) {
    return null
  }
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`
}

function normalizeLimit(value: unknown): number {
  const raw = normalizeQueryValue(value)
  if (!raw) {
    return DEFAULT_LIMIT
  }
  const parsed = Number.parseInt(raw, 10)
  if (!Number.isFinite(parsed)) {
    return DEFAULT_LIMIT
  }
  return Math.min(Math.max(parsed, 1), MAX_LIMIT)
}

function toText(value: string | number | null): string | null {
  if (value === null) {
    return null
  }
  return String(value)
}

function formatTimestamp(value: string | Date | null | undefined): string | null {
  if (!value) {
    return null
  }
  // 驱动给的是 PG 的写法，Safari 的 Date 不认，统一成 ISO
  return new Date(value).toISOString()
}

function buildDedupeKey(row: CommentRow): string {
  const uid = row.uid ?? ''
  const parentId = row.parent_id ?? ''
  const content = row.content ?? ''
  return `${uid}\n${parentId}\n${content}`
}

export default defineEventHandler(async (event): Promise<CommentsResponse> => {
  const query = getQuery(event)
  const path = normalizePath(query.path)
  if (!path) {
    return { path: '', total: 0, items: [], cards: [] }
  }
  const limit = normalizeLimit(query.limit)
  const queryLimit = Math.min(limit * QUERY_LIMIT_MULTIPLIER, MAX_LIMIT * QUERY_LIMIT_MULTIPLIER)

  const commentsTable = getTableIdentifier(comments)
  const usersTable = getTableIdentifier(user)

  const totalResult = await db.execute<CountRow>(sql`
    select count(*)::bigint as count
    from ${commentsTable}
    where path = ${path}
  `)
  const total = parseNumberOrZero(totalResult.rows[0]?.count ?? 0)

  const result = await db.execute<CommentRow>(sql`
    select
      c.id::text as id,
      c.parent_id::text as parent_id,
      c.uid::text as uid,
      c.content as content,
      c.created_at as created_at,
      c."like"::bigint as likes,
      c."dislike"::bigint as dislikes,
      u.name as name,
      u.image as avatar,
      p.id::text as reply_id,
      p.uid::text as reply_uid,
      pu.name as reply_name,
      p.content as reply_content
    from ${commentsTable} as c
    left join ${usersTable} as u on u.id = c.uid
    left join ${commentsTable} as p on p.id = c.parent_id
    left join ${usersTable} as pu on pu.id = p.uid
    where c.path = ${path}
    order by c.created_at desc nulls last, c.id desc
    limit ${queryLimit}
  `)

  const items: CommentItem[] = []
  let lastKey: string | null = null
  for (const row of result.rows) {
    const key = buildDedupeKey(row)
    if (key === lastKey) {
      continue
    }
    lastKey = key
    items.push({
      id: toText(row.id) ?? '',
      uid: toText(row.uid),
      name: row.name,
      avatar: row.avatar,
      badges: [],
      content: row.content,
      replyTo: row.reply_id
        ? { uid: row.reply_uid, name: row.reply_name, content: row.reply_content }
        : null,
      createdAt: formatTimestamp(row.created_at),
      likes: parseNumberOrZero(row.likes),
      dislikes: parseNumberOrZero(row.dislikes),
    })
    if (items.length >= limit) {
      break
    }
  }

  // 卡片或徽章查不出来时评论照常显示：正文里保留原文，名字下不显示徽章
  const [cards, badges] = await Promise.all([
    loadCommentCards(items.map(item => item.content)).catch((error) => {
      console.error('Failed to load comment cards.', error)
      return []
    }),
    loadBadges(items.flatMap(item => item.uid ? [Number(item.uid)] : [])).catch((error) => {
      console.error('Failed to load comment badges.', error)
      return new Map<number, BadgeKey[]>()
    }),
  ])
  for (const item of items) {
    item.badges = badges.get(Number(item.uid)) ?? []
  }

  return { path, total, items, cards }
})
