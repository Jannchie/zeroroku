<script setup lang="ts">
import type { SegmentedOption } from '@roku-ui/vue'
import type { FollowedAuthor } from '~~/lib/follows'
import { RSegmented } from '@roku-ui/vue'
import { computed, ref } from 'vue'

definePageMeta({
  middleware: ['auth'],
})
useSeoMeta({
  title: '我的关注',
  description: '你关注的 UP 主和他们的粉丝变化。',
})

type SortKey = 'recent' | 'fans' | 'rate7' | 'rate1'

const { data, error, refresh } = useLazyFetch<{ items: FollowedAuthor[] }>('/api/user/follows', { server: false })
const { mids } = useFollows()
const authors = computed(() => data.value?.items ?? [])

const sort = ref<SortKey>('recent')
const sorts: SegmentedOption<SortKey>[] = [
  { value: 'recent', label: '最近关注' },
  { value: 'fans', label: '粉丝' },
  { value: 'rate7', label: '7 日变化' },
  { value: 'rate1', label: '1 日变化' },
]
const sorted = computed(() => {
  const key = sort.value
  return key === 'recent'
    ? authors.value
    : authors.value.toSorted((a, b) => (b[key] ?? -Infinity) - (a[key] ?? -Infinity))
})
</script>

<template>
  <AppPage title="我的关注" :meta="mids?.length ? `${formatCount(mids.length)} 位` : undefined">
    <template v-if="authors.length > 1" #toolbar>
      <RSegmented v-model="sort" :options="sorts" label="排序" />
    </template>

    <AppEmptyState v-if="error" failed title="加载失败" @retry="refresh()" />
    <AppEmptyState v-else-if="data && authors.length === 0" icon="i-jannchie-user-plus" title="还没有关注 UP 主">
      <NuxtLink to="/bilibili" class="btn">
        搜索 UP 主
      </NuxtLink>
    </AppEmptyState>
    <!-- 取消关注后先留在原处，按钮变回「关注」，点错了可以马上加回来 -->
    <BilibiliAuthorGrid v-else :items="sorted" :pending="!data" :skeleton="mids?.length || 12" wide>
      <template #note="{ item }">
        <span class="list-row__sub num">{{ formatCount(item.fans) }} 粉丝</span>
        <span class="list-row__sub num">
          7 日 <span :class="trendClass(item.rate7)">{{ formatDelta(item.rate7) }}</span>
          · 1 日 <span :class="trendClass(item.rate1)">{{ formatDelta(item.rate1) }}</span>
        </span>
      </template>
      <template #action="{ item }">
        <BilibiliFollowButton :mid="item.mid" compact />
      </template>
    </BilibiliAuthorGrid>
  </AppPage>
</template>
