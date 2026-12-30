import type { AuthorRef } from '~/utils/author'

export interface AuthorSearchItem extends AuthorRef {
  fans: number
}

const SEARCH_DEBOUNCE = 300

// 边输边搜 UP 主：输入停顿后才发请求，过期的响应丢掉。命令面板和各处的 UP 主选择框共用
export function useAuthorSearch(query: Readonly<Ref<string>>, limit: number) {
  const authors = ref<AuthorSearchItem[]>([])
  const isSearching = ref(false)
  const isFailed = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  let searchToken = 0

  async function search(keyword: string, token: number): Promise<void> {
    let items: AuthorSearchItem[] = []
    let failed = false
    try {
      const response = await $fetch<{ items: AuthorSearchItem[] }>('/api/bilibili/search', { query: { q: keyword, limit } })
      items = response.items
    }
    catch (error) {
      console.error('Failed to search authors.', error)
      failed = true
    }
    if (token === searchToken) {
      authors.value = items
      isFailed.value = failed
      isSearching.value = false
    }
  }

  watch(() => query.value.trim(), (keyword) => {
    clearTimeout(timer)
    searchToken += 1
    isFailed.value = false
    isSearching.value = keyword.length > 0
    if (!keyword) {
      authors.value = []
      return
    }
    timer = setTimeout(search, SEARCH_DEBOUNCE, keyword, searchToken)
  }, { immediate: true })

  onScopeDispose(() => clearTimeout(timer))

  return { authors, isSearching, isFailed }
}
