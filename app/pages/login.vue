<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { authClient } from '~~/lib/client'
import { buildVerificationCallbackUrl, buildVerifyEmailPath, resolveRedirectPath } from '~~/lib/auth-links'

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
  <AuxlineAuthPanel title="登录" subtitle="登录后可观测 UP 主、发表评论并累积积分">
    <form
      class="zr-auth-form"
      @submit.prevent="signInWithPassword"
    >
      <p v-if="resetSuccessMessage" class="zr-auth-note text-[var(--zr-success)]">
        {{ resetSuccessMessage }}
      </p>
      <p v-else-if="verifiedSuccessMessage" class="zr-auth-note text-[var(--zr-success)]">
        {{ verifiedSuccessMessage }}
      </p>
      <label class="zr-field">
        邮箱
        <input
          v-model="email"
          type="email"
          autocomplete="email"
          class="zr-input w-full"
        >
      </label>
      <div class="zr-field">
        <span class="flex items-baseline justify-between">
          <label for="login-password">密码</label>
          <NuxtLink to="/forgot-password" class="zr-auth-link">忘记密码？</NuxtLink>
        </span>
        <input
          id="login-password"
          v-model="password"
          type="password"
          autocomplete="current-password"
          class="zr-input w-full"
          @keydown.enter.exact.prevent="signInWithPassword"
        >
      </div>
      <p v-if="credentialError" class="zr-auth-note text-[var(--zr-danger)]">
        {{ credentialError }}
      </p>
      <AuxlineBtn
        type="submit"
        variant="contrast"
        size="lg"
        :loading="isCredentialSigningIn"
        :disabled="!email || !password"
      >
        登录
      </AuxlineBtn>
    </form>
    <div class="zr-auth-divider" aria-hidden="true">
      或
    </div>
    <AuxlineBtn
      size="lg"
      class="zr-auth-alt"
      :loading="isSocialSigningIn"
      @click="signInWithGithub"
    >
      使用 GitHub 登录
    </AuxlineBtn>
    <p v-if="socialError" class="zr-auth-note text-[var(--zr-danger)]">
      {{ socialError }}
    </p>
    <p class="zr-auth-foot">
      还没有账号？
      <NuxtLink :to="`/register?redirect=${encodeURIComponent(redirectTarget)}`" class="zr-auth-link-strong">注册</NuxtLink>
    </p>
  </AuxlineAuthPanel>
</template>
