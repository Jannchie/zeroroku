<script setup lang="ts">
import { computed } from 'vue'
import { BADGE_QQ_GROUP } from '~~/lib/badges'

// 赞助者名单：右栏和 /sponsors 页共用，数据也共用同一个 key
interface SponsorItem {
  id: string
  name: string
  /** 单位是分 */
  amount: number
}

const { data, pending, error, refresh } = useFetch<{ items: SponsorItem[] }>('/api/sponsors', {
  key: 'sponsors',
  watch: false,
})
const items = computed(() => data.value?.items ?? [])

const actions = [
  { label: '爱发电', href: 'https://afdian.com/a/jannchie' },
  { label: 'AZZ', href: 'https://azz.net/jannchie' },
  { label: 'B 站充电', href: 'https://space.bilibili.com/1850091' },
]
</script>

<template>
  <section class="app-sponsors">
    <div class="flex flex-wrap gap-2">
      <a v-for="action in actions" :key="action.href" :href="action.href" target="_blank" rel="noreferrer" class="btn btn--sm">
        {{ action.label }}
        <span class="i-jannchie-arrow-up-right" aria-hidden="true" />
      </a>
    </div>
    <p class="m-0 text-xs text-text-3">
      赞助者可加 QQ 群 <span class="num text-text-2 select-all">{{ BADGE_QQ_GROUP }}</span> 联系站长，凭赞助记录领取赞助者标识徽章。
    </p>
    <div class="app-sponsors__list">
      <div v-if="pending" class="grid gap-4 py-2" aria-hidden="true">
        <span v-for="index in 10" :key="index" class="skeleton h-3" />
      </div>
      <AppEmptyState v-else-if="error" failed title="赞助列表加载失败" @retry="refresh()" />
      <AppEmptyState v-else-if="items.length === 0" icon="i-jannchie-heart" title="暂无赞助者" />
      <table v-else class="table">
        <thead>
          <tr>
            <th>赞助者</th>
            <th class="table__num">
              金额
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in items" :key="item.id">
            <td class="break-all">
              {{ item.name.trim() || '匿名' }}
            </td>
            <td class="table__num">
              {{ formatYuan(item.amount / 100) }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style>
.app-sponsors { display: flex; flex-direction: column; gap: 0.75rem; }
.app-pane > .app-sponsors { padding: 0.25rem 0 0 1rem; }
.app-pane .app-sponsors__list { flex: 1; min-height: 0; padding: 0 1rem 1.5rem 0; overflow-y: auto; }
</style>
