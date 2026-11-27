<script setup lang="ts">
// UP 主搜索框：图标 + 输入 + 提交按钮包在一个框里；放进调用方的 <form> 里，由表单负责提交
const query = defineModel<string>({ required: true })
const props = defineProps<{
  loading?: boolean
}>()
</script>

<template>
  <label class="zr-search">
    <span class="i-heroicons-magnifying-glass h-[18px] w-[18px] shrink-0 text-[var(--auxline-fg-muted)]" aria-hidden="true" />
    <input
      v-model="query"
      type="search"
      autocomplete="off"
      placeholder="搜索 UP 主昵称或 MID"
      aria-label="搜索 UP 主"
    >
    <AuxlineBtn
      type="submit"
      variant="contrast"
      :loading="props.loading"
      :disabled="query.trim().length === 0"
    >
      搜索
    </AuxlineBtn>
  </label>
</template>
