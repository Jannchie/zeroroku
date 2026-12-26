<script setup lang="ts">
import { RButton } from '@roku-ui/vue'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { authClient } from '~~/lib/client'
import { buildLoginPath, buildVerificationCallbackUrl, resolveRedirectPath } from '~~/lib/auth-links'

definePageMeta({ layout: 'bare' })

useSeoMeta({
  title: '邮箱验证',
  description: '完成账号邮箱验证，激活邮箱密码登录。',
  ogTitle: '邮箱验证',
  ogDescription: '完成账号邮箱验证，激活邮箱密码登录。',
})

const route = useRoute()
const email = ref(typeof route.query.email === 'string' ? route.query.email : '')
const errorMessage = ref<string | null>(null)
const successMessage = ref<string | null>(null)
const isSubmitting = ref(false)

const mode = computed(() => typeof route.query.mode === 'string' ? route.query.mode : null)
const redirectTarget = computed(() => resolveRedirectPath(route.query.next))
const routeError = computed(() => typeof route.query.error === 'string' ? route.query.error : null)
const isCompleteMode = computed(() => mode.value === 'complete')
const loginPath = computed(() => buildLoginPath(redirectTarget.value, !routeError.value && isCompleteMode.value))

const pageTitle = computed(() => {
  if (isCompleteMode.value) {
    return routeError.value ? '验证链接不可用' : '邮箱已验证'
  }
  return '检查你的邮箱'
})

const isVerified = computed(() => isCompleteMode.value && !routeError.value)

const statusMessage = computed(() => {
  if (isCompleteMode.value) {
    if (routeError.value === 'invalid_token' || routeError.value === 'INVALID_TOKEN') {
      return '验证链接无效或已过期，请重新发送验证邮件。'
    }
    if (routeError.value) {
      return '验证链接不可用，请重新发送验证邮件。'
    }
    return null
  }

  if (email.value) {
    return `验证邮件已发送到 ${email.value}，请打开邮件中的链接完成验证。`
  }
  return '请输入注册邮箱，我们会重新发送验证邮件。'
})

const canSubmit = computed(() => {
  return Boolean(email.value.trim()) && !isSubmitting.value
})

function onEmailInput(): void {
  errorMessage.value = null
  successMessage.value = null
}

async function resendVerificationEmail(): Promise<void> {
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
    const { error } = await authClient.sendVerificationEmail({
      email: normalizedEmail,
      callbackURL: buildVerificationCallbackUrl(redirectTarget.value),
    })

    if (error) {
      errorMessage.value = error.message ?? '发送验证邮件失败。'
      return
    }

    successMessage.value = '验证邮件已重新发送，请检查你的邮箱。'
    email.value = normalizedEmail
  }
  catch (error) {
    if (error && typeof error === 'object' && 'message' in error) {
      errorMessage.value = String(error.message) || '发送验证邮件失败。'
      return
    }
    errorMessage.value = '发送验证邮件失败。'
  }
  finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <AppAuthPanel :title="pageTitle" :subtitle="statusMessage ?? undefined">
    <NuxtLink v-if="isVerified" :to="loginPath" class="btn btn--primary btn--lg">
      登录
    </NuxtLink>
    <template v-else>
      <form class="auth-form" @submit.prevent="resendVerificationEmail" @input="onEmailInput">
        <AppFormField v-model="email" label="邮箱" type="email" autocomplete="email" />
        <AppFormMessage :error="errorMessage" :success="successMessage" />
        <RButton type="submit" size="lg" variant="primary" :loading="isSubmitting" :disabled="!canSubmit">
          重新发送验证邮件
        </RButton>
      </form>
      <div class="flex gap-4 text-sm">
        <NuxtLink :to="loginPath" class="text-link">
          返回登录
        </NuxtLink>
        <NuxtLink to="/register" class="text-link">
          返回注册
        </NuxtLink>
      </div>
    </template>
  </AppAuthPanel>
</template>
