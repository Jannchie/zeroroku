import type { H3Event } from 'h3'
import type { RedisClient } from '~~/server/utils/redis'
import { createError, getRequestIP } from 'h3'
import { getRedisClient } from '~~/server/utils/redis'

interface RateLimitBucket {
  count: number
  resetAt: number
}

interface RateLimitResult extends RateLimitBucket {
  allowed: boolean
  remaining: number
}

interface CooldownResult {
  active: boolean
  resetAt: number
}

const CLEANUP_INTERVAL_MS = 60_000

const buckets = new Map<string, RateLimitBucket>()
const cooldowns = new Map<string, number>()
let nextCleanupAt = Date.now() + CLEANUP_INTERVAL_MS

export function cleanupExpired(now: number): void {
  if (now < nextCleanupAt) {
    return
  }
  nextCleanupAt = now + CLEANUP_INTERVAL_MS
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) {
      buckets.delete(key)
    }
  }
  for (const [key, resetAt] of cooldowns) {
    if (resetAt <= now) {
      cooldowns.delete(key)
    }
  }
}

function consumeMemoryRateLimit(key: string, max: number, windowMs: number, now: number): RateLimitResult {
  const existing = buckets.get(key)
  if (!existing || existing.resetAt <= now) {
    const nextBucket = { count: 1, resetAt: now + windowMs }
    buckets.set(key, nextBucket)
    return {
      ...nextBucket,
      allowed: true,
      remaining: Math.max(max - 1, 0),
    }
  }

  existing.count += 1
  buckets.set(key, existing)
  const remaining = Math.max(max - existing.count, 0)
  return {
    ...existing,
    allowed: existing.count <= max,
    remaining,
  }
}

async function consumeRedisRateLimit(
  client: RedisClient,
  key: string,
  max: number,
  windowMs: number,
  now: number,
): Promise<RateLimitResult> {
  const count = await client.incr(key)
  if (count === 1) {
    await client.pExpire(key, windowMs)
  }

  let ttl = await client.pTTL(key)
  if (ttl < 0) {
    await client.pExpire(key, windowMs)
    ttl = windowMs
  }

  return {
    count,
    resetAt: now + ttl,
    allowed: count <= max,
    remaining: Math.max(max - count, 0),
  }
}

export async function consumeRateLimit(
  key: string,
  max: number,
  windowMs: number,
  now: number,
): Promise<RateLimitResult> {
  const client = await getRedisClient()
  if (client) {
    try {
      return await consumeRedisRateLimit(client, key, max, windowMs, now)
    }
    catch {
      return consumeMemoryRateLimit(key, max, windowMs, now)
    }
  }
  return consumeMemoryRateLimit(key, max, windowMs, now)
}

function reserveMemoryCooldown(key: string, cooldownMs: number, now: number): CooldownResult {
  const existingResetAt = cooldowns.get(key)
  if (existingResetAt && existingResetAt > now) {
    return {
      active: true,
      resetAt: existingResetAt,
    }
  }

  const resetAt = now + cooldownMs
  cooldowns.set(key, resetAt)
  return {
    active: false,
    resetAt,
  }
}

async function reserveRedisCooldown(
  client: RedisClient,
  key: string,
  cooldownMs: number,
  now: number,
): Promise<CooldownResult> {
  const result = await client.set(key, String(now), {
    NX: true,
    PX: cooldownMs,
  })

  if (result === 'OK') {
    return {
      active: false,
      resetAt: now + cooldownMs,
    }
  }

  let ttl = await client.pTTL(key)
  if (ttl < 0) {
    await client.pExpire(key, cooldownMs)
    ttl = cooldownMs
  }

  return {
    active: true,
    resetAt: now + ttl,
  }
}

export async function reserveCooldown(
  key: string,
  cooldownMs: number,
  now: number,
): Promise<CooldownResult> {
  const client = await getRedisClient()
  if (client) {
    try {
      return await reserveRedisCooldown(client, key, cooldownMs, now)
    }
    catch {
      return reserveMemoryCooldown(key, cooldownMs, now)
    }
  }
  return reserveMemoryCooldown(key, cooldownMs, now)
}

export function throwRateLimitError(event: H3Event, retryAfter: number): never {
  event.node.res.setHeader('Retry-After', String(retryAfter))
  event.node.res.setHeader('X-Retry-After', String(retryAfter))
  throw createError({
    statusCode: 429,
    statusMessage: 'Too many requests. Please try again later.',
  })
}

/** 按 IP 限制一类请求的频率，超出时回 429 */
export async function enforceIpRateLimit(event: H3Event, scope: string, max: number, windowMs: number): Promise<void> {
  const now = Date.now()
  cleanupExpired(now)
  const ip = getRequestIP(event) ?? 'unknown'
  const result = await consumeRateLimit(`${scope}:ip:${ip}`, max, windowMs, now)
  if (!result.allowed) {
    throwRateLimitError(event, Math.max(Math.ceil((result.resetAt - now) / 1000), 1))
  }
}
