<script setup lang="ts">
// 内容区底部的一行：版权 + 站点与法律链接。导航主入口在侧栏，这里是补全
const props = defineProps<{
  onlineLabel: string
}>()

const links = [
  { label: '关于本站', to: '/open-letter' },
  { label: '更新日志', to: '/changelog' },
  { label: '赞助者', to: '/sponsors' },
  { label: '设置', to: '/settings' },
  { label: '服务条款', to: '/terms' },
  { label: '隐私政策', to: '/privacy' },
  { label: '退款政策', to: '/refund' },
]
const year = new Date().getFullYear()
</script>

<template>
  <footer class="zr-footer">
    <p class="flex items-center gap-2">
      <span>© {{ year }} ZeroRoku</span>
      <span aria-hidden="true">·</span>
      <span class="inline-flex items-center gap-1.5">
        <span class="zr-dot text-[var(--zr-success)]" aria-hidden="true" />
        在线 {{ props.onlineLabel }}
      </span>
    </p>
    <nav class="flex flex-wrap items-center gap-x-4 gap-y-1" aria-label="站点链接">
      <NuxtLink v-for="link in links" :key="link.to" :to="link.to" class="zr-footer-link">
        {{ link.label }}
      </NuxtLink>
      <a
        href="https://github.com/Jannchie/zeroroku"
        target="_blank"
        rel="noreferrer"
        class="zr-footer-link"
      >GitHub</a>
    </nav>
  </footer>
</template>

<style>
.zr-footer {
  display: flex; flex: none; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 24px;
  width: 100%; max-width: var(--zr-page-max); margin: 0 auto; padding: 12px var(--zr-gutter) 20px;
  font-size: 12px; color: var(--auxline-fg-muted);
}
.zr-footer-link { border-radius: var(--zr-radius-xs); transition: color var(--zr-dur-fast); }
.zr-footer-link:hover { color: var(--auxline-fg); }
</style>
