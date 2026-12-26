<script setup lang="ts">
import type { MenuItem } from '@roku-ui/vue'
import { hotkeyLabel, RButton, RSidebar, useMenu, useScheme, vTooltip } from '@roku-ui/vue'
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { authClient } from '~~/lib/client'
import { isNavItemActive, navFooterItems, navGroups } from '~/utils/navigation'

// 侧栏：品牌与在线人数、搜索、导航、最近访问，底部是账号。桌面可以收成一列图标，手机上是抽屉
const RECENT_LIMIT = 6

const route = useRoute()
const menu = useMenu()
const session = authClient.useSession()
const { mode, cycle } = useScheme()
const { navCollapsed, paletteOpen, setNavCollapsed } = useAppShell()
const { recentAuthors } = useRecentAuthors()
const { count: onlineCount } = useOnlineCount()

const recentItems = computed(() => recentAuthors.value.slice(0, RECENT_LIMIT))

// 登录态、亮暗、快捷键的写法都要到浏览器里才知道，挂载后再画
const isMounted = ref(false)
onMounted(() => {
  isMounted.value = true
})

const user = computed(() => (isMounted.value ? session.value?.data?.user ?? null : null))
const isSessionPending = computed(() => !isMounted.value || Boolean(session.value?.isPending))
const displayName = computed(() => user.value?.name || user.value?.email || '用户')

const schemes = {
  system: { icon: 'i-jannchie-devices', label: '外观：跟随系统' },
  light: { icon: 'i-jannchie-sun', label: '外观：日间' },
  dark: { icon: 'i-jannchie-moon', label: '外观：夜间' },
}
const scheme = computed(() => schemes[isMounted.value ? mode.value : 'system'])

function openAccountMenu(event: MouseEvent): void {
  const items: MenuItem[] = [
    { id: 'credit', heading: `${formatCount(user.value?.credit)} 积分` },
    { id: 'me', label: '个人资料', icon: 'i-jannchie-user-circle', onSelect: () => navigateTo('/me') },
    { id: 'security', label: '账户安全', icon: 'i-jannchie-lock', onSelect: () => navigateTo('/me/security') },
    { id: 'line', divider: true },
    { id: 'logout', label: '退出登录', icon: 'i-jannchie-logout', onSelect: () => authClient.signOut() },
  ]
  menu.openFromAnchor(event.currentTarget as HTMLElement, items)
}
</script>

<template>
  <RSidebar id="app-nav" class="app-nav" label="主导航" close-label="关闭导航">
    <template #header>
      <NuxtLink to="/" class="app-nav__brand" aria-label="ZeroRoku 首页">
        <AppBrandMark />
        <span class="app-nav__text">ZeroRoku</span>
      </NuxtLink>
      <span v-if="onlineCount !== null" class="app-nav__text flex items-center gap-1.5 text-xs text-text-3">
        <span class="dot dot--success" aria-hidden="true" />
        <span class="num">{{ formatCount(onlineCount) }}</span> 在线
      </span>
    </template>

    <template #default="{ close }">
      <button
        type="button"
        class="search-trigger app-nav__search"
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+K Meta+K"
        @click="close(); paletteOpen = true"
      >
        <span class="i-jannchie-search" aria-hidden="true" />
        <span class="search-trigger__text app-nav__text">搜索</span>
        <kbd class="kbd app-nav__text" aria-hidden="true">{{ isMounted ? hotkeyLabel('mod+k') : 'Ctrl+K' }}</kbd>
      </button>

      <nav v-for="group in navGroups" :key="group.label" class="flex flex-col gap-px" :aria-label="group.label">
        <p class="group-label app-nav__label">
          {{ group.label }}
        </p>
        <NuxtLink
          v-for="item in group.items"
          :key="item.to"
          v-tooltip="navCollapsed ? item.label : undefined"
          :to="item.to"
          class="btn btn--ghost app-nav__item"
          :aria-label="item.label"
          :aria-current="isNavItemActive(item, route.path) ? 'page' : undefined"
        >
          <span :class="item.icon" aria-hidden="true" />
          <span class="app-nav__text">{{ item.label }}</span>
        </NuxtLink>
      </nav>

      <nav v-if="isMounted && recentItems.length > 0" class="flex flex-col gap-px" aria-label="最近访问">
        <p class="group-label app-nav__label">
          最近访问
        </p>
        <NuxtLink
          v-for="item in recentItems"
          :key="item.mid"
          v-tooltip="navCollapsed ? authorName(item) : undefined"
          :to="authorLink(item.mid)"
          class="btn btn--ghost app-nav__item app-nav__item--author"
          :aria-label="authorName(item)"
          :aria-current="route.path === authorLink(item.mid) ? 'page' : undefined"
        >
          <AppAvatar :src="item.face" :name="authorName(item)" size="sm" />
          <span class="app-nav__text">{{ authorName(item) }}</span>
        </NuxtLink>
      </nav>

      <nav class="mt-auto flex flex-col gap-px pt-4" aria-label="站点">
        <NuxtLink
          v-for="item in navFooterItems"
          :key="item.to"
          v-tooltip="navCollapsed ? item.label : undefined"
          :to="item.to"
          class="btn btn--ghost app-nav__item"
          :aria-label="item.label"
          :aria-current="isNavItemActive(item, route.path) ? 'page' : undefined"
        >
          <span :class="item.icon" aria-hidden="true" />
          <span class="app-nav__text">{{ item.label }}</span>
        </NuxtLink>
      </nav>
    </template>

    <template #footer>
      <button
        v-if="user"
        type="button"
        class="btn btn--ghost app-nav__item app-nav__item--author min-w-0 flex-1"
        aria-haspopup="menu"
        :aria-label="`账号菜单：${displayName}`"
        @click="openAccountMenu"
      >
        <AppAvatar :src="user.image" :name="displayName" size="sm" />
        <span class="app-nav__text">{{ displayName }}</span>
      </button>
      <!-- 会话结果回来前只占位，不先亮出「登录」 -->
      <NuxtLink v-else to="/login" class="btn app-nav__item app-nav__login flex-1" :class="{ invisible: isSessionPending }" aria-label="登录">
        <span class="i-jannchie-login" aria-hidden="true" />
        <span class="app-nav__text">登录</span>
      </NuxtLink>
      <RButton :icon="scheme.icon" :label="scheme.label" @click="cycle" />
      <RButton
        class="max-md:hidden"
        :icon="navCollapsed ? 'i-jannchie-panel-left-open' : 'i-jannchie-panel-left-close'"
        :label="navCollapsed ? '展开侧栏' : '收起侧栏'"
        @click="setNavCollapsed(!navCollapsed)"
      />
    </template>
  </RSidebar>
</template>

<style>
.app-nav__brand { display: flex; align-items: center; gap: 0.625rem; font-weight: 500; color: var(--text); text-decoration: none; }
.app-nav__search { width: 100%; flex-shrink: 0; }
.app-nav__search > .search-trigger__text { flex: 1; }
.app-nav__label { padding: 0.75rem 0.75rem 0.25rem; }
.app-nav__item { justify-content: flex-start; gap: 0.625rem; }
.app-nav__item > .app-nav__text { min-width: 0; overflow: hidden; line-height: 1.5; text-overflow: ellipsis; }
.app-nav__item--author { padding-inline: 0.5rem; }
.app-nav__login { justify-content: center; }

/* 收成一列图标。读 <html data-nav>：首屏脚本已经写好，不会先展开再收起 */
@media (min-width: 768px) {
  :root[data-nav='collapsed'] .shell { --sidebar-w: var(--sidebar-rail-w); }
  :root[data-nav='collapsed'] .app-nav .app-nav__text { display: none; }
  :root[data-nav='collapsed'] .app-nav > .shell__head { justify-content: center; }
  :root[data-nav='collapsed'] .app-nav .app-nav__search { justify-content: center; padding: 0; }
  :root[data-nav='collapsed'] .app-nav .app-nav__label { height: 1px; margin: 0.5rem 0.75rem; padding: 0; overflow: hidden; background: var(--line); }
  :root[data-nav='collapsed'] .app-nav .app-nav__item { justify-content: center; padding: 0; }
  :root[data-nav='collapsed'] .app-nav > .shell__foot { flex-direction: column; }
  :root[data-nav='collapsed'] .app-nav > .shell__foot > .app-nav__item { flex: none; width: 2rem; }
}
</style>
