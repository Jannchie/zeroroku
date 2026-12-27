// 评论里的数据卡片：正文写 [[UID]] 或 [[UID:2026-12-27]]，显示成该 UP 主当天的粉丝卡片。
// 不写日期时，发表时由服务端补上当天，之后卡片不再随时间变化。中文输入法的【【】】和全角冒号也认。
export const MAX_COMMENT_CARDS = 3

const CARD_PATTERN = /(?:\[\[|【【)\s*([1-9]\d{0,17})\s*(?:[:：]\s*(\d{4}-\d{2}-\d{2})\s*)?(?:\]\]|】】)/g
const CHINA_OFFSET_MS = 8 * 60 * 60 * 1000

export interface CommentCardRef {
  mid: string
  date: string | null
}

export interface CommentCard {
  mid: string
  /** 评论里写的日期 */
  date: string
  name: string | null
  face: string | null
  /** 数据实际所在的日期：当天没有采集时，是之前最近的一天 */
  dataDate: string | null
  fans: number | null
  rate1: number | null
}

export type CommentSegment = { type: 'text', text: string } | ({ type: 'card' } & CommentCardRef)

export function chinaDate(date: Date = new Date()): string {
  return new Date(date.getTime() + CHINA_OFFSET_MS).toISOString().slice(0, 10)
}

function isValidDate(value: string): boolean {
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
}

export function cardKey(mid: string, date: string): string {
  return `${mid}:${date}`
}

export function formatCardToken(mid: string, date: string): string {
  return `[[${cardKey(mid, date)}]]`
}

/** 把正文拆成文字和卡片；日期不存在（如 2 月 30 日）的按普通文字处理 */
export function parseCommentContent(content: string): CommentSegment[] {
  const segments: CommentSegment[] = []
  let cursor = 0
  for (const match of content.matchAll(CARD_PATTERN)) {
    const [token, mid = '', date] = match
    if (date && !isValidDate(date)) {
      continue
    }
    if (match.index > cursor) {
      segments.push({ type: 'text', text: content.slice(cursor, match.index) })
    }
    segments.push({ type: 'card', mid, date: date ?? null })
    cursor = match.index + token.length
  }
  if (cursor < content.length) {
    segments.push({ type: 'text', text: content.slice(cursor) })
  }
  return segments
}

export function listCommentCards(content: string): CommentCardRef[] {
  return parseCommentContent(content).filter(segment => segment.type === 'card')
}

/** 发表前统一写法，并给没写日期的卡片补上日期 */
export function normalizeCommentCards(content: string, today: string): string {
  return parseCommentContent(content)
    .map(segment => segment.type === 'text' ? segment.text : formatCardToken(segment.mid, segment.date ?? today))
    .join('')
}
