interface CacheEntry<T> {
  data: T
  expiresAt: number
}

/**
 * 给慢查询用的内存缓存：没过期直接回；过期了先回旧值、后台重查一次；只有第一次需要等。
 * 同一个 key 同时只会有一个查询在跑，后台重查失败时继续用旧值。
 * key 来自请求参数时要给 maxEntries，超出后丢掉最早写入的，免得被爬虫撑满内存。
 */
export function createSwrCache<T>(ttlMs: number, load: (key: string) => Promise<T>, maxEntries = Infinity): (key: string) => Promise<T> {
  const entries = new Map<string, CacheEntry<T>>()
  const inFlight = new Map<string, Promise<T>>()

  async function run(key: string): Promise<T> {
    try {
      const data = await load(key)
      entries.delete(key)
      entries.set(key, { data, expiresAt: Date.now() + ttlMs })
      if (entries.size > maxEntries) {
        entries.delete(entries.keys().next().value!)
      }
      return data
    }
    finally {
      inFlight.delete(key)
    }
  }

  function refresh(key: string): Promise<T> {
    let pending = inFlight.get(key)
    if (!pending) {
      pending = run(key)
      inFlight.set(key, pending)
    }
    return pending
  }

  return async (key) => {
    const entry = entries.get(key)
    if (!entry) {
      return refresh(key)
    }
    if (Date.now() >= entry.expiresAt) {
      refresh(key).catch(error => console.error('Failed to refresh cached query.', error))
    }
    return entry.data
  }
}
