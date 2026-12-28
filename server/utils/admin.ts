import type { H3Event } from 'h3'
import { createError } from 'h3'
import { isAdminUid } from '~~/lib/admin'
import { auth } from '~~/lib/auth'

/** 不是站长就中断请求。每个 /api/admin 接口开头都要调用 */
export async function requireAdmin(event: H3Event): Promise<void> {
  const session = await auth.api.getSession({ headers: event.headers })
  if (!isAdminUid(session?.user?.id)) {
    throw createError({ statusCode: 403, statusMessage: 'Forbidden' })
  }
}
