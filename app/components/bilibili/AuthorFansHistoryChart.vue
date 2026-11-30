<script setup lang="ts">
import type uPlot from 'uplot'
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
  const line = styles.getPropertyValue('--auxline-line').trim() || '#e6e6e6'
  const fg = styles.getPropertyValue('--auxline-fg').trim() || '#111111'
  const fgMuted = styles.getPropertyValue('--auxline-fg-muted').trim() || '#666666'
  const bg = styles.getPropertyValue('--auxline-bg').trim() || '#ffffff'
  const accent = styles.getPropertyValue('--zr-accent').trim() || fg
  const accentSoft = styles.getPropertyValue('--zr-accent-soft').trim() || 'transparent'
  return {
    line,
    fg,
    fgMuted,
    bg,
    accent,
    accentSoft,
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
const { activeScheme } = useColorScheme()

function pad2(value: number): string {
  return value.toString().padStart(2, '0')
}

// 横轴刻度：跨度超过一年显示「年-月」，否则「月-日」
function formatAxisDates(splits: number[]): string[] {
  const first = splits[0] ?? 0
  const last = splits.at(-1) ?? first
  const longRange = last - first > 366 * 86_400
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
    stroke: palette.fgMuted,
    font: axisFont,
    ticks: { show: false },
    border: { show: false },
  }

  return {
    width,
    height,
    class: 'auxline-uplot',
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
        grid: { show: true, stroke: palette.line, width: 1 },
        values: (_: uPlot, splits: number[]) => splits.map(value => compactFormatter.format(value)),
      },
    ],
    series: [
      {},
      {
        label: '粉丝总数',
        stroke: palette.accent,
        fill: palette.accentSoft,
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
        stroke: palette.accent,
        fill: palette.bg,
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

watch(activeScheme, () => {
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
    <div ref="container" class="h-full w-full" />
    <div
      v-if="hover"
      class="zr-chart-tip"
      :style="{ left: `${hover.left}px` }"
      aria-hidden="true"
    >
      <span class="text-[var(--auxline-fg-muted)]">{{ hover.time }}</span>
      <span class="font-semibold">{{ hover.fans }}</span>
    </div>
    <div v-if="props.loading" class="zr-skel absolute inset-0 rounded-lg" aria-hidden="true" />
    <div
      v-else-if="!hasData"
      class="absolute inset-0 flex items-center justify-center rounded-lg bg-[var(--auxline-bg-emphasis)]"
    >
      <AuxlineEmpty compact icon="i-heroicons-chart-bar" title="暂无数据" />
    </div>
  </div>
</template>

<style>
.auxline-uplot {
  font-family: var(--zr-font-sans);
  line-height: 1.2;
  width: 100%;
  max-width: 100%;
  color: var(--auxline-fg);
  background: transparent;
}
.auxline-uplot .u-wrap { width: 100%; }
.auxline-uplot .u-cursor-x { border-right: 1px solid var(--auxline-line-strong); }
.auxline-uplot .u-cursor-pt { box-shadow: var(--zr-shadow-xs); }

/* 光标处的数值提示：贴在图表顶部，水平位置跟着光标 */
.zr-chart-tip {
  position: absolute; top: 0; z-index: 3; display: flex; flex-direction: column; align-items: center; gap: 1px;
  padding: 4px 10px; border: 1px solid var(--auxline-line-strong); border-radius: var(--zr-radius);
  background: var(--auxline-bg); box-shadow: var(--zr-shadow-pop); font-size: 12px; line-height: 1.35; white-space: nowrap;
  transform: translateX(-50%); pointer-events: none;
}
</style>
