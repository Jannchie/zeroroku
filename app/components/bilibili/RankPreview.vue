<script setup lang="ts">
import { computed } from 'vue'

// 首页用的榜单预览：取现有榜单接口的前几名，点「查看全部」去完整榜单。
// 不带面板外框，直接排在页面上：标题行下面一条线，行悬停时才有底
// 只在浏览器端懒加载，不拖慢首页的服务端渲染
interface RankPreviewItem {
  mid: string
  name: string | null
  face: string | null
  [key: string]: string | number | null
}

interface RankPreviewResponse {
  items: RankPreviewItem[]
}

const props = withDefaults(defineProps<{
  title: string
  to: string
  apiUrl: string
  valueKey: string
  showSign?: boolean
  limit?: number
}>(), {
  showSign: false,
  limit: 5,
})

const { data, status, error, refresh } = useLazyFetch<RankPreviewResponse>(() => props.apiUrl, {
  server: false,
  watch: false,
})

// 数据只在浏览器端取：服务端和首帧的 status 都是 idle，同样渲染骨架，水合时内容对得上
const showSkeleton = computed(() => status.value === 'idle' || status.value === 'pending')

const items = computed(() => (data.value?.items ?? []).slice(0, props.limit))
const formatter = new Intl.NumberFormat('zh-CN', props.showSign ? { signDisplay: 'exceptZero' } : {})

function parseNumber(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined) {
    return null
  }
  const parsed = typeof value === 'number' ? value : Number.parseFloat(value)
  return Number.isFinite(parsed) ? parsed : null
}

function formatValue(value: string | number | null | undefined): string {
  const parsed = parseNumber(value)
  return parsed === null ? '--' : formatter.format(parsed)
}

function trendClass(value: string | number | null | undefined): string {
  const parsed = parseNumber(value)
  if (!props.showSign || !parsed) {
    return ''
  }
  return parsed > 0 ? 'zr-up' : 'zr-down'
}

function displayName(item: RankPreviewItem): string {
  return item.name && item.name.trim().length > 0 ? item.name : `UP ${item.mid}`
}
</script>

<template>
  <section class="zr-preview">
    <div class="zr-preview-head">
      <h2 class="zr-section-title">
        {{ props.title }}
      </h2>
      <NuxtLink :to="props.to" class="zr-btn zr-btn--solid zr-btn--xs -mr-2">
        查看全部
        <span class="zr-icon i-heroicons-chevron-right" aria-hidden="true" />
      </NuxtLink>
    </div>
    <template v-if="showSkeleton">
      <div v-for="index in props.limit" :key="index" class="zr-row" aria-hidden="true">
        <span class="zr-skel ml-2 h-3 w-5 rounded" />
        <span class="zr-skel h-7 w-7 shrink-0 rounded-full" />
        <span class="flex-1"><span class="zr-skel block h-3.5 w-28 max-w-full rounded" /></span>
        <span class="zr-skel h-3.5 w-16 rounded" />
      </div>
    </template>
    <AuxlineEmpty v-else-if="error" compact tone="error" title="榜单加载失败">
      <AuxlineBtn size="sm" variant="outline" @click="refresh()">
        重试
      </AuxlineBtn>
    </AuxlineEmpty>
    <AuxlineEmpty v-else-if="items.length === 0" compact icon="i-heroicons-trophy" title="暂无数据" />
    <template v-else>
      <NuxtLink
        v-for="(item, index) in items"
        :key="item.mid"
        :to="`/bilibili/author/${encodeURIComponent(item.mid)}`"
        class="zr-row zr-row-link"
      >
        <span class="zr-rank" :data-top="index < 3 ? '' : undefined">{{ index + 1 }}</span>
        <AuxlineAvatar :src="item.face" :name="displayName(item)" :size="28" />
        <span class="zr-row-name min-w-0 flex-1 truncate">{{ displayName(item) }}</span>
        <span class="zr-row-value shrink-0" :class="trendClass(item[props.valueKey])">{{ formatValue(item[props.valueKey]) }}</span>
      </NuxtLink>
    </template>
  </section>
</template>

<style>
.zr-preview { min-width: 0; }
.zr-preview-head {
  display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 40px; margin-bottom: 4px;
  border-bottom: 1px solid var(--auxline-line-strong);
}
.zr-preview .zr-section-title { font-size: 15px; }
/* 行向两侧各探出 8px，文字仍和标题左对齐，悬停底色有呼吸 */
.zr-preview .zr-row { min-height: 44px; margin: 0 -8px; padding: 4px 8px; border-bottom: 0; border-radius: var(--zr-radius); }
.zr-preview .zr-row-link:hover { background: var(--auxline-bg-hover); }
.zr-preview .zr-row-link:active { background: var(--zr-bg-active); }
.zr-preview .zr-rank { width: 20px; text-align: center; }
</style>
