<script setup lang="ts">
import { RButton } from '@roku-ui/vue'
import { computed, ref } from 'vue'

// 关注 / 已关注。没登录时点了去登录页，登录完回到原处
const props = defineProps<{
  mid: string
  /** 只画图标：列表里每行一个 */
  compact?: boolean
}>()

const route = useRoute()
const { owner, isLoading, isFollowed, setFollowed } = useFollows()
const followed = computed(() => isFollowed(props.mid))
const icon = computed(() => (followed.value ? 'i-jannchie-user-check' : 'i-jannchie-user-plus'))
const isSaving = ref(false)

async function toggle(): Promise<void> {
  if (owner.value === null) {
    await navigateTo(loginLink(route.fullPath))
    return
  }
  isSaving.value = true
  await setFollowed(props.mid, !followed.value)
  isSaving.value = false
}
</script>

<template>
  <RButton
    v-if="compact"
    size="sm"
    variant="ghost"
    :icon="icon"
    :label="followed ? '取消关注' : '关注'"
    :loading="isSaving"
    :disabled="isLoading"
    @click="toggle"
  />
  <RButton v-else :icon="icon" :pressed="followed" :loading="isSaving" :disabled="isLoading" @click="toggle">
    {{ followed ? '已关注' : '关注' }}
  </RButton>
</template>
