<script setup lang="ts">
const props = defineProps<{
  title: string
  subtitle?: string
}>()
</script>

<template>
  <section class="zr-page zr-auth">
    <!-- 登录 / 注册 / 找回密码等表单页：一张 400 宽的卡片，靠上居中；标题在表单正上方 -->
    <div class="zr-panel zr-auth-card">
      <header class="zr-auth-head">
        <span class="zr-auth-mark" aria-hidden="true">
          <img src="/light-icon.svg" alt="" class="zr-logo-light h-5 w-5" width="20" height="20">
          <img src="/dark-icon.svg" alt="" class="zr-logo-dark h-5 w-5" width="20" height="20">
        </span>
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
.zr-page.zr-auth { align-items: center; padding-top: 48px; padding-bottom: 64px; }
.zr-panel.zr-auth-card { display: flex; flex-direction: column; gap: 16px; width: 100%; max-width: 400px; padding: 28px 24px 24px; box-shadow: var(--zr-shadow-sm); }
.zr-auth-head { margin-bottom: 4px; }
.zr-auth-mark {
  display: inline-flex; align-items: center; justify-content: center; width: 40px; height: 40px; margin-bottom: 16px;
  border: 1px solid var(--auxline-line); border-radius: var(--zr-radius-lg); background: var(--auxline-bg-emphasis);
}
.zr-auth-form { display: flex; flex-direction: column; gap: 16px; }

/* 说明 / 出错 / 成功三种提示文字 */
.zr-auth-hint, .zr-auth-error, .zr-auth-ok { font-size: 13px; }
.zr-auth-hint { color: var(--auxline-fg-muted); }
.zr-auth-error, .zr-auth-ok { padding: 8px 12px; border-radius: var(--zr-radius); }
.zr-auth-error { background: var(--zr-danger-soft); color: var(--zr-danger); }
.zr-auth-ok { background: var(--zr-success-soft); color: var(--zr-success); }

.zr-auth-link { font-size: 13px; font-weight: 400; color: var(--auxline-fg-muted); transition: color var(--zr-dur-fast); }
.zr-auth-link:hover { color: var(--zr-accent); }
/* 表单底部的返回链接左对齐，不拉满整行 */
.zr-auth-form > .zr-auth-link { align-self: flex-start; }
.zr-auth-link-strong { font-weight: 500; color: var(--zr-accent); }
.zr-auth-link-strong:hover { text-decoration: underline; text-underline-offset: 3px; }

.zr-auth-divider { display: flex; align-items: center; gap: 12px; font-size: 12px; color: var(--auxline-fg-muted); }
.zr-auth-divider::before, .zr-auth-divider::after { content: ''; flex: 1; height: 1px; background: var(--auxline-line); }
.zr-auth-foot { margin-top: 4px; padding-top: 16px; border-top: 1px solid var(--auxline-line); font-size: 13px; color: var(--auxline-fg-muted); text-align: center; }

@media (max-width: 639px) {
  .zr-page.zr-auth { padding-top: 20px; }
  .zr-panel.zr-auth-card { padding: 20px 16px 16px; }
}
</style>
