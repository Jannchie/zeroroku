<script setup lang="ts">
// 登录 / 注册 / 找回密码等页面的那一列：回首页的品牌、标题、表单
defineProps<{
  title: string
  subtitle?: string
}>()
</script>

<template>
  <div class="auth-panel">
    <NuxtLink to="/" class="auth-panel__brand">
      <AppBrandMark />
      ZeroRoku
    </NuxtLink>
    <header>
      <h1 class="page-title">
        {{ title }}
      </h1>
      <p v-if="subtitle" class="m-0 mt-1 text-sm text-text-2">
        {{ subtitle }}
      </p>
    </header>
    <slot />
  </div>
</template>

<style>
.auth-panel { display: grid; gap: 1.25rem; width: 100%; max-width: 21rem; }
.auth-panel__brand { display: inline-flex; align-items: center; gap: 0.625rem; width: fit-content; font-size: 0.875rem; font-weight: 500; color: var(--text); text-decoration: none; }
.auth-form { display: grid; gap: 0.875rem; }
</style>
