<script setup lang="ts">
import { RButton, useScheme } from '@roku-ui/vue'
import type { NuxtError } from '#app'
import { computed } from 'vue'

// 全站错误页（404 / 500 等）：不套应用外壳，只有居中的一列，保证外壳本身出错时也能显示
const props = defineProps<{
  error: NuxtError
}>()

// 这一页不经过布局，自己初始化主题（读本地设置 / 跟随系统）
useScheme({ storageKey: 'scheme' })

const isNotFound = computed(() => props.error?.statusCode === 404)
const title = computed(() => (isNotFound.value ? '页面不存在' : '页面出错了'))
const description = computed(() => {
  if (isNotFound.value) {
    return '地址可能写错了，或者页面已经移走。'
  }
  return '服务暂时不可用，请稍后再试。'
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
  <main class="error-page">
    <div class="empty-state">
      <span class="num text-sm text-text-3">{{ props.error?.statusCode ?? 500 }}</span>
      <h1 class="page-title">
        {{ title }}
      </h1>
      <p class="empty-text">
        {{ description }}
      </p>
      <div class="flex gap-2">
        <RButton variant="primary" @click="goHome">
          回到首页
        </RButton>
        <RButton v-if="!isNotFound" @click="reload">
          重新加载
        </RButton>
      </div>
    </div>
  </main>
</template>

<style>
.error-page { display: grid; place-items: center; min-height: 100dvh; background: var(--surface); }
</style>
