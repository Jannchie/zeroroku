<script setup lang="ts">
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

const { data, pending, error, refresh } = useFetch<LiveRankResponse>(
  () => `/api/bilibili/live/rank?minutes=${windowMinutes.value}`,
  { watch: [windowMinutes] },
)

const items = computed(() => data.value?.items ?? [])
const formatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 })
// 接口最多回 50 条；骨架按 30 行出，够铺满一屏，页脚不会先露出来再被顶下去
const skeletonRows = Array.from({ length: 30 }, (_, index) => index)

function formatAmount(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '--'
  }
  return `¥${formatter.format(value)}`
}

// 金额构成：只列出非零的几类，例如「大航海 ¥198 · SC ¥30」
function formatBreakdown(item: LiveRankItem): string {
  const parts: string[] = []
  if (item.guardAmount > 0) {
    parts.push(`大航海 ${formatAmount(item.guardAmount)}`)
  }
  if (item.scAmount > 0) {
    parts.push(`SC ${formatAmount(item.scAmount)}`)
  }
  if (item.giftAmount > 0) {
    parts.push(`礼物 ${formatAmount(item.giftAmount)}`)
  }
  return parts.join(' · ')
}

function displayName(item: LiveRankItem): string {
  if (item.name && item.name.trim().length > 0) {
    return item.name
  }
  if (item.mid) {
    return `UP ${item.mid}`
  }
  return item.roomId ? `直播间 ${item.roomId}` : '未知'
}

function roomLink(roomId: string): string {
  return `https://live.bilibili.com/${roomId}`
}
</script>

<template>
  <section class="zr-page">
    <AuxlinePageHeader
      title="直播收入榜"
    />
    <div class="zr-panel">
      <div class="zr-sticky">
        <!-- 统计窗口：换一个时间段就是换一个地址，可以直接分享 -->
        <nav class="zr-tabs" aria-label="统计窗口">
          <NuxtLink
            v-for="option in windowOptions"
            :key="option.minutes"
            :to="option.to"
            class="zr-tab"
            :aria-current="windowMinutes === option.minutes ? 'page' : undefined"
          >
            {{ option.label }}
          </NuxtLink>
        </nav>
        <div class="zr-row-head">
          <span class="flex items-center gap-3">
            <span class="zr-rank">#</span>
            <span>直播间</span>
          </span>
          <span>总额</span>
        </div>
      </div>
      <template v-if="pending">
        <!-- 骨架条放在正式的文字类里，行高跟真实行一样 -->
        <div v-for="index in skeletonRows" :key="index" class="zr-row" aria-hidden="true">
          <span class="zr-skel ml-2 h-3 w-5 rounded" />
          <span class="zr-skel h-8 w-8 shrink-0 rounded-full" />
          <span class="flex min-w-0 flex-1 flex-col">
            <span class="zr-row-name"><span class="zr-skel inline-block h-3.5 w-32 max-w-full rounded align-middle" /></span>
            <span class="zr-row-meta"><span class="zr-skel inline-block h-3 w-24 rounded align-middle" /></span>
          </span>
          <span class="flex shrink-0 flex-col items-end">
            <span class="zr-row-value"><span class="zr-skel inline-block h-3.5 w-20 rounded align-middle" /></span>
            <span class="zr-row-meta"><span class="zr-skel inline-block h-3 w-16 rounded align-middle" /></span>
          </span>
        </div>
      </template>
      <AuxlineEmpty
        v-else-if="error"
        tone="error"
        title="直播排行榜加载失败"
      >
        <AuxlineBtn size="sm" variant="outline" @click="refresh()">
          重试
        </AuxlineBtn>
      </AuxlineEmpty>
      <AuxlineEmpty
        v-else-if="items.length === 0"
        icon="i-heroicons-gift"
        title="暂无数据"
      />
      <template v-else>
        <div v-for="(item, index) in items" :key="item.roomId" class="zr-row">
          <span class="zr-rank" :data-top="index < 3 ? '' : undefined">{{ index + 1 }}</span>
          <AuxlineAvatar :src="item.face" :name="displayName(item)" :size="32" />
          <span class="flex min-w-0 flex-1 flex-col">
            <NuxtLink
              v-if="item.mid"
              :to="`/bilibili/author/${item.mid}`"
              class="zr-row-name truncate hover:text-[var(--zr-accent)]"
            >{{ displayName(item) }}</NuxtLink>
            <span v-else class="zr-row-name truncate">{{ displayName(item) }}</span>
            <span class="zr-row-meta">
              <a
                :href="roomLink(item.roomId)"
                target="_blank"
                rel="noopener noreferrer"
                class="hover:text-[var(--auxline-fg)]"
              >直播间 <span class="font-mono">{{ item.roomId }}</span></a>
            </span>
          </span>
          <span class="flex shrink-0 flex-col items-end">
            <span class="zr-row-value">{{ formatAmount(item.amount) }}</span>
            <span class="zr-row-meta">{{ formatBreakdown(item) }}</span>
          </span>
        </div>
      </template>
    </div>
  </section>
</template>
