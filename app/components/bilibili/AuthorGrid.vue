<script setup lang="ts" generic="T extends AuthorRef & { note?: string }">
// 多列排开的 UP 主：头像、名字和小字。「大家都在看」「关注 TA 的 UP 主」「我的关注」等共用
defineProps<{
  items: readonly T[]
  pending?: boolean
  /** 骨架的个数：和真实个数一致时，数据回来页面高度不变 */
  skeleton?: number
  /** 名字下有两行小字、右侧有操作，列更宽 */
  wide?: boolean
}>()
defineSlots<{
  /** 名字下面的小字，默认是 note 一行 */
  note?: (props: { item: T }) => unknown
  /** 行尾的操作 */
  action?: (props: { item: T }) => unknown
}>()
</script>

<template>
  <ul class="author-grid" :class="{ 'author-grid--wide': wide }" :aria-busy="pending">
    <template v-if="pending">
      <li v-for="index in skeleton" :key="index" class="list-row" aria-hidden="true">
        <span class="skeleton h-8 w-8 shrink-0 rounded-full" />
        <span class="list-row__main grid gap-2">
          <span class="skeleton h-3 w-20 max-w-full" />
          <span class="skeleton h-2.5 w-12" />
          <span v-if="wide" class="skeleton h-2.5 w-28 max-w-full" />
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
          <slot name="note" :item="item">
            <span v-if="item.note" class="list-row__sub num">{{ item.note }}</span>
          </slot>
        </div>
        <!-- 名字的链接铺满整行，操作要浮在它上面 -->
        <div v-if="$slots.action" class="relative z-1">
          <slot name="action" :item="item" />
        </div>
      </li>
    </template>
  </ul>
</template>

<style>
/* 和 .list 一样向两侧探出 8px，文字与标题左对齐 */
.author-grid { --col: 10rem; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, var(--col)), 1fr)); gap: 1px 0.25rem; margin: 0 -0.5rem; padding: 0; list-style: none; }
.author-grid--wide { --col: 17rem; }
</style>
