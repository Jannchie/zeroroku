import { parseNumberOrZero } from '~~/server/utils/parsers'

export interface AuthorItem {
  mid: string
  name: string | null
  face: string | null
  fans: number
}

/** 查询里要写 mid::text，bigint 列驱动给的是字符串 */
export interface AuthorItemRow extends Record<string, unknown> {
  mid: string
  name: string | null
  face: string | null
  fans: string | number | null
}

export function toAuthorItem(row: AuthorItemRow): AuthorItem {
  return { mid: row.mid, name: row.name, face: row.face, fans: parseNumberOrZero(row.fans) }
}
