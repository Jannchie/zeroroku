<script setup lang="ts">
const props = withDefaults(defineProps<{
  title: string
  subtitle?: string
}>(), {
  subtitle: undefined,
})
</script>

<template>
  <!-- 登录 / 注册 / 找回密码等表单页：一列 360 宽，靠上居中；标题在表单正上方，不画分隔线 -->
  <section class="zr-auth">
    <div class="zr-auth-inner">
      <header class="zr-auth-head">
        <h1 class="zr-page-title">
          {{ props.title }}
        </h1>
        <p v-if="props.subtitle" class="zr-page-sub">
          {{ props.subtitle }}
        </p>
      </header>
      <slot />
    </div>
  </section>
</template>
