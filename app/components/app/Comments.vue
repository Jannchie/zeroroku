<script setup lang="ts">
import { RButton, RTime, useAutosize } from '@roku-ui/vue'
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import type { BadgeKey } from '~~/lib/badges'
import { buildLoginPath } from '~~/lib/auth-links'
import { authClient } from '~~/lib/client'
import { cardKey, type CommentCard, MAX_COMMENT_LENGTH } from '~~/lib/comment-cards'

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
  badges: BadgeKey[]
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
  if (next.length > MAX_COMMENT_LENGTH) {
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
      <div class="app-comments__composer">
        <textarea
          ref="draftInput"
          v-model="commentDraft"
          aria-label="评论内容"
          :maxlength="MAX_COMMENT_LENGTH"
          :disabled="isSubmitting"
          rows="2"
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
            <span v-if="commentDraft.length > 0" class="num text-xs text-text-3">{{ commentDraft.length }} / {{ MAX_COMMENT_LENGTH }}</span>
          </div>
          <RButton type="submit" size="sm" variant="primary" :loading="isSubmitting" :disabled="!canSubmit">
            发送
          </RButton>
        </div>
      </div>
      <AppCommentCardPicker v-if="isPickerOpen" @insert="insertCard" @close="isPickerOpen = false" />
    </form>

    <p v-if="total > 0" class="group-label num">
      {{ formatCount(total) }} 条评论
    </p>
    <div class="app-comments__list">
      <template v-if="pending">
        <div v-for="index in 6" :key="index" class="flex gap-2.5" aria-hidden="true">
          <span class="skeleton h-8 w-8 shrink-0 rounded-full" />
          <div class="grid flex-1 content-start gap-2 pt-1.5">
            <span class="skeleton h-3 w-20" />
            <span class="skeleton h-3 w-full" />
          </div>
        </div>
      </template>
      <AppEmptyState v-else-if="error" failed title="评论加载失败" @retry="refresh()" />
      <AppEmptyState v-else-if="items.length === 0" icon="i-jannchie-chats" title="暂无评论" />
      <article v-for="item in items" v-else :key="item.id" class="app-comment">
        <AppAvatar :src="item.avatar" :name="displayName(item)" />
        <div class="grid min-w-0 flex-1 gap-0.5">
          <div class="flex items-center gap-1.5 text-xs">
            <span class="truncate font-medium text-text-2">{{ displayName(item) }}</span>
            <AppBadges :keys="item.badges" compact />
            <span class="app-comment__meta">
              <RTime v-if="item.createdAt" :value="item.createdAt" locale="zh-CN" short class="app-comment__time" />
              <button
                v-if="isLoggedIn"
                type="button"
                class="app-comment__reply"
                :aria-label="`回复 ${displayName(item)}`"
                :disabled="isSubmitting"
                @click="startReply(item)"
              >
                回复
              </button>
            </span>
          </div>
          <p v-if="item.replyTo" class="m-0 truncate text-xs text-text-3">
            回复 {{ displayName(item.replyTo) }}：{{ item.replyTo.content }}
          </p>
          <AppCommentContent :content="item.content || '--'" :cards="cards" />
        </div>
      </article>
    </div>
  </section>
</template>

<style>
.app-comments { display: flex; flex-direction: column; gap: 0.75rem; }
.app-comments__list { display: flex; flex-direction: column; gap: 1.125rem; }
.app-comments__reserve { display: none; height: 5.5rem; }

/* 输入框和工具条是一整块，聚焦时一起亮 */
.app-comments__composer { padding: 0.25rem; border-radius: var(--radius-lg); background: var(--fill); }
.app-comments__composer:has(> .input:focus) { box-shadow: var(--focus-ring); }
.app-comments__composer > .input, .app-comments__composer > .input:hover, .app-comments__composer > .input:focus { background: none; box-shadow: none; }

/* 头像和「名字 + 一行正文」等高。评论大多只有几个字，回复按钮不另占一行：能悬停时替换掉时间，触屏上排在时间后面 */
.app-comment { display: flex; gap: 0.625rem; }
.app-comment__meta { display: flex; flex-shrink: 0; gap: 0.5rem; margin-left: auto; color: var(--text-3); }
.app-comment__reply { padding: 0; border: 0; background: none; font: inherit; color: var(--text-3); cursor: pointer; }
.app-comment__reply:hover { color: var(--text); }
@media (hover: hover) {
  .app-comment__meta { display: grid; justify-items: end; }
  .app-comment__meta > * { grid-area: 1 / 1; }
  .app-comment__reply { opacity: 0; }
  .app-comment:hover .app-comment__reply, .app-comment__reply:focus-visible { opacity: 1; }
  /* 时间不能只调成全透明：那样它会叠到按钮上面，把点击接走 */
  .app-comment:hover .app-comment__time:not(:only-child), .app-comment__meta:has(.app-comment__reply:focus-visible) .app-comment__time { visibility: hidden; }
}
:root[data-authed] .app-comments__guest { display: none; }
:root[data-authed] .app-comments__reserve { display: block; }

/* 停靠时：输入框不动，列表在余下的高度里滚 */
.app-pane > .app-comments { padding: 0.25rem 0 0 1rem; }
.app-pane > .app-comments > :not(.app-comments__list) { margin-right: 1rem; }
.app-pane .app-comments__list { flex: 1; min-height: 0; padding: 0 1rem 1.5rem 0; overflow-y: auto; }
</style>
