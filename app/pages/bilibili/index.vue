<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { authClient } from '~~/lib/client'

interface AuthorSearchItem {
  mid: string
  name: string | null
  face: string | null
  fans: number
}

interface AuthorSearchResponse {
  items: AuthorSearchItem[]
}

interface VisitTopItem {
  mid: string
  name: string | null
  face: string | null
  visits: number
}

interface VisitTopResponse {
  items: VisitTopItem[]
}

interface RecentAuthorItem {
  mid: string
  name: string | null
  face: string | null
}

const pageTitle = 'Bilibili'
const pageDescription = 'ZeroRoku 06数据观测站的 Bilibili 分区，提供 UP 主粉丝总榜、1/7 日涨粉与掉粉榜、UP 主搜索与观测入口、最近访问与热门账号速览。'

useSeoMeta({
  title: pageTitle,
  description: pageDescription,
  ogTitle: pageTitle,
  ogDescription: pageDescription,
})

const searchQuery = ref('')
const searchResults = ref<AuthorSearchItem[]>([])
const searchError = ref<string | null>(null)
const searchPending = ref(false)
const hasSearched = ref(false)
const session = authClient.useSession()
const user = computed(() => session.value?.data?.user ?? null)
const observeMid = ref('')
const toast = useToast()
const { observe, pending: observePending, cost: observeCost } = useObserveAuthor()
const recentAuthors = ref<RecentAuthorItem[]>([])
const recentStorageKey = 'bilibili_recent_authors'
const recentLimit = 16

const { data: visitTopData, pending: visitTopPending, error: visitTopError, refresh: refreshVisitTop } = useFetch<VisitTopResponse>(
  '/api/bilibili/visit-top',
  {
    watch: false,
  },
)

const visitTopItems = computed(() => visitTopData.value?.items ?? [])
const limitedRecentAuthors = computed(() => recentAuthors.value.slice(0, recentLimit))
const observeTarget = computed(() => observeMid.value.trim())
const canObserve = computed(() => observeTarget.value.length > 0 && !observePending.value)

const formatter = new Intl.NumberFormat('zh-CN')
const skeletonRows = Array.from({ length: 6 }, (_, index) => index)
// 「焦点 UP 主」骨架里每块名字牌的宽度：用上次真实名单量到的（记在 localStorage）。
// 名字长短不一，换行数全看宽度；照着上次的来，骨架和名单在任何屏宽下行数都一样，数据回来时面板高度不变。
// 没记过就用一组长短不一的默认值。骨架只在浏览器端换页时出现（整页加载时数据随页面一起到），读 localStorage 不影响水合
const visitTopChipKey = 'zr-visit-top-chips'
const defaultChipWidths = [88, 112, 96, 128, 104, 128, 96, 120, 112, 120, 96, 128, 96, 128, 112, 120]

function readChipWidths(): number[] {
  try {
    const parsed: unknown = JSON.parse(globalThis.localStorage?.getItem(visitTopChipKey) ?? 'null')
    if (Array.isArray(parsed) && parsed.length > 0 && parsed.every(item => typeof item === 'number' && item > 0 && item < 400)) {
      return parsed.slice(0, 32) as number[]
    }
  }
  catch {
    // 读不到或格式不对就用默认值
  }
  return defaultChipWidths
}

const visitTopSkeletonWidths = import.meta.client ? readChipWidths() : defaultChipWidths
const visitTopListRef = ref<HTMLElement | null>(null)

function rememberChipWidths(): void {
  const chips = visitTopListRef.value?.querySelectorAll<HTMLElement>('.zr-chip')
  if (!chips || chips.length === 0) {
    return
  }
  try {
    const widths = Array.from(chips, chip => Math.round(chip.getBoundingClientRect().width * 100) / 100)
    globalThis.localStorage?.setItem(visitTopChipKey, JSON.stringify(widths))
  }
  catch {
    // 写不进去就下次还用默认值
  }
}

watch(visitTopItems, rememberChipWidths, { flush: 'post' })
const NuxtLinkComponent = resolveComponent('NuxtLink')

function formatCount(value: number | string | undefined | null): string {
  if (typeof value === 'string') {
    const parsed = Number.parseFloat(value)
    if (Number.isNaN(parsed)) {
      return '--'
    }
    return formatter.format(parsed)
  }
  if (typeof value !== 'number') {
    return '--'
  }
  return formatter.format(value)
}

function displayAuthorName(item: { name: string | null, mid: string }): string {
  if (item.name && item.name.trim().length > 0) {
    return item.name
  }
  return item.mid ? `UP ${item.mid}` : '未知'
}

function buildAuthorLink(mid: string | null | undefined): string | null {
  if (!mid) {
    return null
  }
  const trimmed = mid.trim()
  if (!trimmed) {
    return null
  }
  return `/bilibili/author/${encodeURIComponent(trimmed)}`
}

function isAuthorLinkable(mid: string | null | undefined): boolean {
  return buildAuthorLink(mid) !== null
}

function authorLink(mid: string | null | undefined): string {
  return buildAuthorLink(mid) ?? ''
}

function parseRecentAuthors(raw: string | null): RecentAuthorItem[] {
  if (!raw) {
    return []
  }
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) {
      return []
    }
    return parsed
      .filter((item): item is RecentAuthorItem => {
        if (!item || typeof item !== 'object') {
          return false
        }
        const record = item as Record<string, unknown>
        return typeof record.mid === 'string'
      })
      .map(item => ({
        mid: item.mid,
        name: typeof item.name === 'string' ? item.name : null,
        face: typeof item.face === 'string' ? item.face : null,
      }))
  }
  catch {
    return []
  }
}

// 关键词同步到地址栏 ?q=，首页搜索跳过来、从 UP 主页返回时都能还原结果
const route = useRoute()
const router = useRouter()

function routeKeyword(): string {
  const raw = route.query.q
  return typeof raw === 'string' ? raw.trim() : ''
}

async function searchAuthors() {
  const keyword = searchQuery.value.trim()
  if (!keyword || searchPending.value) {
    return
  }
  if (routeKeyword() !== keyword) {
    router.replace({ query: { ...route.query, q: keyword } })
  }
  searchPending.value = true
  searchError.value = null

  try {
    const response = await $fetch<AuthorSearchResponse>('/api/bilibili/search', {
      query: { q: keyword },
    })
    searchResults.value = response.items
  }
  catch {
    searchError.value = '搜索失败'
    searchResults.value = []
  }
  finally {
    searchPending.value = false
    hasSearched.value = true
  }
}

async function observeAuthor(): Promise<void> {
  if (!canObserve.value) {
    return
  }
  // 未登录时按钮换成了登录链接，但在输入框里回车仍会提交表单
  if (!user.value) {
    toast.show('请先登录', { tone: 'error' })
    return
  }
  if (await observe(observeTarget.value)) {
    observeMid.value = ''
  }
}

watch(searchQuery, (value) => {
  if (!value.trim()) {
    searchResults.value = []
    searchError.value = null
    hasSearched.value = false
    if (routeKeyword()) {
      const { q: _q, ...rest } = route.query
      router.replace({ query: rest })
    }
  }
})

onMounted(() => {
  const keyword = routeKeyword()
  if (keyword) {
    searchQuery.value = keyword
    searchAuthors()
  }
  if (!import.meta.client || !globalThis.localStorage) {
    return
  }
  recentAuthors.value = parseRecentAuthors(globalThis.localStorage.getItem(recentStorageKey))
  rememberChipWidths()
})
</script>

<template>
  <section class="zr-page">
    <AuxlinePageHeader title="UP 主">
      <template #actions>
        <AuxlineBtn to="/bilibili/rank" size="sm" variant="outline">
          <span class="zr-icon i-heroicons-trophy" aria-hidden="true" />
          粉丝榜单
        </AuxlineBtn>
      </template>
    </AuxlinePageHeader>

    <!-- 主线只有一条：搜索 → 结果；发现（最近访问 / 焦点）和观测排在后面 -->
    <div class="zr-panel">
      <form class="zr-panel-body" role="search" @submit.prevent="searchAuthors">
        <BilibiliAuthorSearchBox v-model="searchQuery" :loading="searchPending" />
      </form>

      <div v-if="searchPending || hasSearched" class="border-t border-[var(--auxline-line)]" aria-live="polite">
        <div class="zr-row-head">
          <span>{{ searchPending ? '搜索中…' : `找到 ${searchResults.length} 位 UP 主` }}</span>
          <span>粉丝</span>
        </div>
        <template v-if="searchPending">
          <div v-for="index in skeletonRows" :key="`search-${index}`" class="zr-row" aria-hidden="true">
            <span class="zr-skel h-8 w-8 shrink-0 rounded-full" />
            <span class="flex flex-1 flex-col gap-1.5">
              <span class="zr-skel h-3.5 w-36 rounded" />
              <span class="zr-skel h-3 w-20 rounded" />
            </span>
            <span class="zr-skel h-3.5 w-20 rounded" />
          </div>
        </template>
        <AuxlineEmpty
          v-else-if="searchError"
          compact
          tone="error"
          :title="searchError"
        >
          <AuxlineBtn size="sm" variant="outline" @click="searchAuthors">
            重试
          </AuxlineBtn>
        </AuxlineEmpty>
        <AuxlineEmpty
          v-else-if="searchResults.length === 0"
          compact
          icon="i-heroicons-magnifying-glass"
          title="没有找到匹配的 UP 主"
        />
        <template v-else>
          <component
            :is="isAuthorLinkable(item.mid) ? NuxtLinkComponent : 'div'"
            v-for="item in searchResults"
            :key="item.mid"
            :to="isAuthorLinkable(item.mid) ? authorLink(item.mid) : undefined"
            class="zr-row"
            :class="isAuthorLinkable(item.mid) ? 'zr-row-link' : ''"
          >
            <AuxlineAvatar :src="item.face" :name="displayAuthorName(item)" :size="32" />
            <span class="flex min-w-0 flex-1 flex-col">
              <span class="zr-row-name truncate">{{ displayAuthorName(item) }}</span>
              <span class="zr-row-meta font-mono">{{ item.mid }}</span>
            </span>
            <span class="zr-row-value shrink-0">{{ formatCount(item.fans) }}</span>
          </component>
        </template>
      </div>
    </div>

    <div class="zr-grid-2">
      <section class="zr-panel">
        <div class="zr-panel-head">
          <h2 class="zr-panel-title">
            最近访问<small v-if="limitedRecentAuthors.length > 0">{{ limitedRecentAuthors.length }}</small>
          </h2>
        </div>
        <div v-if="limitedRecentAuthors.length > 0" class="zr-panel-body flex flex-wrap gap-2">
          <NuxtLink
            v-for="item in limitedRecentAuthors"
            :key="`recent-${item.mid}`"
            :to="authorLink(item.mid)"
            class="zr-chip"
          >
            <AuxlineAvatar :src="item.face" :name="displayAuthorName(item)" :size="24" />
            <span class="max-w-[10rem] truncate">{{ displayAuthorName(item) }}</span>
          </NuxtLink>
        </div>
        <AuxlineEmpty
          v-else
          compact
          icon="i-heroicons-clock"
          title="还没有访问记录"
        />
      </section>

      <section class="zr-panel">
        <div class="zr-panel-head">
          <h2 class="zr-panel-title">
            焦点 UP 主<small>近期访问最多</small>
          </h2>
        </div>
        <div v-if="visitTopPending" class="zr-panel-body flex flex-wrap gap-2" aria-hidden="true">
          <span
            v-for="(width, index) in visitTopSkeletonWidths"
            :key="`visit-top-${index}`"
            class="zr-chip pointer-events-none max-w-full"
            :style="{ width: `${width}px` }"
          >
            <span class="zr-skel h-6 w-6 shrink-0 rounded-full" />
            <span class="zr-skel h-3 min-w-0 flex-1 rounded" />
          </span>
        </div>
        <AuxlineEmpty
          v-else-if="visitTopError"
          compact
          tone="error"
          title="焦点 UP 主加载失败"
        >
          <AuxlineBtn size="sm" variant="outline" @click="refreshVisitTop()">
            重试
          </AuxlineBtn>
        </AuxlineEmpty>
        <AuxlineEmpty
          v-else-if="visitTopItems.length === 0"
          compact
          icon="i-heroicons-fire"
          title="暂无焦点 UP 主"
        />
        <div v-else ref="visitTopListRef" class="zr-panel-body flex flex-wrap gap-2">
          <NuxtLink
            v-for="item in visitTopItems"
            :key="item.mid"
            :to="authorLink(item.mid)"
            class="zr-chip"
          >
            <AuxlineAvatar :src="item.face" :name="displayAuthorName(item)" :size="24" />
            <span class="max-w-[10rem] truncate">{{ displayAuthorName(item) }}</span>
          </NuxtLink>
        </div>
      </section>
    </div>

    <!-- 观测：次要操作，说明在左、输入在右 -->
    <form class="zr-panel zr-observe" @submit.prevent="observeAuthor">
      <div class="min-w-0">
        <h2 class="zr-panel-title">
          观测 UP 主
        </h2>
        <p class="mt-1 text-[13px] text-[var(--auxline-fg-muted)] tabular-nums">
          每次消耗 {{ observeCost }} 积分<template v-if="user">
            · 当前 {{ formatCount(user.credit) }}
          </template>
        </p>
      </div>
      <div class="flex w-full gap-2 md:w-auto">
        <input
          v-model="observeMid"
          type="text"
          inputmode="numeric"
          pattern="[0-9]*"
          autocomplete="off"
          placeholder="UP 主 MID，如 1850091"
          aria-label="UP 主 MID"
          class="zr-input min-w-0 flex-1 font-mono md:w-56 md:flex-none"
        >
        <AuxlineBtn
          v-if="user"
          type="submit"
          variant="contrast"
          :loading="observePending"
          :disabled="!canObserve"
        >
          观测
        </AuxlineBtn>
        <AuxlineBtn v-else to="/login" variant="contrast">
          登录后观测
        </AuxlineBtn>
      </div>
    </form>
  </section>
</template>

<style>
.zr-observe { display: flex; flex-direction: column; gap: 12px; padding: var(--zr-pad); }
@media (min-width: 768px) {
  .zr-observe { flex-direction: row; align-items: center; justify-content: space-between; gap: 24px; }
}
</style>
