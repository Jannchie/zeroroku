<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { isNavItemActive, navFooterItems, navGroups } from '~/utils/navigation'

// 侧边导航：桌面常驻（可折叠成 60 宽的图标栏），窄于 1024 时是从左侧滑出的抽屉
const props = defineProps<{
  onlineLabel: string
}>()

const route = useRoute()
const { navCollapsed, navDrawerOpen, setNavCollapsed, closeDrawers } = useAppShell()
// 最近访问：UP 主页写入后会主动刷新这份列表（见 useRecentAuthors）
const { recentAuthors } = useRecentAuthors()

const RECENT_LIMIT = 6
const recentItems = computed(() => recentAuthors.value.slice(0, RECENT_LIMIT))
const collapseLabel = computed(() => (navCollapsed.value ? '展开侧边栏' : '收起侧边栏'))

function recentName(item: { name: string | null, mid: string }): string {
  return item.name && item.name.trim().length > 0 ? item.name : `UP ${item.mid}`
}

function recentLink(mid: string): string {
  return `/bilibili/author/${encodeURIComponent(mid.trim())}`
}

// 抽屉打开时把焦点移进来（落在关闭按钮上），键盘和读屏用户不用从页面顶部一路 Tab 过来
const closeButtonRef = ref<HTMLButtonElement | null>(null)
watch(navDrawerOpen, async (open) => {
  if (open) {
    await nextTick()
    closeButtonRef.value?.focus({ preventScroll: true })
  }
})
</script>

<template>
  <aside
    id="zr-nav"
    class="zr-nav"
    :data-open="navDrawerOpen ? 'true' : undefined"
    aria-label="侧边导航"
  >
    <div class="zr-nav-brand">
      <NuxtLink to="/" class="zr-nav-logo" aria-label="ZeroRoku 首页">
        <img src="/light-icon.svg" alt="" class="zr-logo-light h-5 w-5" width="20" height="20">
        <img src="/dark-icon.svg" alt="" class="zr-logo-dark h-5 w-5" width="20" height="20">
        <span class="zr-nav-brand-text">
          <span class="zr-nav-brand-name">ZeroRoku</span>
          <span class="zr-nav-brand-sub">06 数据观测站</span>
        </span>
      </NuxtLink>
      <button ref="closeButtonRef" type="button" class="zr-icon-btn zr-nav-close" aria-label="关闭导航" @click="closeDrawers">
        <span class="zr-icon i-heroicons-x-mark" aria-hidden="true" />
      </button>
    </div>

    <nav class="zr-nav-scroll" aria-label="主导航">
      <div v-for="group in navGroups" :key="group.label" class="zr-nav-group">
        <p class="zr-nav-group-label">
          {{ group.label }}
        </p>
        <NuxtLink
          v-for="item in group.items"
          :key="item.to"
          :to="item.to"
          class="zr-nav-item"
          :title="item.label"
          :aria-current="isNavItemActive(item, route.path) ? 'page' : undefined"
        >
          <span class="zr-icon" :class="item.icon" aria-hidden="true" />
          <span class="zr-nav-label">{{ item.label }}</span>
        </NuxtLink>
      </div>

      <ClientOnly>
        <div v-if="recentItems.length > 0" class="zr-nav-group">
          <p class="zr-nav-group-label">
            最近访问
          </p>
          <NuxtLink
            v-for="item in recentItems"
            :key="item.mid"
            :to="recentLink(item.mid)"
            class="zr-nav-item zr-nav-item--recent"
            :title="recentName(item)"
          >
            <AuxlineAvatar :src="item.face" :name="recentName(item)" :size="20" />
            <span class="zr-nav-label">{{ recentName(item) }}</span>
          </NuxtLink>
        </div>
      </ClientOnly>
    </nav>

    <div class="zr-nav-foot">
      <NuxtLink
        v-for="item in navFooterItems"
        :key="item.to"
        :to="item.to"
        class="zr-nav-item"
        :title="item.label"
        :aria-current="isNavItemActive(item, route.path) ? 'page' : undefined"
      >
        <span class="zr-icon" :class="item.icon" aria-hidden="true" />
        <span class="zr-nav-label">{{ item.label }}</span>
      </NuxtLink>
      <div class="zr-nav-status">
        <span class="zr-nav-online" :title="`当前在线 ${props.onlineLabel} 人`" aria-live="polite">
          <span class="zr-dot" aria-hidden="true" />
          <span class="zr-nav-label">在线 {{ props.onlineLabel }}</span>
        </span>
        <button
          type="button"
          class="zr-icon-btn zr-nav-collapse"
          :aria-label="collapseLabel"
          :title="collapseLabel"
          aria-controls="zr-nav"
          @click="setNavCollapsed(!navCollapsed)"
        >
          <span class="zr-icon zr-nav-collapse-icon i-heroicons-chevron-double-left" aria-hidden="true" />
        </button>
      </div>
    </div>
  </aside>
</template>

<style>
.zr-nav {
  display: flex; flex: none; flex-direction: column; width: var(--zr-nav-w); min-height: 0;
  border-right: 1px solid var(--auxline-line); background: var(--auxline-side);
  transition: width var(--zr-dur) var(--zr-ease);
}

.zr-nav-brand { display: flex; flex: none; align-items: center; justify-content: space-between; gap: 8px; height: var(--zr-topbar-h); padding: 0 12px; }
.zr-nav-logo { display: flex; min-width: 0; align-items: center; gap: 10px; padding: 6px 8px; border-radius: var(--zr-radius); color: var(--auxline-fg); }
.zr-nav-brand-text { display: flex; min-width: 0; flex-direction: column; line-height: 1.2; white-space: nowrap; }
.zr-nav-brand-name { font-size: 14px; font-weight: 600; letter-spacing: -.01em; }
.zr-nav-brand-sub { font-size: 11px; color: var(--auxline-fg-muted); }
/* 与 .zr-icon-btn 叠写，保证不受样式表加载顺序影响 */
.zr-icon-btn.zr-nav-close { display: none; }

.zr-nav-scroll { display: flex; min-height: 0; flex: 1; flex-direction: column; gap: 16px; overflow-x: hidden; overflow-y: auto; padding: 8px 12px 16px; }
.zr-nav-group { display: flex; flex-direction: column; gap: 2px; }
.zr-nav-group-label { height: 24px; padding: 0 8px; overflow: hidden; font-size: 12px; line-height: 24px; color: var(--auxline-fg-muted); white-space: nowrap; }

.zr-nav-item {
  display: flex; align-items: center; gap: 10px; height: 34px; padding: 0 8px; border-radius: var(--zr-radius);
  font-size: 13px; color: var(--auxline-fg-2); white-space: nowrap; cursor: pointer;
  transition: background-color var(--zr-dur-fast), color var(--zr-dur-fast);
}
.zr-nav-item:hover { color: var(--auxline-fg); background: var(--auxline-bg-hover); }
.zr-nav-item:active { background: var(--zr-bg-active); }
.zr-nav-item[aria-current='page'] { background: var(--zr-accent-soft); color: var(--zr-accent); font-weight: 600; }
/* 最近访问里的当前项：所属板块（UP 主）已经用强调色标出，这里只用中性底，避免两处同样醒目 */
.zr-nav-item.zr-nav-item--recent[aria-current='page'] { background: var(--auxline-bg-hover); color: var(--auxline-fg); font-weight: 500; }
.zr-nav-item:focus-visible { outline-offset: -2px; }
.zr-nav-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; }

.zr-nav-foot { display: flex; flex: none; flex-direction: column; gap: 2px; padding: 8px 12px 10px; border-top: 1px solid var(--auxline-line); }
.zr-nav-status { display: flex; align-items: center; justify-content: space-between; gap: 8px; height: 34px; margin-top: 4px; padding-left: 8px; }
.zr-nav-online { display: inline-flex; min-width: 0; align-items: center; gap: 8px; font-size: 12px; color: var(--auxline-fg-muted); white-space: nowrap; }
.zr-nav-online .zr-dot { margin: 0 7px; color: var(--zr-success); }
.zr-nav-collapse-icon { transition: transform var(--zr-dur) var(--zr-ease); }

/* 桌面：折叠成图标栏，文字全部收起，图标居中 */
@media (min-width: 1024px) {
  :root[data-nav='collapsed'] .zr-nav { width: var(--zr-nav-w-collapsed); }
  :root[data-nav='collapsed'] .zr-nav-label,
  :root[data-nav='collapsed'] .zr-nav-brand-text { display: none; }
  :root[data-nav='collapsed'] .zr-nav-brand { justify-content: center; padding: 0; }
  :root[data-nav='collapsed'] .zr-nav-item { justify-content: center; padding: 0; }
  :root[data-nav='collapsed'] .zr-nav-group-label { height: 1px; margin: 3px 8px 4px; padding: 0; background: var(--auxline-line); color: transparent; }
  :root[data-nav='collapsed'] .zr-nav-group:first-child .zr-nav-group-label { display: none; }
  :root[data-nav='collapsed'] .zr-nav-status { flex-direction: column; height: auto; gap: 6px; padding: 6px 0 0; }
  :root[data-nav='collapsed'] .zr-nav-online .zr-dot { margin: 0; }
  :root[data-nav='collapsed'] .zr-nav-collapse-icon { transform: rotate(180deg); }
}

/* 窄屏：抽屉。关着的时候 visibility: hidden，Tab 键不会走进去 */
@media (max-width: 1023px) {
  .zr-nav {
    position: fixed; inset: 0 auto 0 0; z-index: 45; width: min(288px, 86vw);
    box-shadow: var(--zr-shadow-modal); transform: translateX(-102%); visibility: hidden;
    transition: transform var(--zr-dur-slow) var(--zr-ease), visibility 0s var(--zr-dur-slow);
    padding-bottom: env(safe-area-inset-bottom);
  }
  .zr-nav[data-open='true'] { transform: none; visibility: visible; transition: transform var(--zr-dur-slow) var(--zr-ease), visibility 0s; }
  .zr-icon-btn.zr-nav-close { display: inline-flex; }
  .zr-icon-btn.zr-nav-collapse { display: none; }
  .zr-nav-item { height: 40px; font-size: 14px; }
}
@media (prefers-reduced-motion: reduce) {
  .zr-nav, .zr-nav[data-open='true'] { transition-duration: 0s; }
}
</style>
