<script setup lang="ts">
import type { ComboboxOption } from '@roku-ui/vue'
import { RCombobox } from '@roku-ui/vue'
import { computed, ref } from 'vue'

// 搜索框加下拉候选，点一下或按回车选中一位 UP 主。选中后做什么由外面定，输入的文字不变
const query = defineModel<string>({ default: '' })
const props = defineProps<{
  label: string
  placeholder: string
  /** 没输入时列出最近访问的 UP 主 */
  recent?: boolean
  /** 不列出这位 */
  exclude?: string
  autofocus?: boolean
  /** 默认选中第一位，直接回车就选它。不设时要先按方向键，否则回车照常提交外面的表单 */
  autoHighlight?: boolean
}>()
const emit = defineEmits<{ select: [mid: string] }>()

const RESULT_LIMIT = 6

const isTyped = computed(() => query.value.trim() !== '')
// 展开过才搜：从地址栏还原的关键词用不着候选
const isOpened = ref(false)
const keyword = computed(() => isOpened.value ? query.value : '')
const { authors, isSearching, isFailed } = useAuthorSearch(keyword, RESULT_LIMIT)
const { recentAuthors } = useRecentAuthors()

interface AuthorOption extends ComboboxOption {
  author: AuthorRef & { fans?: number }
}
const options = computed<AuthorOption[]>(() => {
  const items: AuthorOption['author'][] = isTyped.value ? authors.value : props.recent ? recentAuthors.value : []
  return items
    .filter(item => item.mid !== props.exclude)
    .slice(0, RESULT_LIMIT)
    .map(item => ({ value: item.mid, label: authorName(item), group: isTyped.value ? undefined : '最近访问', author: item }))
})
const message = computed(() => {
  if (!isTyped.value || !isOpened.value || options.value.length > 0) {
    return undefined
  }
  return isFailed.value ? '搜索失败' : '未找到 UP 主'
})
</script>

<template>
  <RCombobox
    v-model="query"
    :options="options"
    :filter="false"
    :loading="isSearching"
    :message="message"
    :label="label"
    :placeholder="placeholder"
    :autofocus="autofocus"
    :auto-highlight="autoHighlight"
    icon="i-jannchie-search"
    keep-text
    open-on-focus
    @open="isOpened = true"
    @select="option => emit('select', option.value)"
  >
    <template #option="{ option: { author } }">
      <AppAvatar :src="author.face" :name="authorName(author)" size="sm" />
      <span class="menu__label">{{ authorName(author) }}</span>
      <span v-if="author.fans !== undefined" class="menu__shortcut tabular-nums">{{ formatCount(author.fans) }} 粉丝</span>
    </template>
  </RCombobox>
</template>
