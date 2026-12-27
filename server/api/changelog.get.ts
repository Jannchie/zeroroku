import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { parse } from 'yaml'

interface ChangelogItem {
  date: string
  version: string
  summary?: string
  entries: { type: string, text: string }[]
}

interface RawChangelog {
  changelog?: {
    date?: string
    version?: string
    summary?: string
    entries?: { type?: string, text?: string }[]
  }[]
}

// 在服务端解析：YAML 解析器有 97 KB，不值得让浏览器下载
export default defineEventHandler(async (): Promise<ChangelogItem[]> => {
  const source = await readFile(path.join(process.cwd(), 'public', 'changelog.yaml'), 'utf8')
  const { changelog } = (parse(source) ?? {}) as RawChangelog
  if (!Array.isArray(changelog)) {
    return []
  }
  return changelog
    .map(item => ({
      date: item.date ?? '',
      version: item.version ?? '',
      summary: item.summary,
      entries: (Array.isArray(item.entries) ? item.entries : [])
        .map(entry => ({ type: entry.type ?? 'info', text: entry.text ?? '' }))
        .filter(entry => entry.text.length > 0),
    }))
    .filter(item => item.date || item.version || item.summary || item.entries.length > 0)
})
