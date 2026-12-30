import type { H3Event } from 'h3'
import { createError, getRouterParam } from 'h3'
import { auth } from '~~/lib/auth'
import { parseUnsignedBigInt, parseUserId } from '~~/server/utils/parsers'

/** 当前登录用户的 ID，未登录时抛 401 */
export async function requireUserId(event: H3Event): Promise<number> {
  const session = await auth.api.getSession({ headers: event.headers })
  const userId = parseUserId(session?.user?.id)
  if (userId === null) {
    throw createError({ statusCode: 401, statusMessage: '请先登录。' })
  }
  return userId
}

/** 地址里的 mid，不合法时抛 400 */
export function requireMid(event: H3Event): bigint {
  const mid = parseUnsignedBigInt(getRouterParam(event, 'mid'))
  if (mid === null) {
    throw createError({ statusCode: 400, statusMessage: '无效的 MID。' })
  }
  return mid
}
