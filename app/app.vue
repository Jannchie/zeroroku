<script setup lang="ts">
</script>

<template>
  <!-- 顶部一条细进度线：页面切换时出现；颜色等变量见 assets/css/tokens.css -->
  <NuxtLoadingIndicator color="var(--zr-accent)" :height="2" :throttle="120" />
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
  <ClientOnly>
    <AuxlineToaster />
  </ClientOnly>
</template>
