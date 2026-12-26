// UP 主的显示名与地址，各页面共用
export interface AuthorRef {
  mid: string
  name: string | null
  face: string | null
}

export function authorName(author: Pick<AuthorRef, 'mid' | 'name'>): string {
  return author.name?.trim() || `UP ${author.mid}`
}

export function authorLink(mid: string): string {
  return `/bilibili/author/${encodeURIComponent(mid.trim())}`
}
