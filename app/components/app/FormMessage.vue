<script setup lang="ts">
// 表单的结果：失败用红色提示块并立刻朗读，成功用中性提示块
defineProps<{
  error?: string | null
  success?: string | null
}>()
</script>

<template>
  <p v-if="error" class="callout callout--danger m-0" role="alert">
    {{ error }}
  </p>
  <p v-else-if="success" class="callout m-0" role="status">
    {{ success }}
  </p>
</template>
