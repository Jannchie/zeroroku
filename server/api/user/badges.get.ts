import { createError } from 'h3'
import { auth } from '~~/lib/auth'
import type { BadgeKey } from '~~/lib/badges'
import { loadBadges } from '~~/server/utils/badges'
import { parseUserId } from '~~/server/utils/parsers'

export default defineEventHandler(async (event): Promise<{ badges: BadgeKey[] }> => {
  const session = await auth.api.getSession({ headers: event.headers })
  const userId = parseUserId(session?.user?.id)
  if (userId === null) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized.' })
  }
  return { badges: (await loadBadges([userId])).get(userId) ?? [] }
})
