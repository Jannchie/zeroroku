<script setup lang="ts">
import { computed, ref } from 'vue'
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
const resendError = ref<string | null>(null)
const resendSuccess = ref<string | null>(null)
const isSendingVerification = ref(false)

const numberFormatter = new Intl.NumberFormat('zh-CN')

function formatNumber(value: number | string | null | undefined): string {
  if (typeof value === 'number') {
    return numberFormatter.format(Number.isFinite(value) ? value : 0)
  }
  if (typeof value === 'string') {
    const parsed = Number.parseFloat(value)
    return Number.isNaN(parsed) ? '0' : numberFormatter.format(parsed)
  }
  return '0'
}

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
  <div v-if="user" class="flex flex-col gap-3 sm:gap-4">
    <div class="zr-stats zr-stats--2">
      <div class="zr-stat">
        <span class="zr-stat-label">经验</span>
        <span class="zr-stat-value">{{ formatNumber(user.exp) }}</span>
        <span class="zr-stat-meta">观测者榜按经验排名</span>
      </div>
      <div class="zr-stat">
        <span class="zr-stat-label">积分</span>
        <span class="zr-stat-value">{{ formatNumber(user.credit) }}</span>
        <span class="zr-stat-meta">观测 UP 主、发表评论时消耗</span>
      </div>
    </div>

    <div class="zr-panel">
      <div class="zr-panel-head">
        <h2 class="zr-panel-title">
          账户
        </h2>
      </div>
      <div class="zr-kv">
        <span class="zr-kv-label">邮箱验证</span>
        <div class="flex items-center gap-3">
          <span class="zr-tag" :class="user.emailVerified ? 'zr-tag--success' : 'zr-tag--danger'">
            {{ user.emailVerified ? '已验证' : '未验证' }}
          </span>
          <AuxlineBtn
            v-if="!user.emailVerified"
            type="button"
            size="xs"
            variant="outline"
            :loading="isSendingVerification"
            @click="resendVerificationEmail"
          >
            重新发送
          </AuxlineBtn>
        </div>
      </div>
      <div v-if="resendError || resendSuccess" class="zr-kv">
        <p v-if="resendError" class="zr-note zr-note--error" role="alert">
          {{ resendError }}
        </p>
        <p v-else class="zr-note zr-note--ok" role="status">
          {{ resendSuccess }}
        </p>
      </div>
      <div class="zr-kv">
        <span class="zr-kv-label">注册时间</span>
        <span class="zr-kv-value">{{ formatDate(user.createdAt) }}</span>
      </div>
      <div class="zr-kv">
        <span class="zr-kv-label">最近更新</span>
        <span class="zr-kv-value">{{ formatDate(user.updatedAt) }}</span>
      </div>
    </div>
  </div>
</template>
