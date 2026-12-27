<script setup lang="ts">
import { computed } from 'vue'
import { cardKey, type CommentCard, MAX_COMMENT_CARDS, parseCommentContent } from '~~/lib/comment-cards'

// 评论正文：文字原样显示，[[UID:日期]] 显示成数据卡片；查不到的保留原文
const props = defineProps<{
  content: string
  cards: Map<string, CommentCard>
}>()

const segments = computed(() => {
  let cardCount = 0
  return parseCommentContent(props.content).map((segment) => {
    if (segment.type === 'text') {
      return { text: segment.text, card: null }
    }
    const key = cardKey(segment.mid, segment.date ?? '')
    cardCount += 1
    const card = cardCount <= MAX_COMMENT_CARDS ? props.cards.get(key) ?? null : null
    return { text: segment.date ? `[[${key}]]` : `[[${segment.mid}]]`, card }
  }).filter(segment => segment.card || segment.text.trim().length > 0)
})
</script>

<template>
  <div class="grid gap-1.5 text-sm">
    <template v-for="(segment, index) in segments" :key="index">
      <NuxtLink v-if="segment.card" :to="authorLink(segment.card.mid)" class="comment-card">
        <AppAvatar :src="segment.card.face" :name="authorName(segment.card)" size="sm" />
        <span class="min-w-0 flex-1">
          <span class="block truncate font-medium">{{ authorName(segment.card) }}</span>
          <span class="num block text-xs text-text-3">{{ segment.card.dataDate ?? '暂无数据' }}</span>
        </span>
        <span v-if="segment.card.dataDate" class="num shrink-0 text-right">
          <span class="block">{{ formatCount(segment.card.fans) }} <span class="text-xs text-text-3">粉丝</span></span>
          <span v-if="segment.card.rate1 !== null" class="block text-xs text-text-3">
            1 日 <span :class="trendClass(segment.card.rate1)">{{ formatDelta(segment.card.rate1) }}</span>
          </span>
        </span>
      </NuxtLink>
      <p v-else class="m-0 whitespace-pre-wrap break-words">
        {{ segment.text.trim() }}
      </p>
    </template>
  </div>
</template>

<style>
.comment-card { display: flex; align-items: center; gap: 0.5rem; padding: 0.5rem 0.625rem; border-radius: var(--radius-md); background: var(--fill); color: var(--text); line-height: 1.4; text-decoration: none; }
.comment-card:hover { background: var(--fill-hover); }
</style>
