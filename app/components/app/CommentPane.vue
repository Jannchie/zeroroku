<script setup lang="ts">
import { RButton, RDialog, RSegmented, useMediaQuery } from '@roku-ui/vue'
import { computed } from 'vue'
import { useRoute } from 'vue-router'

// 评论与赞助者。窗口够宽时停靠在页面右边（可收起），否则是右侧抽屉，手机上从底部升起
const route = useRoute()
const { panelTab, panelDrawerOpen, setPanelOpen } = useAppShell()
const { showSponsorsSidebar } = useSponsorSidebar()
const isPhone = useMediaQuery('(max-width: 767.98px)')

const tabs = [
  { value: 'comments', label: '评论' },
  { value: 'sponsors', label: '赞助者' },
] as const

// 设置里关掉「赞助者栏」，或者本身就在赞助者页时，只有评论
const hasSponsors = computed(() => showSponsorsSidebar.value && !route.path.startsWith('/sponsors'))
const activeTab = computed(() => (hasSponsors.value ? panelTab.value : 'comments'))
</script>

<template>
  <aside class="side-pane app-pane" aria-label="评论与赞助者">
    <header class="side-pane__head">
      <h2 class="side-pane__title" :class="{ 'sr-only': hasSponsors }">
        评论
      </h2>
      <RSegmented v-if="hasSponsors" v-model="panelTab" :options="tabs" label="右栏内容" class="mr-auto" />
      <RButton icon="i-jannchie-x" label="收起" @click="setPanelOpen(false)" />
    </header>
    <AppComments v-show="activeTab === 'comments'" class="min-h-0 flex-1" />
    <AppSponsorList v-if="hasSponsors" v-show="activeTab === 'sponsors'" class="min-h-0 flex-1" />
  </aside>

  <ClientOnly>
    <RDialog v-model:open="panelDrawerOpen" :title="activeTab === 'sponsors' ? '赞助者' : '评论'" close-label="关闭" :placement="isPhone ? 'bottom' : 'right'">
      <RSegmented v-if="hasSponsors" v-model="panelTab" :options="tabs" label="右栏内容" wide class="mb-4" />
      <AppComments v-show="activeTab === 'comments'" />
      <AppSponsorList v-if="hasSponsors" v-show="activeTab === 'sponsors'" />
    </RDialog>
  </ClientOnly>
</template>

<style>
/* 页面面板四周有边和圆角，右栏直接坐在底色上，不再画线 */
.app-pane { width: 20rem; border-left: 0; }
@media (max-width: 1279.98px) {
  .app-pane { display: none; }
}
:root[data-panel='closed'] .app-pane { display: none; }
</style>
