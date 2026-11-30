<script setup lang="ts">
// 页面标题行：左边标题 + 副标题，右边可放操作。直接坐在画布上，不画底和分隔线
// titleWeight / bordered 是旧版式留下的属性，保留只为兼容已有调用，不再影响外观
const props = withDefaults(defineProps<{
  title: string
  subtitle?: string
  titleWeight?: 'normal' | 'bold'
  bordered?: boolean
}>(), {
  bordered: true,
  subtitle: undefined,
  titleWeight: 'normal',
})
</script>

<template>
  <header class="zr-page-head">
    <div class="min-w-0">
      <h1 class="zr-page-title">
        {{ props.title }}
      </h1>
      <p v-if="props.subtitle" class="zr-page-sub">
        {{ props.subtitle }}
      </p>
    </div>
    <div v-if="$slots.actions" class="flex flex-wrap items-center gap-2">
      <slot name="actions" />
    </div>
  </header>
</template>
