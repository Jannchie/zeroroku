<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { authClient } from '~~/lib/client'

definePageMeta({
  middleware: ['auth'],
})

const session = authClient.useSession()
const user = computed(() => session.value?.data?.user ?? null)
const displayName = computed(() => user.value?.name ?? user.value?.email ?? '用户')
const avatarUrl = computed(() => user.value?.image ?? null)
const avatarInitial = computed(() => displayName.value.slice(0, 1).toUpperCase())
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
const activeTab = computed<'profile' | 'security'>(() => {
  return route.path.startsWith('/me/security') ? 'security' : 'profile'
})
const meTabs = [
  { key: 'profile', label: '资料', to: '/me' },
  { key: 'security', label: '安全', to: '/me/security' },
] as const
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
  <section class="zr-page zr-page--narrow">
    <AuxlinePageHeader
      title="个人资料"
    />

    <div v-if="!user" class="zr-panel">
      <AuxlineEmpty icon="i-heroicons-user-circle" title="当前未登录" description="登录后可以查看经验、积分并管理账户">
        <AuxlineBtn :to="loginLink" variant="contrast">
          去登录
        </AuxlineBtn>
      </AuxlineEmpty>
    </div>

    <template v-else>
      <div class="zr-panel">
        <div class="flex items-start gap-4 p-[var(--zr-pad)]">
          <AuxlineAvatar :src="avatarUrl" :name="avatarInitial" :size="56" />
          <div class="flex min-w-0 flex-1 flex-col items-start gap-1 text-left">
            <form
              v-if="isEditingName"
              class="flex flex-wrap items-center gap-2"
              @submit.prevent="updateName"
            >
              <input
                v-model="nameDraft"
                type="text"
                autocomplete="username"
                aria-label="用户名"
                :disabled="isUpdatingName"
                class="zr-input w-48"
                @input="onNameInput"
                @keydown.esc.prevent="cancelNameEdit"
              >
              <AuxlineBtn
                type="submit"
                variant="contrast"
                :loading="isUpdatingName"
                :disabled="!canSaveName"
              >
                保存
              </AuxlineBtn>
              <AuxlineBtn
                type="button"
                :disabled="isUpdatingName"
                @click="cancelNameEdit"
              >
                取消
              </AuxlineBtn>
            </form>
            <div v-else class="flex flex-wrap items-center gap-2">
              <span class="text-lg font-semibold leading-8 tracking-tight">
                {{ displayName }}
              </span>
              <AuxlineBtn
                type="button"
                size="xs"
                variant="outline"
                @click="startNameEdit"
              >
                修改
              </AuxlineBtn>
            </div>
            <p v-if="nameError" class="zr-note zr-note--error" role="alert">
              {{ nameError }}
            </p>
            <p v-else-if="nameSuccess" class="zr-note zr-note--ok" role="status">
              {{ nameSuccess }}
            </p>
            <span class="max-w-full truncate text-xs text-[var(--auxline-fg-muted)]">
              {{ user.email }} · <span class="font-mono">#{{ user.id }}</span>
            </span>
          </div>
        </div>
      </div>

      <nav class="zr-seg self-start" aria-label="个人资料设置">
        <NuxtLink
          v-for="tab in meTabs"
          :key="tab.key"
          :to="tab.to"
          class="zr-seg-item"
          :aria-current="activeTab === tab.key ? 'page' : undefined"
        >
          {{ tab.label }}
        </NuxtLink>
      </nav>
      <NuxtPage />
    </template>
  </section>
</template>
