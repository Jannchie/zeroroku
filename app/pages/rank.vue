<script setup lang="ts">
import { computed } from 'vue'

interface UserExpRankItem {
  id: string
  name: string | null
  exp: number
}

interface UserExpRankResponse {
  items: UserExpRankItem[]
}

useSeoMeta({
  title: '观测者排行榜',
  description: '观测者经验 TOP 100 排行榜，展示用户 EXP 排名与数据。',
  ogTitle: '观测者排行榜',
  ogDescription: '观测者经验 TOP 100 排行榜，展示用户 EXP 排名与数据。',
})

const { data, pending, error, refresh } = useFetch<UserExpRankResponse>('/api/rank', {
  watch: false,
})

const formatter = new Intl.NumberFormat('zh-CN')
// 接口固定回前 100 名，骨架按同样的行数出：数据回来时页面高度不变，页脚不会先露出来再被顶下去
const skeletonRows = Array.from({ length: 100 }, (_, index) => index)

function formatExp(value: number | null | undefined): string {
  if (value === null || value === undefined) {
    return '--'
  }
  return formatter.format(Number.isFinite(value) ? value : 0)
}

const topExp = computed(() => {
  const items = data.value?.items
  if (!items || items.length === 0) {
    return 0
  }
  const value = items[0]?.exp ?? 0
  return Math.abs(Number.isFinite(value) ? value : 0)
})

function barRatio(item: UserExpRankItem): number {
  const base = topExp.value
  if (base <= 0) {
    return 0
  }
  const value = Number.isFinite(item.exp) ? Math.abs(item.exp) : 0
  return Math.min(value / base, 1)
}

function displayName(item: UserExpRankItem): string {
  if (item.name && item.name.trim().length > 0) {
    return item.name
  }
  return item.id ? `用户 ${item.id.slice(0, 6)}` : '未知'
}
</script>

<template>
  <section class="zr-page">
    <AuxlinePageHeader
      title="观测者排行榜"
    />
    <div class="zr-panel">
      <div class="zr-row-head">
        <span class="flex items-center gap-3">
          <span class="zr-rank">#</span>
          <span>用户</span>
        </span>
        <span>经验</span>
      </div>
      <template v-if="pending">
        <div v-for="index in skeletonRows" :key="index" class="zr-row" aria-hidden="true">
          <span class="zr-skel ml-2 h-3 w-5 rounded" />
          <span class="zr-skel h-8 w-8 shrink-0 rounded-full" />
          <span class="flex-1"><span class="zr-skel block h-3.5 w-40 max-w-full rounded" /></span>
          <span class="zr-skel h-3.5 w-16 rounded" />
        </div>
      </template>
      <AuxlineEmpty
        v-else-if="error"
        tone="error"
        title="排行榜加载失败"
      >
        <AuxlineBtn size="sm" variant="outline" @click="refresh()">
          重试
        </AuxlineBtn>
      </AuxlineEmpty>
      <AuxlineEmpty
        v-else-if="!data || data.items.length === 0"
        icon="i-heroicons-users"
        title="暂无数据"
      />
      <template v-else>
        <div
          v-for="(item, index) in data.items"
          :key="item.id"
          class="zr-row relative"
        >
          <span class="zr-bar" :style="{ width: `${barRatio(item) * 100}%` }" aria-hidden="true" />
          <span class="zr-rank relative" :data-top="index < 3 ? '' : undefined">{{ index + 1 }}</span>
          <AuxlineAvatar :name="displayName(item)" :size="32" class="relative" />
          <span class="zr-row-name relative min-w-0 flex-1 truncate">{{ displayName(item) }}</span>
          <span class="zr-row-value relative shrink-0">{{ formatExp(item.exp) }}</span>
        </div>
      </template>
    </div>
  </section>
</template>
