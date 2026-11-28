<script setup lang="ts">
// 服务条款、隐私政策、退款政策共用的排版：页头 + 生效日期 + 正文
defineProps<{
  title: string
  subtitle: string
  updatedAt: string
}>()
</script>

<template>
  <section class="flex w-full flex-col pb-12">
    <AuxlinePageHeader :title="title" :subtitle="subtitle" />
    <article class="zr-legal flex max-w-2xl flex-col gap-4 px-[var(--zr-gutter)] py-8 text-sm leading-7 text-[var(--auxline-fg-2)]">
      <p class="text-xs text-[var(--auxline-fg-muted)]">
        最近更新：{{ updatedAt }}
      </p>
      <slot />
      <nav class="mt-6 flex flex-wrap gap-4 border-t border-[var(--auxline-line)] pt-4 text-xs" aria-label="相关政策">
        <NuxtLink to="/terms" class="hover:text-[var(--auxline-fg)]">
          服务条款
        </NuxtLink>
        <NuxtLink to="/privacy" class="hover:text-[var(--auxline-fg)]">
          隐私政策
        </NuxtLink>
        <NuxtLink to="/refund" class="hover:text-[var(--auxline-fg)]">
          退款政策
        </NuxtLink>
      </nav>
    </article>
  </section>
</template>

<style>
.zr-legal h2 {
  margin-top: 1rem;
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--auxline-fg);
}
.zr-legal ul {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding-left: 1.25rem;
  list-style: disc;
}
.zr-legal a {
  text-decoration: underline;
  text-underline-offset: 2px;
}
.zr-legal a:hover {
  color: var(--auxline-fg);
}
</style>
