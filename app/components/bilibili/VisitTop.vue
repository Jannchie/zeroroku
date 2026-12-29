<script setup lang="ts">
import { computed } from 'vue'

// 大家都在看：近 30 天在本站被访问最多的 UP 主。只在浏览器端取，不拖住页面的首屏
interface VisitTopItem extends AuthorRef {
  visits: number
}

const props = withDefaults(defineProps<{
  limit?: number
}>(), {
  limit: 16,
})

const { data, status, error, refresh } = useLazyFetch<{ items: VisitTopItem[] }>('/api/bilibili/visit-top', {
  key: 'visit-top',
  server: false,
})
const isLoading = computed(() => status.value === 'idle' || status.value === 'pending')
const items = computed(() => (data.value?.items ?? []).slice(0, props.limit).map(item => ({ ...item, note: `${formatCount(item.visits)} 次` })))
</script>

<template>
  <section class="section">
    <div class="section-head">
      <h2 class="section-title">
        大家都在看
      </h2>
      <span class="text-xs text-text-3">近 30 天访问</span>
    </div>
    <AppEmptyState v-if="error && !isLoading" failed title="加载失败" @retry="refresh()" />
    <AppEmptyState v-else-if="!isLoading && items.length === 0" icon="i-jannchie-users" title="暂无访问记录" />
    <BilibiliAuthorGrid v-else :items="items" :pending="isLoading" :skeleton="limit" />
  </section>
</template>
