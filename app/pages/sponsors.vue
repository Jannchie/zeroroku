<script setup lang="ts">
import { computed } from 'vue'

interface SponsorItem {
  id: string
  name: string
  amount: number
  sponsoredAt: string
}

interface SponsorResponse {
  items: SponsorItem[]
}

const sponsorActions: { label: string, href: string }[] = [
  { label: '爱发电', href: 'https://afdian.com/a/jannchie' },
  { label: 'AZZ', href: 'https://azz.net/jannchie' },
  { label: 'B站充电', href: 'https://space.bilibili.com/1850091' },
]

useSeoMeta({
  title: '赞助者',
})

const { data, pending, error, refresh } = useFetch<SponsorResponse>('/api/sponsors', {
  key: 'sponsors',
  watch: false,
})

const sponsorItems = computed(() => data.value?.items ?? [])
const skeletonRows = Array.from({ length: 18 }, (_, index) => index)
const formatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 })

function formatAmount(value: number): string {
  if (!Number.isFinite(value)) {
    return '--'
  }
  const normalized = value / 100
  return `${formatter.format(normalized)}元`
}

function displaySponsorName(name: string): string {
  const trimmed = name.trim()
  return trimmed.length > 0 ? trimmed : '匿名'
}
</script>

<template>
  <section class="zr-page">
    <AuxlinePageHeader
      title="赞助者"
    >
      <template #actions>
        <a
          v-for="action in sponsorActions"
          :key="action.href"
          :href="action.href"
          target="_blank"
          rel="noreferrer"
          class="zr-btn zr-btn--outline zr-btn--sm"
        >
          {{ action.label }}
          <span class="zr-icon i-heroicons-arrow-up-right" aria-hidden="true" />
        </a>
      </template>
    </AuxlinePageHeader>
    <div class="zr-panel">
      <div class="zr-row-head">
        <span>赞助者<template v-if="sponsorItems.length > 0"> · {{ sponsorItems.length }}</template></span>
        <span>金额</span>
      </div>
      <template v-if="pending">
        <div v-for="index in skeletonRows" :key="`sponsor-skeleton-${index}`" class="zr-table-row zr-cols-sponsor" aria-hidden="true">
          <span class="zr-skel h-3.5 w-32 rounded" />
          <span class="zr-skel h-3.5 w-12 justify-self-end rounded" />
        </div>
      </template>
      <AuxlineEmpty
        v-else-if="error"
        tone="error"
        title="赞助列表加载失败"
      >
        <AuxlineBtn size="sm" variant="outline" @click="refresh()">
          重试
        </AuxlineBtn>
      </AuxlineEmpty>
      <AuxlineEmpty
        v-else-if="sponsorItems.length === 0"
        icon="i-heroicons-heart"
        title="暂无赞助者"
      />
      <template v-else>
        <div v-for="item in sponsorItems" :key="item.id" class="zr-table-row zr-cols-sponsor">
          <span class="truncate">{{ displaySponsorName(item.name) }}</span>
          <span class="text-right font-medium">{{ formatAmount(item.amount) }}</span>
        </div>
      </template>
    </div>
  </section>
</template>

<style>
.zr-cols-sponsor { grid-template-columns: minmax(0, 1fr) auto; }
</style>
