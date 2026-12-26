<script setup lang="ts">
import { RButton } from '@roku-ui/vue'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { authClient } from '~~/lib/client'
import { buildLoginPath, buildVerificationCallbackUrl, buildVerifyEmailPath, resolveRedirectPath } from '~~/lib/auth-links'

definePageMeta({ layout: 'bare' })

useSeoMeta({
  title: '注册',
  description: '创建 ZeroRoku 账号并完成邮箱验证。',
  ogTitle: '注册',
  ogDescription: '创建 ZeroRoku 账号并完成邮箱验证。',
})

const route = useRoute()
const router = useRouter()
const name = ref('')
const email = ref('')
const password = ref('')
const confirmPassword = ref('')
const errorMessage = ref<string | null>(null)
const isSubmitting = ref(false)

const redirectTarget = computed(() => resolveRedirectPath(route.query.redirect))
const canSubmit = computed(() => {
  return Boolean(
    name.value.trim()
    && email.value.trim()
    && password.value
    && confirmPassword.value
    && !isSubmitting.value,
  )
})

function clearFeedback(): void {
  errorMessage.value = null
}

async function register(): Promise<void> {
  if (isSubmitting.value) {
    return
  }

  errorMessage.value = null

  const trimmedName = name.value.trim()
  const normalizedEmail = email.value.trim().toLowerCase()

  if (!trimmedName) {
    errorMessage.value = '请输入用户名。'
    return
  }
  if (trimmedName.length < 2 || trimmedName.length > 32) {
    errorMessage.value = '用户名长度需在 2-32 个字符之间。'
    return
  }
  if (!normalizedEmail) {
    errorMessage.value = '请输入邮箱。'
    return
  }
  if (!password.value) {
    errorMessage.value = '请输入密码。'
    return
  }
  if (password.value.length < 8) {
    errorMessage.value = '密码至少需要 8 位。'
    return
  }
  if (password.value !== confirmPassword.value) {
    errorMessage.value = '两次输入的密码不一致。'
    return
  }

  isSubmitting.value = true

  try {
    const { error } = await authClient.signUp.email({
      name: trimmedName,
      email: normalizedEmail,
      password: password.value,
      callbackURL: buildVerificationCallbackUrl(redirectTarget.value),
    })

    if (error) {
      errorMessage.value = error.message ?? '注册失败。'
      return
    }

    await router.replace(buildVerifyEmailPath(normalizedEmail, redirectTarget.value))
  }
  catch (error) {
    if (error && typeof error === 'object' && 'message' in error) {
      errorMessage.value = String(error.message) || '注册失败。'
      return
    }
    errorMessage.value = '注册失败。'
  }
  finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <AppAuthPanel title="注册">
    <form class="auth-form" @submit.prevent="register" @input="clearFeedback">
      <AppFormField v-model="name" label="用户名" autocomplete="username" hint="2-32 个字符" />
      <AppFormField v-model="email" label="邮箱" type="email" autocomplete="email" />
      <AppFormField v-model="password" label="密码" type="password" autocomplete="new-password" hint="至少 8 位" />
      <AppFormField v-model="confirmPassword" label="确认密码" type="password" autocomplete="new-password" />
      <AppFormMessage :error="errorMessage" />
      <RButton type="submit" size="lg" variant="primary" :loading="isSubmitting" :disabled="!canSubmit">
        创建账号
      </RButton>
    </form>
    <p class="m-0 text-sm text-text-3">
      已有账号？<NuxtLink :to="buildLoginPath(redirectTarget)" class="text-link">登录</NuxtLink>
    </p>
  </AppAuthPanel>
</template>
