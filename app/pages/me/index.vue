<script setup lang="ts">
import { RButton } from '@roku-ui/vue'
import { computed, ref } from 'vue'
import type { BadgeKey } from '~~/lib/badges'
import { authClient } from '~~/lib/client'
import { buildVerificationCallbackUrl } from '~~/lib/auth-links'
import { formatDateTime } from '~~/lib/formatDateTime'

useSeoMeta({
  title: '个人资料',
  description: '查看并管理你的账户基础信息、经验与积分概览。',
  ogTitle: '个人资料',
  ogDescription: '查看并管理你的账户基础信息、经验与积分概览。',
})

const session = authClient.useSession()
const user = computed(() => session.value?.data?.user ?? null)
const { data: badgeData } = useFetch<{ badges: BadgeKey[] }>('/api/user/badges')
const badges = computed(() => badgeData.value?.badges ?? [])
const resendError = ref<string | null>(null)
const resendSuccess = ref<string | null>(null)
const isSendingVerification = ref(false)

function formatDate(value: string | Date | null | undefined): string {
  return formatDateTime(value, { fallback: '--', useRawOnInvalid: false })
}

async function resendVerificationEmail(): Promise<void> {
  if (!user.value || isSendingVerification.value) {
    return
  }

  resendError.value = null
  resendSuccess.value = null
  isSendingVerification.value = true

  try {
    const { error } = await authClient.sendVerificationEmail({
      email: user.value.email,
      callbackURL: buildVerificationCallbackUrl('/me'),
    })

    if (error) {
      resendError.value = error.message ?? '发送验证邮件失败。'
      return
    }

    resendSuccess.value = '验证邮件已发送，请检查你的邮箱。'
  }
  catch (error) {
    if (error && typeof error === 'object' && 'message' in error) {
      resendError.value = String(error.message) || '发送验证邮件失败。'
      return
    }
    resendError.value = '发送验证邮件失败。'
  }
  finally {
    isSendingVerification.value = false
  }
}
</script>

<template>
  <div v-if="user">
    <div class="mb-4 grid grid-cols-2 -mx-3.5">
      <div class="stat">
        <span class="stat__label">经验</span>
        <span class="stat__value">{{ formatCount(user.exp) }}</span>
      </div>
      <div class="stat">
        <span class="stat__label">积分 · <NuxtLink to="/credits" class="text-link">规则</NuxtLink></span>
        <span class="stat__value">{{ formatCount(user.credit) }}</span>
      </div>
    </div>
    <div v-if="badges.length > 0" class="form-row">
      <span>徽章</span>
      <AppBadges :keys="badges" />
    </div>
    <div class="form-row">
      <span>邮箱验证</span>
      <div class="flex items-center gap-3">
        <span class="chip chip--sm" :class="user.emailVerified ? 'chip--success' : 'chip--danger'">
          {{ user.emailVerified ? '已验证' : '未验证' }}
        </span>
        <RButton v-if="!user.emailVerified" size="sm" :loading="isSendingVerification" @click="resendVerificationEmail">
          重新发送
        </RButton>
      </div>
    </div>
    <AppFormMessage :error="resendError" :success="resendSuccess" />
    <div class="form-row">
      <span>注册时间</span>
      <span class="num text-text-2">{{ formatDate(user.createdAt) }}</span>
    </div>
    <div class="form-row">
      <span>最近更新</span>
      <span class="num text-text-2">{{ formatDate(user.updatedAt) }}</span>
    </div>
  </div>
</template>
