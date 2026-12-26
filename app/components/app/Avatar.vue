<script setup lang="ts">
import { RAvatar } from '@roku-ui/vue'
import { computed } from 'vue'

// 圆形头像。图片都走本站的图片代理：B 站图床拒绝外站引用。名字总写在旁边，所以对读屏隐藏
const props = withDefaults(defineProps<{
  name: string
  src?: string | null
  size?: 'sm' | 'md' | 'lg'
}>(), {
  src: null,
  size: 'md',
})

const image = useImage()
const pixels = { sm: 24, md: 32, lg: 40 }
// 按两倍取图，高分屏上不糊
const url = computed(() => {
  const side = pixels[props.size] * 2
  return props.src ? image(props.src, { width: side, height: side }) : null
})
</script>

<template>
  <RAvatar :label="name" :src="url" :size="size" round aria-hidden="true" />
</template>
