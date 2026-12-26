<script setup lang="ts">
// 服务条款、隐私政策、退款政策共用的排版：标题 + 更新日期 + 阅读宽度的正文，三份之间用标签切换
defineProps<{
  title: string
  updatedAt: string
}>()

const policyLinks = [
  { label: '服务条款', to: '/terms' },
  { label: '隐私政策', to: '/privacy' },
  { label: '退款政策', to: '/refund' },
]
</script>

<template>
  <AppPage :title="title" :meta="`${updatedAt} 更新`" reading>
    <template #toolbar>
      <nav class="tabs__list" aria-label="相关政策">
        <NuxtLink v-for="link in policyLinks" :key="link.to" :to="link.to" class="tabs__tab">
          {{ link.label }}
        </NuxtLink>
      </nav>
    </template>
    <article class="prose">
      <slot />
    </article>
  </AppPage>
</template>
