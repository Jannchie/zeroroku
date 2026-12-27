<script setup lang="ts">
import { RButton, useAutosize } from '@roku-ui/vue'
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import { buildLoginPath } from '~~/lib/auth-links'
import { authClient } from '~~/lib/client'
import { cardKey, type CommentCard } from '~~/lib/comment-cards'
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
  cards: CommentCard[]
}

const MAX_CONTENT_LENGTH = 500
const COMMENT_LIMIT = 30

const route = useRoute()
const session = authClient.useSession()
const isHydrated = ref(false)
const path = computed(() => route.path || '/')
const isLoggedIn = computed(() => isHydrated.value && Boolean(session.value?.data?.user))

const { data, pending, error, refresh } = useFetch<CommentsResponse>(
  () => `/api/comments?path=${encodeURIComponent(path.value)}&limit=${COMMENT_LIMIT}`,
  { watch: [path] },
)

const items = computed(() => data.value?.items ?? [])
const cards = computed(() => new Map((data.value?.cards ?? []).map(card => [cardKey(card.mid, card.date), card])))
const total = computed(() => data.value?.total ?? 0)
const commentDraft = ref('')
const replyTarget = ref<CommentItem | null>(null)
const draftInput = useTemplateRef<HTMLTextAreaElement>('draftInput')
useAutosize(draftInput, commentDraft)
const toast = useAppToast()
const isSubmitting = ref(false)
const isPickerOpen = ref(false)
const canSubmit = computed(() => {
  return commentDraft.value.trim().length > 0 && !isSubmitting.value
})
const loginLink = computed(() => buildLoginPath(route.fullPath || '/'))

function formatDate(value: string | null): string {
  return formatDateTime(value, { fallback: '--' })
}

function displayName(item: Pick<CommentItem, 'uid' | 'name'>): string {
  if (item.name && item.name.trim().length > 0) {
    return item.name
  }
  if (item.uid) {
    return `UID ${item.uid}`
  }
  return '匿名用户'
}

async function startReply(item: CommentItem): Promise<void> {
  replyTarget.value = item
  await nextTick()
  draftInput.value?.focus()
}

// 插到光标处；卡片单独成行显示，不必补换行
async function insertCard(token: string): Promise<void> {
  const input = draftInput.value
  const start = input?.selectionStart ?? commentDraft.value.length
  const end = input?.selectionEnd ?? start
  const next = commentDraft.value.slice(0, start) + token + commentDraft.value.slice(end)
  if (next.length > MAX_CONTENT_LENGTH) {
    toast.show({ message: '评论字数已满', tone: 'danger' })
    return
  }
  commentDraft.value = next
  isPickerOpen.value = false
  await nextTick()
  input?.focus()
  input?.setSelectionRange(start + token.length, start + token.length)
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
  isPickerOpen.value = false
})

onMounted(() => {
  isHydrated.value = true
})
</script>

<template>
  <!-- 输入框 → 列表，列表自己滚。放在 RDialog 里时由对话框滚 -->
  <section class="app-comments">
    <template v-if="!isLoggedIn">
      <div class="app-comments__guest flex items-center justify-between gap-2">
        <span class="text-sm text-text-2">登录后可评论</span>
        <NuxtLink :to="loginLink" class="btn btn--sm">
          登录
        </NuxtLink>
      </div>
      <!-- 上次是登录状态时，会话结果回来前按输入框的高度留位 -->
      <div class="app-comments__reserve" aria-hidden="true" />
    </template>
    <form v-else class="flex flex-col gap-2" @submit.prevent="submitComment">
      <div v-if="replyTarget" class="flex items-center justify-between gap-2 text-xs text-text-3">
        <span class="min-w-0 truncate">回复 {{ displayName(replyTarget) }}</span>
        <RButton size="sm" variant="ghost" :disabled="isSubmitting" @click="replyTarget = null">
          取消
        </RButton>
      </div>
      <textarea
        ref="draftInput"
        v-model="commentDraft"
        aria-label="评论内容"
        :maxlength="MAX_CONTENT_LENGTH"
        :disabled="isSubmitting"
        rows="3"
        class="input resize-none"
        @keydown.ctrl.enter.prevent="submitComment"
        @keydown.meta.enter.prevent="submitComment"
      />
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <RButton
            size="sm"
            variant="ghost"
            icon="i-jannchie-chart-line"
            label="插入粉丝数据"
            :pressed="isPickerOpen"
            :disabled="isSubmitting"
            @click="isPickerOpen = !isPickerOpen"
          />
          <span class="num text-xs text-text-3">{{ commentDraft.length }} / {{ MAX_CONTENT_LENGTH }}</span>
        </div>
        <RButton type="submit" size="sm" variant="primary" :loading="isSubmitting" :disabled="!canSubmit">
          发送
        </RButton>
      </div>
      <AppCommentCardPicker v-if="isPickerOpen" @insert="insertCard" @close="isPickerOpen = false" />
    </form>

    <p v-if="total > 0" class="group-label num">
      {{ formatCount(total) }} 条评论
    </p>
    <div class="app-comments__list">
      <template v-if="pending">
        <div v-for="index in 6" :key="index" class="flex gap-3" aria-hidden="true">
          <span class="skeleton h-6 w-6 shrink-0 rounded-full" />
          <div class="grid flex-1 content-start gap-2 pt-1.5">
            <span class="skeleton h-3 w-20" />
            <span class="skeleton h-3 w-full" />
          </div>
        </div>
      </template>
      <AppEmptyState v-else-if="error" failed title="评论加载失败" @retry="refresh()" />
      <AppEmptyState v-else-if="items.length === 0" icon="i-jannchie-chats" title="暂无评论" />
      <article v-for="item in items" v-else :key="item.id" class="flex gap-3">
        <AppAvatar :src="item.avatar" :name="displayName(item)" size="sm" />
        <div class="flex min-w-0 flex-1 flex-col gap-1 pt-0.5">
          <div class="flex items-baseline justify-between gap-2 text-xs">
            <span class="truncate font-medium text-text-2">{{ displayName(item) }}</span>
            <time class="num shrink-0 text-text-3">{{ formatDate(item.createdAt) }}</time>
          </div>
          <p v-if="item.replyTo" class="m-0 truncate text-xs text-text-3">
            回复 {{ displayName(item.replyTo) }}：{{ item.replyTo.content }}
          </p>
          <AppCommentContent :content="item.content || '--'" :cards="cards" />
          <button
            v-if="isLoggedIn"
            type="button"
            class="app-comments__reply"
            :aria-label="`回复 ${displayName(item)}`"
            :disabled="isSubmitting"
            @click="startReply(item)"
          >
            回复
          </button>
        </div>
      </article>
    </div>
  </section>
</template>

<style>
.app-comments { display: flex; flex-direction: column; gap: 0.75rem; }
.app-comments__list { display: flex; flex-direction: column; gap: 1.25rem; }
.app-comments__reply { align-self: flex-start; padding: 0; border: 0; background: none; font: inherit; font-size: 0.75rem; color: var(--text-3); cursor: pointer; }
.app-comments__reply:hover { color: var(--text); }
.app-comments__reserve { display: none; height: 7rem; }
:root[data-authed] .app-comments__guest { display: none; }
:root[data-authed] .app-comments__reserve { display: block; }

/* 停靠时：输入框不动，列表在余下的高度里滚 */
.app-pane > .app-comments { padding: 0.25rem 0 0 1rem; }
.app-pane > .app-comments > :not(.app-comments__list) { margin-right: 1rem; }
.app-pane .app-comments__list { flex: 1; min-height: 0; padding: 0 1rem 1.5rem 0; overflow-y: auto; }
</style>
