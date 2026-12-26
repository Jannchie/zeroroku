<script setup lang="ts">
import { RMenuHost, RToastHost, useScheme } from '@roku-ui/vue'

// 沿用旧版的键名，已经选过的亮暗不丢；首屏由 server/plugins/extend-html.ts 的脚本先定好
useScheme({ storageKey: 'scheme' })
</script>

<template>
  <NuxtLoadingIndicator color="var(--accent)" :height="2" :throttle="120" />
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
  <ClientOnly>
    <RToastHost />
    <RMenuHost />
  </ClientOnly>
</template>
