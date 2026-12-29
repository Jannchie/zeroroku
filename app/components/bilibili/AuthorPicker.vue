<script setup lang="ts">
import { computed, onMounted, useTemplateRef } from 'vue'

// 边输边搜、点一下选中一位 UP 主。评论的数据卡片和互关距离共用
const query = defineModel<string>({ default: '' })
const props = defineProps<{
  label: string
  placeholder: string
  /** 没输入时列出的 UP 主 */
  suggestions?: readonly AuthorRef[]
  /** 不列出这位 */
  exclude?: string
  autofocus?: boolean
}>()
defineEmits<{ select: [mid: string] }>()

const RESULT_LIMIT = 6

const input = useTemplateRef<HTMLInputElement>('input')
const { authors, isSearching, isFailed } = useAuthorSearch(query, RESULT_LIMIT)
const options = computed(() => (query.value.trim() ? authors.value : props.suggestions ?? [])
  .filter(item => item.mid !== props.exclude)
  .slice(0, RESULT_LIMIT))

onMounted(() => {
  if (props.autofocus) {
    input.value?.focus()
  }
})
</script>

<template>
  <div class="grid gap-2">
    <label class="search-field max-w-none w-full">
      <span class="i-jannchie-search" aria-hidden="true" />
      <!-- 可能放在别的表单里，回车不能把表单发出去 -->
      <input ref="input" v-model="query" class="search-field__input" type="search" autocomplete="off" :placeholder="placeholder" :aria-label="label" @keydown.enter.prevent>
    </label>
    <p v-if="isFailed" class="m-0 text-xs text-danger">
      搜索失败
    </p>
    <p v-else-if="isSearching && authors.length === 0" class="m-0 text-xs text-text-3">
      搜索中…
    </p>
    <p v-else-if="query.trim() && options.length === 0" class="m-0 text-xs text-text-3">
      未找到 UP 主
    </p>
    <div v-if="options.length > 0" class="flex flex-col gap-px">
      <button v-for="item in options" :key="item.mid" type="button" class="btn btn--ghost w-full justify-start gap-2" @click="$emit('select', item.mid)">
        <AppAvatar :src="item.face" :name="authorName(item)" size="sm" />
        <span class="min-w-0 truncate">{{ authorName(item) }}</span>
      </button>
    </div>
  </div>
</template>
