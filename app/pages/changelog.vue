<script setup lang="ts">
useSeoMeta({
  title: '更新日志',
})

const { data: items, pending, error, refresh } = useFetch('/api/changelog', { default: () => [] })
</script>

<template>
  <AppPage title="更新日志" reading>
    <div v-if="pending" class="grid gap-8" aria-hidden="true">
      <div v-for="index in 4" :key="index" class="grid gap-3">
        <span class="skeleton h-3.5 w-40" />
        <span class="skeleton h-3 w-full" />
        <span class="skeleton h-3 w-3/4" />
      </div>
    </div>
    <AppEmptyState v-else-if="error" failed title="更新日志加载失败" @retry="refresh()" />
    <AppEmptyState v-else-if="items.length === 0" icon="i-jannchie-history" title="暂无更新" />
    <template v-else>
      <section v-for="item in items" :key="`${item.date}-${item.version}`" class="section">
        <div class="mb-2 flex items-baseline gap-3">
          <h2 v-if="item.version" class="section-title num">
            {{ item.version }}
          </h2>
          <span class="num text-xs text-text-3">{{ item.date }}</span>
        </div>
        <p v-if="item.summary" class="m-0 mb-2">
          {{ item.summary }}
        </p>
        <ul class="m-0 grid list-none gap-2 p-0">
          <li v-for="(entry, index) in item.entries" :key="index" class="flex gap-3 text-text-2">
            <span class="w-8 shrink-0 text-text-3">{{ entry.type }}</span>
            <span class="min-w-0 flex-1">{{ entry.text }}</span>
          </li>
        </ul>
      </section>
    </template>
  </AppPage>
</template>
