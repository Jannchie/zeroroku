<script setup lang="ts">
import type { Layout, Mounted } from '@jannchie/kasane'
import { RButton } from '@roku-ui/vue'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { formatDateTime } from '~~/lib/formatDateTime'

const containerRef = ref<HTMLDivElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
const canvasVisible = ref(false)
const logEnabled = ref(false)
const logLines = shallowRef<{ id: number, text: string }[]>([])
const modelPath = '/kasane/zeroroku-06'
const logToggleLabel = computed(() => (logEnabled.value ? '关闭日志' : '开启日志'))

useSeoMeta({
  title: '首页',
})

// 看板娘和页面自己的脚本同时下载，不等水合完再开始；优先级压低，不和它们抢
const kasane = import.meta.client ? import('@jannchie/kasane') : null
kasane?.catch(() => {}) // 失败在 onMounted 里处理
useHead({
  link: ['model.json', 'keyforms.json'].map(file => ({
    rel: 'preload', as: 'fetch', href: `${modelPath}/${file}`, crossorigin: 'anonymous', fetchpriority: 'low',
  })),
})

let mounted: Mounted | null = null
let fadeTimer: ReturnType<typeof setTimeout> | null = null
let logSource: EventSource | null = null
let logFlushTimer: ReturnType<typeof setTimeout> | null = null
const disposal = new AbortController()

const canvasFadeDelay = 500
const maxLogLines = 32
const logFlushInterval = 60
const logStreamUrl = '/api/logs/stream'
let logBuffer: string[] = []
let logLineId = 0
const eyeTransitionSeconds = 0.26

function resetLogState() {
  if (logFlushTimer) {
    globalThis.clearTimeout(logFlushTimer)
    logFlushTimer = null
  }
  logBuffer = []
  logLines.value = []
}

// 看日志时她闭上眼睛，不再跟着指针
function applyLogState(enabled: boolean) {
  if (!mounted) {
    return
  }
  const { model } = mounted
  model.drives.pointer = !enabled
  model.drives.blink = !enabled
  const eyeOpen = enabled ? 0 : 1
  model.animate({ eyeOpenL: eyeOpen, eyeOpenR: eyeOpen }, eyeTransitionSeconds)
}

function formatTimestamp(value: string) {
  return formatDateTime(value, { fallback: value })
}

function formatLogPayload(raw: string, eventType?: string) {
  let payload: unknown = raw
  try {
    payload = JSON.parse(raw)
  }
  catch {
    // Ignore malformed payloads.
  }

  if (typeof payload === 'string') {
    return payload
  }

  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>
    const message = record.message ?? record.data ?? record.log ?? record.text
    if (typeof message === 'string' && message.length > 0) {
      return message
    }

    const parts: string[] = []
    if (eventType) {
      parts.push(`[${eventType}]`)
    }
    if (typeof record.timestamp === 'string' && record.timestamp.length > 0) {
      parts.push(formatTimestamp(record.timestamp))
    }
    if (typeof record.task_type === 'string' && record.task_type.length > 0) {
      parts.push(record.task_type)
    }
    const mid = record.mid
    if (typeof mid === 'number' || typeof mid === 'string') {
      parts.push(`mid=${mid}`)
    }
    if (typeof record.name === 'string' && record.name.length > 0) {
      parts.push(`name=${record.name}`)
    }
    if (parts.length > 0) {
      return parts.join(' ')
    }

    return JSON.stringify(record)
  }

  if (eventType) {
    return `[${eventType}] ${String(payload)}`
  }

  return String(payload)
}

function queueLogLines(lines: string[]) {
  if (lines.length === 0) {
    return
  }
  logBuffer.push(...lines)
  // 一次 flush 最多显示 maxLogLines 行，更早的直接丢掉
  if (logBuffer.length > maxLogLines) {
    logBuffer = logBuffer.slice(-maxLogLines)
  }
  if (!logFlushTimer) {
    logFlushTimer = globalThis.setTimeout(flushLogBuffer, logFlushInterval)
  }
}

function flushLogBuffer() {
  logFlushTimer = null
  if (logBuffer.length === 0) {
    return
  }

  // 每行带自增 id 做 key，窗口滑动时 Vue 只增删首尾，不逐行重写
  const incoming = logBuffer.map(text => ({ id: logLineId++, text }))
  logBuffer = []
  logLines.value = [...logLines.value, ...incoming].slice(-maxLogLines)
}

function appendLogLines(raw: string, eventType?: string) {
  const payload = formatLogPayload(raw, eventType)
  const lines = payload.split('\n').filter(line => line.trim().length > 0)
  queueLogLines(lines)
}

function connectLogStream() {
  if (logSource || globalThis.EventSource === undefined) {
    return
  }

  logSource = new EventSource(logStreamUrl)
  logSource.addEventListener('message', (event) => {
    appendLogLines((event as MessageEvent<string>).data)
  })
  logSource.addEventListener('crawl', (event) => {
    appendLogLines((event as MessageEvent<string>).data, 'crawl')
  })
}

function disconnectLogStream() {
  logSource?.close()
  logSource = null
}

function toggleLogStream() {
  logEnabled.value = !logEnabled.value
}

watch(logEnabled, (enabled) => {
  if (enabled) {
    connectLogStream()
  }
  else {
    disconnectLogStream()
    resetLogState()
  }
  applyLogState(enabled)
})

// 矮而宽的舞台（窄屏的页眉）只露上半身，高的舞台放下整个立绘
const bustAspect = 1.2
const figureHeadroom = 0.04
// 底边溶解带备好的几档长度（px），和 scripts/gen-dither-patterns.ts 的 fadeLengths 是同一份。
// 图案按整像素画、不能随意拉伸，所以按立绘大小挑最接近的一档
const fadeLengths = [32, 48, 64, 80, 96, 128, 160, 192] as const

const fitModel: Layout = (model, { width, height }) => {
  const container = containerRef.value
  if (!container) {
    return
  }

  const { x, y, width: figureWidth, height: figureHeight } = model.figure
  const centerX = x + figureWidth / 2
  const isBust = height < width * bustAspect

  let fadeTarget: number
  if (isBust) {
    // 撑满宽度、头顶贴上沿，下半身被舞台底边裁掉
    const scale = width / figureWidth
    model.pivot.set(centerX, y)
    model.scale.set(scale)
    model.position.set(width / 2, height * figureHeadroom)
    fadeTarget = height * 0.22
  }
  else {
    // 脚下贴住舞台底边，尽量放大但不超出舞台
    const scale = Math.min(width / figureWidth, height * (1 - figureHeadroom) / figureHeight)
    model.pivot.set(centerX, y + figureHeight)
    model.scale.set(scale)
    model.position.set(width / 2, height)
    fadeTarget = figureHeight * scale * 0.2
  }
  // 底部溶解带多长交给 CSS（日志流跟着用同一条），把模型的切边化进页面
  const stage = container.parentElement ?? container
  // --dz-u：图案一格折合多少 CSS 像素（非整数缩放的屏上不是 1），实际长度 = 档位 × 它
  const unit = Number.parseFloat(getComputedStyle(stage).getPropertyValue('--dz-u')) || 1
  let fade: number = fadeLengths[0]
  for (const length of fadeLengths) {
    if (Math.abs(length * unit - fadeTarget) < Math.abs(fade * unit - fadeTarget)) {
      fade = length
    }
  }
  stage.style.setProperty('--zr-home-fade-img', `var(--dz-fade-${fade})`)
  stage.style.setProperty('--zr-home-fade-len', `${fade}px`)
}

onMounted(async () => {
  if (!containerRef.value || !canvasRef.value) {
    return
  }

  try {
    const { mount } = await kasane!
    if (disposal.signal.aborted) {
      return
    }
    mounted = await mount(containerRef.value, modelPath, {
      canvas: canvasRef.value,
      frame: fitModel,
      signal: disposal.signal,
    })
  }
  catch (error) {
    if (!disposal.signal.aborted) {
      console.error('Failed to load the kasane model.', error)
    }
    return
  }

  // 加载完的同时离开了页面
  if (disposal.signal.aborted) {
    mounted.destroy()
    mounted = null
    return
  }

  applyLogState(logEnabled.value)

  fadeTimer = globalThis.setTimeout(() => {
    canvasVisible.value = true
  }, canvasFadeDelay)
})

onBeforeUnmount(() => {
  disposal.abort()

  disconnectLogStream()
  resetLogState()

  if (fadeTimer) {
    globalThis.clearTimeout(fadeTimer)
    fadeTimer = null
  }

  mounted?.destroy()
  mounted = null
})
</script>

<template>
  <AppPage title="ZeroRoku" meta="06 数据观测站">
    <template #actions>
      <RButton icon="i-jannchie-terminal" :label="logToggleLabel" :pressed="logEnabled" @click="toggleLogStream" />
    </template>
    <!--
      看板娘直接站在页面右缘（内容滚动时留在视口里），日志流铺在她身后；
      大家都在看、榜单预览顺着左边排下来。内容区窄时她退到右上角，只露上半身
    -->
    <div class="home">
      <div class="home-stage" role="img" aria-label="看板娘">
        <div class="home-stage__pin">
          <div v-if="logEnabled" class="home-stage__log" aria-hidden="true">
            <div v-for="line in logLines" :key="line.id" class="whitespace-pre-wrap break-all">
              {{ line.text }}
            </div>
          </div>
          <div ref="containerRef" class="home-stage__figure">
            <canvas
              ref="canvasRef"
              class="block h-full w-full transition-opacity duration-500 ease-out"
              :class="canvasVisible ? 'opacity-100' : 'opacity-0'"
            />
          </div>
        </div>
      </div>
      <div class="home-main">
        <BilibiliVisitTop :limit="12" />
        <div class="home-previews section">
          <BilibiliRankPreview title="7 日涨粉" to="/bilibili/rank/rate7/desc" api-url="/api/bilibili/fans-trend?period=7&direction=up" value-key="delta" />
          <BilibiliRankPreview title="7 日掉粉" to="/bilibili/rank/rate7/asc" api-url="/api/bilibili/fans-trend?period=7&direction=down" value-key="delta" />
          <BilibiliRankPreview title="1 日涨粉" to="/bilibili/rank/rate1/desc" api-url="/api/bilibili/fans-trend?period=1&direction=up" value-key="delta" />
          <BilibiliRankPreview title="粉丝总榜" to="/bilibili/rank" api-url="/api/bilibili/fans-ranking" value-key="fans" />
        </div>
      </div>
    </div>
  </AppPage>
</template>

<style>
/* 两种形态按内容区宽度切换（容器是 app.css 的 .app-content）：侧栏、评论栏的开合都会改变它，所以不看视口 */
.home {
  position: relative; min-height: calc(100svh - 12rem);
  --stage-w: min(52cqw, 15rem);
  /* 舞台底边溶解带：窄屏舞台矮，留给它的只有 30 来 px */
  --zr-home-fade-img: var(--dz-fade-48); --zr-home-fade-len: 48px;
}
.home-stage { position: absolute; top: -0.25rem; right: 0; z-index: 0; width: var(--stage-w); height: 10.5rem; pointer-events: none; }
.home-stage__pin { position: relative; height: 100%; overflow: hidden; }
/*
 * 渐隐用有序抖动（Bayer）溶解，不用渐变：遮罩 = 上面一块实心 + 贴底一条「上密下疏」的图案横向平铺。
 * 图案是 dither-patterns.css 里的 --dz-*（1px 一格的位图），尺寸乘 --dz-u、再加 pixelated，让每格对齐设备像素
 */
.home-stage__log, .home-stage__figure {
  image-rendering: pixelated;
  --fade-h: calc(var(--zr-home-fade-len) * var(--dz-u));
  --stage-mask:
    var(--zr-home-fade-img) 0 100% / calc(16px * var(--dz-u)) var(--fade-h) repeat-x,
    var(--dz-solid) 0 0 / 100% calc(100% - var(--fade-h)) no-repeat;
  -webkit-mask: var(--stage-mask); mask: var(--stage-mask);
}
.home-stage__log { position: absolute; inset: 0; overflow: hidden; padding: 0.75rem 0 0 0.75rem; font-family: var(--font-mono); font-size: 0.75rem; line-height: 1.25rem; color: var(--text-3); }
.home-stage__figure { position: absolute; inset: 0; }
.home-stage__figure > canvas { image-rendering: auto; }

.home-main { position: relative; z-index: 1; padding-top: 10rem; container: homemain / inline-size; }
.home-previews { display: grid; grid-template-columns: minmax(0, 1fr); gap: 2rem; }
@container homemain (min-width: 34rem) {
  .home-previews { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@container content (min-width: 44rem) {
  .home { --stage-w: clamp(17rem, 36cqw, 30rem); --zr-home-fade-img: var(--dz-fade-128); --zr-home-fade-len: 128px; }
  .home-stage { bottom: 0; height: auto; }
  .home-stage__pin { position: sticky; top: 3.5rem; height: min(100%, calc(100svh - 5rem)); }
  /* 朝内容一侧再加一层「左疏右密」的图案，和底边那两层求交 */
  .home-stage__log {
    --stage-mask:
      var(--dz-side) 0 0 / calc(768px * var(--dz-u)) calc(16px * var(--dz-u)) repeat-y,
      var(--zr-home-fade-img) 0 100% / calc(16px * var(--dz-u)) var(--fade-h) repeat-x,
      var(--dz-solid) 0 0 / 100% calc(100% - var(--fade-h)) no-repeat;
    -webkit-mask-composite: source-in, source-over, source-over;
    mask-composite: intersect, add, add;
  }
  .home-main { padding-top: 0.25rem; padding-right: calc(var(--stage-w) + 1rem); }
}
</style>
