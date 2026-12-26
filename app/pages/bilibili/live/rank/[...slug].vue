<script setup lang="ts">
import type { RankRow } from '~/components/app/RankList.vue'
import { computed } from 'vue'
import { useRoute } from 'vue-router'

interface LiveRankItem {
  roomId: string
  mid: string | null
  name: string | null
  face: string | null
  amount: number
  giftAmount: number
  guardAmount: number
  scAmount: number
}

interface LiveRankResponse {
  windowMinutes: number
  items: LiveRankItem[]
}

const DEFAULT_WINDOW_MINUTES = 60
const MIN_WINDOW_MINUTES = 10
const MAX_WINDOW_MINUTES = 7 * 24 * 60

const route = useRoute()

const slugParam = computed(() => route.params.slug)
const rawMinutes = computed(() => {
  if (Array.isArray(slugParam.value)) {
    return slugParam.value[0] ?? ''
  }
  if (typeof slugParam.value === 'string') {
    return slugParam.value
  }
  return ''
})

const windowMinutes = computed(() => {
  const parsed = Number.parseInt(rawMinutes.value, 10)
  if (!Number.isFinite(parsed)) {
    return DEFAULT_WINDOW_MINUTES
  }
  const clamped = Math.max(MIN_WINDOW_MINUTES, Math.min(MAX_WINDOW_MINUTES, Math.floor(parsed)))
  return clamped
})

const windowLabel = computed(() => {
  const minutes = windowMinutes.value
  if (minutes % (60 * 24) === 0) {
    return `${minutes / (60 * 24)}天`
  }
  if (minutes % 60 === 0) {
    return `${minutes / 60}小时`
  }
  return `${minutes}分钟`
})

// 工具栏上的几个常用统计窗口；其它分钟数仍可以直接写在地址里
const windowOptions = [
  { label: '1 小时', minutes: 60, to: '/bilibili/live/rank' },
  { label: '6 小时', minutes: 360, to: '/bilibili/live/rank/360' },
  { label: '24 小时', minutes: 1440, to: '/bilibili/live/rank/1440' },
  { label: '7 天', minutes: 10_080, to: '/bilibili/live/rank/10080' },
]

const pageTitle = computed(() => `直播收入榜 · 近${windowLabel.value} · Bilibili`)
const pageDescription = computed(() => `Bilibili 直播收入榜，统计近${windowLabel.value}各直播间的大航海、SC 与礼物总额。`)

useSeoMeta({
  title: pageTitle,
  description: pageDescription,
  ogTitle: pageTitle,
  ogDescription: pageDescription,
})

// 长窗口的聚合要查很久：只在浏览器端取，页面先出来
const { data, status, error, refresh } = useLazyFetch<LiveRankResponse>(
  () => `/api/bilibili/live/rank?minutes=${windowMinutes.value}`,
  { server: false },
)
const isLoading = computed(() => status.value === 'idle' || status.value === 'pending')

// 金额构成：只列出非零的几类，例如「大航海 ¥198 · SC ¥30」
function formatBreakdown(item: LiveRankItem): string {
  const parts = [['大航海', item.guardAmount], ['SC', item.scAmount], ['礼物', item.giftAmount]] as const
  return parts.filter(([, amount]) => amount > 0).map(([label, amount]) => `${label} ${formatYuan(amount)}`).join(' · ')
}

const rows = computed<RankRow[]>(() => (data.value?.items ?? []).map(item => ({
  id: item.roomId,
  name: item.name?.trim() || (item.mid ? `UP ${item.mid}` : `直播间 ${item.roomId}`),
  face: item.face,
  to: item.mid ? authorLink(item.mid) : undefined,
  sub: `直播间 ${item.roomId}`,
  subHref: `https://live.bilibili.com/${item.roomId}`,
  value: formatYuan(item.amount),
  note: formatBreakdown(item),
  amount: item.amount,
})))
</script>

<template>
  <AppPage title="直播收入榜">
    <template #toolbar>
      <!-- 换一个时间段就是换一个地址，可以直接分享 -->
      <nav class="tabs__list" aria-label="统计窗口">
        <NuxtLink
          v-for="option in windowOptions"
          :key="option.minutes"
          :to="option.to"
          class="tabs__tab"
          :aria-current="windowMinutes === option.minutes ? 'page' : undefined"
        >
          {{ option.label }}
        </NuxtLink>
      </nav>
    </template>
    <AppRankList :rows="rows" :pending="isLoading" :error="error" :skeleton="30" two-line empty-icon="i-jannchie-gift" @retry="refresh()" />
  </AppPage>
</template>
