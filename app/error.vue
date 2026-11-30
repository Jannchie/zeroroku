<script setup lang="ts">
import type { NuxtError } from '#app'
import { computed } from 'vue'

// 全站错误页（404 / 500 等）：不套应用外壳，只有一张居中的卡片，保证外壳本身出错时也能显示
const props = defineProps<{
  error: NuxtError
}>()

// 这一页不经过布局，自己初始化主题（读本地设置 / 跟随系统）
useColorScheme()

const isNotFound = computed(() => props.error?.statusCode === 404)
const title = computed(() => (isNotFound.value ? '页面不存在' : '页面出错了'))
const description = computed(() => {
  if (isNotFound.value) {
    return '地址可能写错了，或者这个页面已经被移走。'
  }
  return '服务暂时不可用，稍后再试一次。'
})

useSeoMeta({
  title,
  robots: 'noindex',
})

function goHome(): void {
  void clearError({ redirect: '/' })
}

function reload(): void {
  globalThis.location?.reload()
}
</script>

<template>
  <main class="zr-error">
    <div class="zr-panel zr-error-card">
      <span class="zr-error-mark" aria-hidden="true">
        <img src="/light-icon.svg" alt="" class="zr-logo-light h-5 w-5" width="20" height="20">
        <img src="/dark-icon.svg" alt="" class="zr-logo-dark h-5 w-5" width="20" height="20">
      </span>
      <p class="zr-error-code">
        {{ props.error?.statusCode ?? 500 }}
      </p>
      <h1 class="zr-page-title">
        {{ title }}
      </h1>
      <p class="zr-page-sub">
        {{ description }}
      </p>
      <div class="mt-5 flex flex-wrap justify-center gap-2">
        <AuxlineBtn variant="contrast" @click="goHome">
          回到首页
        </AuxlineBtn>
        <AuxlineBtn v-if="!isNotFound" variant="outline" @click="reload">
          重新加载
        </AuxlineBtn>
      </div>
    </div>
  </main>
</template>

<style>
.zr-error { display: flex; align-items: center; justify-content: center; height: 100%; padding: 24px var(--zr-gutter); overflow-y: auto; background: var(--auxline-page); }
.zr-panel.zr-error-card { display: flex; flex-direction: column; align-items: center; width: 100%; max-width: 400px; padding: 32px 24px; text-align: center; box-shadow: var(--zr-shadow-sm); }
.zr-error-mark {
  display: inline-flex; align-items: center; justify-content: center; width: 40px; height: 40px; margin-bottom: 16px;
  border: 1px solid var(--auxline-line); border-radius: var(--zr-radius-lg); background: var(--auxline-bg-emphasis);
}
.zr-error-code { font-size: 40px; font-weight: 600; line-height: 1.1; letter-spacing: -.02em; color: var(--auxline-fg-muted); }
</style>
