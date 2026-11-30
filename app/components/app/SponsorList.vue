<script setup lang="ts">
import { computed } from 'vue'

// 右侧面板里的赞助者一栏：赞助入口 + 名单。数据与 /sponsors 页共用同一个 key
interface SponsorItem {
  id: string
  name: string
  amount: number
}

interface SponsorResponse {
  items: SponsorItem[]
}

const sponsorActions: { label: string, href: string }[] = [
  { label: '爱发电', href: 'https://afdian.com/a/jannchie' },
  { label: 'AZZ', href: 'https://azz.net/jannchie' },
  { label: 'B站充电', href: 'https://space.bilibili.com/1850091' },
]

const { data: sponsorsData, pending: sponsorsPending, error: sponsorsError, refresh } = useFetch<SponsorResponse>('/api/sponsors', {
  key: 'sponsors',
  watch: false,
})

const sponsorItems = computed(() => sponsorsData.value?.items ?? [])
const sponsorSkeletons = Array.from({ length: 8 }, (_, index) => index)
const amountFormatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 })

function formatAmount(value: number): string {
  if (!Number.isFinite(value)) {
    return '--'
  }
  const normalized = value / 100
  return `${amountFormatter.format(normalized)}元`
}

function displaySponsorName(name: string): string {
  const trimmed = name.trim()
  return trimmed.length > 0 ? trimmed : '匿名'
}
</script>

<template>
  <section class="flex h-full min-h-0 w-full flex-col">
    <div class="flex flex-col gap-3 border-b border-[var(--auxline-line)] px-4 py-3">
      <p v-if="sponsorItems.length > 0" class="text-xs text-[var(--auxline-fg-muted)] tabular-nums">
        共 {{ sponsorItems.length }} 位
      </p>
      <div class="flex flex-wrap gap-2">
        <a
          v-for="action in sponsorActions"
          :key="action.href"
          :href="action.href"
          target="_blank"
          rel="noreferrer"
          class="zr-btn zr-btn--outline zr-btn--xs"
        >
          {{ action.label }}
        </a>
        <NuxtLink to="/sponsors" class="zr-btn zr-btn--solid zr-btn--xs">
          完整名单
        </NuxtLink>
      </div>
    </div>
    <div class="min-h-0 flex-1 overflow-y-auto px-2 py-2">
      <template v-if="sponsorsPending">
        <div
          v-for="index in sponsorSkeletons"
          :key="`sponsor-skeleton-${index}`"
          class="flex h-8 items-center justify-between gap-2 px-2"
        >
          <span class="zr-skel h-3 w-24 rounded" />
          <span class="zr-skel h-3 w-10 rounded" />
        </div>
      </template>
      <AuxlineEmpty
        v-else-if="sponsorsError"
        compact
        tone="error"
        title="赞助列表加载失败"
      >
        <AuxlineBtn size="sm" variant="outline" @click="refresh()">
          重试
        </AuxlineBtn>
      </AuxlineEmpty>
      <AuxlineEmpty
        v-else-if="sponsorItems.length === 0"
        compact
        icon="i-heroicons-heart"
        title="暂无赞助者"
      />
      <template v-else>
        <div
          v-for="item in sponsorItems"
          :key="item.id"
          class="flex h-8 items-center justify-between gap-2 rounded-md px-2 text-[13px] text-[var(--auxline-fg-2)] hover:bg-[var(--auxline-bg-hover)]"
        >
          <span class="truncate">{{ displaySponsorName(item.name) }}</span>
          <span class="shrink-0 text-xs text-[var(--auxline-fg-muted)]">
            {{ formatAmount(item.amount) }}
          </span>
        </div>
      </template>
    </div>
  </section>
</template>
