<script setup lang="ts">
// 服务条款、隐私政策、退款政策共用的排版：页头 + 生效日期 + 正文，装在一张阅读宽度的面板里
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
  <section class="zr-page zr-page--narrow">
    <AuxlinePageHeader :title="title">
      <template #actions>
        <span class="zr-tag">最近更新 {{ updatedAt }}</span>
      </template>
    </AuxlinePageHeader>
    <div class="zr-panel">
      <article class="zr-prose">
        <slot />
      </article>
      <nav class="zr-panel-foot flex flex-wrap gap-x-4 gap-y-1" aria-label="相关政策">
        <NuxtLink v-for="link in policyLinks" :key="link.to" :to="link.to" class="zr-link">
          {{ link.label }}
        </NuxtLink>
      </nav>
    </div>
  </section>
</template>
