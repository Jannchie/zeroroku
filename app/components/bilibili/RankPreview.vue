<script setup lang="ts">
import type { RankRow } from '~/components/app/RankList.vue'
import { computed } from 'vue'

// 首页的榜单预览：取现有榜单接口的前几名。只在浏览器端取，不拖慢首屏
interface PreviewItem extends AuthorRef {
  fans: number
  delta?: number
}

const props = withDefaults(defineProps<{
  title: string
  to: string
  apiUrl: string
  valueKey: 'fans' | 'delta'
  limit?: number
}>(), {
  limit: 5,
})

const { data, status, error, refresh } = useLazyFetch<{ items: PreviewItem[] }>(() => props.apiUrl, {
  server: false,
  watch: false,
})
const isLoading = computed(() => status.value === 'idle' || status.value === 'pending')

const rows = computed<RankRow[]>(() => (data.value?.items ?? []).slice(0, props.limit).map((item) => {
  const value = item[props.valueKey]
  const isDelta = props.valueKey === 'delta'
  return {
    id: item.mid,
    name: authorName(item),
    face: item.face,
    to: authorLink(item.mid),
    value: isDelta ? formatDelta(value) : formatCount(value),
    tone: isDelta ? trendClass(value) : undefined,
  }
}))
</script>

<template>
  <section class="min-w-0">
    <div class="section-head">
      <h2 class="section-title">
        {{ title }}
      </h2>
      <NuxtLink :to="to" class="text-link text-sm">
        查看全部
      </NuxtLink>
    </div>
    <AppRankList :rows="rows" :pending="isLoading" :error="error" :skeleton="limit" @retry="refresh()" />
  </section>
</template>
