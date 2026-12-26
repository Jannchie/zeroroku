<script setup lang="ts">
import { RButton } from '@roku-ui/vue'

// 空状态与加载失败；失败时给一个 retry，默认插槽放别的操作
defineProps<{
  title: string
  text?: string
  icon?: string
  failed?: boolean
}>()
defineEmits<{ retry: [] }>()
</script>

<template>
  <div class="empty-state" :role="failed ? 'alert' : undefined">
    <span class="empty-icon" :class="{ 'empty-icon--danger': failed }">
      <span :class="failed ? 'i-jannchie-alert-triangle' : icon ?? 'i-jannchie-inbox'" aria-hidden="true" />
    </span>
    <p class="empty-title">
      {{ title }}
    </p>
    <p v-if="text" class="empty-text">
      {{ text }}
    </p>
    <RButton v-if="failed" @click="$emit('retry')">
      重试
    </RButton>
    <slot />
  </div>
</template>
