<script setup lang="ts">
const props = defineProps<{
  title: string
  subtitle?: string
}>()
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

<style>
/* 不加 scoped：这些类写在使用方页面的插槽内容里。按钮、输入框都是 flex 列的直接子元素，默认拉满整行 */
.zr-auth { display: flex; justify-content: center; padding: 64px var(--zr-gutter) 80px; }
.zr-auth-inner { display: flex; flex-direction: column; gap: 16px; width: 100%; max-width: 360px; }
.zr-auth-head { margin-bottom: 8px; }
.zr-auth-form { display: flex; flex-direction: column; gap: 16px; }
.zr-field { display: flex; flex-direction: column; gap: 6px; font-size: 13px; font-weight: 500; color: var(--auxline-fg-2); }

/* 说明 / 出错 / 成功三种提示文字 */
.zr-auth-hint, .zr-auth-error, .zr-auth-ok { font-size: 13px; }
.zr-auth-hint { color: var(--auxline-fg-muted); }
.zr-auth-error { color: var(--zr-danger); }
.zr-auth-ok { color: var(--zr-success); }

.zr-auth-link { font-size: 13px; font-weight: 400; color: var(--auxline-fg-muted); transition: color .15s; }
.zr-auth-link:hover { color: var(--auxline-fg); }
/* 表单底部的返回链接左对齐，不拉满整行 */
.zr-auth-form > .zr-auth-link { align-self: flex-start; }
.zr-auth-link-strong { font-weight: 500; color: var(--auxline-fg); text-decoration: underline; text-underline-offset: 3px; text-decoration-color: var(--auxline-line-strong); }
.zr-auth-link-strong:hover { text-decoration-color: currentColor; }

.zr-auth-divider { display: flex; align-items: center; gap: 12px; font-size: 12px; color: var(--auxline-fg-muted); }
.zr-auth-divider::before, .zr-auth-divider::after { content: ''; flex: 1; height: 1px; background: var(--auxline-line); }
.zr-auth-foot { margin-top: 8px; padding-top: 16px; border-top: 1px solid var(--auxline-line); font-size: 13px; color: var(--auxline-fg-muted); text-align: center; }

@media (max-width: 639px) { .zr-auth { padding-top: 40px; } }
</style>
