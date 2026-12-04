<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { authClient } from '~~/lib/client'

const session = authClient.useSession()
const { count: onlineCount } = useOnlineCount()
const { navDrawerOpen, panelDrawerOpen, paletteOpen, closeDrawers, openPalette } = useAppShell()
const route = useRoute()
const router = useRouter()
const nuxtApp = useNuxtApp()
const lastDailyLoginUserId = ref<string | null>(null)

const onlineCountLabel = computed(() => {
  if (onlineCount.value === null) {
    return '--'
  }
  return Math.max(0, onlineCount.value).toString()
})

// 侧栏折叠 / 面板开合、上次的登录态在首次绘制前就还原，避免加载后布局跳一下
useHead({
  script: [
    { key: 'zr-shell-boot', innerHTML: shellBootScript, tagPosition: 'head' },
    { key: 'zr-auth-boot', innerHTML: authBootScript, tagPosition: 'head' },
  ],
})

const isDrawerOpen = computed(() => navDrawerOpen.value || panelDrawerOpen.value)

// —— 内容区自己滚动：换页回到顶部，浏览器前进 / 后退时还原到离开时的位置 ——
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

// —— 全局快捷键：Ctrl / ⌘ + K 打开命令面板，Esc 收起抽屉 ——
function onGlobalKeydown(event: KeyboardEvent): void {
  if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    if (paletteOpen.value) {
      paletteOpen.value = false
    }
    else {
      openPalette()
    }
    return
  }
  if (event.key === 'Escape' && isDrawerOpen.value && !paletteOpen.value) {
    closeDrawers()
  }
}

onMounted(() => {
  globalThis.addEventListener('popstate', onPopState)
  globalThis.addEventListener('keydown', onGlobalKeydown)
  watch(
    () => session.value?.data?.user?.id,
    async (userId) => {
      if (!userId) {
        lastDailyLoginUserId.value = null
        return
      }
      if (lastDailyLoginUserId.value === userId) {
        return
      }
      lastDailyLoginUserId.value = userId
      try {
        // 领到奖励时响应里带 creditChange，由 $fetch 层统一弹提示
        await $fetch('/api/user/daily-login', { method: 'post' })
      }
      catch (error) {
        console.error('Failed to sync daily login reward.', error)
      }
    },
    { immediate: true },
  )
})

onBeforeUnmount(() => {
  removeBeforeEach()
  removePageFinish()
  globalThis.removeEventListener('popstate', onPopState)
  globalThis.removeEventListener('keydown', onGlobalKeydown)
})

// 换页后收起抽屉和命令面板
watch(
  () => route.path,
  () => {
    closeDrawers()
    paletteOpen.value = false
  },
)
</script>

<template>
  <!--
    应用外壳：左侧导航 | 顶栏 + 内容区（独立滚动）| 右侧面板（评论 / 赞助者）
    窄于 1024：导航变抽屉、底部出现标签栏；窄于 1280：右侧面板变抽屉
  -->
  <div class="zr-app">
    <a href="#zr-main" class="zr-skip">跳到主要内容</a>
    <AppSidebar :online-label="onlineCountLabel" />
    <div class="zr-app-main">
      <AppTopbar />
      <main id="zr-main" ref="scrollerRef" class="zr-app-scroll text-autopsace" tabindex="-1">
        <div class="zr-app-content">
          <slot />
        </div>
        <AppFooter :online-label="onlineCountLabel" />
      </main>
      <AppTabbar />
    </div>
    <AppInspector />
    <Transition name="zr-fade">
      <button
        v-if="isDrawerOpen"
        type="button"
        class="zr-scrim"
        tabindex="-1"
        aria-label="关闭面板"
        @click="closeDrawers"
      />
    </Transition>
    <AppCommandPalette />
  </div>
</template>

<style>
.zr-app { display: flex; width: 100%; height: 100vh; height: 100dvh; overflow: hidden; background: var(--auxline-page); color: var(--auxline-fg); }
.zr-app-main { display: flex; min-width: 0; min-height: 0; flex: 1; flex-direction: column; }
/* 内容区：唯一的纵向滚动容器 */
.zr-app-scroll { display: flex; min-height: 0; flex: 1; flex-direction: column; overflow-x: hidden; overflow-y: auto; overscroll-behavior: contain; outline: none; }
/* 页面内的多列布局按这个容器的宽度响应 */
.zr-app-content { display: flex; flex: 1 0 auto; flex-direction: column; container: content / inline-size; }
@media (min-width: 1024px) and (pointer: fine) {
  .zr-app-scroll { scrollbar-gutter: stable; }
}

/* 键盘用户的「跳到主要内容」：平时藏在视口外，聚焦时出现 */
.zr-skip {
  position: fixed; top: 8px; left: 8px; z-index: 80; padding: 8px 12px; border-radius: var(--zr-radius);
  background: var(--zr-accent); color: var(--zr-accent-fg); font-size: 13px; transform: translateY(-200%);
}
.zr-skip:focus { transform: none; }

/* 抽屉背后的遮罩 */
/* 写成 button.zr-scrim：重置样式会把 <button> 的底色清成透明，单类名压不过 */
button.zr-scrim { position: fixed; inset: 0; z-index: 40; background: var(--zr-scrim); cursor: default; }
.zr-fade-enter-active, .zr-fade-leave-active { transition: opacity var(--zr-dur) ease; }
.zr-fade-enter-from, .zr-fade-leave-to { opacity: 0; }
</style>
