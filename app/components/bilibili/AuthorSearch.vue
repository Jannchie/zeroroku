<script setup lang="ts">
import { RButton } from '@roku-ui/vue'

// UP 主搜索：输入框 + 提交按钮，放进调用方的 <form> 里，由表单负责提交
const query = defineModel<string>({ required: true })
defineProps<{ loading?: boolean }>()
</script>

<template>
  <div class="flex gap-2">
    <label class="search-field w-full max-w-md flex-1">
      <span class="i-jannchie-search" aria-hidden="true" />
      <input v-model="query" class="search-field__input" type="search" autocomplete="off" placeholder="UP 主昵称或 MID" aria-label="搜索 UP 主">
    </label>
    <RButton type="submit" variant="primary" :loading="loading" :disabled="query.trim().length === 0">
      搜索
    </RButton>
  </div>
</template>
