<script setup lang="ts">
import { RPagination } from '@roku-ui/vue'
import { computed, ref, watch } from 'vue'

// UP 主页的「直播收入」：按天汇总的大航海 / SC / 礼物。聚合要查几秒，只在浏览器端取
interface AggregationRow {
  /** 北京时间的日期，新的在前 */
  bucket_start: string | null
  gift_amount: string | number | null
  guard_amount: string | number | null
  sc_amount: string | number | null
  total_amount: string | number | null
}

const props = defineProps<{
  mid: string
  roomId: string
}>()

const PAGE_SIZE = 10
const DAY_MS = 86_400_000

const { data, status, error, refresh } = useLazyFetch<{ items: AggregationRow[] }>(
  () => `/api/bilibili/author/${encodeURIComponent(props.mid)}/live-paid-aggregations`,
  { server: false },
)
const isLoading = computed(() => status.value === 'idle' || status.value === 'pending')

const columns = [
  { key: 'guard_amount', label: '大航海' },
  { key: 'sc_amount', label: 'SC' },
  { key: 'gift_amount', label: '礼物' },
  { key: 'total_amount', label: '合计' },
] as const

// Postgres 的 numeric 以字符串返回
function toAmount(value: string | number | null): number | null {
  const amount = typeof value === 'string' ? Number.parseFloat(value) : value
  return amount !== null && Number.isFinite(amount) ? amount : null
}

const rows = computed(() => data.value?.items ?? [])

// 以最近有数据的那天为终点，往前数 1 / 7 / 30 天
const totals = computed(() => {
  const days = rows.value
    .map(row => ({ time: Date.parse(row.bucket_start ?? ''), amount: toAmount(row.total_amount) ?? 0 }))
    .filter(day => Number.isFinite(day.time))
  const latest = Math.max(...days.map(day => day.time))
  return [
    { label: '最近一天', span: 1 },
    { label: '近 7 天', span: 7 },
    { label: '近 30 天', span: 30 },
  ].map(({ label, span }) => ({
    label,
    value: days.filter(day => day.time > latest - span * DAY_MS).reduce((sum, day) => sum + day.amount, 0),
  }))
})

const page = ref(1)
const pageCount = computed(() => Math.ceil(rows.value.length / PAGE_SIZE))
const pagedRows = computed(() => rows.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE))
watch(rows, () => {
  page.value = 1
})
</script>

<template>
  <section class="section">
    <div class="section-head">
      <h2 class="section-title">
        直播收入
      </h2>
      <a :href="`https://live.bilibili.com/${roomId}`" target="_blank" rel="noopener noreferrer" class="btn btn--ghost btn--sm">
        直播间 {{ roomId }}
        <span class="i-jannchie-arrow-up-right" aria-hidden="true" />
      </a>
    </div>
    <AppEmptyState v-if="error && !isLoading" failed title="直播收入加载失败" @retry="refresh()" />
    <AppEmptyState v-else-if="!isLoading && rows.length === 0" icon="i-jannchie-gift" title="暂无直播收入数据" />
    <template v-else>
      <div class="mb-4 grid grid-cols-3 -mx-3.5">
        <div v-for="item in totals" :key="item.label" class="stat">
          <span class="stat__label">{{ item.label }}</span>
          <span v-if="isLoading" class="skeleton my-1.5 h-4 w-20 max-w-full" aria-hidden="true" />
          <span v-else class="stat__value">{{ formatYuan(item.value) }}</span>
        </div>
      </div>
      <div class="overflow-x-auto">
        <table class="table" :aria-busy="isLoading">
          <thead>
            <tr>
              <th>日期</th>
              <th v-for="column in columns" :key="column.key" class="table__num">
                {{ column.label }}
              </th>
            </tr>
          </thead>
          <tbody>
            <template v-if="isLoading">
              <tr v-for="index in PAGE_SIZE" :key="index" aria-hidden="true">
                <td v-for="cell in columns.length + 1" :key="cell">
                  <span class="skeleton inline-block h-3 w-full align-middle" />
                </td>
              </tr>
            </template>
            <template v-else>
              <tr v-for="(row, index) in pagedRows" :key="row.bucket_start ?? index">
                <td class="num whitespace-nowrap">
                  {{ row.bucket_start ?? '--' }}
                </td>
                <td v-for="column in columns" :key="column.key" class="table__num">
                  {{ formatYuan(toAmount(row[column.key])) }}
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
      <RPagination
        v-if="pageCount > 1"
        v-model="page"
        :count="pageCount"
        label="直播收入分页"
        previous-label="上一页"
        next-label="下一页"
        size="sm"
        class="mt-3 justify-end"
      />
    </template>
  </section>
</template>
