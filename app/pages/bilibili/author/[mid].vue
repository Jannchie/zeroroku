<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { authClient } from '~~/lib/client'
import { formatDateTime } from '~~/lib/formatDateTime'

interface AuthorDetailItem {
  mid: string
  name: string | null
  face: string | null
  sign: string | null
  sex: string | null
  level: number | null
  topPhoto: string | null
  fans: number | null
  rate7: number | null
  rate1: number | null
  liveStatus: number | null
  liveRoomId: string | null
}

interface AuthorDetailResponse {
  item: AuthorDetailItem | null
}

interface AuthorRankingItem {
  fansRank: number | null
  fansTotal: number | null
  rate7Rank: number | null
  rate7Total: number | null
  rate1Rank: number | null
  rate1Total: number | null
}

interface AuthorRankingResponse {
  item: AuthorRankingItem | null
}

interface AuthorHistoryItem {
  id: string
  mid: string
  fans: number | null
  createdAt: string | null
  rate1: number | null
  rate7: number | null
}

interface AuthorHistoryResponse {
  items: AuthorHistoryItem[]
}

interface LivePaidEventAggregationResponse {
  roomId: string | null
  columns: string[]
  items: Record<string, string | number | null>[]
}

interface RecentAuthorItem {
  mid: string
  name: string | null
  face: string | null
}

const route = useRoute()
const midParam = computed(() => (Array.isArray(route.params.mid) ? route.params.mid[0] : route.params.mid))
const mid = computed(() => (typeof midParam.value === 'string' ? midParam.value : ''))
const session = authClient.useSession()
const user = computed(() => session.value?.data?.user ?? null)

const { data, pending, error, refresh } = useFetch<AuthorDetailResponse>(
  () => `/api/bilibili/author/${encodeURIComponent(mid.value)}`,
  {
    watch: [mid],
  },
)

const { data: rankingData, pending: rankingPending } = useFetch<AuthorRankingResponse>(
  () => `/api/bilibili/author/${encodeURIComponent(mid.value)}/ranking`,
  {
    watch: [mid],
    server: false,
  },
)

const { data: historyData, pending: historyPending, error: historyError, refresh: refreshHistory } = useFetch<AuthorHistoryResponse>(
  () => `/api/bilibili/author/${encodeURIComponent(mid.value)}/history`,
  {
    watch: [mid],
  },
)

const { data: aggregationData, pending: aggregationPending, error: aggregationError, refresh: refreshAggregation } = useFetch<LivePaidEventAggregationResponse>(
  () => `/api/bilibili/author/${encodeURIComponent(mid.value)}/live-paid-aggregations`,
  {
    watch: [mid],
  },
)

const author = computed(() => data.value?.item ?? null)
const ranking = computed(() => rankingData.value?.item ?? null)
const hydrated = ref(false)
const showRankingSkeleton = computed(() => !hydrated.value || rankingPending.value)
const pageTitle = computed(() => {
  const name = author.value?.name?.trim()
  if (name) {
    return `${name} 粉丝趋势与数据 · Bilibili`
  }
  if (mid.value) {
    return `UP ${mid.value} 粉丝趋势与数据 · Bilibili`
  }
  return 'Bilibili UP 主数据'
})

const bilibiliProfileLink = computed(() => {
  const targetMid = author.value?.mid ?? mid.value
  const trimmed = targetMid?.trim()
  if (!trimmed) {
    return null
  }
  return `https://space.bilibili.com/${encodeURIComponent(trimmed)}`
})

const isLive = computed(() => {
  const status = author.value?.liveStatus
  if (status === null || status === undefined) {
    return false
  }
  return status > 0
})

const liveRoomId = computed(() => author.value?.liveRoomId ?? null)
const liveRoomUrl = computed(() => (liveRoomId.value ? liveRoomLink(liveRoomId.value) : null))
const showLiveStatus = computed(() => Boolean(author.value && liveRoomId.value))
const showAggregation = computed(() => Boolean(liveRoomId.value))

const historyItems = computed(() => historyData.value?.items ?? [])
const hiddenAggregationColumnKeys = new Set(['id', 'roomid', 'updateat', 'updatedat', 'updatetime', 'updatedtime'])
const aggregationColumns = computed(() => {
  const columns = aggregationData.value?.columns ?? []
  return columns.filter((column) => {
    const normalized = normalizeAggregationColumnKey(column)
    if (normalized === 'bucketstart') {
      return true
    }
    if (hiddenAggregationColumnKeys.has(normalized)) {
      return false
    }
    if (normalized.includes('bucket')) {
      return false
    }
    if (normalized.includes('time') || normalized.includes('date')) {
      return false
    }
    return true
  })
})
const aggregationItems = computed(() => aggregationData.value?.items ?? [])
const aggregationRoomId = computed(() => aggregationData.value?.roomId ?? null)
const aggregationRoomLabel = computed(() => aggregationRoomId.value ?? liveRoomId.value ?? '')
const formatter = new Intl.NumberFormat('zh-CN')
const amountFormatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 })
const deltaFormatter = new Intl.NumberFormat('zh-CN', { signDisplay: 'exceptZero' })
const percentFormatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 })
const aggregationDateFormatter = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})
const { observe, pending: observePending, cost: observeCost } = useObserveAuthor()
const observeTarget = computed(() => mid.value.trim())

const pageSize = 10
const currentPage = ref(1)
const totalHistory = computed(() => historyItems.value.length)
const totalPages = computed(() => Math.ceil(totalHistory.value / pageSize))
const canDownloadHistory = computed(() => historyItems.value.length > 0 && !historyPending.value && !historyError.value)
const pagedHistory = computed(() => {
  if (historyItems.value.length === 0) {
    return []
  }
  const start = (currentPage.value - 1) * pageSize
  return historyItems.value.slice(start, start + pageSize)
})
const historyTableHeaderRef = ref<HTMLDivElement | null>(null)
const canObserve = computed(() => /^\d+$/.test(observeTarget.value) && !observePending.value)

const aggregationSkeletonRows = Array.from({ length: 10 }, (_, index) => index)
const aggregationTableHeaderRef = ref<HTMLDivElement | null>(null)

const aggregationPageSize = 10
const aggregationCurrentPage = ref(1)
const aggregationTotal = computed(() => aggregationItems.value.length)
const aggregationTotalPages = computed(() => Math.ceil(aggregationTotal.value / aggregationPageSize))
const aggregationPagedItems = computed(() => {
  if (aggregationItems.value.length === 0) {
    return []
  }
  const start = (aggregationCurrentPage.value - 1) * aggregationPageSize
  return aggregationItems.value.slice(start, start + aggregationPageSize)
})

const columnLabelMap: Record<string, string> = {
  bucketstart: '时间',
  timestamp: '时间',
  createdat: '时间',
  giftid: '礼物ID',
  giftname: '礼物',
  giftamount: '礼物',
  giftcount: '礼物数量',
  giftnum: '礼物数量',
  gifts: '礼物数量',
  guardamount: '大航海',
  scamount: 'SC',
  price: '单价',
  count: '数量',
  amount: '价值',
  totalamount: '总',
  totalprice: '总',
  totalvalue: '总',
  total: '总计',
  value: '价值',
  roomid: '直播间',
  uid: '用户ID',
  mid: 'UP主ID',
  name: '名称',
}

function normalizeAggregationColumnKey(value: string): string {
  return value.replaceAll(/[^a-z0-9]/gi, '').toLowerCase()
}

watch(historyItems, () => {
  currentPage.value = 1
})

watch(aggregationItems, () => {
  aggregationCurrentPage.value = 1
})


watch(totalPages, (value) => {
  if (value <= 0) {
    currentPage.value = 1
    return
  }
  if (currentPage.value > value) {
    currentPage.value = value
  }
})

watch(aggregationTotalPages, (value) => {
  if (value <= 0) {
    aggregationCurrentPage.value = 1
    return
  }
  if (aggregationCurrentPage.value > value) {
    aggregationCurrentPage.value = value
  }
})

function formatCount(value: number | null | undefined): string {
  if (value === null || value === undefined) {
    return '--'
  }
  return formatter.format(Number.isFinite(value) ? value : 0)
}

function formatDelta(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '--'
  }
  return deltaFormatter.format(Math.round(value))
}

function deltaClass(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value) || value >= 0) {
    return ''
  }
  return 'zr-down'
}

// 数字卡上的涨跌着色：涨绿、跌红、持平不着色
function deltaTone(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value) || value === 0) {
    return ''
  }
  return value > 0 ? 'zr-up' : 'zr-down'
}

function formatRankMeta(rank: number | null | undefined, total: number | null | undefined): string | null {
  if (rank === null || rank === undefined || total === null || total === undefined) {
    return null
  }
  if (!Number.isFinite(rank) || !Number.isFinite(total) || rank <= 0 || total <= 0) {
    return null
  }
  const percent = (rank / total) * 100
  if (!Number.isFinite(percent)) {
    return null
  }
  const normalizedPercent = Math.min(percent, 100)
  const segments = [`前 ${percentFormatter.format(normalizedPercent)}%`]
  if (rank <= 100) {
    segments.push(`第 ${formatter.format(Math.round(rank))} 名`)
  }
  return segments.join(' · ')
}

function normalizeColumnLabel(key: string): string {
  const normalized = normalizeAggregationColumnKey(key)
  return columnLabelMap[normalized] ?? `字段 ${key}`
}

function aggregationColumnClass(key: string): string {
  if (isTimeColumn(key)) {
    return 'text-left whitespace-nowrap'
  }
  return 'text-right tabular-nums'
}

function parseAggregationNumber(value: string | number): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null
  }
  const trimmed = value.trim()
  if (!trimmed) {
    return null
  }
  const parsed = Number.parseFloat(trimmed)
  return Number.isFinite(parsed) && /^[+-]?\d+(?:\.\d+)?$/.test(trimmed) ? parsed : null
}

function pickAggregationAmountColumn(columns: string[]): string | null {
  if (columns.length === 0) {
    return null
  }
  const normalizedMap = new Map<string, string>()
  for (const column of columns) {
    normalizedMap.set(normalizeAggregationColumnKey(column), column)
  }
  const preferredKeys = ['totalamount', 'totalprice', 'totalvalue', 'amount', 'total', 'value']
  for (const key of preferredKeys) {
    const match = normalizedMap.get(key)
    if (match) {
      return match
    }
  }
  for (const column of columns) {
    const normalized = normalizeAggregationColumnKey(column)
    if (normalized.includes('amount') || normalized.includes('total') || normalized.includes('value')) {
      return column
    }
  }
  return null
}

function isTimeColumn(key: string): boolean {
  const normalized = normalizeAggregationColumnKey(key)
  if (normalized === 'bucketstart') {
    return true
  }
  if (normalized === 'timestamp' || normalized === 'createdat' || normalized === 'createdtime') {
    return true
  }
  if (normalized === 'updatedat' || normalized === 'updatetime' || normalized === 'time' || normalized === 'date') {
    return true
  }
  return /time|date/.test(normalized)
}

const aggregationTimeColumn = computed(() => {
  return aggregationColumns.value.find(column => normalizeAggregationColumnKey(column) === 'bucketstart') ?? null
})

const aggregationAmountColumn = computed(() => {
  return pickAggregationAmountColumn(aggregationColumns.value)
})

const aggregationTotals = computed(() => {
  const amountColumn = aggregationAmountColumn.value
  const timeColumn = aggregationTimeColumn.value
  if (!amountColumn || !timeColumn) {
    return null
  }
  let latestDayIndex = -Infinity
  const parsedRows: Array<{ dayIndex: number, amount: number }> = []
  for (const row of aggregationItems.value) {
    const timeValue = row[timeColumn]
    const amountValue = row[amountColumn]
    if (timeValue === null || timeValue === undefined || amountValue === null || amountValue === undefined) {
      continue
    }
    if (typeof timeValue !== 'string' && typeof timeValue !== 'number') {
      continue
    }
    if (typeof amountValue !== 'string' && typeof amountValue !== 'number') {
      continue
    }
    const parsedAmount = parseAggregationNumber(amountValue)
    if (parsedAmount === null) {
      continue
    }
    const dateKey = toAggregationDateKey(timeValue)
    if (!dateKey) {
      continue
    }
    const dayIndex = parseAggregationDayIndex(dateKey)
    if (dayIndex === null) {
      continue
    }
    latestDayIndex = Math.max(latestDayIndex, dayIndex)
    parsedRows.push({ dayIndex, amount: parsedAmount })
  }
  if (!Number.isFinite(latestDayIndex) || parsedRows.length === 0) {
    return null
  }
  const sumWithinDays = (days: number) => {
    const threshold = latestDayIndex - (days - 1)
    let sum = 0
    for (const row of parsedRows) {
      if (row.dayIndex >= threshold) {
        sum += row.amount
      }
    }
    return sum
  }
  return {
    day: sumWithinDays(1),
    week: sumWithinDays(7),
    month: sumWithinDays(30),
  }
})

function parseAggregationTime(value: string | number): Date | null {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      return null
    }
    const millis = value > 10_000_000_000 ? value : value * 1000
    const date = new Date(millis)
    return Number.isNaN(date.getTime()) ? null : date
  }
  const trimmed = value.trim()
  if (!trimmed) {
    return null
  }
  if (/^\d+$/.test(trimmed)) {
    const numeric = Number.parseInt(trimmed, 10)
    if (Number.isFinite(numeric)) {
      return parseAggregationTime(numeric)
    }
  }
  const direct = new Date(trimmed)
  if (!Number.isNaN(direct.getTime())) {
    return direct
  }
  const match = trimmed.match(
    /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/,
  )
  if (!match) {
    return null
  }
  const year = Number(match[1])
  const month = Number(match[2]) - 1
  const day = Number(match[3])
  const hour = Number(match[4] ?? 0)
  const minute = Number(match[5] ?? 0)
  const second = Number(match[6] ?? 0)
  const date = new Date(year, month, day, hour, minute, second)
  return Number.isNaN(date.getTime()) ? null : date
}

function toAggregationDateKey(value: string | number): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return trimmed
    }
  }
  const parsed = parseAggregationTime(value)
  if (!parsed) {
    return null
  }
  return aggregationDateFormatter.format(parsed).replaceAll('/', '-')
}

function parseAggregationDayIndex(value: string): number | null {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) {
    return null
  }
  const year = Number(match[1])
  const month = Number(match[2]) - 1
  const day = Number(match[3])
  const utc = Date.UTC(year, month, day)
  if (!Number.isFinite(utc)) {
    return null
  }
  return Math.floor(utc / 86_400_000)
}

function formatAggregationDateValue(value: string | number): string {
  const dateKey = toAggregationDateKey(value)
  if (dateKey) {
    return dateKey
  }
  return typeof value === 'string' ? value : '--'
}

function formatAggregationValue(key: string, value: string | number | null): string {
  if (value === null || value === undefined) {
    return '--'
  }
  if (isTimeColumn(key) && (typeof value === 'string' || typeof value === 'number')) {
    return formatAggregationDateValue(value)
  }
  if (typeof value === 'string') {
    const parsed = Number.parseFloat(value)
    if (Number.isFinite(parsed) && /^[+-]?\d+(?:\.\d+)?$/.test(value.trim())) {
      return formatter.format(parsed)
    }
    return value
  }
  if (typeof value === 'number') {
    return formatter.format(value)
  }
  return String(value)
}

function formatAmountValue(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '--'
  }
  return amountFormatter.format(value)
}

function liveRoomLink(roomId: string): string {
  return `https://live.bilibili.com/${roomId}`
}

function formatTimestamp(value: string | null | undefined): string {
  return formatDateTime(value, { fallback: '--' })
}

const seoDescriptionMaxLength = 120

function normalizeSeoText(value: string): string {
  return value.replaceAll(/\s+/g, ' ').trim()
}

function trimSeoText(value: string, maxLength: number): string {
  if (value.length <= maxLength) {
    return value
  }
  return `${value.slice(0, Math.max(0, maxLength - 3))}...`
}

const pageDescription = computed(() => {
  const name = author.value?.name?.trim()
  const midLabel = mid.value ? `UP ${mid.value}` : 'UP 主'
  const titlePart = name ? `${name}（${midLabel}）` : midLabel
  const stats: string[] = []
  const fans = author.value?.fans
  const rate7 = author.value?.rate7
  const rate1 = author.value?.rate1
  if (typeof fans === 'number' && Number.isFinite(fans)) {
    stats.push(`粉丝 ${formatCount(fans)}`)
  }
  if (typeof rate7 === 'number' && Number.isFinite(rate7)) {
    stats.push(`7日变化 ${formatDelta(rate7)}`)
  }
  if (typeof rate1 === 'number' && Number.isFinite(rate1)) {
    stats.push(`1日变化 ${formatDelta(rate1)}`)
  }
  const sign = author.value?.sign ? normalizeSeoText(author.value.sign) : ''
  const segments = [titlePart]
  if (stats.length > 0) {
    segments.push(stats.join(' · '))
  }
  if (sign) {
    segments.push(`简介：${sign}`)
  }
  segments.push('Bilibili UP 主数据与粉丝趋势')
  return trimSeoText(segments.join(' | '), seoDescriptionMaxLength)
})

useSeoMeta({
  title: pageTitle,
  description: pageDescription,
  ogTitle: pageTitle,
  ogDescription: pageDescription,
})

function formatCsvValue(value: string | number | null | undefined): string {
  if (value === null || value === undefined) {
    return ''
  }
  const text = String(value)
  if (/[",\n\r]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`
  }
  return text
}

function buildHistoryCsv(items: AuthorHistoryItem[]): string {
  const header = ['时间', '粉丝', '7日变化', '1日变化']
  const rows = items.map(item => [
    formatDateTime(item.createdAt, { fallback: '' }),
    item.fans ?? '',
    item.rate7 ?? '',
    item.rate1 ?? '',
  ])
  const lines = rows.map(row => row.map(value => formatCsvValue(value)).join(','))
  return [header.join(','), ...lines].join('\n')
}

function downloadHistory() {
  if (!canDownloadHistory.value) {
    return
  }
  if (globalThis.document === undefined || globalThis.URL === undefined) {
    return
  }
  const csv = buildHistoryCsv(historyItems.value)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = globalThis.URL.createObjectURL(blob)
  const link = globalThis.document.createElement('a')
  link.href = url
  link.download = mid.value ? `bilibili_${mid.value}_history.csv` : 'bilibili_history.csv'
  link.click()
  globalThis.URL.revokeObjectURL(url)
}

function scrollToHistoryHeader() {
  const target = historyTableHeaderRef.value
  if (!target) {
    return
  }
  target.scrollIntoView({ block: 'start' })
}

function scrollToAggregationHeader() {
  const target = aggregationTableHeaderRef.value
  if (!target) {
    return
  }
  target.scrollIntoView({ block: 'start' })
}

async function goPrevPage() {
  if (currentPage.value <= 1) {
    return
  }
  currentPage.value -= 1
  await nextTick()
  scrollToHistoryHeader()
}

async function goNextPage() {
  if (currentPage.value >= totalPages.value) {
    return
  }
  currentPage.value += 1
  await nextTick()
  scrollToHistoryHeader()
}

async function goPrevAggregationPage() {
  if (aggregationCurrentPage.value <= 1) {
    return
  }
  aggregationCurrentPage.value -= 1
  await nextTick()
  scrollToAggregationHeader()
}

async function goNextAggregationPage() {
  if (aggregationCurrentPage.value >= aggregationTotalPages.value) {
    return
  }
  aggregationCurrentPage.value += 1
  await nextTick()
  scrollToAggregationHeader()
}

function displayAuthorName(value: AuthorDetailItem | null): string {
  if (value?.name && value.name.trim().length > 0) {
    return value.name
  }
  if (value?.mid) {
    return `UP ${value.mid}`
  }
  if (mid.value) {
    return `UP ${mid.value}`
  }
  return 'UP'
}

async function observeAuthor(): Promise<void> {
  if (canObserve.value) {
    await observe(observeTarget.value)
  }
}

const infoRows = computed(() => {
  const item = author.value
  if (!item) {
    return []
  }
  const rankingItem = ranking.value
  return [
    {
      label: '粉丝',
      value: formatCount(item.fans),
      tone: '',
      meta: formatRankMeta(rankingItem?.fansRank, rankingItem?.fansTotal),
    },
    {
      label: '7日变化',
      value: formatDelta(item.rate7),
      tone: deltaTone(item.rate7),
      meta: formatRankMeta(rankingItem?.rate7Rank, rankingItem?.rate7Total),
    },
    {
      label: '1日变化',
      value: formatDelta(item.rate1),
      tone: deltaTone(item.rate1),
      meta: formatRankMeta(rankingItem?.rate1Rank, rankingItem?.rate1Total),
    },
  ]
})

const historyHeaders = [
  { key: 'createdAt', label: '时间', align: 'text-left' },
  { key: 'fans', label: '粉丝', align: 'text-right' },
  { key: 'rate7', label: '7日变化', align: 'text-right' },
  { key: 'rate1', label: '1日变化', align: 'text-right' },
]

const historySkeletonRows = Array.from({ length: 10 }, (_, index) => index)
const recentStorageKey = 'bilibili_recent_authors'
const recentLimit = 16
const { refreshRecentAuthors } = useRecentAuthors()

function parseRecentAuthors(raw: string | null): RecentAuthorItem[] {
  if (!raw) {
    return []
  }
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) {
      return []
    }
    return parsed
      .filter((item): item is RecentAuthorItem => {
        if (!item || typeof item !== 'object') {
          return false
        }
        const record = item as Record<string, unknown>
        return typeof record.mid === 'string'
      })
      .map(item => ({
        mid: item.mid,
        name: typeof item.name === 'string' ? item.name : null,
        face: typeof item.face === 'string' ? item.face : null,
      }))
  }
  catch {
    return []
  }
}

function updateRecentAuthors(item: RecentAuthorItem): void {
  if (!import.meta.client || !globalThis.localStorage) {
    return
  }
  const current = parseRecentAuthors(globalThis.localStorage.getItem(recentStorageKey))
  const next = [
    item,
    ...current.filter(entry => entry.mid !== item.mid),
  ].slice(0, recentLimit)
  globalThis.localStorage.setItem(recentStorageKey, JSON.stringify(next))
  // 通知侧栏、命令面板里的「最近访问」重新读取
  refreshRecentAuthors()
}

watch(author, (value) => {
  if (!value || !mid.value) {
    return
  }
  updateRecentAuthors({
    mid: mid.value,
    name: value.name ?? null,
    face: value.face ?? null,
  })
})

onMounted(() => {
  hydrated.value = true
})
</script>

<template>
  <section class="zr-page">
    <!-- 头部卡片：头像 + 名字 + 元信息 + 简介；右边观测按钮 -->
    <header class="zr-panel zr-author-head">
      <div class="flex min-w-0 items-start gap-4">
        <AuxlineAvatar :src="author?.face" :name="displayAuthorName(author)" :size="64" />
        <div class="flex min-w-0 flex-col gap-1">
          <div class="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
            <h1 class="zr-page-title min-w-0 truncate">
              {{ displayAuthorName(author) }}
            </h1>
            <template v-if="showLiveStatus">
              <a
                v-if="isLive && liveRoomUrl"
                :href="liveRoomUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="zr-tag zr-tag--success gap-1.5 hover:underline"
                title="打开直播间"
              >
                <span class="zr-dot" aria-hidden="true" />
                直播中
              </a>
              <span v-else class="zr-tag">未开播</span>
            </template>
          </div>
          <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-[var(--auxline-fg-muted)]">
            <span>MID <span class="font-mono text-[var(--auxline-fg-2)]">{{ mid }}</span></span>
            <a
              v-if="bilibiliProfileLink"
              :href="bilibiliProfileLink"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-1 hover:text-[var(--zr-accent)]"
              title="打开B站主页"
            >
              B站主页
              <span class="zr-icon i-heroicons-arrow-up-right" aria-hidden="true" />
            </a>
          </div>
          <p
            v-if="author"
            class="mt-1 max-w-2xl whitespace-pre-line text-[13px] leading-relaxed text-[var(--auxline-fg-2)]"
          >
            {{ author.sign || '暂无简介' }}
          </p>
          <!-- 加载中先占一行简介的位置，数据回来时下面的内容不往下跳 -->
          <p v-else-if="pending" class="mt-1 text-[13px] leading-relaxed" aria-hidden="true">
            <span class="zr-skel inline-block h-3 w-48 max-w-full rounded align-middle" />
          </p>
        </div>
      </div>
      <div class="zr-author-actions">
        <template v-if="user">
          <AuxlineBtn
            type="button"
            variant="contrast"
            :loading="observePending"
            :disabled="!canObserve"
            @click="observeAuthor"
          >
            <span class="zr-icon i-heroicons-eye" aria-hidden="true" />
            观测 · {{ observeCost }} 积分
          </AuxlineBtn>
          <span class="text-xs text-[var(--auxline-fg-muted)]">
            当前积分 {{ formatCount(user.credit) }}
          </span>
        </template>
        <template v-else>
          <AuxlineBtn variant="contrast" to="/login">
            <span class="zr-icon i-heroicons-eye" aria-hidden="true" />
            登录后观测
          </AuxlineBtn>
          <span class="text-xs text-[var(--auxline-fg-muted)]">
            每次消耗 {{ observeCost }} 积分
          </span>
        </template>
      </div>
    </header>

    <div v-if="!pending && error" class="zr-panel">
      <AuxlineEmpty tone="error" title="详情加载失败">
        <AuxlineBtn size="sm" variant="outline" @click="refresh()">
          重试
        </AuxlineBtn>
      </AuxlineEmpty>
    </div>
    <!-- 加载中也走同一套结构（数字卡、图表、明细表各自出骨架），数据回来时各块的位置和高度不变 -->
    <template v-else-if="pending || author">
      <!-- 三个数字：粉丝 / 7 日 / 1 日 -->
      <div v-if="pending" class="zr-stats" aria-hidden="true">
        <!-- 骨架条放在正式的文字类里，行高跟着字号走，和有数据时一样高 -->
        <div v-for="index in 3" :key="index" class="zr-stat">
          <span class="zr-stat-label"><span class="zr-skel inline-block h-3 w-12 rounded align-middle" /></span>
          <span class="zr-stat-value"><span class="zr-skel inline-block h-[.75em] w-full max-w-32 rounded align-middle" /></span>
          <span class="zr-stat-meta"><span class="zr-skel mt-1 block h-3 w-full max-w-28 rounded" /></span>
        </div>
      </div>
      <div v-else class="zr-stats">
        <div v-for="item in infoRows" :key="item.label" class="zr-stat">
          <span class="zr-stat-label">{{ item.label }}</span>
          <span class="zr-stat-value" :class="item.tone">{{ item.value }}</span>
          <span v-if="showRankingSkeleton" class="zr-stat-meta" aria-hidden="true">
            <span class="zr-skel mt-1 block h-3 w-full max-w-28 rounded" />
          </span>
          <span v-else class="zr-stat-meta">{{ item.meta ?? '' }}</span>
        </div>
      </div>

      <!-- 粉丝历史：折线图 + 日变化热力图 -->
      <section class="zr-panel">
        <div class="zr-panel-head">
          <h2 class="zr-panel-title">
            粉丝历史<small>{{ formatCount(totalHistory) }} 条记录</small>
          </h2>
          <AuxlineBtn
            type="button"
            size="sm"
            variant="outline"
            :disabled="!canDownloadHistory"
            @click="downloadHistory"
          >
            <span class="zr-icon i-heroicons-arrow-down-tray" aria-hidden="true" />
            下载 CSV
          </AuxlineBtn>
        </div>
        <AuxlineEmpty v-if="historyError" tone="error" title="历史数据加载失败">
          <AuxlineBtn size="sm" variant="outline" @click="refreshHistory()">
            重试
          </AuxlineBtn>
        </AuxlineEmpty>
        <template v-else>
          <div class="zr-panel-body">
            <BilibiliAuthorFansHistoryChart
              :items="historyItems"
              :loading="pending || historyPending"
              :height="240"
            />
          </div>
          <div class="border-t border-[var(--auxline-line)]">
            <BilibiliAuthorFansHistoryHeatmap
              :items="historyItems"
              :loading="pending || historyPending"
            />
          </div>
        </template>
      </section>

      <!-- 明细表：每页 10 条 -->
      <section v-if="!historyError" class="zr-panel">
        <div class="zr-panel-head">
          <h2 class="zr-panel-title">
            历史明细
          </h2>
          <span v-if="totalPages > 1" class="text-xs text-[var(--auxline-fg-muted)]">第 {{ currentPage }} / {{ totalPages }} 页</span>
        </div>
        <div class="overflow-x-auto">
          <div class="min-w-[320px]">
            <div ref="historyTableHeaderRef" class="zr-table-head zr-cols-history">
              <span v-for="item in historyHeaders" :key="item.key" :class="item.align">
                {{ item.label }}
              </span>
            </div>
            <template v-if="pending || historyPending">
              <div v-for="index in historySkeletonRows" :key="index" class="zr-table-row zr-cols-history" aria-hidden="true">
                <span
                  v-for="cellIndex in 4"
                  :key="cellIndex"
                  class="zr-skel h-3.5 w-full rounded"
                />
              </div>
            </template>
            <AuxlineEmpty
              v-else-if="totalHistory === 0"
              compact
              icon="i-heroicons-chart-bar"
              title="暂无历史数据"
            />
            <template v-else>
              <div v-for="row in pagedHistory" :key="row.id" class="zr-table-row zr-cols-history">
                <span class="whitespace-nowrap text-left text-[var(--auxline-fg-2)]">{{ formatTimestamp(row.createdAt) }}</span>
                <span class="text-right font-medium">{{ formatCount(row.fans) }}</span>
                <span class="text-right" :class="deltaClass(row.rate7)">{{ formatDelta(row.rate7) }}</span>
                <span class="text-right" :class="deltaClass(row.rate1)">{{ formatDelta(row.rate1) }}</span>
              </div>
            </template>
          </div>
        </div>
        <div v-if="pending || historyPending || totalHistory > 0" class="zr-pager">
          <AuxlineBtn size="sm" :disabled="currentPage <= 1" @click="goPrevPage">
            <span class="zr-icon i-heroicons-chevron-left" aria-hidden="true" />
            上一页
          </AuxlineBtn>
          <span class="text-xs text-[var(--auxline-fg-muted)]">
            {{ totalPages === 0 ? 0 : currentPage }} / {{ totalPages }}
          </span>
          <AuxlineBtn size="sm" :disabled="totalPages === 0 || currentPage >= totalPages" @click="goNextPage">
            下一页
            <span class="zr-icon i-heroicons-chevron-right" aria-hidden="true" />
          </AuxlineBtn>
        </div>
      </section>

      <!-- 直播礼物聚合 -->
      <section v-if="showAggregation" class="zr-panel">
        <div class="zr-panel-head">
          <h2 class="zr-panel-title">
            直播礼物<small v-if="aggregationTotal > 0">{{ aggregationTotal }} 条</small>
            <a
              :href="liveRoomLink(aggregationRoomLabel)"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-1 text-xs font-normal text-[var(--auxline-fg-muted)] hover:text-[var(--zr-accent)]"
            >
              直播间 <span class="font-mono">{{ aggregationRoomLabel }}</span>
              <span class="zr-icon i-heroicons-arrow-up-right" aria-hidden="true" />
            </a>
          </h2>
          <dl class="m-0 flex flex-wrap items-center gap-x-5 gap-y-1 text-[13px]">
            <div class="flex items-baseline gap-1.5">
              <dt class="text-[var(--auxline-fg-muted)]">
                日
              </dt>
              <dd class="m-0 font-medium">
                {{ formatAmountValue(aggregationTotals?.day ?? null) }}
              </dd>
            </div>
            <div class="flex items-baseline gap-1.5">
              <dt class="text-[var(--auxline-fg-muted)]">
                周
              </dt>
              <dd class="m-0 font-medium">
                {{ formatAmountValue(aggregationTotals?.week ?? null) }}
              </dd>
            </div>
            <div class="flex items-baseline gap-1.5">
              <dt class="text-[var(--auxline-fg-muted)]">
                月
              </dt>
              <dd class="m-0 font-medium">
                {{ formatAmountValue(aggregationTotals?.month ?? null) }}
              </dd>
            </div>
          </dl>
        </div>
        <template v-if="aggregationPending">
          <!-- 表头、翻页的位置也先占上，和有数据时一样高 -->
          <div class="zr-table-head" aria-hidden="true" />
          <div
            v-for="index in aggregationSkeletonRows"
            :key="index"
            class="zr-table-row"
            :style="{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }"
            aria-hidden="true"
          >
            <span
              v-for="cellIndex in 4"
              :key="cellIndex"
              class="zr-skel h-3.5 w-full rounded"
            />
          </div>
          <div class="zr-pager" aria-hidden="true">
            <span class="zr-skel h-8 w-20 rounded" />
            <span class="zr-skel h-8 w-20 rounded" />
          </div>
        </template>
        <AuxlineEmpty v-else-if="aggregationError" compact tone="error" title="直播礼物聚合加载失败">
          <AuxlineBtn size="sm" variant="outline" @click="refreshAggregation()">
            重试
          </AuxlineBtn>
        </AuxlineEmpty>
        <AuxlineEmpty
          v-else-if="aggregationColumns.length === 0 || aggregationItems.length === 0"
          compact
          icon="i-heroicons-gift"
          title="暂无礼物聚合数据"
        />
        <div v-else class="overflow-x-auto">
          <div class="min-w-[320px]">
            <div
              ref="aggregationTableHeaderRef"
              class="zr-table-head"
              :style="{ gridTemplateColumns: `repeat(${aggregationColumns.length}, minmax(0, 1fr))` }"
            >
              <span v-for="column in aggregationColumns" :key="column" :class="aggregationColumnClass(column)">
                {{ normalizeColumnLabel(column) }}
              </span>
            </div>
            <div
              v-for="(row, rowIndex) in aggregationPagedItems"
              :key="rowIndex"
              class="zr-table-row"
              :style="{ gridTemplateColumns: `repeat(${aggregationColumns.length}, minmax(0, 1fr))` }"
            >
              <span
                v-for="column in aggregationColumns"
                :key="column"
                :class="aggregationColumnClass(column)"
              >
                {{ formatAggregationValue(column, row[column] ?? null) }}
              </span>
            </div>
          </div>
        </div>
        <div v-if="aggregationTotal > 0 && !aggregationError" class="zr-pager">
          <AuxlineBtn size="sm" :disabled="aggregationCurrentPage <= 1" @click="goPrevAggregationPage">
            <span class="zr-icon i-heroicons-chevron-left" aria-hidden="true" />
            上一页
          </AuxlineBtn>
          <span class="text-xs text-[var(--auxline-fg-muted)]">
            {{ aggregationTotalPages === 0 ? 0 : aggregationCurrentPage }} / {{ aggregationTotalPages }}
          </span>
          <AuxlineBtn
            size="sm"
            :disabled="aggregationTotalPages === 0 || aggregationCurrentPage >= aggregationTotalPages"
            @click="goNextAggregationPage"
          >
            下一页
            <span class="zr-icon i-heroicons-chevron-right" aria-hidden="true" />
          </AuxlineBtn>
        </div>
      </section>
    </template>
    <div v-else class="zr-panel">
      <AuxlineEmpty
        icon="i-heroicons-user-circle"
        title="未收录该 UP 主"
      >
        <AuxlineBtn to="/bilibili" size="sm" variant="outline">
          去搜索 UP 主
        </AuxlineBtn>
      </AuxlineEmpty>
    </div>
  </section>
</template>

<style>
.zr-author-head { display: flex; flex-direction: column; gap: 16px; padding: var(--zr-pad); }
.zr-author-actions { display: flex; flex: none; flex-direction: row; align-items: center; gap: 12px; }
@container content (min-width: 640px) {
  .zr-author-head { flex-direction: row; align-items: flex-start; justify-content: space-between; padding: 20px; }
  .zr-author-actions { flex-direction: column; align-items: flex-end; gap: 6px; }
}

/* 时间序列表：时间列吃掉剩余宽度，数字列定宽右对齐、挨在一起便于横向比较 */
.zr-cols-history { grid-template-columns: minmax(150px, 1fr) repeat(3, minmax(88px, 140px)); }
/* 窄屏压缩列宽和间距；带上表格类名，确保压过全局 .zr-table-row 的 gap 与字号 */
@media (max-width: 639px) {
  .zr-table-head.zr-cols-history, .zr-table-row.zr-cols-history { grid-template-columns: minmax(108px, 1fr) repeat(3, minmax(50px, 1fr)); gap: 8px; }
  .zr-table-row.zr-cols-history { font-size: 12px; }
}
</style>
