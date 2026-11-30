<script setup lang="ts">
// 空状态 / 错误状态：图标 + 一句话 + 可选说明，默认插槽放操作按钮（如「重试」）
const props = withDefaults(defineProps<{
  title: string
  description?: string
  icon?: string
  tone?: 'default' | 'error'
  compact?: boolean
}>(), {
  description: undefined,
  icon: undefined,
  tone: 'default',
  compact: false,
})

const fallbackIcon = {
  default: 'i-heroicons-inbox',
  error: 'i-heroicons-exclamation-triangle',
}
</script>

<template>
  <div
    class="zr-state"
    :class="[`zr-state--${props.tone}`, props.compact ? 'zr-state--compact' : '']"
    :role="props.tone === 'error' ? 'alert' : 'status'"
  >
    <span class="zr-state-icon" aria-hidden="true">
      <span class="h-6 w-6" :class="props.icon ?? fallbackIcon[props.tone]" />
    </span>
    <p class="zr-state-title">
      {{ props.title }}
    </p>
    <p v-if="props.description" class="zr-state-desc">
      {{ props.description }}
    </p>
    <div v-if="$slots.default" class="zr-state-actions">
      <slot />
    </div>
  </div>
</template>

<style>
.zr-state { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 40px var(--zr-pad); text-align: center; }
.zr-state--compact { padding: 24px var(--zr-pad); }
.zr-state-icon {
  display: inline-flex; align-items: center; justify-content: center; width: 44px; height: 44px; margin-bottom: 8px;
  border-radius: var(--zr-radius-lg); background: var(--auxline-bg-hover); color: var(--auxline-fg-muted);
}
.zr-state--error .zr-state-icon { background: var(--zr-danger-soft); color: var(--zr-danger); }
.zr-state-title { font-size: 14px; font-weight: 500; color: var(--auxline-fg); }
.zr-state-desc { max-width: 36em; font-size: 13px; color: var(--auxline-fg-muted); }
.zr-state-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-top: 12px; }
</style>
