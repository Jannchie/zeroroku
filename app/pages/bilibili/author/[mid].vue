<script setup lang="ts">
import { RButton, RPagination, RSegmented } from '@roku-ui/vue'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { authClient } from '~~/lib/client'
import { formatDateTime } from '~~/lib/formatDateTime'

interface AuthorDetailItem extends AuthorRef {
  sign: string | null
  fans: number | null
  rate7: number | null
  rate1: number | null
  liveStatus: number | null
  liveRoomId: string | null
}

interface AuthorRankingItem {
  fansRank: number | null
  fansTotal: number | null
  rate7Rank: number | null
  rate7Total: number | null
  rate1Rank: number | null
  rate1Total: number | null
}

const PAGE_SIZE = 10
const SEO_DESCRIPTION_MAX = 120

const route = useRoute()
const mid = computed(() => String(Array.isArray(route.params.mid) ? route.params.mid[0] : route.params.mid ?? '').trim())
const apiBase = computed(() => `/api/bilibili/author/${encodeURIComponent(mid.value)}`)
const session = authClient.useSession()
const user = computed(() => session.value?.data?.user ?? null)

const { data, pending, error, refresh } = useFetch<{ item: AuthorDetailItem | null }>(() => apiBase.value)
// 排名和历史查得慢：页面先带着基本信息出来，这两块在浏览器端补上
const { data: rankingData, status: rankingStatus } = useLazyFetch<{ item: AuthorRankingItem | null }>(() => `${apiBase.value}/ranking`, { server: false })
const {
  items: history,
  status: historyStatus,
  error: historyError,
  refresh: refreshHistory,
  chartItems,
  loadOlder,
  loadAll,
  hasOlder,
  loadTrend,
  isLoadingTrend,
  hasOlderTrend,
} = useAuthorHistory(apiBase)

const author = computed(() => data.value?.item ?? null)
const ranking = computed(() => rankingData.value?.item ?? null)
const isRankingLoading = computed(() => rankingStatus.value === 'idle' || rankingStatus.value === 'pending')
const isHistoryLoading = computed(() => pending.value || historyStatus.value === 'idle' || historyStatus.value === 'pending')

const displayName = computed(() => authorName({ mid: mid.value, name: author.value?.name ?? null }))
const liveRoomId = computed(() => author.value?.liveRoomId ?? null)
const isLive = computed(() => (author.value?.liveStatus ?? 0) > 0)

const { observe, pending: isObserving, cost: observeCost } = useObserveAuthor()
const canObserve = computed(() => /^\d+$/.test(mid.value))

const percentFormatter = new Intl.NumberFormat('zh-CN', { style: 'percent', maximumFractionDigits: 2 })

// 排名的说法：「前 0.12%」，进了前 100 再加「第 N 名」
function formatRank(rank: number | null | undefined, total: number | null | undefined): string {
  if (!rank || !total || rank <= 0 || total <= 0) {
    return ''
  }
  const percent = `前 ${percentFormatter.format(Math.min(rank / total, 1))}`
  return rank <= 100 ? `${percent} · 第 ${formatCount(rank)} 名` : percent
}

const stats = computed(() => {
  const item = author.value
  const rank = ranking.value
  return [
    { label: '粉丝', value: formatCount(item?.fans), tone: '', note: formatRank(rank?.fansRank, rank?.fansTotal) },
    { label: '7 日变化', value: formatDelta(item?.rate7), tone: trendClass(item?.rate7), note: formatRank(rank?.rate7Rank, rank?.rate7Total) },
    { label: '1 日变化', value: formatDelta(item?.rate1), tone: trendClass(item?.rate1), note: formatRank(rank?.rate1Rank, rank?.rate1Total) },
  ]
})

const toast = useAppToast()

async function showTrend(): Promise<void> {
  try {
    await loadTrend()
  }
  catch (cause) {
    toast.error('更早的走势加载失败', cause)
  }
}

const { mode: chartMode, modes: chartModes } = useFansChartMode({ chartItems, hasOlderTrend, loadTrend: showTrend })
// 放在页面上，切到折线再切回来仍然记得
const isLogScale = ref(false)

const page = ref(1)
const pageCount = computed(() => Math.ceil(history.value.length / PAGE_SIZE))
const pagedHistory = computed(() => history.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE))
watch(mid, () => {
  page.value = 1
})
// 翻到已取明细的最后一页，接着取更早的一年
watch(page, async (value) => {
  if (value !== pageCount.value || !hasOlder.value) {
    return
  }
  try {
    await loadOlder()
  }
  catch (cause) {
    toast.error('更早的历史加载失败', cause)
  }
})

const isDownloading = ref(false)
async function downloadHistory(): Promise<void> {
  isDownloading.value = true
  try {
    const items = await loadAll()
    if (items) {
      saveCsv(items)
    }
  }
  catch (cause) {
    toast.error('更早的历史加载失败', cause)
  }
  finally {
    isDownloading.value = false
  }
}

function saveCsv(items: AuthorHistoryItem[]): void {
  // 四列都是日期和数字，不含逗号引号，不用转义
  const rows = items.map(item => [formatDateTime(item.createdAt, { fallback: '' }), item.fans ?? '', item.rate7 ?? '', item.rate1 ?? ''].join(','))
  const blob = new Blob([['时间,粉丝,7日变化,1日变化', ...rows].join('\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `bilibili_${mid.value}_history.csv`
  link.click()
  URL.revokeObjectURL(url)
}

const pageTitle = computed(() => `${displayName.value} 粉丝趋势与数据 · Bilibili`)
const pageDescription = computed(() => {
  const item = author.value
  const numbers = [
    typeof item?.fans === 'number' ? `粉丝 ${formatCount(item.fans)}` : '',
    typeof item?.rate7 === 'number' ? `7日变化 ${formatDelta(item.rate7)}` : '',
    typeof item?.rate1 === 'number' ? `1日变化 ${formatDelta(item.rate1)}` : '',
  ].filter(Boolean).join(' · ')
  const sign = item?.sign?.replaceAll(/\s+/g, ' ').trim()
  const text = [
    item?.name?.trim() ? `${item.name.trim()}（UP ${mid.value}）` : `UP ${mid.value}`,
    numbers,
    sign ? `简介：${sign}` : '',
    'Bilibili UP 主数据与粉丝趋势',
  ].filter(Boolean).join(' | ')
  return text.length > SEO_DESCRIPTION_MAX ? `${text.slice(0, SEO_DESCRIPTION_MAX - 3)}...` : text
})
useSeoMeta({
  title: pageTitle,
  description: pageDescription,
  ogTitle: pageTitle,
  ogDescription: pageDescription,
})

const { rememberAuthor } = useRecentAuthors()
watch(author, (item) => {
  if (item && import.meta.client) {
    rememberAuthor({ mid: mid.value, name: item.name, face: item.face })
  }
}, { immediate: true })
</script>

<template>
  <AppPage :title="displayName">
    <template #title>
      <a
        v-if="isLive && liveRoomId"
        :href="`https://live.bilibili.com/${liveRoomId}`"
        target="_blank"
        rel="noopener noreferrer"
        class="chip chip--sm chip--success"
      >
        <span class="dot dot--success" aria-hidden="true" />
        直播中
      </a>
    </template>
    <template #actions>
      <RButton v-if="user" variant="primary" :loading="isObserving" :disabled="!canObserve" @click="observe(mid)">
        观测 · {{ observeCost }} 积分
      </RButton>
      <NuxtLink v-else :to="`/login?redirect=${encodeURIComponent(route.fullPath)}`" class="btn">
        登录后观测
      </NuxtLink>
    </template>

    <AppEmptyState v-if="!pending && error" failed title="详情加载失败" @retry="refresh()" />
    <AppEmptyState v-else-if="!pending && !author" icon="i-jannchie-user-search" title="未收录该 UP 主">
      <NuxtLink to="/bilibili" class="btn">
        搜索 UP 主
      </NuxtLink>
    </AppEmptyState>
    <template v-else>
      <div class="flex items-start gap-3">
        <AppAvatar :src="author?.face" :name="displayName" size="lg" />
        <div class="min-w-0 flex-1 text-sm">
          <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-text-3">
            <span class="num">MID {{ mid }}</span>
            <a :href="`https://space.bilibili.com/${mid}`" target="_blank" rel="noopener noreferrer" class="text-link">B 站主页</a>
          </div>
          <p v-if="pending" class="m-0 mt-1" aria-hidden="true">
            <span class="skeleton inline-block h-3 w-48 max-w-full align-middle" />
          </p>
          <p v-else-if="author?.sign" class="m-0 mt-1 max-w-[42rem] whitespace-pre-line break-words text-text-2">
            {{ author.sign }}
          </p>
        </div>
      </div>

      <!-- 加载中结构不变，只把数字换成骨架，数据回来时位置和高度都不动 -->
      <div class="author-stats">
        <div v-for="item in stats" :key="item.label" class="stat">
          <span class="stat__label">{{ item.label }}</span>
          <span v-if="pending" class="stat__value" aria-hidden="true"><span class="skeleton inline-block h-[0.75em] w-28 max-w-full align-middle" /></span>
          <span v-else class="stat__value" :class="item.tone">{{ item.value }}</span>
          <span v-if="pending || isRankingLoading" class="stat__note" aria-hidden="true"><span class="skeleton inline-block h-2.5 w-20 max-w-full align-middle" /></span>
          <span v-else class="stat__note">{{ item.note || ' ' }}</span>
        </div>
      </div>

      <section class="section mt-6">
        <div class="section-head flex-wrap">
          <h2 class="section-title">
            粉丝历史
          </h2>
          <RSegmented v-if="chartModes.length > 1" v-model="chartMode" :options="chartModes" label="图表类型" class="md:ml-auto max-md:order-last" />
          <RButton v-if="hasOlderTrend" size="sm" :loading="isLoadingTrend" @click="showTrend">
            查看全程
          </RButton>
          <RButton size="sm" :disabled="history.length === 0" :loading="isDownloading" @click="downloadHistory">
            <span class="i-jannchie-download" aria-hidden="true" />
            下载 CSV
          </RButton>
        </div>
        <AppEmptyState v-if="historyError && !isHistoryLoading" failed title="历史数据加载失败" @retry="refreshHistory()" />
        <AppEmptyState v-else-if="!isHistoryLoading && history.length === 0" icon="i-jannchie-chart-line" title="暂无历史数据" />
        <template v-else>
          <BilibiliAuthorFansCandleChart v-if="chartMode !== 'line' && !isHistoryLoading" :items="chartItems" :period="chartMode" v-model:log="isLogScale" :height="260" />
          <BilibiliAuthorFansHistoryChart v-else :items="chartItems" :loading="isHistoryLoading" :height="260" />
          <BilibiliAuthorFansHistoryHeatmap class="mt-6" :items="chartItems" :loading="isHistoryLoading" />
          <div class="mt-6 overflow-x-auto">
            <table class="table" :aria-busy="isHistoryLoading">
              <thead>
                <tr>
                  <th>时间</th>
                  <th class="table__num">
                    粉丝
                  </th>
                  <th class="table__num">
                    7 日变化
                  </th>
                  <th class="table__num">
                    1 日变化
                  </th>
                </tr>
              </thead>
              <tbody>
                <template v-if="isHistoryLoading">
                  <tr v-for="index in PAGE_SIZE" :key="index" aria-hidden="true">
                    <td v-for="cell in 4" :key="cell">
                      <span class="skeleton inline-block h-3 w-full align-middle" />
                    </td>
                  </tr>
                </template>
                <template v-else>
                  <tr v-for="row in pagedHistory" :key="row.id">
                    <td class="num whitespace-nowrap">
                      {{ formatDateTime(row.createdAt, { fallback: '--' }) }}
                    </td>
                    <td class="table__num">
                      {{ formatCount(row.fans) }}
                    </td>
                    <td class="table__num" :class="trendClass(row.rate7)">
                      {{ formatDelta(row.rate7) }}
                    </td>
                    <td class="table__num" :class="trendClass(row.rate1)">
                      {{ formatDelta(row.rate1) }}
                    </td>
                  </tr>
                </template>
              </tbody>
            </table>
          </div>
          <RPagination
            v-if="pageCount > 1"
            v-model="page"
            :count="pageCount"
            label="历史明细分页"
            previous-label="上一页"
            next-label="下一页"
            size="sm"
            class="mt-3 justify-end"
          />
        </template>
      </section>

      <BilibiliAuthorLiveIncome v-if="liveRoomId" :key="mid" :mid="mid" :room-id="liveRoomId" />
    </template>
  </AppPage>
</template>

<style>
.author-stats { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; margin: 1rem -0.875rem 0; }
.author-stats > :first-child { grid-column: 1 / -1; }
@container content (min-width: 36rem) {
  .author-stats { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .author-stats > :first-child { grid-column: auto; }
}
</style>
