<script setup lang="ts">
import { computed } from 'vue'

// solid：安静的文字按钮（悬停才有底）；contrast：主要操作，强调色实底；outline：次要操作，白底描边
type AuxlineBtnVariant = 'solid' | 'contrast' | 'outline'
type AuxlineBtnSize = 'xs' | 'sm' | 'md' | 'lg'

const props = withDefaults(defineProps<{
  variant?: AuxlineBtnVariant
  size?: AuxlineBtnSize
  type?: 'button' | 'submit' | 'reset'
  disabled?: boolean
  loading?: boolean
  to?: string
}>(), {
  variant: 'solid',
  size: 'md',
  type: 'button',
  disabled: false,
  loading: false,
  to: undefined,
})

const isDisabled = computed(() => props.disabled || props.loading)

const classList = computed(() => [
  'auxline-btn zr-btn',
  `zr-btn--${props.variant}`,
  `zr-btn--${props.size}`,
  props.loading ? 'zr-btn--loading' : null,
  props.to && isDisabled.value ? 'zr-btn--disabled' : null,
])
</script>

<template>
  <NuxtLink
    v-if="props.to"
    :to="props.to"
    :aria-busy="props.loading ? 'true' : undefined"
    :aria-disabled="isDisabled ? 'true' : undefined"
    :tabindex="isDisabled ? -1 : undefined"
    :class="classList"
  >
    <slot />
  </NuxtLink>
  <button
    v-else
    :type="props.type"
    :disabled="isDisabled"
    :aria-busy="props.loading ? 'true' : undefined"
    :class="classList"
  >
    <span v-if="props.loading" class="zr-btn-spinner" aria-hidden="true" />
    <slot />
  </button>
</template>
