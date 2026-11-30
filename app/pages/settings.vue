<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

const { selectedScheme, setScheme } = useColorScheme()
const { showSponsorsSidebar, setShowSponsorsSidebar } = useSponsorSidebar()
const { navCollapsed, panelOpen, setNavCollapsed, setPanelOpen } = useAppShell()

const schemeOptions = [
  { value: 'auto', label: '跟随系统', icon: 'i-heroicons-computer-desktop' },
  { value: 'light', label: '日间', icon: 'i-heroicons-sun' },
  { value: 'dark', label: '夜间', icon: 'i-heroicons-moon' },
] as const


// 侧栏宽度只在 ≥1024 的常驻侧栏上生效，窄屏下侧栏是抽屉，这一项禁用
const NAV_DOCK_QUERY = '(min-width: 1024px)'
const navDocked = ref(true)
let navMedia: MediaQueryList | null = null

function syncNavDocked(event: MediaQueryList | MediaQueryListEvent): void {
  navDocked.value = event.matches
}

onMounted(() => {
  navMedia = globalThis.matchMedia?.(NAV_DOCK_QUERY) ?? null
  if (navMedia) {
    syncNavDocked(navMedia)
    navMedia.addEventListener('change', syncNavDocked)
  }
})

onBeforeUnmount(() => {
  navMedia?.removeEventListener('change', syncNavDocked)
})

useSeoMeta({
  title: '设置',
})
</script>

<template>
  <section class="zr-page zr-page--narrow">
    <AuxlinePageHeader title="设置" />

    <div class="zr-panel">
      <div class="zr-panel-head">
        <h2 class="zr-panel-title">
          外观
        </h2>
      </div>
      <div class="zr-kv">
        <div class="min-w-0">
          <p class="zr-kv-label">
            主题模式
          </p>
        </div>
        <div class="zr-seg" role="group" aria-label="主题模式切换">
          <button
            v-for="option in schemeOptions"
            :key="option.value"
            type="button"
            class="zr-seg-item"
            :aria-pressed="selectedScheme === option.value"
            @click="setScheme(option.value)"
          >
            <span class="zr-icon" :class="option.icon" aria-hidden="true" />
            {{ option.label }}
          </button>
        </div>
      </div>
      <div class="zr-kv">
        <div class="min-w-0">
          <p class="zr-kv-label">
            侧边导航
          </p>
          <p v-if="!navDocked" id="zr-nav-width-note" class="zr-kv-desc">
            窄屏下导航为抽屉
          </p>
        </div>
        <div
          class="zr-seg"
          role="group"
          aria-label="侧边导航宽度"
          :aria-describedby="navDocked ? undefined : 'zr-nav-width-note'"
        >
          <button type="button" class="zr-seg-item" :disabled="!navDocked" :aria-pressed="!navCollapsed" @click="setNavCollapsed(false)">
            展开
          </button>
          <button type="button" class="zr-seg-item" :disabled="!navDocked" :aria-pressed="navCollapsed" @click="setNavCollapsed(true)">
            收起
          </button>
        </div>
      </div>
    </div>

    <div class="zr-panel">
      <div class="zr-panel-head">
        <h2 class="zr-panel-title">
          右侧面板
        </h2>
      </div>
      <div class="zr-kv">
        <div class="min-w-0">
          <p class="zr-kv-label">
            评论面板
          </p>
        </div>
        <div class="zr-seg" role="group" aria-label="评论面板显示">
          <button type="button" class="zr-seg-item" :aria-pressed="panelOpen" @click="setPanelOpen(true)">
            显示
          </button>
          <button type="button" class="zr-seg-item" :aria-pressed="!panelOpen" @click="setPanelOpen(false)">
            收起
          </button>
        </div>
      </div>
      <div class="zr-kv">
        <div class="min-w-0">
          <p class="zr-kv-label">
            赞助者栏
          </p>
        </div>
        <div class="zr-seg" role="group" aria-label="赞助者栏显示">
          <button
            type="button"
            class="zr-seg-item"
            :aria-pressed="showSponsorsSidebar"
            @click="setShowSponsorsSidebar(true)"
          >
            显示
          </button>
          <button
            type="button"
            class="zr-seg-item"
            :aria-pressed="!showSponsorsSidebar"
            @click="setShowSponsorsSidebar(false)"
          >
            关闭
          </button>
        </div>
      </div>
    </div>

    <div class="zr-panel">
      <div class="zr-panel-head">
        <h2 class="zr-panel-title">
          快捷键
        </h2>
      </div>
      <div class="zr-kv">
        <p class="zr-kv-label">
          打开搜索与命令面板
        </p>
        <span class="flex items-center gap-1"><span class="zr-kbd">Ctrl</span><span class="zr-kbd">K</span><span class="mx-1 text-xs text-[var(--auxline-fg-muted)]">或</span><span class="zr-kbd">⌘</span><span class="zr-kbd">K</span></span>
      </div>
      <div class="zr-kv">
        <p class="zr-kv-label">
          关闭弹层、抽屉
        </p>
        <span class="zr-kbd">Esc</span>
      </div>
      <div class="zr-kv">
        <p class="zr-kv-label">
          发送评论
        </p>
        <span class="flex items-center gap-1"><span class="zr-kbd">Ctrl</span><span class="zr-kbd">Enter</span></span>
      </div>
    </div>
  </section>
</template>
