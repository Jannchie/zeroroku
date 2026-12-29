<script setup lang="ts">
// 多列排开的 UP 主：头像、名字和一行小字。「大家都在看」「关注 TA 的 UP 主」等共用
defineProps<{
  items: readonly (AuthorRef & { note?: string })[]
  pending?: boolean
  /** 骨架的个数：和真实个数一致时，数据回来页面高度不变 */
  skeleton?: number
}>()
</script>

<template>
  <ul class="author-grid" :aria-busy="pending">
    <template v-if="pending">
      <li v-for="index in skeleton" :key="index" class="list-row" aria-hidden="true">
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
          <span v-if="item.note" class="list-row__sub num">{{ item.note }}</span>
        </div>
      </li>
    </template>
  </ul>
</template>

<style>
/* 和 .list 一样向两侧探出 8px，文字与标题左对齐 */
.author-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr)); gap: 1px 0.25rem; margin: 0 -0.5rem; padding: 0; list-style: none; }
</style>
