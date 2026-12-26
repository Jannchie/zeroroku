<template>
  <!-- 登录、注册等表单页：不带侧栏和评论，只有居中的一列 -->
  <main class="bare">
    <slot />
  </main>
</template>

<style>
.bare { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100dvh; padding: calc(1.5rem + env(safe-area-inset-top, 0px)) var(--page-pad) calc(1.5rem + env(safe-area-inset-bottom, 0px)); background: var(--surface); }
/* 视觉中心比几何中心高一点 */
.bare::after { flex: 0 1 12vh; content: ''; }
</style>
