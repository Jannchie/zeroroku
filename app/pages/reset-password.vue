<script setup lang="ts">
import { RButton } from '@roku-ui/vue'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { authClient } from '~~/lib/client'

definePageMeta({ layout: 'bare' })

useSeoMeta({
  title: '重置密码',
  description: '使用邮件中的链接设置新的登录密码。',
  ogTitle: '重置密码',
  ogDescription: '使用邮件中的链接设置新的登录密码。',
})

const route = useRoute()
const router = useRouter()
const newPassword = ref('')
const confirmPassword = ref('')
const errorMessage = ref<string | null>(null)
const successMessage = ref<string | null>(null)
const isSubmitting = ref(false)

const token = computed(() => {
  const value = route.query.token
  return typeof value === 'string' && value ? value : null
})

const routeError = computed(() => {
  const value = route.query.error
  return typeof value === 'string' && value ? value : null
})

const tokenErrorMessage = computed(() => {
  if (routeError.value === 'INVALID_TOKEN') {
    return '重置链接无效或已过期，请重新申请。'
  }
  if (routeError.value) {
    return '重置链接不可用，请重新申请。'
  }
  if (!token.value) {
    return '缺少重置令牌，请重新申请。'
  }
  return null
})

const canSubmit = computed(() => {
  if (tokenErrorMessage.value) {
    return false
  }
  if (!newPassword.value || !confirmPassword.value) {
    return false
  }
  return !isSubmitting.value
})

watch(tokenErrorMessage, (value) => {
  errorMessage.value = value
  successMessage.value = null
}, { immediate: true })

function onPasswordInput(): void {
  successMessage.value = null
  errorMessage.value = tokenErrorMessage.value
}

async function submitResetPassword(): Promise<void> {
  if (isSubmitting.value) {
    return
  }

  errorMessage.value = tokenErrorMessage.value
  successMessage.value = null

  if (!token.value) {
    return
  }
  if (!newPassword.value) {
    errorMessage.value = '请输入新密码。'
    return
  }
  if (newPassword.value.length < 8) {
    errorMessage.value = '新密码至少需要 8 位。'
    return
  }
  if (newPassword.value !== confirmPassword.value) {
    errorMessage.value = '两次输入的新密码不一致。'
    return
  }

  isSubmitting.value = true

  try {
    const { error } = await authClient.resetPassword({
      newPassword: newPassword.value,
      token: token.value,
    })

    if (error) {
      errorMessage.value = error.message ?? '重置密码失败。'
      return
    }

    newPassword.value = ''
    confirmPassword.value = ''
    successMessage.value = '密码已重置，请使用新密码登录。'
    await router.replace('/login?reset=success')
  }
  catch (error) {
    if (error && typeof error === 'object' && 'message' in error) {
      errorMessage.value = String(error.message) || '重置密码失败。'
      return
    }
    errorMessage.value = '重置密码失败。'
  }
  finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <AppAuthPanel title="重置密码" subtitle="重置后，其他设备上的登录会失效。">
    <form class="auth-form" @submit.prevent="submitResetPassword" @input="onPasswordInput">
      <AppFormField v-model="newPassword" label="新密码" type="password" autocomplete="new-password" hint="至少 8 位" :disabled="Boolean(tokenErrorMessage) || isSubmitting" />
      <AppFormField v-model="confirmPassword" label="确认新密码" type="password" autocomplete="new-password" :disabled="Boolean(tokenErrorMessage) || isSubmitting" />
      <AppFormMessage :error="errorMessage" :success="successMessage" />
      <RButton type="submit" size="lg" variant="primary" :loading="isSubmitting" :disabled="!canSubmit">
        重置密码
      </RButton>
    </form>
    <NuxtLink to="/forgot-password" class="text-link w-fit text-sm">
      重新发送邮件
    </NuxtLink>
  </AppAuthPanel>
</template>
