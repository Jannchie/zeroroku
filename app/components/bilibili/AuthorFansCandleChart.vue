<script setup lang="ts">
import { RSwitch } from '@roku-ui/vue'
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { buildFansCandles, type CandlePeriod, type FansCandle, type FansSample } from '~~/lib/fans-candles'

// 粉丝增速的 K 线，算法见 lib/fans-candles.ts。和折线图同高、同样的坐标轴留白，切换时版面不动
const props = withDefaults(defineProps<{
  items: FansSample[]
  period: CandlePeriod
  height?: number
}>(), {
  height: 260,
})

const isLog = defineModel<boolean>('log', { default: false })

const AXIS_WIDTH = 56
const AXIS_HEIGHT = 28
const PADDING_TOP = 12
// 每根蜡烛至少占这么宽，放不下时只画最近的
const MIN_SLOT = 7
const MAX_BAR = 14
const TICK_SPACE = 32
const LABEL_SPACE = 72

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

const all = computed(() => buildFansCandles(props.items, props.period))
const plotWidth = computed(() => Math.max(width.value - AXIS_WIDTH, 0))
const plotBottom = computed(() => props.height - AXIS_HEIGHT)
// 位置按周期排，采样不够而没有蜡烛的周期留空
const range = computed(() => {
  const last = all.value.at(-1)?.period ?? 0
  const capacity = Math.max(Math.floor(plotWidth.value / MIN_SLOT), 1)
  const first = Math.max(all.value[0]?.period ?? 0, last - capacity + 1)
  return { first, count: last - first + 1 }
})
const candles = computed(() => all.value.filter(item => item.period >= range.value.first))
const slot = computed(() => plotWidth.value / range.value.count)

function centerX(item: FansCandle): number {
  return (item.period - range.value.first + 0.5) * slot.value
}

// 增速跨好几个数量级，线性刻度上一次爆火会把其余蜡烛压成一条线，所以另给一个对数刻度。
// 对数刻度用 asinh：小于 pivot 的部分近似线性，往外近似对数，正负都能画
const pivot = computed(() => {
  const sizes = candles.value.map(item => Math.abs(item.close)).toSorted((a, b) => a - b)
  return Math.max(sizes[Math.floor(sizes.length / 2)] ?? 1, 1)
})
function scale(value: number): number {
  return isLog.value ? Math.asinh(value / pivot.value) : value / pivot.value
}

const domain = computed(() => {
  const low = scale(Math.min(...candles.value.map(item => item.low)))
  const high = scale(Math.max(...candles.value.map(item => item.high)))
  const margin = Math.max((high - low) * 0.04, 0.05)
  return { low: low - margin, high: high + margin }
})

function y(value: number): number {
  const { low, high } = domain.value
  return PADDING_TOP + (high - scale(value)) / (high - low) * (plotBottom.value - PADDING_TOP)
}

// 线性刻度：间隔取 1、2、5 的整十倍，四五条线
function linearTicks(): number[] {
  const low = domain.value.low * pivot.value
  const high = domain.value.high * pivot.value
  const rough = Math.max((high - low) / 5, 1)
  const magnitude = 10 ** Math.floor(Math.log10(rough))
  const step = ([1, 2, 5].find(digit => digit * magnitude >= rough) ?? 10) * magnitude
  const first = Math.ceil(low / step)
  return Array.from({ length: Math.floor(high / step) - first + 1 }, (_, index) => (first + index) * step)
}

// 对数刻度：先放 0，再依次放 1、5、2 的整十倍，和已有的刻度太近就跳过
const ticks = computed(() => {
  if (!isLog.value) {
    return linearTicks()
  }
  const result: number[] = []
  const candidates = [0, ...[1, 5, 2].flatMap(digit => Array.from({ length: 9 }, (_, power) => digit * 10 ** (8 - power)).flatMap(value => [value, -value]))]
  for (const value of candidates) {
    const position = y(value)
    if (position >= PADDING_TOP && position <= plotBottom.value && result.every(tick => Math.abs(y(tick) - position) >= TICK_SPACE)) {
      result.push(value)
    }
  }
  return result
})

const bars = computed(() => candles.value.map((item) => {
  const top = y(Math.max(item.open, item.close))
  return {
    key: item.period,
    x: centerX(item),
    top,
    // 开收相同也留一条线
    height: Math.max(y(Math.min(item.open, item.close)) - top, 1),
    high: y(item.high),
    low: y(item.low),
    isUp: item.close >= item.open,
  }
}))
const barWidth = computed(() => Math.min(Math.max(slot.value * 0.68, 2), MAX_BAR))

// 横轴只在换月处标，太密就跳过
const labels = computed(() => {
  const result: { x: number, text: string }[] = []
  let month = ''
  for (const item of candles.value) {
    const text = item.from.slice(0, 7)
    const x = centerX(item)
    const isFar = x - (result.at(-1)?.x ?? -Infinity) >= LABEL_SPACE
    if (text !== month && isFar && x >= LABEL_SPACE / 3 && x <= plotWidth.value - LABEL_SPACE / 3) {
      result.push({ x, text })
    }
    month = text
  }
  return result
})

const hoverPeriod = ref<number | null>(null)
const hover = computed(() => {
  const item = candles.value.find(candle => candle.period === hoverPeriod.value)
  if (!item) {
    return null
  }
  const x = centerX(item)
  return { item, x, left: Math.min(Math.max(x, 84), width.value - 84) }
})

function onPointer(event: PointerEvent): void {
  const x = event.clientX - container.value!.getBoundingClientRect().left
  hoverPeriod.value = range.value.first + Math.floor(x / slot.value)
}
</script>

<template>
  <div>
    <div ref="container" class="candle-chart" :style="{ height: `${height}px` }" @pointermove="onPointer" @pointerdown="onPointer" @pointerleave="hoverPeriod = null">
      <svg v-if="plotWidth > 0 && candles.length > 0" :width="width" :height="height" role="img" aria-label="每日涨粉的 K 线图，数值见下方明细表">
        <g v-for="tick in ticks" :key="tick">
          <line :x1="0" :x2="plotWidth" :y1="y(tick)" :y2="y(tick)" class="candle-chart__grid" :class="{ 'candle-chart__grid--zero': tick === 0 }" />
          <text :x="width" :y="y(tick)" dy="0.32em" text-anchor="end" class="candle-chart__label num">{{ formatCompact(tick) }}</text>
        </g>
        <text v-for="label in labels" :key="label.text" :x="label.x" :y="height - 8" text-anchor="middle" class="candle-chart__label num">{{ label.text }}</text>
        <line v-if="hover" :x1="hover.x" :x2="hover.x" :y1="PADDING_TOP" :y2="plotBottom" class="candle-chart__cursor" />
        <g v-for="bar in bars" :key="bar.key" :class="bar.isUp ? 'candle-chart__up' : 'candle-chart__down'">
          <line :x1="bar.x" :x2="bar.x" :y1="bar.high" :y2="bar.low" stroke="currentColor" />
          <rect :x="bar.x - barWidth / 2" :y="bar.top" :width="barWidth" :height="bar.height" fill="currentColor" />
        </g>
      </svg>
      <dl v-if="hover" class="chart-tip candle-chart__tip num" :style="{ left: `${hover.left}px` }" aria-hidden="true">
        <dt class="candle-chart__date">
          {{ hover.item.from }} 至 {{ hover.item.to }}
        </dt>
        <dt>开</dt><dd>{{ formatDelta(Math.round(hover.item.open)) }}</dd>
        <dt>收</dt><dd>{{ formatDelta(Math.round(hover.item.close)) }}</dd>
        <dt>高</dt><dd>{{ formatDelta(Math.round(hover.item.high)) }}</dd>
        <dt>低</dt><dd>{{ formatDelta(Math.round(hover.item.low)) }}</dd>
        <dt class="candle-chart__gain">
          净增
        </dt><dd class="candle-chart__gain" :class="trendClass(hover.item.gain)">
          {{ formatDelta(hover.item.gain) }}
        </dd>
      </dl>
    </div>
    <div class="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-text-3">
      <p class="m-0">
        纵轴为每日涨粉。采样不足的时段留空。
        <span class="whitespace-nowrap"><span class="candle-chart__swatch candle-chart__up" aria-hidden="true" />增速上升</span>
        <span class="ml-2 whitespace-nowrap"><span class="candle-chart__swatch candle-chart__down" aria-hidden="true" />增速下降</span>
      </p>
      <label class="flex items-center gap-2">
        对数刻度
        <RSwitch v-model="isLog" label="对数刻度" />
      </label>
    </div>
  </div>
</template>

<style>
/* 横向滑动查看数值，纵向仍然滚页面 */
.candle-chart { position: relative; width: 100%; touch-action: pan-y; }
.candle-chart svg { display: block; }
.candle-chart__up { color: var(--trend-up); }
.candle-chart__down { color: var(--trend-down); }
.candle-chart__swatch { display: inline-block; width: 0.5rem; height: 0.5rem; margin-right: 0.25rem; background: currentColor; }
.candle-chart__grid { stroke: var(--chart-grid); }
.candle-chart__grid--zero { stroke: var(--text-3); }
.candle-chart__cursor { stroke: var(--line-2); }
.candle-chart__label { fill: var(--text-3); font-size: 0.6875rem; }
.candle-chart__tip { display: grid; grid-template-columns: auto 1fr auto 1fr; gap: 0.125rem 0.5rem; margin: 0; padding: 0.375rem 0.625rem; }
.candle-chart__tip dt { color: var(--text-3); }
.candle-chart__tip dd { margin: 0; text-align: right; }
.candle-chart__tip .candle-chart__date { grid-column: 1 / -1; text-align: center; }
.candle-chart__tip dd.candle-chart__gain { grid-column: 2 / -1; }
</style>
