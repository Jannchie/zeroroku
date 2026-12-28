import type { FansSample } from '~~/lib/fans-candles'

export interface AuthorHistoryItem {
  id: string
  fans: number | null
  createdAt: string
  rate1: number | null
  rate7: number | null
}

interface AuthorHistoryPage {
  items: AuthorHistoryItem[]
  nextBefore: string | null
}

type AuthorTrendPoint = FansSample & { createdAt: string }

/**
 * UP 主的粉丝历史，新的在前。打开时只取最近一年。
 * 明细用 loadOlder 往前翻一年；画全程的图用 loadTrend，每周一两个点，不必翻完所有明细。
 */
export function useAuthorHistory(apiBase: Ref<string>) {
  const url = computed(() => `${apiBase.value}/history`)
  const { data, status, error, refresh } = useLazyFetch<AuthorHistoryPage>(url, { server: false })

  const older = shallowRef<AuthorHistoryItem[]>([])
  const cursor = ref<string | null>(null)
  const trend = shallowRef<AuthorTrendPoint[] | null>(null)
  const isLoadingTrend = ref(false)
  let olderRequest: Promise<void> | null = null

  const recent = computed(() => data.value?.items ?? [])
  const items = computed(() => [...recent.value, ...older.value])
  // 最近一年仍用每天的点，更早的接上每周的点
  const chartItems = computed<AuthorTrendPoint[]>(() => {
    const oldest = recent.value.at(-1)?.createdAt
    return [...recent.value, ...(trend.value ?? []).filter(item => !oldest || item.createdAt < oldest)]
  })
  const hasOlder = computed(() => cursor.value !== null)
  const hasOlderTrend = computed(() => trend.value === null && Boolean(data.value?.nextBefore))

  // 换了 UP 主，或第一页重新取过，后来补的部分作废
  let version = 0
  watch([url, data], () => {
    version += 1
    older.value = []
    cursor.value = data.value?.nextBefore ?? null
    trend.value = null
    isLoadingTrend.value = false
    olderRequest = null
  }, { flush: 'sync', immediate: true })

  async function fetchOlder(before: string): Promise<void> {
    const current = version
    const page = await $fetch<AuthorHistoryPage>(url.value, { query: { before } })
    if (current === version) {
      older.value = [...older.value, ...page.items]
      cursor.value = page.nextBefore
    }
  }

  /** 明细往前翻一年。已经在取时等同一个请求 */
  async function loadOlder(): Promise<void> {
    if (cursor.value === null) {
      return
    }
    const request = olderRequest ?? fetchOlder(cursor.value)
    olderRequest = request
    try {
      await request
    }
    finally {
      if (olderRequest === request) {
        olderRequest = null
      }
    }
  }

  /** 翻完所有明细并返回；途中换了 UP 主则返回 null。失败会抛出，已取到的保留，再调用时接着取 */
  async function loadAll(): Promise<AuthorHistoryItem[] | null> {
    const current = version
    while (hasOlder.value) {
      await loadOlder()
      if (current !== version) {
        return null
      }
    }
    return items.value
  }

  async function loadTrend(): Promise<void> {
    if (isLoadingTrend.value || !hasOlderTrend.value) {
      return
    }
    const current = version
    isLoadingTrend.value = true
    try {
      const { items: points } = await $fetch<{ items: AuthorTrendPoint[] }>(`${apiBase.value}/trend`)
      if (current === version) {
        trend.value = points
      }
    }
    finally {
      if (current === version) {
        isLoadingTrend.value = false
      }
    }
  }

  return { items, chartItems, status, error, refresh, hasOlder, loadOlder, loadAll, hasOlderTrend, isLoadingTrend, loadTrend }
}
