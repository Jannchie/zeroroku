<script setup lang="ts">
import type { RankRow } from '~/components/app/RankList.vue'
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

const rows = computed<RankRow[]>(() => (data.value?.items ?? []).map(item => ({
  id: item.id,
  name: item.name?.trim() || `用户 ${item.id.slice(0, 6)}`,
  value: formatCount(item.exp),
  amount: item.exp,
})))
</script>

<template>
  <AppPage title="观测者榜" meta="按经验">
    <AppRankList :rows="rows" :pending="pending" :error="error" :skeleton="100" empty-icon="i-jannchie-users" @retry="refresh()" />
  </AppPage>
</template>
