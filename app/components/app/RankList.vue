<script setup lang="ts">
import { computed } from 'vue'

// 一列可点开的行：名次、头像、名字、数值。粉丝榜、直播榜、观测者榜、首页预览和搜索结果都用它
export interface RankRow {
  id: string
  name: string
  /** 缺省时不画头像 */
  face?: string | null
  to?: string
  /** 名字下面一行 */
  sub?: string
  /** 名字下面一行是外链 */
  subHref?: string
  value: string
  /** 数值下面一行 */
  note?: string
  /** 数值的着色类名 */
  tone?: string
  /** 用来画比例条的原始数值，按本列最大的那个归一 */
  amount?: number
}

const props = withDefaults(defineProps<{
  rows: readonly RankRow[]
  pending?: boolean
  error?: unknown
  /** 不排名次：搜索结果 */
  unranked?: boolean
  /** 骨架的行数：和真实行数一致时，数据回来页面高度不变 */
  skeleton?: number
  /** 骨架里名字、数值各有没有第二行 */
  twoLine?: boolean
  emptyTitle?: string
  emptyIcon?: string
}>(), {
  skeleton: 10,
  emptyTitle: '暂无数据',
})
defineEmits<{ retry: [] }>()

const peak = computed(() => Math.max(0, ...props.rows.map(row => Math.abs(row.amount ?? 0))))
const hasBars = computed(() => peak.value > 0)

function share(row: RankRow): string {
  return `${peak.value > 0 ? Math.abs(row.amount ?? 0) / peak.value * 100 : 0}%`
}
</script>

<template>
  <ol v-if="pending" class="list" aria-busy="true">
    <li v-for="index in skeleton" :key="index" class="list-row" aria-hidden="true">
      <span v-if="!unranked" class="list-row__index" />
      <span class="skeleton h-8 w-8 shrink-0 rounded-full" />
      <span class="list-row__main grid gap-2">
        <span class="skeleton h-3 w-32 max-w-full" />
        <span v-if="twoLine" class="skeleton h-2.5 w-20 max-w-full" />
      </span>
      <span class="skeleton h-3 w-16" />
    </li>
  </ol>
  <AppEmptyState v-else-if="error" failed title="加载失败" @retry="$emit('retry')" />
  <AppEmptyState v-else-if="rows.length === 0" :icon="emptyIcon" :title="emptyTitle" />
  <ol v-else class="list">
    <li v-for="(row, index) in rows" :key="row.id" class="list-row rank-row">
      <span v-if="!unranked" class="list-row__index">{{ index + 1 }}</span>
      <AppAvatar :src="row.face" :name="row.name" />
      <div class="list-row__main">
        <NuxtLink v-if="row.to" :to="row.to" class="list-row__title row-link">
          {{ row.name }}
        </NuxtLink>
        <span v-else class="list-row__title">{{ row.name }}</span>
        <a v-if="row.sub && row.subHref" :href="row.subHref" target="_blank" rel="noopener noreferrer" class="list-row__sub rank-row__link">{{ row.sub }}</a>
        <span v-else-if="row.sub" class="list-row__sub">{{ row.sub }}</span>
      </div>
      <span v-if="hasBars" class="rank-row__bar" aria-hidden="true">
        <span class="rank-row__fill" :style="{ width: share(row) }" />
      </span>
      <div class="rank-row__value num">
        <span class="font-medium" :class="row.tone || 'text-text'">{{ row.value }}</span>
        <span v-if="row.note" class="text-xs text-text-3">{{ row.note }}</span>
      </div>
    </li>
  </ol>
</template>

<style>
.rank-row { position: relative; }
.rank-row__link { position: relative; z-index: 1; width: fit-content; max-width: 100%; text-decoration: none; }
.rank-row__link:hover { color: var(--text); }
.rank-row__bar { display: none; flex: none; width: clamp(6rem, 24cqw, 16rem); height: 0.25rem; }
.rank-row__fill { display: block; height: 100%; border-radius: var(--radius-full); background: var(--text-3); }
.rank-row__value { display: flex; flex: none; flex-direction: column; align-items: flex-end; font-size: 0.875rem; line-height: 1.4; }
@container content (min-width: 40rem) {
  .rank-row__bar { display: block; }
  .rank-row__bar + .rank-row__value { min-width: 9rem; }
}
</style>
