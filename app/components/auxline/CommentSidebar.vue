<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import { buildLoginPath } from '~~/lib/auth-links'
import { authClient } from '~~/lib/client'
import { formatDateTime } from '~~/lib/formatDateTime'

interface CommentReplyTo {
  uid: string | null
  name: string | null
  content: string | null
}

interface CommentItem {
  id: string
  uid: string | null
  name: string | null
  avatar: string | null
  content: string | null
  replyTo: CommentReplyTo | null
  createdAt: string | null
  likes: number
  dislikes: number
}

interface CommentsResponse {
  path: string
  total: number
  items: CommentItem[]
}

const props = withDefaults(defineProps<{
  limit?: number
}>(), {
  limit: 30,
})

const MAX_CONTENT_LENGTH = 500
const MAX_LIMIT = 100

const route = useRoute()
const session = authClient.useSession()
const isHydrated = ref(false)
const path = computed(() => route.path || '/')
const isLoggedIn = computed(() => isHydrated.value && Boolean(session.value?.data?.user))

const limit = computed(() => {
  const raw = props.limit
  if (!Number.isFinite(raw) || raw <= 0) {
    return 30
  }
  return Math.min(Math.floor(raw), MAX_LIMIT)
})

const { data, pending, error, refresh } = useFetch<CommentsResponse>(
  () => `/api/comments?path=${encodeURIComponent(path.value)}&limit=${limit.value}`,
  { watch: [path, limit] },
)

const items = computed(() => data.value?.items ?? [])
const total = computed(() => data.value?.total ?? 0)
const commentDraft = ref('')
const replyTarget = ref<CommentItem | null>(null)
const draftInput = useTemplateRef<HTMLTextAreaElement>('draftInput')
const toast = useToast()
const isSubmitting = ref(false)
const canSubmit = computed(() => {
  return commentDraft.value.trim().length > 0 && !isSubmitting.value
})
const loginLink = computed(() => buildLoginPath(route.fullPath || '/'))

const countFormatter = new Intl.NumberFormat('zh-CN')
const skeletonRows = Array.from({ length: 8 }, (_, index) => index)

function formatDate(value: string | null | undefined): string {
  return formatDateTime(value, { fallback: '--' })
}

function formatCount(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '--'
  }
  return countFormatter.format(value)
}

function displayName(item: Pick<CommentItem, 'uid' | 'name'>): string {
  if (item.name && item.name.trim().length > 0) {
    return item.name
  }
  if (item.uid) {
    return `UID ${item.uid}`
  }
  return 'Anonymous'
}

async function startReply(item: CommentItem): Promise<void> {
  replyTarget.value = item
  await nextTick()
  draftInput.value?.focus()
}

async function submitComment(): Promise<void> {
  // 表单只在登录后出现；内容为空或提交中时按钮已禁用，这里只是兜底
  if (!canSubmit.value) {
    return
  }
  isSubmitting.value = true
  try {
    // 扣积分的提示由 $fetch 层统一弹出
    await $fetch('/api/comments', {
      method: 'POST',
      body: {
        path: path.value,
        content: commentDraft.value.trim(),
        parentId: replyTarget.value?.id,
      },
    })
    commentDraft.value = ''
    replyTarget.value = null
    await refresh()
  }
  catch (error) {
    toast.error('评论提交失败', error)
  }
  finally {
    isSubmitting.value = false
  }
}

watch(path, () => {
  commentDraft.value = ''
  replyTarget.value = null
})

onMounted(() => {
  isHydrated.value = true
})
</script>

<template>
  <section class="flex h-full min-h-0 w-full flex-col">
    <!-- 评论栏：本页路径与条数 → 输入框 → 列表（列表自己滚）；评论之间只用一条细线分隔 -->
    <div class="flex items-center justify-between gap-3 px-4 pb-2 pt-3 text-xs text-[var(--auxline-fg-muted)]">
      <span class="min-w-0 truncate" :title="path">本页 <span class="font-mono">{{ path }}</span></span>
      <span v-if="total > 0" class="shrink-0">{{ formatCount(total) }} 条</span>
    </div>
    <!-- 未登录不摆一个禁用的输入框，只给一行登录入口 -->
    <template v-if="!isLoggedIn">
      <div class="zr-comment-guest flex items-center justify-between gap-2 border-b border-[var(--auxline-line)] px-4 pb-3">
        <span class="text-[13px] text-[var(--auxline-fg-2)]">登录后可评论</span>
        <AuxlineBtn :to="loginLink" size="sm" variant="contrast">
          登录
        </AuxlineBtn>
      </div>
      <!-- 上次是登录状态时（<html data-authed>），会话结果回来前用它代替上面那行：和输入框同样的结构，只占位、不显示，评论列表不会被顶下去 -->
      <div class="zr-comment-reserve flex-col gap-2 border-b border-[var(--auxline-line)] px-4 pb-3" aria-hidden="true">
        <textarea rows="3" disabled tabindex="-1" class="zr-input invisible w-full resize-none !text-[13px]" />
        <div class="h-8" />
      </div>
    </template>
    <form
      v-else
      class="flex flex-col gap-2 border-b border-[var(--auxline-line)] px-4 pb-3"
      @submit.prevent="submitComment"
    >
      <div v-if="replyTarget" class="flex items-center justify-between gap-2 text-xs text-[var(--auxline-fg-muted)]">
        <span class="min-w-0 truncate">回复 {{ displayName(replyTarget) }}</span>
        <button
          type="button"
          class="shrink-0 cursor-pointer hover:text-[var(--auxline-fg)]"
          :disabled="isSubmitting"
          @click="replyTarget = null"
        >
          取消
        </button>
      </div>
      <textarea
        ref="draftInput"
        v-model="commentDraft"
        aria-label="评论内容"
        :maxlength="MAX_CONTENT_LENGTH"
        :disabled="isSubmitting"
        rows="3"
        class="zr-input w-full resize-none !text-[13px]"
        @keydown.ctrl.enter.prevent="submitComment"
        @keydown.meta.enter.prevent="submitComment"
      />
      <div class="flex items-center justify-between gap-2">
        <span class="text-xs text-[var(--auxline-fg-muted)]">
          {{ commentDraft.length > 0 ? `${commentDraft.length} / ${MAX_CONTENT_LENGTH}` : `最多 ${MAX_CONTENT_LENGTH} 字` }}
        </span>
        <AuxlineBtn
          type="submit"
          size="sm"
          variant="contrast"
          :loading="isSubmitting"
          :disabled="!canSubmit"
        >
          发送
        </AuxlineBtn>
      </div>
    </form>
    <div class="min-h-0 flex-1 overflow-y-auto">
      <template v-if="pending">
        <div
          v-for="index in skeletonRows"
          :key="`comment-skeleton-${index}`"
          class="flex gap-3 border-b border-[var(--auxline-line)] px-4 py-3"
        >
          <span class="zr-skel h-7 w-7 shrink-0 rounded-full" />
          <div class="flex min-w-0 flex-1 flex-col gap-2">
            <div class="flex items-center justify-between">
              <span class="zr-skel h-3 w-20 rounded" />
              <span class="zr-skel h-3 w-12 rounded" />
            </div>
            <span class="zr-skel h-3.5 w-full rounded" />
          </div>
        </div>
      </template>
      <AuxlineEmpty
        v-else-if="error"
        compact
        tone="error"
        title="评论加载失败"
      >
        <AuxlineBtn size="sm" variant="outline" @click="refresh()">
          重试
        </AuxlineBtn>
      </AuxlineEmpty>
      <AuxlineEmpty
        v-else-if="items.length === 0"
        compact
        icon="i-heroicons-chat-bubble-left-right"
        title="暂无评论"
      />
      <template v-else>
        <article
          v-for="item in items"
          :key="item.id"
          class="flex gap-3 border-b border-[var(--auxline-line)] px-4 py-3 last:border-b-0"
        >
          <AuxlineAvatar :src="item.avatar" :name="displayName(item)" :size="28" />
          <div class="flex min-w-0 flex-1 flex-col gap-1">
            <div class="flex items-baseline justify-between gap-2 text-xs">
              <span class="truncate font-medium text-[var(--auxline-fg-2)]">{{ displayName(item) }}</span>
              <span class="shrink-0 text-[var(--auxline-fg-muted)]">{{ formatDate(item.createdAt) }}</span>
            </div>
            <p v-if="item.replyTo" class="truncate text-xs text-[var(--auxline-fg-muted)]" :title="item.replyTo.content ?? undefined">
              回复 {{ displayName(item.replyTo) }}：{{ item.replyTo.content }}
            </p>
            <p v-if="item.content" class="whitespace-pre-wrap break-words text-[13px] leading-relaxed text-[var(--auxline-fg)]">
              {{ item.content }}
            </p>
            <p v-else class="text-xs text-[var(--auxline-fg-muted)]">
              --
            </p>
            <button
              v-if="isLoggedIn"
              type="button"
              class="cursor-pointer self-start text-xs text-[var(--auxline-fg-muted)] hover:text-[var(--auxline-fg)]"
              :aria-label="`回复 ${displayName(item)}`"
              :disabled="isSubmitting"
              @click="startReply(item)"
            >
              回复
            </button>
          </div>
        </article>
      </template>
    </div>
  </section>
</template>

<style>
.zr-comment-reserve { display: none; }
:root[data-authed] .zr-comment-guest { display: none; }
:root[data-authed] .zr-comment-reserve { display: flex; }
</style>
