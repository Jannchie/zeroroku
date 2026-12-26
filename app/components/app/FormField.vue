<script setup lang="ts">
import { useId } from 'vue'

// 标签在上的单行输入框；label 插槽放标签右侧的链接
const value = defineModel<string>({ required: true })
defineProps<{
  label: string
  type?: 'text' | 'email' | 'password'
  autocomplete?: string
  hint?: string
  disabled?: boolean
}>()
const id = useId()
</script>

<template>
  <div class="field">
    <div class="flex items-baseline justify-between gap-2">
      <label :for="id" class="field__label">{{ label }}</label>
      <slot name="label" />
    </div>
    <input
      :id="id"
      v-model="value"
      :type="type ?? 'text'"
      :autocomplete="autocomplete"
      :disabled="disabled"
      :aria-describedby="hint ? `${id}-hint` : undefined"
      class="input input--lg"
    >
    <span v-if="hint" :id="`${id}-hint`" class="field__hint">{{ hint }}</span>
  </div>
</template>
