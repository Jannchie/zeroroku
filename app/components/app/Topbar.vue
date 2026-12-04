<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { authClient } from '~~/lib/client'
import { resolveCrumbs } from '~/utils/navigation'

// 顶栏：面包屑 · 全局搜索入口 · 主题切换 · 右侧面板开关 · 账号菜单
const session = authClient.useSession()
const isHydrated = ref(false)
const isLoggedIn = computed(() => isHydrated.value && Boolean(session.value?.data?.user))
// 会话接口已经回过结果（不管登没登录）
const sessionSettled = computed(() => isHydrated.value && !session.value?.isPending)
const topbarRef = ref<HTMLElement | null>(null)
const displayName = computed(() => session.value?.data?.user?.name ?? session.value?.data?.user?.email ?? '用户')
const userEmail = computed(() => session.value?.data?.user?.email ?? '')
const avatarUrl = computed(() => session.value?.data?.user?.image || null)
const avatarInitial = computed(() => displayName.value.slice(0, 1).toUpperCase())
const userCredit = computed(() => {
  const credit = (session.value?.data?.user as { credit?: unknown } | undefined)?.credit
  return typeof credit === 'number' && Number.isFinite(credit) ? credit : null
})

const route = useRoute()
const { activeScheme, selectedScheme, toggleScheme } = useColorScheme()
const { panelOpen, panelDocked, panelDrawerOpen, togglePanel, openPalette } = useAppShell()

const crumbs = computed(() => resolveCrumbs(route.path))
const numberFormatter = new Intl.NumberFormat('zh-CN')

// 快捷键提示：mac 显示 ⌘K，其余 Ctrl K；挂载后才知道平台
const shortcutLabel = ref('Ctrl K')

const themeIcon = computed(() => {
  return activeScheme.value === 'dark' ? 'i-heroicons-moon' : 'i-heroicons-sun'
})

const themeToggleLabel = computed(() => {
  const currentLabel = activeScheme.value === 'dark' ? '夜间' : '日间'
  const nextLabel = activeScheme.value === 'dark' ? '日间' : '夜间'
  if (selectedScheme.value === 'auto') {
    return `跟随系统(当前${currentLabel})，切换到${nextLabel}模式`
  }
  return `切换到${nextLabel}模式`
})

const isPanelVisible = computed(() => (panelDocked.value ? panelOpen.value : panelDrawerOpen.value))
const panelToggleLabel = computed(() => (isPanelVisible.value ? '收起评论与赞助者面板' : '打开评论与赞助者面板'))

const accountMenuItems = [
  { label: '个人资料', to: '/me', icon: 'i-heroicons-user-circle' },
  { label: '账户安全', to: '/me/security', icon: 'i-heroicons-lock-closed' },
  { label: '设置', to: '/settings', icon: 'i-heroicons-cog-6-tooth' },
]

// 记下这次的登录态和账号按钮的宽度，下次打开时首屏先按它留位（见 composables/useAuthHint.ts）
watch([sessionSettled, isLoggedIn, displayName], async ([settled, loggedIn]) => {
  if (!settled) {
    return
  }
  await nextTick()
  // 窄屏的账号按钮只有头像、宽度固定，不用记
  const isWide = globalThis.matchMedia?.('(min-width: 768px)').matches ?? false
  const account = topbarRef.value?.querySelector<HTMLElement>('.zr-topbar-account')
  rememberAuth(loggedIn, isWide ? account?.offsetWidth : undefined)
})

onMounted(() => {
  isHydrated.value = true
  if (/mac|iphone|ipad/i.test(navigator.platform ?? '') || /mac os/i.test(navigator.userAgent ?? '')) {
    shortcutLabel.value = '⌘ K'
  }
})
</script>

<template>
  <header ref="topbarRef" class="zr-topbar">
    <!-- 窄屏：品牌标 + 当前页名；桌面：面包屑 -->
    <NuxtLink to="/" class="zr-topbar-logo" aria-label="ZeroRoku 首页">
      <img src="/light-icon.svg" alt="" class="zr-logo-light h-5 w-5" width="20" height="20">
      <img src="/dark-icon.svg" alt="" class="zr-logo-dark h-5 w-5" width="20" height="20">
    </NuxtLink>
    <nav class="zr-crumbs" aria-label="当前位置">
      <template v-if="crumbs.length > 0">
        <template v-for="(crumb, index) in crumbs" :key="`${index}-${crumb.label}`">
          <span v-if="index > 0" class="zr-crumb-sep" aria-hidden="true">/</span>
          <NuxtLink
            v-if="crumb.to && index < crumbs.length - 1"
            :to="crumb.to"
            class="zr-crumb zr-crumb-link"
          >
            {{ crumb.label }}
          </NuxtLink>
          <span
            v-else
            class="zr-crumb"
            :class="index === crumbs.length - 1 ? 'zr-crumb-current' : ''"
            :aria-current="index === crumbs.length - 1 ? 'page' : undefined"
          >{{ crumb.label }}</span>
        </template>
      </template>
      <span v-else class="zr-crumb zr-crumb-current">ZeroRoku</span>
    </nav>

    <div class="zr-topbar-actions">
      <!-- 全局搜索：桌面是一条假输入框，窄屏只留图标；都打开命令面板 -->
      <button
        type="button"
        class="zr-topbar-search"
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+K Meta+K"
        @click="openPalette"
      >
        <span class="zr-icon i-heroicons-magnifying-glass" aria-hidden="true" />
        <span class="zr-topbar-search-text">搜索 UP 主、页面…</span>
        <span class="zr-kbd zr-topbar-search-kbd" aria-hidden="true">{{ shortcutLabel }}</span>
      </button>
      <button
        type="button"
        class="zr-icon-btn"
        :aria-label="themeToggleLabel"
        :title="themeToggleLabel"
        @click="toggleScheme"
      >
        <span class="zr-icon" :class="[themeIcon]" aria-hidden="true" />
      </button>
      <button
        type="button"
        class="zr-icon-btn zr-topbar-panel-toggle"
        :aria-label="panelToggleLabel"
        :title="panelToggleLabel"
        :aria-pressed="isPanelVisible"
        aria-controls="zr-inspector"
        @click="togglePanel()"
      >
        <span class="zr-icon i-heroicons-chat-bubble-left-right" aria-hidden="true" />
      </button>
      <span class="zr-topbar-divider" aria-hidden="true" />
      <template v-if="isLoggedIn">
        <AuxlineMenu align="right">
          <template #trigger="{ open }">
            <button
              type="button"
              class="zr-topbar-account"
              aria-haspopup="menu"
              :aria-expanded="open"
              :aria-label="`账号菜单：${displayName}`"
            >
              <AuxlineAvatar :src="avatarUrl" :name="avatarInitial" :size="28" />
              <span class="zr-topbar-account-name">{{ displayName }}</span>
              <span class="zr-icon zr-topbar-account-caret i-heroicons-chevron-down" aria-hidden="true" />
            </button>
          </template>
          <div class="zr-account-card">
            <AuxlineAvatar :src="avatarUrl" :name="avatarInitial" :size="36" />
            <div class="min-w-0">
              <p class="truncate text-[13px] font-semibold">
                {{ displayName }}
              </p>
              <p class="truncate text-xs text-[var(--auxline-fg-muted)]">
                <template v-if="userCredit !== null">
                  {{ numberFormatter.format(userCredit) }} 积分
                </template>
                <template v-else>
                  {{ userEmail }}
                </template>
              </p>
            </div>
          </div>
          <NuxtLink
            v-for="item in accountMenuItems"
            :key="item.to"
            :to="item.to"
            class="zr-menu-item"
            role="menuitem"
          >
            <span class="zr-icon" :class="item.icon" aria-hidden="true" />
            {{ item.label }}
          </NuxtLink>
          <span class="zr-menu-sep" aria-hidden="true" />
          <button
            type="button"
            class="zr-menu-item"
            role="menuitem"
            @click="authClient.signOut()"
          >
            <span class="zr-icon i-heroicons-arrow-right-start-on-rectangle" aria-hidden="true" />
            退出登录
          </button>
        </AuxlineMenu>
      </template>
      <div v-else class="zr-topbar-guest">
        <AuxlineBtn to="/login" size="sm" variant="outline">
          登录
        </AuxlineBtn>
        <!-- 窄屏只留登录，注册入口在登录页底部 -->
        <AuxlineBtn to="/register" size="sm" variant="contrast" class="max-sm:!hidden">
          注册
        </AuxlineBtn>
      </div>
    </div>
  </header>
</template>

<style>
.zr-topbar {
  position: relative; z-index: 20; display: flex; flex: none; align-items: center; gap: 12px;
  height: var(--zr-topbar-h); padding: 0 var(--zr-gutter); border-bottom: 1px solid var(--auxline-line); background: var(--auxline-bg);
}
.zr-topbar-logo { display: none; flex: none; align-items: center; justify-content: center; width: 32px; height: 32px; margin-left: -4px; border-radius: var(--zr-radius); }

.zr-crumbs { display: flex; min-width: 0; flex: 1; align-items: center; gap: 8px; overflow: hidden; font-size: 13px; white-space: nowrap; }
.zr-crumb { min-width: 0; overflow: hidden; text-overflow: ellipsis; color: var(--auxline-fg-muted); }
.zr-crumb-link { flex: none; border-radius: var(--zr-radius-xs); transition: color var(--zr-dur-fast); }
.zr-crumb-link:hover { color: var(--auxline-fg); }
.zr-crumb-current { color: var(--auxline-fg); font-weight: 600; }
.zr-crumb-sep { flex: none; color: var(--auxline-line-strong); }

.zr-topbar-actions { display: flex; flex: none; align-items: center; gap: 4px; }
.zr-topbar-divider { width: 1px; height: 20px; margin: 0 6px; background: var(--auxline-line); }
.zr-topbar-guest { display: flex; flex: none; align-items: center; gap: 4px; }
/* 上次是登录状态（首屏脚本写的 <html data-authed>）：会话结果回来前不亮出「登录 / 注册」，按账号按钮的宽度留位，结果回来时左边几个按钮不挪 */
:root[data-authed] .zr-topbar-guest { visibility: hidden; width: var(--zr-account-w, 120px); overflow: hidden; }

button.zr-topbar-search {
  display: inline-flex; align-items: center; gap: 8px; width: 260px; height: 34px; margin-right: 4px; padding: 0 8px 0 10px;
  border: 1px solid var(--auxline-line); border-radius: var(--zr-radius); background: var(--auxline-bg-emphasis);
  font-size: 13px; color: var(--auxline-fg-muted); text-align: left; cursor: pointer;
  transition: border-color var(--zr-dur-fast), background-color var(--zr-dur-fast), color var(--zr-dur-fast);
}
button.zr-topbar-search:hover { border-color: var(--auxline-line-strong); color: var(--auxline-fg-2); }
.zr-topbar-search-text { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.zr-topbar-account {
  display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 6px 0 4px; border-radius: 999px;
  font-size: 13px; color: var(--auxline-fg-2); cursor: pointer; transition: background-color var(--zr-dur-fast), color var(--zr-dur-fast);
}
.zr-topbar-account:hover, .zr-topbar-account[aria-expanded='true'] { color: var(--auxline-fg); background: var(--auxline-bg-hover); }
.zr-topbar-account-name { max-width: 9em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.zr-topbar-account-caret { color: var(--auxline-fg-muted); transition: transform var(--zr-dur-fast); }
.zr-topbar-account[aria-expanded='true'] .zr-topbar-account-caret { transform: rotate(180deg); }

.zr-account-card { display: flex; align-items: center; gap: 10px; margin-bottom: 4px; padding: 8px 10px 12px; border-bottom: 1px solid var(--auxline-line); }
.zr-menu-sep { display: block; height: 1px; margin: 4px 0; background: var(--auxline-line); }

/* 中等宽度：搜索框收窄 */
@media (max-width: 1439px) {
  button.zr-topbar-search { width: 200px; }
}
/* 窄屏：品牌标出现，搜索只剩图标，面板开关挪到底部标签栏 */
@media (max-width: 1023px) {
  .zr-topbar { gap: 8px; }
  .zr-topbar-logo { display: inline-flex; }
  .zr-icon-btn.zr-topbar-panel-toggle { display: none; }
}
@media (max-width: 767px) {
  button.zr-topbar-search { width: 32px; height: 32px; margin: 0; padding: 0; justify-content: center; border-color: transparent; background: none; color: var(--auxline-fg-2); }
  button.zr-topbar-search:hover { border-color: transparent; background: var(--auxline-bg-hover); color: var(--auxline-fg); }
  .zr-topbar-search-text, .zr-topbar-search-kbd { display: none; }
  .zr-topbar-account-name, .zr-topbar-account-caret { display: none; }
  .zr-topbar-account { padding: 0 4px; }
  :root[data-authed] .zr-topbar-guest { width: 36px; }
  .zr-topbar-divider { margin: 0 2px; }
}
</style>
