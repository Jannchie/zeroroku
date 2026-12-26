<script setup lang="ts">
import type { RankRow } from '~/components/app/RankList.vue'
import { computed } from 'vue'
import { useRoute } from 'vue-router'

// 粉丝总榜与涨跌榜共用的页面。榜单切换就是换地址，可以直接分享
interface FansRankingItem extends AuthorRef {
  fans: number
  delta?: number
}

const props = defineProps<{
  title: string
  apiUrl: string
  /** 涨跌榜：数值取变化量并着色，附粉丝总数与变化幅度 */
  trend?: boolean
}>()

const route = useRoute()
const { data, pending, error, refresh } = useFetch<{ items: FansRankingItem[] }>(() => props.apiUrl)

const boards = [
  { label: '总榜', to: '/bilibili/rank', paths: ['/bilibili/rank', '/bilibili/rank/fans/desc'] },
  { label: '7 日涨粉', to: '/bilibili/rank/rate7/desc' },
  { label: '1 日涨粉', to: '/bilibili/rank/rate1/desc' },
  { label: '7 日掉粉', to: '/bilibili/rank/rate7/asc' },
  { label: '1 日掉粉', to: '/bilibili/rank/rate1/asc' },
]

const percentFormatter = new Intl.NumberFormat('zh-CN', {
  style: 'percent',
  signDisplay: 'exceptZero',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

function formatChange(item: FansRankingItem): string {
  const base = item.fans - (item.delta ?? 0)
  return base > 0 ? percentFormatter.format((item.delta ?? 0) / base) : '--'
}

const rows = computed<RankRow[]>(() => (data.value?.items ?? []).map((item) => {
  const amount = props.trend ? item.delta ?? 0 : item.fans
  return {
    id: item.mid,
    name: authorName(item),
    face: item.face,
    to: authorLink(item.mid),
    sub: props.trend ? `${formatCount(item.fans)} 粉丝` : `MID ${item.mid}`,
    value: props.trend ? formatDelta(amount) : formatCount(amount),
    note: props.trend ? formatChange(item) : undefined,
    tone: props.trend ? trendClass(amount) : undefined,
    amount,
  }
}))
</script>

<template>
  <AppPage :title="title">
    <template #toolbar>
      <nav class="tabs__list" aria-label="粉丝榜单">
        <NuxtLink
          v-for="board in boards"
          :key="board.to"
          :to="board.to"
          class="tabs__tab"
          :aria-current="(board.paths ?? [board.to]).includes(route.path) ? 'page' : undefined"
        >
          {{ board.label }}
        </NuxtLink>
      </nav>
    </template>
    <AppRankList :rows="rows" :pending="pending" :error="error" :skeleton="50" two-line empty-icon="i-jannchie-trophy" @retry="refresh()" />
  </AppPage>
</template>
