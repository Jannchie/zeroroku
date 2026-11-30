import { onMounted } from 'vue'

// 最近访问的 UP 主（只读）：UP 主页写入 localStorage 的 bilibili_recent_authors 后调用 refreshRecentAuthors()，
// 侧栏和命令面板从这里读出来做快捷入口
export interface RecentAuthor {
  mid: string
  name: string | null
  face: string | null
}

const STORAGE_KEY = 'bilibili_recent_authors'

function readRecentAuthors(): RecentAuthor[] {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY)
    if (!raw) {
      return []
    }
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) {
      return []
    }
    const items: RecentAuthor[] = []
    for (const entry of parsed) {
      if (!entry || typeof entry !== 'object') {
        continue
      }
      const record = entry as Record<string, unknown>
      if (typeof record.mid !== 'string' || record.mid.trim().length === 0) {
        continue
      }
      items.push({
        mid: record.mid,
        name: typeof record.name === 'string' ? record.name : null,
        face: typeof record.face === 'string' ? record.face : null,
      })
    }
    return items
  }
  catch {
    return []
  }
}

export function useRecentAuthors() {
  const recentAuthors = useState<RecentAuthor[]>('zr-recent-authors', () => [])

  function refreshRecentAuthors(): void {
    if (import.meta.client) {
      recentAuthors.value = readRecentAuthors()
    }
  }

  onMounted(refreshRecentAuthors)

  return { recentAuthors, refreshRecentAuthors }
}
