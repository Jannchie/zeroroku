import type { BadgeKey } from '~~/lib/badges'
import { loadBadges } from '~~/server/utils/badges'
import { requireUserId } from '~~/server/utils/request'

export default defineEventHandler(async (event): Promise<{ badges: BadgeKey[] }> => {
  const userId = await requireUserId(event)
  return { badges: (await loadBadges([userId])).get(userId) ?? [] }
})
