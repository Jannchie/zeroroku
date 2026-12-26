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
const items = computed(() => (data.value?.items ?? []).slice(0, props.limit))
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
    <ul v-else class="visit-top" :aria-busy="isLoading">
      <template v-if="isLoading">
        <li v-for="index in limit" :key="index" class="list-row" aria-hidden="true">
          <span class="skeleton h-8 w-8 shrink-0 rounded-full" />
          <span class="list-row__main grid gap-2">
            <span class="skeleton h-3 w-20 max-w-full" />
            <span class="skeleton h-2.5 w-12" />
          </span>
        </li>
      </template>
      <template v-else>
        <li v-for="item in items" :key="item.mid" class="list-row relative">
          <AppAvatar :src="item.face" :name="authorName(item)" />
          <div class="list-row__main">
            <NuxtLink :to="authorLink(item.mid)" class="list-row__title row-link">
              {{ authorName(item) }}
            </NuxtLink>
            <span class="list-row__sub num">{{ formatCount(item.visits) }} 次</span>
          </div>
        </li>
      </template>
    </ul>
  </section>
</template>

<style>
/* 和 .list 一样向两侧探出 8px，文字与标题左对齐 */
.visit-top { display: grid; grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr)); gap: 1px 0.25rem; margin: 0 -0.5rem; padding: 0; list-style: none; }
</style>
