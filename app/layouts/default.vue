<script setup lang="ts">
import { useHotkey, useSidebar } from '@roku-ui/vue'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { authClient } from '~~/lib/client'

const session = authClient.useSession()
const { panelDrawerOpen, paletteOpen, showComments } = useAppShell()
const sidebar = useSidebar()
const route = useLiveRoute()
const router = useRouter()
const nuxtApp = useNuxtApp()
const { setFollowOwner } = useFollows()

useHead({
  script: [{ key: 'zr-shell-boot', innerHTML: shellBootScript, tagPosition: 'head' }],
})

useHotkey('mod+k', () => {
  paletteOpen.value = true
})

// 手机底部标签栏：三个常用板块 + 评论 + 更多（完整导航的抽屉）
const tabs = [
  { label: '首页', to: '/', icon: 'i-jannchie-home', prefixes: [] },
  { label: 'UP 主', to: '/bilibili', icon: 'i-jannchie-users', prefixes: ['/bilibili/author/'] },
  { label: '榜单', to: '/bilibili/rank', icon: 'i-jannchie-trophy', prefixes: ['/bilibili/rank/', '/bilibili/live/rank'] },
]
function isTabActive(tab: typeof tabs[number]): boolean {
  return route.path === tab.to || tab.prefixes.some(prefix => route.path.startsWith(prefix))
}

// 滚动发生在面板里：换页回到顶部，浏览器前进 / 后退时还原到离开时的位置
const scrollerRef = ref<HTMLElement | null>(null)
const scrollPositions = new Map<string, number>()
let isHistoryNavigation = false
let lastScrolledPath = route.fullPath

function onPopState(): void {
  isHistoryNavigation = true
}

function restoreScroll(): void {
  const scroller = scrollerRef.value
  const path = route.fullPath
  if (!scroller || path === lastScrolledPath) {
    return
  }
  lastScrolledPath = path
  scroller.scrollTop = isHistoryNavigation ? (scrollPositions.get(path) ?? 0) : 0
  isHistoryNavigation = false
}

const removeBeforeEach = router.beforeEach((_to, from) => {
  if (scrollerRef.value) {
    scrollPositions.set(from.fullPath, scrollerRef.value.scrollTop)
  }
})
const removePageFinish = nuxtApp.hook('page:finish', restoreScroll)

const userId = computed(() => session.value?.data?.user?.id)
let lastDailyLoginUserId: string | undefined

onMounted(() => {
  globalThis.addEventListener('popstate', onPopState)
  watch([() => session.value?.isPending, userId], ([pending, id]) => {
    if (pending === false) {
      rememberAuth(Boolean(id))
    }
  }, { immediate: true })
  watch(userId, id => setFollowOwner(id ? String(id) : null), { immediate: true })
  watch(userId, async (id) => {
    if (!id || lastDailyLoginUserId === id) {
      lastDailyLoginUserId = id
      return
    }
    lastDailyLoginUserId = id
    try {
      // 领到奖励时响应里带 creditChange，由 $fetch 层统一弹提示
      await $fetch('/api/user/daily-login', { method: 'post' })
    }
    catch (error) {
      console.error('Failed to sync daily login reward.', error)
    }
  }, { immediate: true })
})

onBeforeUnmount(() => {
  removeBeforeEach()
  removePageFinish()
  globalThis.removeEventListener('popstate', onPopState)
})

watch(() => route.path, () => {
  sidebar.close()
  panelDrawerOpen.value = false
  paletteOpen.value = false
})
</script>

<template>
  <!-- 侧栏 | 页面 | 评论栏。窄于 1280 时评论栏是抽屉；窄于 768 时侧栏也是抽屉，底部出现标签栏 -->
  <div class="shell">
    <a class="skip-link" href="#main">跳到主要内容</a>
    <AppSidebar />
    <main id="main" ref="scrollerRef" class="shell__panel" tabindex="-1">
      <slot />
    </main>
    <AppCommentPane />
    <div class="shell__bottom md:hidden">
      <nav class="tabbar" aria-label="底部导航">
        <NuxtLink
          v-for="tab in tabs"
          :key="tab.to"
          :to="tab.to"
          class="tabbar__item"
          :aria-current="isTabActive(tab) ? 'page' : undefined"
        >
          <span :class="tab.icon" aria-hidden="true" />
          {{ tab.label }}
        </NuxtLink>
        <button type="button" class="tabbar__item" aria-haspopup="dialog" @click="showComments">
          <span class="i-jannchie-chats" aria-hidden="true" />
          评论
        </button>
        <button type="button" class="tabbar__item" aria-haspopup="dialog" @click="sidebar.show">
          <span class="i-jannchie-menu" aria-hidden="true" />
          更多
        </button>
      </nav>
    </div>
  </div>
  <ClientOnly>
    <AppCommandPalette />
  </ClientOnly>
</template>
