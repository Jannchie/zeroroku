<script setup lang="ts">
import { vTooltip } from '@roku-ui/vue'
import { type BadgeKey, badges } from '~~/lib/badges'

// compact 用在评论的名字后面：席位和站长写短文字，其余只留图标，全名在悬停提示里
defineProps<{ keys: BadgeKey[], compact?: boolean }>()
</script>

<template>
  <span v-if="keys.length > 0 && compact" class="flex shrink-0 items-center gap-1.5">
    <span v-for="key in keys" :key="key" v-tooltip="badges[key].label" role="img" :aria-label="badges[key].label" class="app-badge-mark" :class="`app-badge--${key}`">
      <span v-if="badges[key].short" class="app-badge-mark__text num">{{ badges[key].short }}</span>
      <span v-else :class="badges[key].icon" />
    </span>
  </span>
  <span v-else-if="keys.length > 0" class="flex flex-wrap gap-1">
    <span v-for="key in keys" :key="key" class="chip chip--sm app-badge" :class="`app-badge--${key}`">
      <span :class="badges[key].icon" aria-hidden="true" />
      {{ badges[key].label }}
    </span>
  </span>
</template>

<style>
/* 徽章有自己的颜色，不借用表示状态的那几个；往正文色里混，深浅两套外观都读得清 */
.app-badge { gap: 0.25rem; }
.app-badge--founder-2018 { --badge: #d99a1c; }
.app-badge--sponsor { --badge: #e0528a; }
.app-badge--founder-2018, .app-badge--sponsor { color: color-mix(in oklab, var(--badge) 65%, var(--text)); }
.app-badge.app-badge--founder-2018, .app-badge.app-badge--sponsor { background: color-mix(in srgb, var(--badge) 14%, transparent); }
.app-badge.app-badge--seat-1, .app-badge--seat-1 .app-badge-mark__text { background: var(--accent); color: var(--accent-contrast); }
.app-badge--owner { --badge: #2f6bd8; --badge-contrast: #fff; }
.app-badge.app-badge--owner, .app-badge--owner .app-badge-mark__text { background: var(--badge); color: var(--badge-contrast); }

.app-badge-mark { display: inline-flex; align-items: center; font-size: 0.875rem; }
.app-badge-mark:where(:not(.app-badge--founder-2018, .app-badge--sponsor)) { color: var(--text-2); }
.app-badge-mark__text { padding: 0 0.3125rem; border-radius: var(--radius-full); background: var(--fill); font-size: 0.6875rem; line-height: 1rem; }
</style>
