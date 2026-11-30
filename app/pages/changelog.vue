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

// 条目类型标签的颜色：新增用强调色，修复用绿色，其余中性
function entryTagClass(type: string): string {
  if (type === '新增') {
    return 'zr-tag--accent'
  }
  if (type === '修复') {
    return 'zr-tag--success'
  }
  return ''
}

const parseResult = computed(() => parseChangelog(data.value ?? ''))
const changelogItems = computed(() => parseResult.value.items)
const hasEntries = computed(() => changelogItems.value.length > 0)
const parseFailed = computed(() => parseResult.value.error)
</script>

<template>
  <section class="zr-page zr-page--narrow">
    <AuxlinePageHeader
      title="更新日志"
    />
    <div v-if="pending" class="zr-panel" aria-hidden="true">
      <div v-for="index in 4" :key="index" class="zr-changelog-item">
        <div class="flex flex-col gap-2">
          <span class="zr-skel h-4 w-14 rounded" />
          <span class="zr-skel h-3 w-20 rounded" />
        </div>
        <div class="flex flex-col gap-2">
          <span class="zr-skel h-4 w-48 max-w-full rounded" />
          <span class="zr-skel h-3 w-full rounded" />
          <span class="zr-skel h-3 w-3/4 rounded" />
        </div>
      </div>
    </div>
    <div v-else-if="error" class="zr-panel">
      <AuxlineEmpty tone="error" title="更新日志加载失败">
        <AuxlineBtn size="sm" variant="outline" @click="refresh()">
          重试
        </AuxlineBtn>
      </AuxlineEmpty>
    </div>
    <div v-else-if="parseFailed" class="zr-panel">
      <AuxlineEmpty tone="error" title="更新日志解析失败" description="日志文件格式有误" />
    </div>
    <div v-else-if="!hasEntries" class="zr-panel">
      <AuxlineEmpty icon="i-heroicons-clock" title="暂无更新" />
    </div>
    <!-- 每个版本一行：左边版本号与日期，右边条目；条目类型是一枚小标签 -->
    <div v-else class="zr-panel">
      <section
        v-for="(item, itemIndex) in changelogItems"
        :key="`${item.date}-${item.version}`"
        class="zr-changelog-item"
      >
        <div class="flex flex-row items-baseline gap-3 sm:flex-col sm:gap-0.5">
          <span v-if="item.version" class="flex items-center gap-2 text-sm font-semibold">
            v{{ item.version }}
            <span v-if="itemIndex === 0" class="zr-tag zr-tag--accent">最新</span>
          </span>
          <span class="text-xs text-[var(--auxline-fg-muted)]">{{ item.date || '未注明日期' }}</span>
        </div>
        <div class="flex min-w-0 flex-col gap-2.5">
          <p v-if="item.summary" class="text-sm font-medium">
            {{ item.summary }}
          </p>
          <ul v-if="item.entries.length > 0" class="m-0 flex list-none flex-col gap-2 p-0">
            <li
              v-for="(entry, index) in item.entries"
              :key="`${item.date}-${item.version}-${index}`"
              class="flex items-start gap-2.5 text-[13px] leading-relaxed text-[var(--auxline-fg-2)]"
            >
              <span class="zr-tag mt-0.5" :class="entryTagClass(entry.type)">{{ entry.type }}</span>
              <span class="min-w-0 flex-1">{{ entry.text }}</span>
            </li>
          </ul>
          <p v-else class="text-xs text-[var(--auxline-fg-muted)]">
            暂无记录
          </p>
        </div>
      </section>
    </div>
  </section>
</template>

<style>
.zr-changelog-item { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; padding: 16px var(--zr-pad); border-bottom: 1px solid var(--auxline-line); }
.zr-changelog-item:last-child { border-bottom: 0; }
@media (min-width: 640px) {
  .zr-changelog-item { grid-template-columns: 120px minmax(0, 1fr); gap: 24px; }
}
</style>
