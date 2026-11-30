<script setup lang="ts">
import { useRoute } from 'vue-router'

// 手机底部标签栏（窄于 1024 时出现）：三个常用板块 + 评论 + 更多（打开完整导航抽屉）
const route = useRoute()
const { navDrawerOpen, panelDrawerOpen, togglePanel } = useAppShell()

const tabs = [
  { label: '首页', to: '/', icon: 'i-heroicons-home', isActive: (path: string) => path === '/' },
  {
    label: 'UP 主',
    to: '/bilibili',
    icon: 'i-heroicons-user-group',
    isActive: (path: string) => path === '/bilibili' || path.startsWith('/bilibili/author/'),
  },
  {
    label: '榜单',
    to: '/bilibili/rank',
    icon: 'i-heroicons-trophy',
    isActive: (path: string) => path.startsWith('/bilibili/rank') || path.startsWith('/bilibili/live/rank') || path === '/rank',
  },
]

function toggleNavDrawer(): void {
  panelDrawerOpen.value = false
  navDrawerOpen.value = !navDrawerOpen.value
}
</script>

<template>
  <nav class="zr-tabbar" aria-label="底部导航">
    <NuxtLink
      v-for="tab in tabs"
      :key="tab.to"
      :to="tab.to"
      class="zr-tabbar-item"
      :aria-current="tab.isActive(route.path) ? 'page' : undefined"
    >
      <span class="h-6 w-6" :class="tab.icon" aria-hidden="true" />
      <span>{{ tab.label }}</span>
    </NuxtLink>
    <button
      type="button"
      class="zr-tabbar-item"
      aria-haspopup="dialog"
      aria-controls="zr-inspector"
      :aria-expanded="panelDrawerOpen"
      @click="togglePanel('comments')"
    >
      <span class="h-6 w-6 i-heroicons-chat-bubble-left-right" aria-hidden="true" />
      <span>评论</span>
    </button>
    <button
      type="button"
      class="zr-tabbar-item"
      aria-haspopup="dialog"
      aria-controls="zr-nav"
      :aria-expanded="navDrawerOpen"
      @click="toggleNavDrawer"
    >
      <span class="h-6 w-6 i-heroicons-bars-3" aria-hidden="true" />
      <span>更多</span>
    </button>
  </nav>
</template>

<style>
.zr-tabbar {
  position: relative; z-index: 30; display: none; flex: none; align-items: stretch;
  height: calc(var(--zr-tabbar-h) + env(safe-area-inset-bottom)); padding-bottom: env(safe-area-inset-bottom);
  border-top: 1px solid var(--auxline-line); background: var(--auxline-bg);
}
.zr-tabbar-item {
  display: flex; min-width: 0; flex: 1; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
  font-size: 11px; line-height: 1.2; color: var(--auxline-fg-muted); cursor: pointer; transition: color var(--zr-dur-fast);
  -webkit-tap-highlight-color: transparent;
}
.zr-tabbar-item:active { color: var(--auxline-fg); }
.zr-tabbar-item[aria-current='page'], .zr-tabbar-item[aria-expanded='true'] { color: var(--zr-accent); font-weight: 600; }
.zr-tabbar-item:focus-visible { outline-offset: -4px; }
@media (max-width: 1023px) {
  .zr-tabbar { display: flex; }
}
</style>
