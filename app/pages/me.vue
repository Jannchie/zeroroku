<script setup lang="ts">
import { RButton } from '@roku-ui/vue'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { isAdminUid } from '~~/lib/admin'
import { authClient } from '~~/lib/client'

definePageMeta({
  middleware: ['auth'],
})

const session = authClient.useSession()
const user = computed(() => session.value?.data?.user ?? null)
const displayName = computed(() => user.value?.name ?? user.value?.email ?? '用户')
const avatarUrl = computed(() => user.value?.image ?? null)
const isEditingName = ref(false)
const nameDraft = ref('')
const nameTouched = ref(false)
const nameError = ref<string | null>(null)
const nameSuccess = ref<string | null>(null)
const isUpdatingName = ref(false)
const canSaveName = computed(() => {
  if (!isEditingName.value) {
    return false
  }
  const trimmed = nameDraft.value.trim()
  if (!trimmed || !user.value) {
    return false
  }
  return trimmed !== (user.value.name ?? '')
})
const route = useRoute()
const meTabs = computed(() => [
  { label: '资料', to: '/me' },
  { label: '安全', to: '/me/security' },
  ...(isAdminUid(user.value?.id) ? [{ label: '徽章发放', to: '/me/badges' }] : []),
])
const loginLink = computed(() => `/login?redirect=${encodeURIComponent(route.fullPath)}`)

watch(
  () => user.value?.name,
  (value) => {
    if (!nameTouched.value && !isEditingName.value) {
      nameDraft.value = value ?? ''
    }
  },
  { immediate: true },
)

function startNameEdit() {
  if (!user.value) {
    nameError.value = '当前未登录。'
    return
  }
  nameDraft.value = user.value.name ?? ''
  nameTouched.value = false
  nameError.value = null
  nameSuccess.value = null
  isEditingName.value = true
}

function cancelNameEdit() {
  nameDraft.value = user.value?.name ?? ''
  nameTouched.value = false
  nameError.value = null
  nameSuccess.value = null
  isEditingName.value = false
}

function onNameInput() {
  if (!nameTouched.value) {
    nameTouched.value = true
  }
  nameError.value = null
  nameSuccess.value = null
}

async function updateName() {
  if (!isEditingName.value) {
    return
  }
  if (isUpdatingName.value) {
    return
  }
  nameError.value = null
  nameSuccess.value = null

  const trimmed = nameDraft.value.trim()
  nameDraft.value = trimmed
  if (!trimmed) {
    nameError.value = '用户名不能为空。'
    return
  }
  if (trimmed.length < 2 || trimmed.length > 32) {
    nameError.value = '用户名长度需在 2-32 个字符之间。'
    return
  }
  if (!user.value) {
    nameError.value = '当前未登录。'
    return
  }
  if (trimmed === (user.value.name ?? '')) {
    nameSuccess.value = '用户名未变化。'
    return
  }

  isUpdatingName.value = true
  try {
    const { error } = await authClient.updateUser({
      name: trimmed,
    })
    if (error) {
      nameError.value = error.message ?? '更新失败。'
      return
    }
    nameTouched.value = false
    nameSuccess.value = '用户名已更新。'
    isEditingName.value = false
  }
  catch (error) {
    if (error && typeof error === 'object' && 'message' in error) {
      nameError.value = String(error.message) || '更新失败。'
      return
    }
    nameError.value = '更新失败。'
  }
  finally {
    isUpdatingName.value = false
  }
}
</script>

<template>
  <AppPage title="个人资料" reading>
    <template v-if="user" #toolbar>
      <nav class="tabs__list" aria-label="个人资料设置">
        <NuxtLink v-for="tab in meTabs" :key="tab.to" :to="tab.to" class="tabs__tab" :aria-current="route.path === tab.to ? 'page' : undefined">
          {{ tab.label }}
        </NuxtLink>
      </nav>
    </template>

    <AppEmptyState v-if="!user" icon="i-jannchie-user-circle" title="当前未登录">
      <NuxtLink :to="loginLink" class="btn btn--primary">
        登录
      </NuxtLink>
    </AppEmptyState>
    <template v-else>
      <div class="mb-6 flex items-start gap-3">
        <AppAvatar :src="avatarUrl" :name="displayName" size="lg" />
        <div class="grid min-w-0 flex-1 gap-1">
          <form v-if="isEditingName" class="flex flex-wrap items-center gap-2" @submit.prevent="updateName">
            <input
              v-model="nameDraft"
              type="text"
              autocomplete="username"
              aria-label="用户名"
              :disabled="isUpdatingName"
              class="input max-w-48"
              @input="onNameInput"
              @keydown.esc.prevent="cancelNameEdit"
            >
            <RButton type="submit" variant="primary" :loading="isUpdatingName" :disabled="!canSaveName">
              保存
            </RButton>
            <RButton variant="ghost" :disabled="isUpdatingName" @click="cancelNameEdit">
              取消
            </RButton>
          </form>
          <div v-else class="flex items-center gap-2">
            <span class="truncate font-medium">{{ displayName }}</span>
            <RButton size="sm" variant="ghost" @click="startNameEdit">
              修改
            </RButton>
          </div>
          <span class="truncate text-xs text-text-3">{{ user.email }} · <span class="font-mono">#{{ user.id }}</span></span>
          <AppFormMessage :error="nameError" :success="nameSuccess" />
        </div>
      </div>
      <NuxtPage />
    </template>
  </AppPage>
</template>
