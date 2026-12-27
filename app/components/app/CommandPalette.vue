<script setup lang="ts">
import type { CommandItem } from '@roku-ui/vue'
import type { NavItem } from '~/utils/navigation'
import { matchScore, RCommand, useScheme } from '@roku-ui/vue'
import { computed, ref, watch } from 'vue'
import { extraPages, navFooterItems, navGroups } from '~/utils/navigation'

// 命令面板（Ctrl / ⌘ + K）：一个输入框同时搜 UP 主、跳页面、执行操作。
// UP 主走 /api/bilibili/search，输入停顿后才发请求；页面和操作在本地筛
interface PaletteItem extends CommandItem {
  face?: string | null
  isAuthor?: boolean
  run?: () => void
}

const AUTHOR_LIMIT = 8
const RECENT_LIMIT = 5

const { paletteOpen, showComments } = useAppShell()
const { scheme, mode } = useScheme()
const { recentAuthors } = useRecentAuthors()

const query = ref('')
const keyword = computed(() => query.value.trim())
// 搜索失败时面板里还有页面和「全部结果」可用，那一页会显示失败和重试
const { authors, isSearching } = useAuthorSearch(query, AUTHOR_LIMIT)

function authorItem(author: AuthorRef, group: string, hint: string): PaletteItem {
  return { value: `author-${author.mid}`, label: authorName(author), hint, group, href: authorLink(author.mid), face: author.face, isAuthor: true }
}

function pageItem(item: NavItem): PaletteItem {
  return { value: item.to, label: item.label, icon: item.icon, group: '页面', href: item.to, keywords: item.keywords?.split(' ') }
}

const primaryPages = navGroups.flatMap(group => group.items).map(pageItem)
const allPages = [...primaryPages, ...[...navFooterItems, ...extraPages].map(pageItem)]

const actions = computed<PaletteItem[]>(() => {
  const isDark = scheme.value === 'dark'
  return [
    {
      value: 'action-scheme',
      label: isDark ? '切换到日间模式' : '切换到夜间模式',
      icon: isDark ? 'i-jannchie-sun' : 'i-jannchie-moon',
      group: '操作',
      keywords: ['主题', '外观', '深色', '浅色', 'theme', 'dark', 'light'],
      run: () => {
        mode.value = isDark ? 'light' : 'dark'
      },
    },
    { value: 'action-comments', label: '打开本页评论', icon: 'i-jannchie-chats', group: '操作', keywords: ['评论', '留言', 'comment'], run: showComments },
  ]
})

function matches(item: PaletteItem): boolean {
  return matchScore(keyword.value, { name: item.label, keywords: item.keywords }) > 0
}

const items = computed<PaletteItem[]>(() => {
  if (!keyword.value) {
    // 没输入时只列主导航，免得一打开就是一长串
    return [
      ...recentAuthors.value.slice(0, RECENT_LIMIT).map(item => authorItem(item, '最近访问', `MID ${item.mid}`)),
      ...primaryPages,
      ...actions.value,
    ]
  }
  const found = authors.value.map(item => authorItem(item, 'UP 主', `${formatCount(item.fans)} 粉丝`))
  // 纯数字可以直接按 MID 打开，不必等搜索结果
  if (/^\d+$/.test(keyword.value) && !authors.value.some(item => item.mid === keyword.value)) {
    found.push({ value: 'mid', label: `打开 MID ${keyword.value}`, icon: 'i-jannchie-arrow-right', group: 'UP 主', href: authorLink(keyword.value) })
  }
  found.push({ value: 'all', label: `搜索「${keyword.value}」的全部结果`, icon: 'i-jannchie-search', group: 'UP 主', href: `/bilibili?q=${encodeURIComponent(keyword.value)}` })
  return [...found, ...allPages.filter(matches), ...actions.value.filter(matches)]
})

watch(paletteOpen, (open) => {
  if (open) {
    query.value = ''
  }
})

function select(item: PaletteItem): void {
  if (item.run) {
    item.run()
    return
  }
  if (item.href) {
    void navigateTo(item.href)
  }
}
</script>

<template>
  <RCommand
    v-model:open="paletteOpen"
    v-model:query="query"
    :items="items"
    :filter="false"
    :loading="isSearching"
    label="搜索与命令"
    placeholder="UP 主、MID 或页面"
    empty-label="没有匹配的结果"
    close-label="关闭"
    @select="select"
  >
    <template #item="{ item }">
      <AppAvatar v-if="item.isAuthor" :src="item.face" :name="item.label" size="sm" />
      <span v-else class="command__icon" :class="item.icon" aria-hidden="true" />
      <span class="command__main">
        <span class="command__name">{{ item.label }}</span>
      </span>
      <span v-if="item.hint" class="command__hint num">{{ item.hint }}</span>
    </template>
  </RCommand>
</template>
