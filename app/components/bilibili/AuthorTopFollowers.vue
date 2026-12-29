<script setup lang="ts">
import { TOP_FOLLOWERS_LIMIT } from '~~/lib/author-connection'
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'

// UP 主页的「关注 TA 的 UP 主」：粉丝最多的二十位。第一次查要等几秒，滚动到这里才取
const props = defineProps<{ mid: string }>()

const { data, status, error, refresh } = useLazyFetch<{ items: AuthorSearchItem[] }>(
  () => `/api/bilibili/author/${encodeURIComponent(props.mid)}/top-followers`,
  { server: false, immediate: false },
)
const isLoading = computed(() => status.value === 'idle' || status.value === 'pending')
const items = computed(() => (data.value?.items ?? []).map(item => ({ ...item, note: `${formatCount(item.fans)} 粉丝` })))

const section = useTemplateRef<HTMLElement>('section')
let observer: IntersectionObserver | undefined
onMounted(() => {
  observer = new IntersectionObserver((entries) => {
    if (entries.some(entry => entry.isIntersecting)) {
      observer?.disconnect()
      void refresh()
    }
  })
  observer.observe(section.value!)
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <section ref="section" class="section">
    <div class="section-head">
      <h2 class="section-title">
        关注 TA 的 UP 主
      </h2>
      <span class="text-xs text-text-3">粉丝最多的 {{ TOP_FOLLOWERS_LIMIT }} 位</span>
    </div>
    <AppEmptyState v-if="error && !isLoading" failed title="加载失败" @retry="refresh()" />
    <AppEmptyState v-else-if="!isLoading && items.length === 0" icon="i-jannchie-users" title="未找到粉丝过万的关注者" />
    <BilibiliAuthorGrid v-else :items="items" :pending="isLoading" :skeleton="TOP_FOLLOWERS_LIMIT" />
  </section>
</template>
