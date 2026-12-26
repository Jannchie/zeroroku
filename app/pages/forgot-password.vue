<script setup lang="ts">
import { RButton } from '@roku-ui/vue'
import { computed, ref } from 'vue'
import { authClient } from '~~/lib/client'

definePageMeta({ layout: 'bare' })

useSeoMeta({
  title: '找回密码',
  description: '通过邮箱接收重置密码链接。',
  ogTitle: '找回密码',
  ogDescription: '通过邮箱接收重置密码链接。',
})

const email = ref('')
const errorMessage = ref<string | null>(null)
const successMessage = ref<string | null>(null)
const isSubmitting = ref(false)

const canSubmit = computed(() => {
  return Boolean(email.value.trim()) && !isSubmitting.value
})

function buildRedirectTo(): string {
  const origin = globalThis.window?.location.origin
  if (!origin) {
    return '/reset-password'
  }
  return new URL('/reset-password', origin).toString()
}

function onEmailInput(): void {
  errorMessage.value = null
  successMessage.value = null
}

async function requestPasswordReset(): Promise<void> {
  if (isSubmitting.value) {
    return
  }

  errorMessage.value = null
  successMessage.value = null

  const normalizedEmail = email.value.trim().toLowerCase()
  if (!normalizedEmail) {
    errorMessage.value = '请输入邮箱。'
    return
  }

  isSubmitting.value = true

  try {
    const { error } = await authClient.requestPasswordReset({
      email: normalizedEmail,
      redirectTo: buildRedirectTo(),
    })

    if (error) {
      errorMessage.value = error.message ?? '发送重置邮件失败。'
      return
    }

    successMessage.value = '如果该邮箱已注册，我们已经发送了重置链接。'
  }
  catch (error) {
    if (error && typeof error === 'object' && 'message' in error) {
      errorMessage.value = String(error.message) || '发送重置邮件失败。'
      return
    }
    errorMessage.value = '发送重置邮件失败。'
  }
  finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <AppAuthPanel title="找回密码">
    <form class="auth-form" @submit.prevent="requestPasswordReset" @input="onEmailInput">
      <AppFormField v-model="email" label="邮箱" type="email" autocomplete="email" />
      <AppFormMessage :error="errorMessage" :success="successMessage" />
      <RButton type="submit" size="lg" variant="primary" :loading="isSubmitting" :disabled="!canSubmit">
        发送重置邮件
      </RButton>
    </form>
    <NuxtLink to="/login" class="text-link w-fit text-sm">
      返回登录
    </NuxtLink>
  </AppAuthPanel>
</template>
