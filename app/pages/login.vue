<script setup lang="ts">
import { RButton } from '@roku-ui/vue'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { authClient } from '~~/lib/client'
import { buildRegisterPath, buildVerificationCallbackUrl, buildVerifyEmailPath, resolveRedirectPath } from '~~/lib/auth-links'

definePageMeta({ layout: 'bare' })

const email = ref('')
const password = ref('')
const credentialError = ref<string | null>(null)
const socialError = ref<string | null>(null)
const isCredentialSigningIn = ref(false)
const isSocialSigningIn = ref(false)
const route = useRoute()
const router = useRouter()
const resetSuccessMessage = computed(() => {
  return route.query.reset === 'success' ? '密码已重置，请使用新密码登录。' : null
})
const verifiedSuccessMessage = computed(() => {
  return route.query.verified === 'success' ? '邮箱已验证，现在可以登录了。' : null
})
const redirectTarget = computed(() => {
  return resolveRedirectPath(route.query.redirect ?? route.query.next)
})

useSeoMeta({
  title: '登录',
})

interface RequestErrorPayload {
  statusMessage?: string
  message?: string
  data?: {
    email?: string
  }
}

function readErrorPayload(error: unknown): RequestErrorPayload | null {
  if (!error || typeof error !== 'object' || !('data' in error)) {
    return null
  }
  const payload = error.data
  return payload && typeof payload === 'object' ? payload as RequestErrorPayload : null
}

function readErrorStatus(error: unknown): number | null {
  if (!error || typeof error !== 'object') {
    return null
  }
  if ('statusCode' in error && typeof error.statusCode === 'number') {
    return error.statusCode
  }
  if ('status' in error && typeof error.status === 'number') {
    return error.status
  }
  return null
}

async function signInWithGithub() {
  socialError.value = null
  isSocialSigningIn.value = true

  try {
    const baseOrigin = globalThis.window === undefined ? '' : globalThis.location.origin
    const callbackURL = baseOrigin
      ? new URL(redirectTarget.value, baseOrigin).toString()
      : redirectTarget.value
    const { data, error } = await authClient.signIn.social({
      provider: 'github',
      callbackURL,
    })

    if (error) {
      socialError.value = error.message ?? '登录失败。'
      return
    }

    if (data?.url && globalThis.window !== undefined) {
      globalThis.location.href = data.url
    }
  }
  finally {
    isSocialSigningIn.value = false
  }
}

async function signInWithPassword() {
  if (isCredentialSigningIn.value) {
    return
  }
  credentialError.value = null
  isCredentialSigningIn.value = true

  try {
    const trimmedEmail = email.value.trim().toLowerCase()
    if (!trimmedEmail) {
      credentialError.value = '请输入邮箱。'
      return
    }
    if (!password.value) {
      credentialError.value = '请输入密码。'
      return
    }

    const verificationCallbackURL = buildVerificationCallbackUrl(redirectTarget.value)
    await $fetch('/api/auth/sign-in/email', {
      method: 'POST',
      body: {
        email: trimmedEmail,
        password: password.value,
        callbackURL: verificationCallbackURL,
      },
    })
    await router.replace(redirectTarget.value)
  }
  catch (error) {
    const statusCode = readErrorStatus(error)
    const payload = readErrorPayload(error)
    const maybeEmail = payload?.data?.email

    if (statusCode === 403 && maybeEmail) {
      await router.replace(buildVerifyEmailPath(maybeEmail, redirectTarget.value))
      return
    }

    if (payload) {
      credentialError.value = payload.message ?? payload.statusMessage ?? '登录失败。'
      return
    }
    credentialError.value = '登录失败。'
  }
  finally {
    isCredentialSigningIn.value = false
  }
}
</script>

<template>
  <AppAuthPanel title="登录">
    <form class="auth-form" @submit.prevent="signInWithPassword">
      <AppFormMessage :error="credentialError" :success="resetSuccessMessage ?? verifiedSuccessMessage" />
      <AppFormField v-model="email" label="邮箱" type="email" autocomplete="email" />
      <AppFormField v-model="password" label="密码" type="password" autocomplete="current-password">
        <template #label>
          <NuxtLink to="/forgot-password" class="text-link text-xs">
            忘记密码
          </NuxtLink>
        </template>
      </AppFormField>
      <RButton type="submit" size="lg" variant="primary" :loading="isCredentialSigningIn" :disabled="!email || !password">
        登录
      </RButton>
    </form>
    <div class="grid gap-2">
      <RButton size="lg" :loading="isSocialSigningIn" @click="signInWithGithub">
        <span class="i-jannchie-github" aria-hidden="true" />
        使用 GitHub 登录
      </RButton>
      <AppFormMessage :error="socialError" />
    </div>
    <p class="m-0 text-sm text-text-3">
      还没有账号？<NuxtLink :to="buildRegisterPath(redirectTarget)" class="text-link">注册</NuxtLink>
    </p>
  </AppAuthPanel>
</template>
