<script setup lang="ts">
import { useAnchored, useLayer, useOutsidePress } from '@roku-ui/vue'
import { computed, onMounted, ref, useId, useTemplateRef, watch } from 'vue'

// 搜索框加下拉候选，点一下或按回车选中一位 UP 主。RCombobox 的选项只有文字，放不下头像，也分不开重名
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

const id = useId()
const root = useTemplateRef<HTMLElement>('root')
const input = useTemplateRef<HTMLInputElement>('input')
const list = useTemplateRef<HTMLElement>('list')
const isWanted = ref(false)
const active = ref(-1)

const isTyped = computed(() => query.value.trim() !== '')
// 展开时才搜：从地址栏还原的关键词用不着候选。收起后留着搜到的，没搜完的作废，再展开时同一个词不用重搜
const keyword = ref('')
const { authors, isSearching, isFailed } = useAuthorSearch(keyword, RESULT_LIMIT)
const { recentAuthors } = useRecentAuthors()
watch([isWanted, query], () => {
  if (isWanted.value) {
    keyword.value = query.value
  }
  else if (isSearching.value) {
    keyword.value = ''
  }
})
const options = computed<(AuthorRef & { fans?: number })[]>(() => (isTyped.value ? authors.value : props.recent ? recentAuthors.value : [])
  .filter(item => item.mid !== props.exclude)
  .slice(0, RESULT_LIMIT))
const message = computed(() => {
  if (!isTyped.value || options.value.length > 0) {
    return ''
  }
  if (isFailed.value) {
    return '搜索失败'
  }
  return isSearching.value ? '搜索中…' : '未找到 UP 主'
})
const isOpen = computed(() => isWanted.value && (options.value.length > 0 || message.value !== ''))

const { style } = useAnchored(isOpen, root, list)
useLayer(isOpen)
useOutsidePress(isOpen, () => [root.value, list.value], close)
watch([isOpen, options], () => {
  active.value = props.autoHighlight && isOpen.value && options.value.length > 0 ? 0 : -1
})

function open(): void {
  isWanted.value = true
}

function close(): void {
  isWanted.value = false
}

function choose(mid: string): void {
  close()
  emit('select', mid)
}

function move(step: 1 | -1): void {
  open()
  const count = options.value.length
  if (count > 0) {
    active.value = active.value === -1 && step === -1 ? count - 1 : (active.value + step + count) % count
  }
}

function onEnter(event: KeyboardEvent): void {
  const option = isOpen.value ? options.value[active.value] : undefined
  if (option) {
    event.preventDefault()
    choose(option.mid)
  }
  else if (!props.autoHighlight) {
    close()
  }
}

function onKeydown(event: KeyboardEvent): void {
  // 输入法选词时的按键不算
  if (event.isComposing || event.keyCode === 229) {
    return
  }
  switch (event.key) {
    case 'ArrowDown':
    case 'ArrowUp': {
      event.preventDefault()
      move(event.key === 'ArrowDown' ? 1 : -1)
      break
    }
    case 'Enter': {
      onEnter(event)
      break
    }
    case 'Escape': {
      // 先收候选，再按一次才轮到外层
      if (isOpen.value) {
        event.preventDefault()
        event.stopPropagation()
        close()
      }
      break
    }
  }
}

onMounted(() => {
  if (props.autofocus) {
    input.value?.focus()
  }
})
</script>

<template>
  <div ref="root">
    <label class="search-field max-w-none w-full">
      <span class="i-jannchie-search" aria-hidden="true" />
      <input
        ref="input"
        v-model="query"
        class="search-field__input"
        type="search"
        role="combobox"
        autocomplete="off"
        aria-autocomplete="list"
        aria-haspopup="listbox"
        :aria-expanded="isOpen"
        :aria-controls="id"
        :aria-activedescendant="isOpen && active !== -1 ? `${id}-${active}` : undefined"
        :placeholder="placeholder"
        :aria-label="label"
        @focus="open"
        @click="open"
        @input="open"
        @blur="close"
        @keydown="onKeydown"
      >
    </label>
    <Teleport to="body">
      <Transition name="menu">
        <!-- mousedown.prevent：点候选时焦点留在输入框，不会先触发 blur 收起 -->
        <ul v-if="isOpen" :id="id" ref="list" class="popover menu floating author-picker" :style="style" role="listbox" :aria-label="label" :aria-busy="isSearching" @mousedown.prevent>
          <li v-if="!isTyped" class="menu__group" role="presentation">
            最近访问
          </li>
          <li
            v-for="(item, index) in options"
            :id="`${id}-${index}`"
            :key="item.mid"
            class="menu__item"
            :class="{ 'is-active': index === active }"
            role="option"
            :aria-selected="index === active"
            @pointermove="active = index"
            @click="choose(item.mid)"
          >
            <AppAvatar :src="item.face" :name="authorName(item)" size="sm" />
            <span class="menu__label flex-1">{{ authorName(item) }}</span>
            <span v-if="item.fans !== undefined" class="menu__note num">{{ formatCount(item.fans) }} 粉丝</span>
          </li>
          <li v-if="message" class="menu__item" role="option" aria-selected="false" aria-disabled="true">
            {{ message }}
          </li>
        </ul>
      </Transition>
    </Teleport>
  </div>
</template>

<style>
/* 六条候选加标题正好放下，不出滚动条 */
.author-picker.menu { max-height: min(20rem, calc(100dvh - 1rem)); }
</style>
