<script setup lang="ts">
import { RButton } from '@roku-ui/vue'
import { computed } from 'vue'

// 每个页面的外框：标题行（右边放搜索、操作和评论开关）、可选的工具栏、正文、页脚
defineProps<{
  title: string
  /** 标题旁的次要信息：条数、日期 */
  meta?: string
  /** 正文收窄到阅读宽度：设置、条款、表单 */
  reading?: boolean
}>()

const { panelDocked, panelOpen, panelDrawerOpen, togglePanel } = useAppShell()
const isPanelVisible = computed(() => (panelDocked.value ? panelOpen.value : panelDrawerOpen.value))
</script>

<template>
  <div class="page app-page" :class="{ 'app-page--reading': reading }">
    <div class="page-top">
      <header class="page-header">
        <div class="page-header__title">
          <h1 class="page-title">
            {{ title }}
          </h1>
          <span v-if="meta" class="page-header__meta">{{ meta }}</span>
          <slot name="title" />
        </div>
        <div class="page-header__actions">
          <AppSearchTrigger />
          <slot name="actions" />
          <!-- 手机上的评论入口在底部标签栏 -->
          <RButton
            class="max-md:hidden"
            icon="i-jannchie-chats"
            :label="isPanelVisible ? '收起评论' : '打开评论'"
            :pressed="isPanelVisible"
            @click="togglePanel"
          />
        </div>
      </header>
      <div v-if="$slots.toolbar" class="page-toolbar">
        <slot name="toolbar" />
      </div>
    </div>
    <div class="page-body">
      <div class="app-content">
        <slot />
      </div>
    </div>
    <AppFooter />
  </div>
</template>
