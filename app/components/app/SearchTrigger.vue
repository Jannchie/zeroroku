<script setup lang="ts">
import { hotkeyLabel } from '@roku-ui/vue'
import { onMounted, ref } from 'vue'

// 页头里打开命令面板的搜索框；窄屏只剩图标
const { paletteOpen } = useAppShell()

// Ctrl 还是 ⌘ 要到浏览器里才知道
const hotkey = ref('Ctrl+K')
onMounted(() => {
  hotkey.value = hotkeyLabel('mod+k')
})
</script>

<template>
  <button
    type="button"
    class="search-trigger search-trigger--collapse"
    aria-haspopup="dialog"
    aria-keyshortcuts="Control+K Meta+K"
    @click="paletteOpen = true"
  >
    <span class="i-jannchie-search" aria-hidden="true" />
    <span class="search-trigger__text flex-1">搜索</span>
    <kbd class="kbd" aria-hidden="true">{{ hotkey }}</kbd>
  </button>
</template>
