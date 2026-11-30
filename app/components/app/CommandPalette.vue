<script setup lang="ts">
import type { NavItem } from '~/utils/navigation'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { extraPages, navFooterItems, navGroups } from '~/utils/navigation'

// 命令面板（Ctrl / ⌘ + K）：一个输入框同时搜 UP 主、跳页面、执行操作。
// ↑ ↓ 选择，Enter 确认，Esc 关闭。UP 主搜索走 /api/bilibili/search，输入停顿 300ms 后才发请求
interface AuthorSearchItem {
  mid: string
  name: string | null
  face: string | null
  fans: number
}

interface AuthorSearchResponse {
  items: AuthorSearchItem[]
}

interface PaletteItem {
  id: string
  label: string
  hint?: string
  icon?: string
  avatar?: { src: string | null, name: string }
  run: () => void | Promise<void>
}

interface PaletteSection {
  label: string
  items: PaletteItem[]
}

const SEARCH_DEBOUNCE = 300
const AUTHOR_LIMIT = 8

const { paletteOpen, togglePanel } = useAppShell()
const { activeScheme, toggleScheme } = useColorScheme()
const { recentAuthors, refreshRecentAuthors } = useRecentAuthors()

const query = ref('')
const activeIndex = ref(0)
const inputRef = ref<HTMLInputElement | null>(null)
const listRef = ref<HTMLElement | null>(null)
const authorResults = ref<AuthorSearchItem[]>([])
const authorPending = ref(false)
const authorError = ref(false)
const fansFormatter = new Intl.NumberFormat('zh-CN')

let searchTimer: ReturnType<typeof setTimeout> | null = null
let searchToken = 0
let restoreFocusTo: HTMLElement | null = null

const keyword = computed(() => query.value.trim())

function close(): void {
  paletteOpen.value = false
}

async function go(to: string | { path: string, query: Record<string, string> }): Promise<void> {
  close()
  await navigateTo(to)
}

function authorName(item: { name: string | null, mid: string }): string {
  return item.name && item.name.trim().length > 0 ? item.name : `UP ${item.mid}`
}

function authorLink(mid: string): string {
  return `/bilibili/author/${encodeURIComponent(mid.trim())}`
}

function matchesKeyword(item: NavItem, needle: string): boolean {
  const haystack = `${item.label} ${item.keywords ?? ''} ${item.to}`.toLowerCase()
  return haystack.includes(needle)
}

const pageItems = computed<PaletteItem[]>(() => {
  const all = [...navGroups.flatMap(group => group.items), ...navFooterItems, ...extraPages]
  const needle = keyword.value.toLowerCase()
  // 没输入时只列主导航，免得一打开就是一长串
  const pool = needle ? all.filter(item => matchesKeyword(item, needle)) : navGroups.flatMap(group => group.items)
  return pool.map(item => ({
    id: `page-${item.to}`,
    label: item.label,
    hint: item.to,
    icon: item.icon,
    run: () => go(item.to),
  }))
})

const actionItems = computed<PaletteItem[]>(() => {
  const actions: (PaletteItem & { keywords: string })[] = [
    {
      id: 'action-theme',
      label: activeScheme.value === 'dark' ? '切换到日间模式' : '切换到夜间模式',
      icon: activeScheme.value === 'dark' ? 'i-heroicons-sun' : 'i-heroicons-moon',
      keywords: '主题 外观 夜间 日间 深色 浅色 theme dark light',
      run: () => {
        toggleScheme()
        close()
      },
    },
    {
      id: 'action-comments',
      label: '打开本页评论',
      icon: 'i-heroicons-chat-bubble-left-right',
      keywords: '评论 留言 comment',
      run: () => {
        close()
        togglePanel('comments')
      },
    },
  ]
  const needle = keyword.value.toLowerCase()
  return needle ? actions.filter(item => `${item.label} ${item.keywords}`.toLowerCase().includes(needle)) : actions
})

const sections = computed<PaletteSection[]>(() => {
  const result: PaletteSection[] = []
  if (keyword.value) {
    const authorItems: PaletteItem[] = authorResults.value.slice(0, AUTHOR_LIMIT).map(item => ({
      id: `author-${item.mid}`,
      label: authorName(item),
      hint: `${fansFormatter.format(item.fans)} 粉丝`,
      avatar: { src: item.face, name: authorName(item) },
      run: () => go(authorLink(item.mid)),
    }))
    // 纯数字：可以直接按 MID 打开，不必等搜索结果
    if (/^\d+$/.test(keyword.value) && !authorResults.value.some(item => item.mid === keyword.value)) {
      authorItems.push({
        id: `mid-${keyword.value}`,
        label: `打开 MID ${keyword.value} 的 UP 主页`,
        icon: 'i-heroicons-arrow-right',
        run: () => go(authorLink(keyword.value)),
      })
    }
    authorItems.push({
      id: 'author-all',
      label: `在「UP 主」页查看「${keyword.value}」的全部结果`,
      icon: 'i-heroicons-magnifying-glass',
      run: () => go({ path: '/bilibili', query: { q: keyword.value } }),
    })
    result.push({ label: 'UP 主', items: authorItems })
  }
  else if (recentAuthors.value.length > 0) {
    result.push({
      label: '最近访问',
      items: recentAuthors.value.slice(0, 5).map(item => ({
        id: `recent-${item.mid}`,
        label: authorName(item),
        hint: `MID ${item.mid}`,
        avatar: { src: item.face, name: authorName(item) },
        run: () => go(authorLink(item.mid)),
      })),
    })
  }
  if (pageItems.value.length > 0) {
    result.push({ label: '页面', items: pageItems.value })
  }
  if (actionItems.value.length > 0) {
    result.push({ label: '操作', items: actionItems.value })
  }
  return result
})

const flatItems = computed(() => sections.value.flatMap(section => section.items))
const activeItem = computed(() => flatItems.value[activeIndex.value] ?? null)

function optionId(item: PaletteItem): string {
  return `zr-palette-${item.id}`
}

async function scrollActiveIntoView(): Promise<void> {
  await nextTick()
  listRef.value?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
}

function move(step: number): void {
  const count = flatItems.value.length
  if (count === 0) {
    return
  }
  activeIndex.value = (activeIndex.value + step + count) % count
  void scrollActiveIntoView()
}

function onKeydown(event: KeyboardEvent): void {
  // 输入法组字时的回车 / 方向键不归我们管
  if (event.isComposing) {
    return
  }
  switch (event.key) {
    case 'ArrowDown': {
      event.preventDefault()
      move(1)
      break
    }
    case 'ArrowUp': {
      event.preventDefault()
      move(-1)
      break
    }
    case 'Enter': {
      event.preventDefault()
      void activeItem.value?.run()
      break
    }
    case 'Escape': {
      event.preventDefault()
      close()
      break
    }
    case 'Tab': {
      // 焦点留在输入框里；Tab 等同于上下移动
      event.preventDefault()
      move(event.shiftKey ? -1 : 1)
      break
    }
  }
}

function clearSearchTimer(): void {
  if (searchTimer) {
    clearTimeout(searchTimer)
    searchTimer = null
  }
}

async function runSearch(value: string, token: number): Promise<void> {
  try {
    const response = await $fetch<AuthorSearchResponse>('/api/bilibili/search', { query: { q: value } })
    if (token !== searchToken) {
      return
    }
    authorResults.value = response.items
    authorError.value = false
  }
  catch {
    if (token !== searchToken) {
      return
    }
    authorResults.value = []
    authorError.value = true
  }
  finally {
    if (token === searchToken) {
      authorPending.value = false
    }
  }
}

watch(keyword, (value) => {
  activeIndex.value = 0
  clearSearchTimer()
  searchToken += 1
  authorError.value = false
  if (!value) {
    authorResults.value = []
    authorPending.value = false
    return
  }
  authorPending.value = true
  const token = searchToken
  searchTimer = setTimeout(() => {
    void runSearch(value, token)
  }, SEARCH_DEBOUNCE)
})

// 结果变少时，别让选中项掉到列表外面
watch(flatItems, (items) => {
  if (activeIndex.value >= items.length) {
    activeIndex.value = Math.max(0, items.length - 1)
  }
})

watch(paletteOpen, async (open) => {
  if (!import.meta.client) {
    return
  }
  if (open) {
    restoreFocusTo = document.activeElement instanceof HTMLElement ? document.activeElement : null
    query.value = ''
    activeIndex.value = 0
    refreshRecentAuthors()
    await nextTick()
    inputRef.value?.focus()
    return
  }
  clearSearchTimer()
  searchToken += 1
  authorPending.value = false
  restoreFocusTo?.focus({ preventScroll: true })
  restoreFocusTo = null
})

onBeforeUnmount(clearSearchTimer)
</script>

<template>
  <Transition name="zr-palette">
    <div
      v-if="paletteOpen"
      class="zr-palette"
      role="dialog"
      aria-modal="true"
      aria-label="搜索与命令"
      @keydown="onKeydown"
    >
      <button type="button" class="zr-palette-scrim" tabindex="-1" aria-label="关闭搜索" @click="close" />
      <div class="zr-palette-panel">
        <label class="zr-palette-input">
          <span class="zr-icon i-heroicons-magnifying-glass text-[var(--auxline-fg-muted)]" aria-hidden="true" />
          <input
            ref="inputRef"
            v-model="query"
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="zr-palette-list"
            aria-autocomplete="list"
            :aria-activedescendant="activeItem ? optionId(activeItem) : undefined"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            enterkeyhint="go"
            placeholder="搜索 UP 主、MID 或页面"
            aria-label="搜索 UP 主、页面或操作"
          >
          <span v-if="authorPending" class="zr-btn-spinner text-[var(--auxline-fg-muted)]" aria-hidden="true" />
          <span class="zr-kbd max-sm:!hidden" aria-hidden="true">Esc</span>
          <button type="button" class="zr-icon-btn sm:!hidden" aria-label="关闭搜索" @click="close">
            <span class="zr-icon i-heroicons-x-mark" aria-hidden="true" />
          </button>
        </label>

        <div id="zr-palette-list" ref="listRef" class="zr-palette-list" role="listbox" aria-label="搜索结果">
          <template v-for="section in sections" :key="section.label">
            <p class="zr-palette-section" role="presentation">
              {{ section.label }}
              <span v-if="section.label === 'UP 主' && authorPending" class="font-normal">· 搜索中</span>
              <span v-else-if="section.label === 'UP 主' && authorError" class="font-normal text-[var(--zr-danger)]">· 搜索失败，请稍后再试</span>
              <span v-else-if="section.label === 'UP 主' && authorResults.length === 0" class="font-normal">· 没有匹配的 UP 主</span>
            </p>
            <button
              v-for="item in section.items"
              :id="optionId(item)"
              :key="item.id"
              type="button"
              role="option"
              tabindex="-1"
              class="zr-palette-item"
              :aria-selected="activeItem?.id === item.id"
              @click="item.run()"
              @pointermove="activeIndex = flatItems.indexOf(item)"
            >
              <AuxlineAvatar v-if="item.avatar" :src="item.avatar.src" :name="item.avatar.name" :size="24" />
              <span v-else class="zr-icon" :class="item.icon" aria-hidden="true" />
              <span class="min-w-0 flex-1 truncate">{{ item.label }}</span>
              <span v-if="item.hint" class="zr-palette-hint">{{ item.hint }}</span>
              <span class="zr-icon zr-palette-enter i-heroicons-arrow-uturn-left" aria-hidden="true" />
            </button>
          </template>
          <p v-if="flatItems.length === 0" class="zr-empty">
            没有匹配的结果
          </p>
        </div>

        <footer class="zr-palette-foot" aria-hidden="true">
          <span><span class="zr-kbd">↑</span><span class="zr-kbd">↓</span> 选择</span>
          <span><span class="zr-kbd">Enter</span> 打开</span>
          <span><span class="zr-kbd">Esc</span> 关闭</span>
        </footer>
      </div>
    </div>
  </Transition>
</template>

<style>
.zr-palette { position: fixed; inset: 0; z-index: 60; display: flex; align-items: flex-start; justify-content: center; padding: 12vh 12px 12px; }
button.zr-palette-scrim { position: absolute; inset: 0; background: var(--zr-scrim); cursor: default; }
.zr-palette-panel {
  position: relative; display: flex; flex-direction: column; width: 100%; max-width: 600px; max-height: min(560px, 76dvh); overflow: hidden;
  border: 1px solid var(--auxline-line-strong); border-radius: var(--zr-radius-xl); background: var(--auxline-bg); box-shadow: var(--zr-shadow-modal);
}
.zr-palette-input { display: flex; flex: none; align-items: center; gap: 10px; height: 52px; padding: 0 12px 0 16px; border-bottom: 1px solid var(--auxline-line); cursor: text; }
.zr-palette-input input { flex: 1; min-width: 0; height: 100%; border: 0; outline: 0; background: none; font-size: 15px; }

.zr-palette-list { min-height: 0; flex: 1; overflow-y: auto; padding: 6px; scroll-padding: 32px 0 6px; }
.zr-palette-section { position: sticky; top: -6px; z-index: 1; padding: 8px 10px 4px; background: var(--auxline-bg); font-size: 12px; font-weight: 500; color: var(--auxline-fg-muted); }
.zr-palette-item {
  display: flex; align-items: center; gap: 10px; width: 100%; min-height: 40px; padding: 0 10px; border-radius: var(--zr-radius);
  font-size: 14px; text-align: left; color: var(--auxline-fg-2); cursor: pointer;
}
.zr-palette-item > .zr-icon { color: var(--auxline-fg-muted); }
.zr-palette-item[aria-selected='true'] { background: var(--zr-accent-soft); color: var(--auxline-fg); }
.zr-palette-item[aria-selected='true'] > .zr-icon:first-child { color: var(--zr-accent); }
.zr-palette-hint { flex: none; max-width: 45%; overflow: hidden; text-overflow: ellipsis; font-size: 12px; color: var(--auxline-fg-muted); white-space: nowrap; }
.zr-palette-enter { visibility: hidden; }
.zr-palette-item[aria-selected='true'] .zr-palette-enter { visibility: visible; color: var(--zr-accent); }

.zr-palette-foot { display: flex; flex: none; align-items: center; gap: 16px; height: 36px; padding: 0 14px; border-top: 1px solid var(--auxline-line); background: var(--auxline-bg-emphasis); font-size: 12px; color: var(--auxline-fg-muted); }
.zr-palette-foot > span { display: inline-flex; align-items: center; gap: 4px; }

.zr-palette-enter-active, .zr-palette-leave-active { transition: opacity var(--zr-dur) ease; }
.zr-palette-enter-active .zr-palette-panel, .zr-palette-leave-active .zr-palette-panel { transition: transform var(--zr-dur) var(--zr-ease); }
.zr-palette-enter-from, .zr-palette-leave-to { opacity: 0; }
.zr-palette-enter-from .zr-palette-panel, .zr-palette-leave-to .zr-palette-panel { transform: translateY(-8px) scale(.98); }

@media (max-width: 639px) {
  .zr-palette { padding: 8px; }
  .zr-palette-panel { max-height: min(560px, 70dvh); }
  .zr-palette-foot { display: none; }
}
@media (prefers-reduced-motion: reduce) {
  .zr-palette-enter-active .zr-palette-panel, .zr-palette-leave-active .zr-palette-panel { transition: none; }
}
</style>
