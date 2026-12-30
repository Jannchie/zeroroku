<script setup lang="ts">
import { RDatePicker } from '@roku-ui/vue'
import { ref } from 'vue'
import { chinaDate } from '~~/lib/china-date'
import { formatCardToken } from '~~/lib/comment-cards'

// 选日期和 UP 主，点一下就把 [[UID:日期]] 交给输入框
const emit = defineEmits<{ insert: [token: string], close: [] }>()

const route = useLiveRoute()
const today = chinaDate()
const date = ref<string | null>(today)
// 在 UP 主页打开时，先填好这位 UP 主
const query = ref(/^\/bilibili\/author\/(\d+)/.exec(route.path)?.[1] ?? '')

function insert(mid: string): void {
  emit('insert', formatCardToken(mid, date.value ?? today))
}
</script>

<template>
  <!-- 就地展开，不用 RPopover：日期选择自己是弹层，套在弹层里点日历会把外层一起关掉 -->
  <div class="grid gap-2" @keydown.esc.stop.prevent="emit('close')">
    <RDatePicker v-model="date" label="数据日期" :max="today" locale="zh-CN" wide />
    <!-- 面板在评论表单里，回车不能把评论发出去 -->
    <BilibiliAuthorPicker v-model="query" label="搜索 UP 主" placeholder="UP 主昵称或 MID" autofocus auto-highlight @select="insert" @keydown.enter.prevent />
  </div>
</template>
