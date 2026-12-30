<script setup lang="ts">
import { RButton } from '@roku-ui/vue'

// UP 主搜索：带候选的输入框 + 提交按钮。选中候选直接打开 UP 主页；回车或点按钮由外面的 <form> 提交，看完整结果
const query = defineModel<string>({ required: true })
defineProps<{ loading?: boolean }>()
</script>

<template>
  <div class="flex gap-2">
    <BilibiliAuthorPicker
      v-model="query"
      class="max-w-md min-w-0 flex-1"
      label="搜索 UP 主"
      placeholder="UP 主昵称或 MID"
      recent
      @select="mid => navigateTo(authorLink(mid))"
    />
    <RButton type="submit" variant="primary" :loading="loading" :disabled="query.trim().length === 0">
      搜索
    </RButton>
  </div>
</template>
