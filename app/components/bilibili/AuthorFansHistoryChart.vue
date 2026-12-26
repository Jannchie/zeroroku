<script setup lang="ts">
import type uPlot from 'uplot'
import { useScheme } from '@roku-ui/vue'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { formatDateTimeFromUnixSeconds } from '~~/lib/formatDateTime'
import 'uplot/dist/uPlot.min.css'

interface FansHistoryItem {
  createdAt: string | null
  fans: number | null
}

const props = withDefaults(defineProps<{
  items: FansHistoryItem[]
  height?: number
  loading?: boolean
}>(), {
  height: 220,
  loading: false,
})

type SeriesData = [number[], (number | null)[]]

const container = ref<HTMLDivElement | null>(null)
// canvas 里的刻度数字用等宽（canvas 不支持 tabular-nums）
const axisFont = '11px "Berkeley Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
const compactFormatter = new Intl.NumberFormat('zh-CN', { notation: 'compact', maximumFractionDigits: 2 })
const countFormatter = new Intl.NumberFormat('zh-CN')

// 鼠标 / 手指所在的那个数据点：浮在图上方显示时间与粉丝数
interface HoverPoint {
  left: number
  time: string
  fans: string
}
const hover = ref<HoverPoint | null>(null)

let chart: uPlot | null = null
let plotConstructor: typeof import('uplot') | null = null
let resizeObserver: ResizeObserver | null = null

function readPalette(target: HTMLElement) {
  const styles = getComputedStyle(target)
  const token = (name: string) => styles.getPropertyValue(name).trim()
  return {
    grid: token('--chart-grid'),
    axis: token('--text-3'),
    line: token('--chart-1'),
    surface: token('--surface'),
  }
}

const seriesData = computed<SeriesData | null>(() => {
  const points = props.items
    .map((item) => {
      if (!item.createdAt) {
        return null
      }
      const parsed = Date.parse(item.createdAt)
      if (Number.isNaN(parsed)) {
        return null
      }
      const fansValue = item.fans
      const fans = Number.isFinite(fansValue ?? Number.NaN) ? Number(fansValue) : null
      return {
        x: Math.floor(parsed / 1000),
        y: fans,
      }
    })
    .filter((point): point is { x: number, y: number | null } => point !== null)
    .toSorted((a, b) => a.x - b.x)

  if (points.length === 0) {
    return null
  }

  return [points.map(point => point.x), points.map(point => point.y)]
})

const hasData = computed(() => (seriesData.value?.[0].length ?? 0) > 0)
const { scheme } = useScheme()

function pad2(value: number): string {
  return value.toString().padStart(2, '0')
}

// 横轴刻度：跨度超过一年显示「年-月」，否则「月-日」
function formatAxisDates(splits: number[]): string[] {
  const times = seriesData.value?.[0] ?? []
  const longRange = (times.at(-1) ?? 0) - (times[0] ?? 0) > 366 * 86_400
  return splits.map((value) => {
    const date = new Date(value * 1000)
    return longRange
      ? `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`
      : `${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
  })
}

function updateHover(plot: uPlot): void {
  const index = plot.cursor.idx
  const left = plot.cursor.left ?? -1
  if (index === null || index === undefined || left < 0) {
    hover.value = null
    return
  }
  const timestamp = plot.data[0]?.[index]
  const fans = plot.data[1]?.[index]
  if (typeof timestamp !== 'number' || typeof fans !== 'number') {
    hover.value = null
    return
  }
  hover.value = {
    // 提示框跟着光标走，但不超出图表左右边缘
    left: Math.min(Math.max(plot.bbox.left / devicePixelRatio + left, 72), plot.width - 72),
    time: formatDateTimeFromUnixSeconds(timestamp),
    fans: countFormatter.format(fans),
  }
}

function buildOptions(
  width: number,
  height: number,
  palette: ReturnType<typeof readPalette>,
  pathBuilder?: uPlot.Series.PathBuilder,
): uPlot.Options {
  const axisBase = {
    stroke: palette.axis,
    font: axisFont,
    ticks: { show: false },
    border: { show: false },
  }

  return {
    width,
    height,
    class: 'fans-chart',
    pxAlign: false,
    padding: [12, 0, 0, 0] as [number, number, number, number],
    scales: {
      x: { time: true },
      y: { auto: true },
    },
    axes: [
      {
        ...axisBase,
        grid: { show: false },
        size: 28,
        gap: 6,
        space: 72,
        values: (_: uPlot, splits: number[]) => formatAxisDates(splits),
      },
      {
        ...axisBase,
        // 纵轴放右边，数字用「万 / 亿」缩写
        side: 1,
        size: 56,
        gap: 8,
        space: 44,
        grid: { show: true, stroke: palette.grid, width: 1 },
        values: (_: uPlot, splits: number[]) => splits.map(value => compactFormatter.format(value)),
      },
    ],
    series: [
      {},
      {
        label: '粉丝总数',
        stroke: palette.line,
        fill: `color-mix(in srgb, ${palette.line} 10%, transparent)`,
        width: 2,
        cap: 'round' as CanvasLineCap,
        pxAlign: false,
        paths: pathBuilder,
        points: { show: false },
      },
    ],
    legend: { show: false },
    // 光标：一条竖线 + 一个圆点，不支持拖拽缩放
    cursor: {
      show: true,
      x: true,
      y: false,
      drag: { x: false, y: false, setScale: false },
      points: {
        size: 9,
        width: 2,
        stroke: palette.line,
        fill: palette.surface,
      },
    },
    hooks: {
      setCursor: [updateHover],
    },
    select: {
      show: false,
      left: 0,
      top: 0,
      width: 0,
      height: 0,
    },
  }
}

async function loadPlot(): Promise<typeof import('uplot') | null> {
  if (!import.meta.client) {
    return null
  }
  if (plotConstructor) {
    return plotConstructor
  }
  const module = await import('uplot')
  plotConstructor = (module as { default: typeof import('uplot') }).default
  return plotConstructor
}

function destroyPlot() {
  hover.value = null
  if (chart) {
    chart.destroy()
    chart = null
  }
}

async function renderPlot() {
  const target = container.value
  if (!target) {
    return
  }
  if (props.loading || !hasData.value || !seriesData.value) {
    destroyPlot()
    return
  }
  const UPlotCtor = await loadPlot()
  if (!UPlotCtor) {
    return
  }
  await nextTick()
  const width = target.clientWidth
  if (!width) {
    return
  }
  const palette = readPalette(target)
  const pathBuilder = UPlotCtor.paths.spline ? UPlotCtor.paths.spline() : undefined
  if (chart) {
    chart.setData(seriesData.value)
    chart.setSize({ width, height: props.height })
    return
  }
  chart = new UPlotCtor(buildOptions(width, props.height, palette, pathBuilder), seriesData.value, target)
}

function updateSize() {
  const target = container.value
  if (!chart || !target) {
    return
  }
  const width = target.clientWidth
  if (!width) {
    return
  }
  chart.setSize({ width, height: props.height })
}

onMounted(() => {
  if (container.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      updateSize()
    })
    resizeObserver.observe(container.value)
  }
  void renderPlot()
})

watch([seriesData, () => props.height, () => props.loading], () => {
  void renderPlot()
})

watch(scheme, () => {
  if (!import.meta.client) {
    return
  }
  destroyPlot()
  void renderPlot()
})

onBeforeUnmount(() => {
  if (resizeObserver) {
    resizeObserver.disconnect()
    resizeObserver = null
  }
  destroyPlot()
})
</script>

<template>
  <div class="relative w-full" :style="{ height: `${props.height}px` }">
    <div ref="container" class="h-full w-full" role="img" aria-label="粉丝数折线图，数值见下方明细表" />
    <div v-if="hover" class="fans-chart__tip num" :style="{ left: `${hover.left}px` }" aria-hidden="true">
      <span class="text-text-3">{{ hover.time }}</span>
      <span class="font-medium">{{ hover.fans }}</span>
    </div>
    <div v-if="props.loading" class="skeleton absolute inset-0 h-full" aria-hidden="true" />
  </div>
</template>

<style>
.fans-chart { width: 100%; max-width: 100%; font-family: inherit; line-height: 1.2; }
.fans-chart .u-wrap { width: 100%; }
.fans-chart .u-cursor-x { border-right: 1px solid var(--line-2); }

/* 光标处的数值提示：贴在图表顶部，水平位置跟着光标 */
.fans-chart__tip {
  position: absolute; top: 0; z-index: 3; display: flex; flex-direction: column; align-items: center;
  padding: 0.25rem 0.625rem; border-radius: var(--radius-md); background: var(--surface-3, var(--surface)); box-shadow: var(--shadow-pop);
  font-size: 0.75rem; white-space: nowrap; transform: translateX(-50%); pointer-events: none;
}
</style>
