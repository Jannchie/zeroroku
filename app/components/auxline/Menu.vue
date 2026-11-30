<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

// 下拉菜单：点击触发器开合；Esc / 点外面 / 选中一项后关闭；上下方向键在菜单项之间移动
const props = withDefaults(defineProps<{
  align?: 'left' | 'right'
}>(), {
  align: 'right',
})

const open = ref(false)
const rootRef = ref<HTMLElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)
const route = useRoute()

function menuItems(): HTMLElement[] {
  return [...(panelRef.value?.querySelectorAll<HTMLElement>('a[href], button:not(:disabled)') ?? [])]
}

function focusTrigger(): void {
  rootRef.value?.querySelector<HTMLElement>('.zr-menu-trigger button, .zr-menu-trigger a')?.focus()
}

function close(restoreFocus = false): void {
  if (!open.value) {
    return
  }
  open.value = false
  if (restoreFocus) {
    focusTrigger()
  }
}

async function toggle(): Promise<void> {
  open.value = !open.value
  if (open.value) {
    await nextTick()
    menuItems()[0]?.focus({ preventScroll: true })
  }
}

function onPointerDown(event: PointerEvent): void {
  if (rootRef.value && !rootRef.value.contains(event.target as Node)) {
    close()
  }
}

function onKeydown(event: KeyboardEvent): void {
  if (!open.value) {
    return
  }
  if (event.key === 'Escape') {
    event.preventDefault()
    close(true)
    return
  }
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') {
    return
  }
  const items = menuItems()
  if (items.length === 0) {
    return
  }
  event.preventDefault()
  const current = items.indexOf(document.activeElement as HTMLElement)
  const step = event.key === 'ArrowDown' ? 1 : -1
  items[(current + step + items.length) % items.length]?.focus()
}

function onPanelClick(event: MouseEvent): void {
  // 点到菜单项（链接或按钮）就收起
  if ((event.target as HTMLElement).closest('a, button')) {
    close()
  }
}

function onFocusOut(event: FocusEvent): void {
  const next = event.relatedTarget as Node | null
  if (next && rootRef.value && !rootRef.value.contains(next)) {
    close()
  }
}

watch(open, (value) => {
  if (!import.meta.client) {
    return
  }
  if (value) {
    document.addEventListener('pointerdown', onPointerDown)
  }
  else {
    document.removeEventListener('pointerdown', onPointerDown)
  }
})

watch(() => route.fullPath, () => close())

onBeforeUnmount(() => {
  if (import.meta.client) {
    document.removeEventListener('pointerdown', onPointerDown)
  }
})
</script>

<template>
  <div ref="rootRef" class="zr-menu" @keydown="onKeydown" @focusout="onFocusOut">
    <div class="zr-menu-trigger" @click="toggle">
      <slot name="trigger" :open="open" />
    </div>
    <Transition name="zr-pop">
      <div
        v-if="open"
        ref="panelRef"
        class="zr-menu-panel"
        :class="props.align === 'left' ? 'zr-menu-panel--left' : 'zr-menu-panel--right'"
        role="menu"
        @click="onPanelClick"
      >
        <slot :close="close" />
      </div>
    </Transition>
  </div>
</template>

<style>
.zr-menu { position: relative; display: inline-flex; }
.zr-menu-trigger { display: inline-flex; }
.zr-menu-panel {
  position: absolute; top: calc(100% + 6px); z-index: 50; min-width: 200px; padding: 4px;
  border: 1px solid var(--auxline-line-strong); border-radius: var(--zr-radius-lg);
  background: var(--auxline-bg); color: var(--auxline-fg); box-shadow: var(--zr-shadow-pop);
}
.zr-menu-panel--right { right: 0; transform-origin: top right; }
.zr-menu-panel--left { left: 0; transform-origin: top left; }

/* 弹层通用的出现动画：轻微放大 + 淡入 */
.zr-pop-enter-active, .zr-pop-leave-active { transition: opacity var(--zr-dur-fast) ease, transform var(--zr-dur-fast) var(--zr-ease); }
.zr-pop-enter-from, .zr-pop-leave-to { opacity: 0; transform: translateY(-4px) scale(.98); }
@media (prefers-reduced-motion: reduce) {
  .zr-pop-enter-active, .zr-pop-leave-active { transition: opacity var(--zr-dur-fast) ease; }
  .zr-pop-enter-from, .zr-pop-leave-to { transform: none; }
}
</style>
