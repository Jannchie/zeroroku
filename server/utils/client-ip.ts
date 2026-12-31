import type { H3Event } from 'h3'

import { getRequestHeader, getRequestIP } from 'h3'

/**
 * Address of the visitor behind Cloudflare.
 *
 * Cloudflare overwrites `CF-Connecting-IP`, while a client can put anything in
 * front of `X-Forwarded-For`, so that header must not be used. The fallback
 * covers local development, where there is no proxy.
 */
export function resolveClientIp(event: H3Event): string | undefined {
  return getRequestHeader(event, 'cf-connecting-ip')?.trim() || getRequestIP(event)
}
