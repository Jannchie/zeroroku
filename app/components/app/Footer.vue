<script setup lang="ts">
const links = [
  { label: '关于本站', to: '/open-letter' },
  { label: '更新日志', to: '/changelog' },
  { label: '赞助者', to: '/sponsors' },
  { label: '积分规则', to: '/credits' },
  { label: '服务条款', to: '/terms' },
  { label: '隐私政策', to: '/privacy' },
  { label: '退款政策', to: '/refund' },
]
const year = new Date().getFullYear()
</script>

<template>
  <footer class="app-footer flex flex-wrap items-center justify-between gap-x-6 gap-y-2 pb-5 pt-3 text-xs text-text-3">
    <span>© {{ year }} ZeroRoku</span>
    <nav class="flex flex-wrap gap-x-4 gap-y-1" aria-label="站点链接">
      <NuxtLink v-for="link in links" :key="link.to" :to="link.to" class="text-inherit no-underline hover:text-text">
        {{ link.label }}
      </NuxtLink>
      <a href="https://github.com/Jannchie/zeroroku" target="_blank" rel="noreferrer" class="text-inherit no-underline hover:text-text">GitHub</a>
    </nav>
  </footer>
</template>
