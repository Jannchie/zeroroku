<script setup lang="ts">
import { computed } from 'vue'
import { parse } from 'yaml'

interface ChangelogEntry {
  type: string
  text: string
}

interface ChangelogItem {
  date: string
  version: string
  summary?: string
  entries: ChangelogEntry[]
}

interface RawChangelogEntry {
  type?: string
  text?: string
}

interface RawChangelogItem {
  date?: string
  version?: string
  summary?: string
  entries?: RawChangelogEntry[]
}

interface RawChangelogDoc {
  changelog?: RawChangelogItem[]
}

interface ParseResult {
  items: ChangelogItem[]
  error: boolean
}

useSeoMeta({
  title: '更新日志',
})

const { data, pending, error, refresh } = useAsyncData<string>('changelog', async () => {
  if (import.meta.server) {
    const { readFile } = await import('node:fs/promises')
    const { default: path } = await import('node:path')
    return await readFile(path.join(process.cwd(), 'public', 'changelog.yaml'), 'utf8')
  }
  return await $fetch<string>('/changelog.yaml', { responseType: 'text' })
}, {
  default: () => '',
})

function normalizeEntry(entry: RawChangelogEntry): ChangelogEntry {
  return {
    type: entry.type ?? 'info',
    text: entry.text ?? '',
  }
}

function normalizeItem(item: RawChangelogItem): ChangelogItem {
  const entries = Array.isArray(item.entries)
    ? item.entries.map(entry => normalizeEntry(entry)).filter(entry => entry.text.length > 0)
    : []
  return {
    date: item.date ?? '',
    version: item.version ?? '',
    summary: item.summary,
    entries,
  }
}

function parseChangelog(source: string): ParseResult {
  if (!source) {
    return { items: [], error: false }
  }
  try {
    const parsed = parse(source) as RawChangelogDoc
    if (!parsed?.changelog || !Array.isArray(parsed.changelog)) {
      return { items: [], error: false }
    }
    const items = parsed.changelog.map(item => normalizeItem(item)).filter((item) => {
      return item.date.length > 0 || item.version.length > 0 || Boolean(item.summary) || item.entries.length > 0
    })
    return { items, error: false }
  }
  catch (parseError) {
    console.error('Failed to parse changelog YAML.', parseError)
    return { items: [], error: true }
  }
}

const parseResult = computed(() => parseChangelog(data.value ?? ''))
const changelogItems = computed(() => parseResult.value.items)
const hasEntries = computed(() => changelogItems.value.length > 0)
const parseFailed = computed(() => parseResult.value.error)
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
    <AppEmptyState v-else-if="error || parseFailed" failed title="更新日志加载失败" @retry="refresh()" />
    <AppEmptyState v-else-if="!hasEntries" icon="i-jannchie-history" title="暂无更新" />
    <template v-else>
      <section v-for="item in changelogItems" :key="`${item.date}-${item.version}`" class="section">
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
