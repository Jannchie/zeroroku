<script setup lang="ts">
import { RDatePicker } from '@roku-ui/vue'
import { onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import { chinaDate, formatCardToken } from '~~/lib/comment-cards'
import type { AuthorRef } from '~/utils/author'

// 选日期和 UP 主，点一下就把 [[UID:日期]] 交给输入框
const emit = defineEmits<{ insert: [token: string], close: [] }>()

const SEARCH_DELAY_MS = 300
const RESULT_LIMIT = 6

const route = useRoute()
const today = chinaDate()
const date = ref<string | null>(today)
// 在 UP 主页打开时，先填好这位 UP 主
const query = ref(/^\/bilibili\/author\/(\d+)/.exec(route.path)?.[1] ?? '')
const searchInput = useTemplateRef<HTMLInputElement>('searchInput')
const items = ref<AuthorRef[]>([])
const isSearching = ref(false)
const isFailed = ref(false)

let timer: ReturnType<typeof setTimeout> | undefined
let searchId = 0

async function search(keyword: string): Promise<void> {
  searchId += 1
  const id = searchId
  isFailed.value = false
  if (!keyword) {
    items.value = []
    isSearching.value = false
    return
  }
  isSearching.value = true
  try {
    const result = await $fetch<{ items: AuthorRef[] }>('/api/bilibili/search', { query: { q: keyword } })
    if (id === searchId) {
      items.value = result.items.slice(0, RESULT_LIMIT)
    }
  }
  catch {
    if (id === searchId) {
      items.value = []
      isFailed.value = true
    }
  }
  finally {
    if (id === searchId) {
      isSearching.value = false
    }
  }
}

watch(query, (value) => {
  clearTimeout(timer)
  timer = setTimeout(search, SEARCH_DELAY_MS, value.trim())
})

onMounted(() => {
  searchInput.value?.focus()
  search(query.value)
})

onBeforeUnmount(() => clearTimeout(timer))

function insert(mid: string): void {
  emit('insert', formatCardToken(mid, date.value ?? today))
}
</script>

<template>
  <!-- 就地展开，不用 RPopover：日期选择自己是弹层，套在弹层里点日历会把外层一起关掉 -->
  <div class="grid gap-2" @keydown.esc.stop.prevent="emit('close')">
    <RDatePicker v-model="date" label="数据日期" :max="today" locale="zh-CN" wide />
    <label class="search-field max-w-none w-full">
      <span class="i-jannchie-search" aria-hidden="true" />
      <!-- 面板在评论表单里，回车不能把评论发出去 -->
      <input ref="searchInput" v-model="query" class="search-field__input" type="search" autocomplete="off" placeholder="UP 主昵称或 MID" aria-label="搜索 UP 主" @keydown.enter.prevent>
    </label>
    <p v-if="isFailed" class="m-0 text-xs text-danger">
      搜索失败
    </p>
    <p v-else-if="isSearching && items.length === 0" class="m-0 text-xs text-text-3">
      搜索中…
    </p>
    <div v-if="items.length > 0" class="flex flex-col gap-px">
      <button v-for="item in items" :key="item.mid" type="button" class="btn btn--ghost w-full justify-start gap-2" @click="insert(item.mid)">
        <AppAvatar :src="item.face" :name="authorName(item)" size="sm" />
        <span class="min-w-0 truncate">{{ authorName(item) }}</span>
      </button>
    </div>
  </div>
</template>
