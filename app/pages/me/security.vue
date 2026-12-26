<script setup lang="ts">
import { RButton } from '@roku-ui/vue'
import { computed, ref } from 'vue'
import { authClient } from '~~/lib/client'

useSeoMeta({
  title: '账户安全',
  description: '在这里更新密码并维护账户安全设置。',
  ogTitle: '账户安全',
  ogDescription: '在这里更新密码并维护账户安全设置。',
})

const session = authClient.useSession()
const user = computed(() => session.value?.data?.user ?? null)
const currentPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const passwordError = ref<string | null>(null)
const passwordSuccess = ref<string | null>(null)
const isChangingPassword = ref(false)
const canChangePassword = computed(() => {
  if (!currentPassword.value || !newPassword.value || !confirmPassword.value) {
    return false
  }
  return !isChangingPassword.value
})

function onPasswordInput() {
  passwordError.value = null
  passwordSuccess.value = null
}

async function changePassword() {
  if (isChangingPassword.value) {
    return
  }
  passwordError.value = null
  passwordSuccess.value = null

  if (!user.value) {
    passwordError.value = '当前未登录。'
    return
  }
  if (!currentPassword.value) {
    passwordError.value = '请输入当前密码。'
    return
  }
  if (!newPassword.value) {
    passwordError.value = '请输入新密码。'
    return
  }
  if (newPassword.value.length < 8) {
    passwordError.value = '新密码至少需要 8 位。'
    return
  }
  if (newPassword.value !== confirmPassword.value) {
    passwordError.value = '两次输入的新密码不一致。'
    return
  }
  if (newPassword.value === currentPassword.value) {
    passwordError.value = '新密码不能与当前密码一致。'
    return
  }

  isChangingPassword.value = true
  try {
    const { error } = await authClient.changePassword({
      currentPassword: currentPassword.value,
      newPassword: newPassword.value,
      revokeOtherSessions: true,
    })
    if (error) {
      passwordError.value = error.message ?? '修改密码失败。'
      return
    }
    currentPassword.value = ''
    newPassword.value = ''
    confirmPassword.value = ''
    passwordSuccess.value = '密码已更新。'
  }
  catch (error) {
    if (error && typeof error === 'object' && 'message' in error) {
      passwordError.value = String(error.message) || '修改密码失败。'
      return
    }
    passwordError.value = '修改密码失败。'
  }
  finally {
    isChangingPassword.value = false
  }
}
</script>

<template>
  <section v-if="user">
    <h2 class="section-title mb-3">
      修改密码
    </h2>
    <form class="grid max-w-sm gap-3.5" @submit.prevent="changePassword" @input="onPasswordInput">
      <AppFormField v-model="currentPassword" label="当前密码" type="password" autocomplete="current-password" :disabled="isChangingPassword" />
      <AppFormField v-model="newPassword" label="新密码" type="password" autocomplete="new-password" hint="至少 8 位" :disabled="isChangingPassword" />
      <AppFormField v-model="confirmPassword" label="确认新密码" type="password" autocomplete="new-password" :disabled="isChangingPassword" />
      <AppFormMessage :error="passwordError" :success="passwordSuccess" />
      <div class="flex items-center gap-3">
        <RButton type="submit" variant="primary" :loading="isChangingPassword" :disabled="!canChangePassword">
          更新密码
        </RButton>
        <span class="text-xs text-text-3">其他设备会退出登录</span>
      </div>
    </form>
  </section>
</template>
