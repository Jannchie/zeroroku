import type { H3Event } from 'h3'
import * as process from 'node:process'
import { getRequestIP } from 'h3'
import { parsePositiveInt } from '~~/server/utils/parsers'
import { cleanupExpired, consumeRateLimit, enforceIpRateLimit, reserveCooldown, throwRateLimitError } from '~~/server/utils/rate-limit'

const SIGN_IN_WINDOW_MS = parsePositiveInt(process.env.AUTH_SIGN_IN_RATE_LIMIT_WINDOW_MS, 10_000)
const SIGN_IN_MAX = parsePositiveInt(process.env.AUTH_SIGN_IN_RATE_LIMIT_MAX, 3)
const IDENTIFIER_WINDOW_MS = parsePositiveInt(
  process.env.AUTH_SIGN_IN_IDENTIFIER_RATE_LIMIT_WINDOW_MS,
  SIGN_IN_WINDOW_MS,
)
const IDENTIFIER_MAX = parsePositiveInt(
  process.env.AUTH_SIGN_IN_IDENTIFIER_RATE_LIMIT_MAX,
  SIGN_IN_MAX,
)
const PASSWORD_RESET_WINDOW_MS = parsePositiveInt(
  process.env.AUTH_PASSWORD_RESET_RATE_LIMIT_WINDOW_MS,
  60_000,
)
const PASSWORD_RESET_MAX = parsePositiveInt(
  process.env.AUTH_PASSWORD_RESET_RATE_LIMIT_MAX,
  3,
)
const PASSWORD_RESET_EMAIL_COOLDOWN_MS = parsePositiveInt(
  process.env.AUTH_PASSWORD_RESET_EMAIL_COOLDOWN_MS,
  300_000,
)

function normalizeIdentifier(identifier: string | undefined): string | null {
  if (!identifier) {
    return null
  }
  const trimmed = identifier.trim().toLowerCase()
  return trimmed.length > 0 ? trimmed : null
}

export async function enforceSignInRateLimit(event: H3Event, identifier?: string): Promise<void> {
  const now = Date.now()
  cleanupExpired(now)

  const ip = getRequestIP(event) ?? 'unknown'
  const ipResult = await consumeRateLimit(
    `auth:sign-in:ip:${ip}`,
    SIGN_IN_MAX,
    SIGN_IN_WINDOW_MS,
    now,
  )

  const normalizedIdentifier = normalizeIdentifier(identifier)
  const identifierResult = normalizedIdentifier
    ? await consumeRateLimit(
        `auth:sign-in:id:${normalizedIdentifier}`,
        IDENTIFIER_MAX,
        IDENTIFIER_WINDOW_MS,
        now,
      )
    : null

  if (ipResult.allowed && (!identifierResult || identifierResult.allowed)) {
    return
  }

  const ipRetryAfter = ipResult.allowed ? 0 : Math.ceil((ipResult.resetAt - now) / 1000)
  const identifierRetryAfter = identifierResult && !identifierResult.allowed
    ? Math.ceil((identifierResult.resetAt - now) / 1000)
    : 0
  const retryAfter = Math.max(ipRetryAfter, identifierRetryAfter, 1)

  throwRateLimitError(event, retryAfter)
}

export async function enforcePasswordResetRateLimit(
  event: H3Event,
  email: string,
): Promise<{ emailCoolingDown: boolean }> {
  await enforceIpRateLimit(event, 'auth:password-reset', PASSWORD_RESET_MAX, PASSWORD_RESET_WINDOW_MS)

  const normalizedEmail = normalizeIdentifier(email)
  if (!normalizedEmail) {
    return { emailCoolingDown: false }
  }

  const cooldown = await reserveCooldown(
    `auth:password-reset:email:${normalizedEmail}`,
    PASSWORD_RESET_EMAIL_COOLDOWN_MS,
    Date.now(),
  )

  return {
    emailCoolingDown: cooldown.active,
  }
}
