import { onMounted } from 'vue'

// 最近访问的 UP 主，存在 localStorage：UP 主页写入，侧栏、命令面板和 UP 主搜索页读出来做快捷入口
const STORAGE_KEY = 'bilibili_recent_authors'
const RECENT_LIMIT = 16

function readRecentAuthors(): AuthorRef[] {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY)
    if (!raw) {
      return []
    }
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) {
      return []
    }
    const items: AuthorRef[] = []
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
  const recentAuthors = useState<AuthorRef[]>('zr-recent-authors', () => [])

  onMounted(() => {
    recentAuthors.value = readRecentAuthors()
  })

  /** 把刚看过的 UP 主放到最前 */
  function rememberAuthor(author: AuthorRef): void {
    recentAuthors.value = [author, ...readRecentAuthors().filter(item => item.mid !== author.mid)].slice(0, RECENT_LIMIT)
    try {
      globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(recentAuthors.value))
    }
    catch {
      // 隐私模式下写不进去，只在本次会话生效
    }
  }

  return { recentAuthors, rememberAuthor }
}
