<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { buildFansGains, dayText, type FansGain, type FansSample, type GainPeriod, toFansPoints } from '~~/lib/fans-gains'

// 上半是粉丝总数，下半是每个周期的净增，共用横轴。和折线图同高、同样的坐标轴留白，切换时版面不动
const props = withDefaults(defineProps<{
  items: FansSample[]
  period: GainPeriod
  height?: number
}>(), {
  height: 260,
})

const AXIS_WIDTH = 56
const AXIS_HEIGHT = 28
const PADDING_TOP = 12
// 两半之间和柱子底下各留一行，放截断柱子的数值
const VALUE_SPACE = 20
// 每根柱子至少占这么宽，放不下时只画最近的
const MIN_SLOT = 7
const MAX_BAR = 14
const TICK_SPACE = 20
const LABEL_SPACE = 72
const VALUE_WIDTH = 56
const TIP_HALF_WIDTH = 84

const container = useTemplateRef<HTMLDivElement>('container')
const width = ref(0)
let observer: ResizeObserver | null = null
onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    width.value = entry?.contentRect.width ?? 0
  })
  observer.observe(container.value!)
})
onBeforeUnmount(() => observer?.disconnect())

const plotWidth = computed(() => Math.max(width.value - AXIS_WIDTH, 0))
const lineBottom = computed(() => Math.round(props.height * 0.44))
const barTop = computed(() => lineBottom.value + VALUE_SPACE)
const barBottom = computed(() => props.height - AXIS_HEIGHT - VALUE_SPACE)

const PERIOD_DAYS = { week: 7, month: 30.44, quarter: 91.31 }
const points = computed(() => toFansPoints(props.items))
const all = computed(() => buildFansGains(points.value, props.period))
const domain = computed(() => {
  const end = all.value.at(-1)?.end ?? 0
  const capacity = Math.max(Math.floor(plotWidth.value / MIN_SLOT), 1) * PERIOD_DAYS[props.period]
  const start = all.value.find(item => item.start >= end - capacity)?.start ?? end - 1
  return { start, end }
})
const gains = computed(() => all.value.filter(item => item.start >= domain.value.start))

function xAt(day: number): number {
  return (day - domain.value.start) / (domain.value.end - domain.value.start) * plotWidth.value
}

// 间隔取 1、2、5 的整十倍，相邻两条线不小于 TICK_SPACE
function listTicks(low: number, high: number, size: number): number[] {
  const rough = Math.max((high - low) * TICK_SPACE / size, 1)
  const magnitude = 10 ** Math.floor(Math.log10(rough))
  const step = ([1, 2, 5].find(digit => digit * magnitude >= rough) ?? 10) * magnitude
  const first = Math.ceil(low / step)
  return Array.from({ length: Math.floor(high / step) - first + 1 }, (_, index) => (first + index) * step)
}

const line = computed(() => {
  const visible = points.value.filter(item => item.day >= domain.value.start)
  const values = visible.map(item => item.fans)
  const low = Math.min(...values)
  const high = Math.max(...values)
  const margin = Math.max((high - low) * 0.06, 1)
  const size = lineBottom.value - PADDING_TOP
  const y = (fans: number) => PADDING_TOP + (high + margin - fans) / (high - low + margin * 2) * size
  return {
    path: visible.map(item => `${xAt(item.day).toFixed(1)},${y(item.fans).toFixed(1)}`).join(' '),
    ticks: listTicks(low - margin, high + margin, size).map(value => ({ value, y: y(value) })),
  }
})

// 一次爆发能比平时大几十倍，照实画会把其余柱子压成一条线：高出九成柱子不少的截断，另标数值
const limit = computed(() => {
  const sizes = gains.value.map(item => Math.abs(item.gain)).toSorted((a, b) => a - b)
  const largest = sizes.at(-1) ?? 0
  const usual = (sizes[Math.floor(sizes.length * 0.9)] ?? 0) * 1.25
  return Math.max(largest > usual * 1.5 && usual > 0 ? usual : largest, 1)
})
const scale = computed(() => {
  const values = gains.value.map(item => item.gain)
  const up = Math.min(Math.max(...values, 0), limit.value)
  const down = Math.min(Math.max(...values.map(value => -value), 0), limit.value)
  const perFan = (barBottom.value - barTop.value) / Math.max(up + down, 1)
  const zero = barTop.value + up * perFan
  return { zero, perFan, ticks: listTicks(-down, up, barBottom.value - barTop.value).map(value => ({ value, y: zero - value * perFan })) }
})

const bars = computed(() => gains.value.map((item) => {
  const { zero, perFan } = scale.value
  const isUp = item.gain >= 0
  // 净增为 0 也留一条线
  const size = Math.max(Math.min(Math.abs(item.gain), limit.value) * perFan, 1)
  // 爆发和净增方向相反时，净增里没有它的份
  const share = item.burst && Math.sign(item.burst) === Math.sign(item.gain) ? Math.min(item.burst / item.gain, 1) : 0
  const left = xAt(item.start)
  const slot = xAt(item.end) - left
  const barWidth = Math.min(Math.max(slot * 0.7, 2), MAX_BAR)
  return {
    item,
    x: left + slot / 2,
    left: left + (slot - barWidth) / 2,
    width: barWidth,
    isUp,
    top: isUp ? zero - size : zero,
    size,
    // 爆发叠在日常外侧
    burstTop: isUp ? zero - size : zero + size * (1 - share),
    burstSize: size * share,
    tip: isUp ? zero - size : zero + size,
    isCut: Math.abs(item.gain) > limit.value,
  }
}))

// 数值标在截断的柱子外侧，从大到小放，同一侧挨得太近的不标，悬停能看到
const values = computed(() => {
  const placed: { x: number, y: number, isUp: boolean, text: string, key: number }[] = []
  for (const bar of bars.value.filter(item => item.isCut).toSorted((a, b) => Math.abs(b.item.gain) - Math.abs(a.item.gain))) {
    const x = Math.min(Math.max(bar.x, VALUE_WIDTH / 2), plotWidth.value - VALUE_WIDTH / 2)
    if (placed.every(other => other.isUp !== bar.isUp || Math.abs(other.x - x) >= VALUE_WIDTH)) {
      placed.push({ x, y: bar.isUp ? bar.tip - 5 : bar.tip + 13, isUp: bar.isUp, text: `${bar.isUp ? '+' : ''}${formatCompact(bar.item.gain)}`, key: bar.item.start })
    }
  }
  return placed
})

// 横轴只在换月处标，太密就跳过
const labels = computed(() => {
  const result: { x: number, text: string }[] = []
  let month = ''
  for (const bar of bars.value) {
    const text = dayText(bar.item.start).slice(0, 7)
    const isFar = bar.x - (result.at(-1)?.x ?? -Infinity) >= LABEL_SPACE
    if (text !== month && isFar && bar.x >= LABEL_SPACE / 3 && bar.x <= plotWidth.value - LABEL_SPACE / 3) {
      result.push({ x: bar.x, text })
    }
    month = text
  }
  return result
})

const hasCut = computed(() => bars.value.some(bar => bar.isCut))
const hasBurst = computed(() => bars.value.some(bar => bar.burstSize > 0))

const hoverStart = ref<number | null>(null)
const hover = computed(() => {
  const bar = bars.value.find(item => item.item.start === hoverStart.value)
  return bar ? { ...bar, tipLeft: Math.min(Math.max(bar.x, TIP_HALF_WIDTH), width.value - TIP_HALF_WIDTH) } : null
})

function lastDay(item: FansGain): string {
  // end 是零点时，最后一天是前一天
  return dayText(Math.ceil(item.end) - 1)
}

function onPointer(event: PointerEvent): void {
  const x = event.clientX - container.value!.getBoundingClientRect().left
  hoverStart.value = bars.value.find(bar => x >= xAt(bar.item.start) && x < xAt(bar.item.end))?.item.start ?? null
}
</script>

<template>
  <div>
    <div ref="container" class="gain-chart" :style="{ height: `${height}px` }" @pointermove="onPointer" @pointerdown="onPointer" @pointerleave="hoverStart = null">
      <svg v-if="plotWidth > 0 && gains.length > 0" :width="width" :height="height" role="img" aria-label="粉丝总数和每个周期的净增，数值见下方明细表">
        <g v-for="tick in line.ticks" :key="`line-${tick.value}`">
          <line :x1="0" :x2="plotWidth" :y1="tick.y" :y2="tick.y" class="gain-chart__grid" />
          <text :x="width" :y="tick.y" dy="0.32em" text-anchor="end" class="gain-chart__label num">{{ formatCompact(tick.value) }}</text>
        </g>
        <g v-for="tick in scale.ticks" :key="`bar-${tick.value}`">
          <line :x1="0" :x2="plotWidth" :y1="tick.y" :y2="tick.y" class="gain-chart__grid" :class="{ 'gain-chart__grid--zero': tick.value === 0 }" />
          <text :x="width" :y="tick.y" dy="0.32em" text-anchor="end" class="gain-chart__label num">{{ formatCompact(tick.value) }}</text>
        </g>
        <text v-for="label in labels" :key="label.text" :x="label.x" :y="height - 8" text-anchor="middle" class="gain-chart__label num">{{ label.text }}</text>
        <line v-if="hover" :x1="hover.x" :x2="hover.x" :y1="PADDING_TOP" :y2="barBottom" class="gain-chart__cursor" />
        <polyline :points="line.path" class="gain-chart__line" />
        <g v-for="bar in bars" :key="bar.item.start" :class="bar.isUp ? 'gain-chart__up' : 'gain-chart__down'">
          <rect :x="bar.left" :y="bar.top" :width="bar.width" :height="bar.size" fill="currentColor" class="gain-chart__usual" />
          <rect v-if="bar.burstSize > 0" :x="bar.left" :y="bar.burstTop" :width="bar.width" :height="bar.burstSize" fill="currentColor" />
          <line v-if="bar.isCut" :x1="bar.left - 1" :x2="bar.left + bar.width + 1" :y1="bar.tip + (bar.isUp ? 8 : -5)" :y2="bar.tip + (bar.isUp ? 5 : -8)" class="gain-chart__cut" />
        </g>
        <text v-for="value in values" :key="value.key" :x="value.x" :y="value.y" text-anchor="middle" class="gain-chart__value num">{{ value.text }}</text>
      </svg>
      <dl v-if="hover" class="chart-tip gain-chart__tip num" :style="{ left: `${hover.tipLeft}px` }" aria-hidden="true">
        <dt class="gain-chart__date">
          {{ dayText(hover.item.start) }} 至 {{ lastDay(hover.item) }}
        </dt>
        <dt>粉丝</dt><dd>{{ formatCount(hover.item.fans) }}</dd>
        <dt>净增</dt><dd :class="trendClass(hover.item.gain)">
          {{ formatDelta(hover.item.gain) }}
        </dd>
        <template v-if="hover.item.burst">
          <dt>其中爆发</dt><dd :class="trendClass(hover.item.burst)">
            {{ formatDelta(hover.item.burst) }}
          </dd>
        </template>
      </dl>
    </div>
    <p class="m-0 mt-1 text-xs text-text-3">
      上为粉丝总数，下为净增，采样不足的时段留空。
      <span v-if="hasCut" class="whitespace-nowrap">斜切的柱子超出刻度。</span>
      <span v-if="hasBurst" class="whitespace-nowrap">深色为单日爆发，仅统计每日有采样的时段。</span>
    </p>
  </div>
</template>

<style>
/* 横向滑动查看数值，纵向仍然滚页面 */
.gain-chart { position: relative; width: 100%; touch-action: pan-y; }
.gain-chart svg { display: block; }
.gain-chart__up { color: var(--trend-up); }
.gain-chart__down { color: var(--trend-down); }
.gain-chart__usual { opacity: 0.45; }
.gain-chart__line { fill: none; stroke: var(--chart-1); stroke-width: 2; stroke-linejoin: round; }
.gain-chart__cut { stroke: var(--surface); stroke-width: 2; }
.gain-chart__grid { stroke: var(--chart-grid); }
.gain-chart__grid--zero { stroke: var(--text-3); }
.gain-chart__cursor { stroke: var(--line-2); }
.gain-chart__label { fill: var(--text-3); font-size: 0.6875rem; }
.gain-chart__value { fill: var(--text); font-size: 0.6875rem; }
.gain-chart__tip { display: grid; grid-template-columns: auto 1fr; gap: 0.125rem 0.75rem; margin: 0; padding: 0.375rem 0.625rem; }
.gain-chart__tip dt { color: var(--text-3); }
.gain-chart__tip dd { margin: 0; text-align: right; }
.gain-chart__tip .gain-chart__date { grid-column: 1 / -1; text-align: center; }
</style>
