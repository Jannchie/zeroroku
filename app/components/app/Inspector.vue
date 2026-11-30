<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

// 右侧面板：「评论 / 赞助者」两页。≥1280 停靠在内容右边（可收起），更窄时是右侧抽屉，手机上是底部抽屉
const route = useRoute()
const { panelTab, panelOpen, panelDocked, panelDrawerOpen, setPanelOpen } = useAppShell()
const { showSponsorsSidebar } = useSponsorSidebar()

// 设置里关掉「赞助者栏」，或者本身就在赞助者页时，不显示赞助者一页
const showSponsorsTab = computed(() => !route.path.startsWith('/sponsors') && showSponsorsSidebar.value)
const activeTab = computed(() => (showSponsorsTab.value ? panelTab.value : 'comments'))
const isVisible = computed(() => (panelDocked.value ? panelOpen.value : panelDrawerOpen.value))

function closePanel(): void {
  if (panelDocked.value) {
    setPanelOpen(false)
    return
  }
  panelDrawerOpen.value = false
}

watch(() => route.path, () => {
  panelDrawerOpen.value = false
})

// 抽屉形态下打开时把焦点移到面板里
const closeButtonRef = ref<HTMLButtonElement | null>(null)
watch(panelDrawerOpen, async (open) => {
  if (open) {
    await nextTick()
    closeButtonRef.value?.focus({ preventScroll: true })
  }
})
</script>

<template>
  <aside
    id="zr-inspector"
    class="zr-inspector"
    :data-open="panelDrawerOpen ? 'true' : undefined"
    :aria-hidden="isVisible ? undefined : 'true'"
    aria-label="评论与赞助者"
  >
    <div class="zr-inspector-inner">
      <header class="zr-inspector-head">
        <div v-if="showSponsorsTab" class="zr-seg" role="tablist" aria-label="面板内容">
          <button
            type="button"
            role="tab"
            class="zr-seg-item"
            :aria-selected="activeTab === 'comments'"
            @click="panelTab = 'comments'"
          >
            评论
          </button>
          <button
            type="button"
            role="tab"
            class="zr-seg-item"
            :aria-selected="activeTab === 'sponsors'"
            @click="panelTab = 'sponsors'"
          >
            赞助者
          </button>
        </div>
        <p v-else class="text-sm font-semibold">
          评论
        </p>
        <button ref="closeButtonRef" type="button" class="zr-icon-btn" aria-label="收起面板" title="收起面板" @click="closePanel">
          <span class="zr-icon i-heroicons-x-mark" aria-hidden="true" />
        </button>
      </header>
      <div v-show="activeTab === 'comments'" class="min-h-0 flex-1">
        <AuxlineCommentSidebar :limit="30" />
      </div>
      <div v-if="showSponsorsTab" v-show="activeTab === 'sponsors'" class="min-h-0 flex-1">
        <AppSponsorList />
      </div>
    </div>
  </aside>
</template>

<style>
.zr-inspector {
  flex: none; width: var(--zr-panel-w); min-height: 0; overflow: hidden;
  border-left: 1px solid var(--auxline-line); background: var(--auxline-side);
}
/* 内层定宽：外层收起（宽度动画）时内容不跟着重排 */
.zr-inspector-inner { display: flex; flex-direction: column; width: var(--zr-panel-w); height: 100%; }
.zr-inspector-head { display: flex; flex: none; align-items: center; justify-content: space-between; gap: 8px; height: var(--zr-topbar-h); padding: 0 8px 0 12px; border-bottom: 1px solid var(--auxline-line); }

/* 宽屏：停靠；收起时宽度归零 */
@media (min-width: 1280px) {
  .zr-inspector { transition: width var(--zr-dur) var(--zr-ease), visibility 0s; }
  :root[data-panel='closed'] .zr-inspector {
    width: 0; border-left-width: 0; visibility: hidden;
    transition: width var(--zr-dur) var(--zr-ease), visibility 0s var(--zr-dur);
  }
}

/* 中等宽度：右侧抽屉 */
@media (max-width: 1279px) {
  .zr-inspector {
    position: fixed; inset: 0 0 0 auto; z-index: 45; width: min(380px, 100vw);
    box-shadow: var(--zr-shadow-modal); transform: translateX(102%); visibility: hidden;
    transition: transform var(--zr-dur-slow) var(--zr-ease), visibility 0s var(--zr-dur-slow);
  }
  .zr-inspector-inner { width: 100%; }
  .zr-inspector[data-open='true'] { transform: none; visibility: visible; transition: transform var(--zr-dur-slow) var(--zr-ease), visibility 0s; }
}

/* 手机：底部抽屉，顶上两个圆角 */
@media (max-width: 639px) {
  .zr-inspector {
    inset: auto 0 0 0; width: 100%; height: min(86dvh, 720px); border-left: 0; border-top: 1px solid var(--auxline-line-strong);
    border-radius: var(--zr-radius-xl) var(--zr-radius-xl) 0 0; transform: translateY(102%);
    padding-bottom: env(safe-area-inset-bottom);
  }
}
@media (prefers-reduced-motion: reduce) {
  .zr-inspector, .zr-inspector[data-open='true'] { transition-duration: 0s; }
}
</style>
