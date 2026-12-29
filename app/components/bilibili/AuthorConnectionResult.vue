<script setup lang="ts">
import type { AuthorConnection } from '~~/lib/author-connection'
import { computed } from 'vue'

const props = defineProps<{ from: string, to: string }>()

const { data, status, error, refresh } = useLazyFetch<AuthorConnection>(
  () => `/api/bilibili/author/${encodeURIComponent(props.from)}/connection`,
  { query: { to: props.to }, server: false },
)
const isLoading = computed(() => status.value === 'idle' || status.value === 'pending')

const title = computed(() => {
  const degree = data.value?.degree
  if (!degree) {
    return '未找到互关路径'
  }
  return degree === 1 ? '1 度 · 互相关注' : `${degree} 度`
})

const note = computed(() => {
  const result = data.value
  if (!result || result.degree === 1) {
    return ''
  }
  if (result.degree === 2) {
    return `${formatCount(result.pathCount)} 位共同互关`
  }
  if (result.degree) {
    return `${formatCount(result.pathCount)} 条最短路径`
  }
  const counts = [result.from, result.to].map(author => `${authorName(author)} ${formatCount(author.mutualCount)} 位`)
  return `查到的互关：${counts.join('，')}。关注列表未公开或粉丝不到一万的查不全`
})

// 2 度的路径首尾都一样，只列中间的人
const commonMutuals = computed(() => data.value?.degree === 2
  ? data.value.paths.map(([, item]) => ({ ...item!, note: item!.fans === null ? undefined : `${formatCount(item!.fans)} 粉丝` }))
  : [])

// 不是互关时，单向关注另外说明
const oneWay = computed(() => {
  const result = data.value
  if (!result || result.degree === 1 || result.from.follows === result.to.follows) {
    return ''
  }
  const [source, target] = result.from.follows ? [result.from, result.to] : [result.to, result.from]
  return `${authorName(source)}关注了${authorName(target)}`
})
</script>

<template>
  <div v-if="isLoading" class="grid gap-3" aria-busy="true">
    <span class="skeleton h-5 w-20" />
    <span class="skeleton h-8 w-80 max-w-full" />
  </div>
  <AppEmptyState v-else-if="error" failed title="互关距离加载失败" @retry="refresh()" />
  <div v-else-if="data">
    <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <strong class="num text-lg font-medium">{{ title }}</strong>
      <span v-if="note" class="num text-sm text-text-3">{{ note }}</span>
      <span v-if="oneWay" class="text-sm text-text-2">{{ oneWay }}</span>
    </div>
    <div v-if="commonMutuals.length > 0" class="mt-3">
      <BilibiliAuthorGrid :items="commonMutuals" />
    </div>
    <ul v-else-if="data.degree !== 1 && data.paths.length > 0" class="m-0 mt-3 grid list-none gap-3 p-0">
      <li v-for="path in data.paths" :key="path.map(item => item.mid).join('-')">
        <ol class="m-0 flex flex-wrap list-none items-center gap-x-1 gap-y-1 p-0">
          <li v-for="(item, index) in path" :key="item.mid" class="flex min-w-0 max-w-full items-center gap-1">
            <span v-if="index > 0" class="i-jannchie-chevron-right shrink-0 text-text-3" aria-hidden="true" />
            <!-- 起点就是当前页，不做成链接 -->
            <span v-if="index === 0" class="flex min-w-0 items-center gap-2 text-sm">
              <AppAvatar :src="item.face" :name="authorName(item)" size="sm" />
              <span class="min-w-0 max-w-40 truncate">{{ authorName(item) }}</span>
            </span>
            <NuxtLink v-else :to="authorLink(item.mid)" class="btn btn--ghost min-w-0 gap-2">
              <AppAvatar :src="item.face" :name="authorName(item)" size="sm" />
              <span class="min-w-0 max-w-40 truncate">{{ authorName(item) }}</span>
            </NuxtLink>
          </li>
        </ol>
      </li>
    </ul>
  </div>
</template>
