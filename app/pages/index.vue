<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { formatDateTime } from '~~/lib/formatDateTime'

type PixiModule = typeof import('pixi.js')
interface PixiAppInit {
  init: (options: Record<string, unknown>) => Promise<void>
}
type PixiRenderer = import('pixi.js').Renderer

type GlobalWindow = Window & {
  PIXI?: PixiModule
  Live2DCubismCore?: unknown
}

interface CoreModel {
  setParameterValueById: (parameterId: string, value: number) => void
  getParameterValueById?: (parameterId: string) => number
}

const containerRef = ref<HTMLDivElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
const canvasVisible = ref(false)
const logEnabled = ref(false)
const logLines = shallowRef<{ id: number, text: string }[]>([])
const modelPath = '/l2d/06-v2.1024/06-v2.model3.json'
const logToggleLabel = computed(() => (logEnabled.value ? '关闭日志' : '开启日志'))

useSeoMeta({
  title: '首页',
})

const searchQuery = ref('')
const quickLinks = [
  { label: '粉丝总榜', to: '/bilibili/rank', icon: 'i-heroicons-trophy' },
  { label: '7 日涨粉榜', to: '/bilibili/rank/rate7/desc', icon: 'i-heroicons-arrow-trending-up' },
  { label: '7 日掉粉榜', to: '/bilibili/rank/rate7/asc', icon: 'i-heroicons-arrow-trending-down' },
  { label: '直播收入榜', to: '/bilibili/live/rank', icon: 'i-heroicons-gift' },
  { label: '观测者榜', to: '/rank', icon: 'i-heroicons-users' },
  { label: '关于本站', to: '/open-letter', icon: 'i-heroicons-information-circle' },
]

// 首页只负责把关键词带到搜索页，结果在 /bilibili 展示
function submitSearch() {
  const q = searchQuery.value.trim()
  if (!q) {
    return
  }
  navigateTo({ path: '/bilibili', query: { q } })
}

let app: import('pixi.js').Application | null = null
let live2dModel: import('@jannchie/pixi-live2d-display/cubism4').Live2DModel | null = null
let resizeObserver: ResizeObserver | null = null
let fadeTimer: ReturnType<typeof setTimeout> | null = null
let logSource: EventSource | null = null
let logFlushTimer: ReturnType<typeof setTimeout> | null = null
let disposed = false

const cubismCoreSrc = '/vendor/live2d/live2dcubismcore.min.js'
const canvasFadeDelay = 500
const maxLogLines = 32
const logFlushInterval = 60
const logStreamUrl = '/api/logs/stream'
let cubismCorePromise: Promise<void> | null = null
let logBuffer: string[] = []
let logLineId = 0
const eyeOpenParamIds = ['ParamEyeLOpen', 'ParamEyeROpen'] as const
const eyeClosedValue = 0
const eyeOpenValue = 1
const eyeTransitionDuration = 260
let eyeOpenCurrent = eyeOpenValue
let eyeOpenTarget = eyeOpenValue
let eyeTransitionStart: number | null = null
let eyeTransitionFrom = eyeOpenValue
let eyeTransitionTo = eyeOpenValue
let eyeHoldClosed = false
let pendingEyeBlinkRestore = false
let pendingEyeBlinkEnabled: boolean | null = null
let eyeClosureHandler: (() => void) | null = null
let eyeClosureAttached = false
let initialAutoFocus: boolean | null = null
let initialEyeBlinkEnabled: boolean | null = null

function resetLogState() {
  if (logFlushTimer) {
    globalThis.clearTimeout(logFlushTimer)
    logFlushTimer = null
  }
  logBuffer = []
  logLines.value = []
}

function getCoreModel(): CoreModel | null {
  const internalModel = live2dModel?.internalModel
  if (!internalModel) {
    return null
  }
  const coreModel = internalModel.coreModel as CoreModel
  if (typeof coreModel?.setParameterValueById !== 'function') {
    return null
  }
  return coreModel
}

function getNow() {
  return globalThis.performance?.now ? globalThis.performance.now() : Date.now()
}

function getEyeOpenValueFromModel() {
  const coreModel = getCoreModel()
  if (!coreModel || typeof coreModel.getParameterValueById !== 'function') {
    return eyeOpenCurrent
  }
  const value = coreModel.getParameterValueById(eyeOpenParamIds[0])
  if (!Number.isFinite(value)) {
    return eyeOpenCurrent
  }
  return value
}

function setParameterValues(paramIds: readonly string[], value: number) {
  const coreModel = getCoreModel()
  if (!coreModel) {
    return
  }
  for (const paramId of paramIds) {
    coreModel.setParameterValueById(paramId, value)
  }
}

function setEyeOpenValue(value: number) {
  setParameterValues(eyeOpenParamIds, value)
}

function startEyeTransition(target: number, fromValue?: number) {
  const current = fromValue ?? getEyeOpenValueFromModel()
  eyeOpenCurrent = current
  eyeOpenTarget = target
  eyeTransitionFrom = current
  eyeTransitionTo = target
  if (Math.abs(current - target) < 0.001) {
    eyeTransitionStart = null
    return false
  }
  eyeTransitionStart = getNow()
  return true
}

function restoreEyeBlinkIfPending() {
  if (!pendingEyeBlinkRestore || !live2dModel) {
    return
  }
  live2dModel.setEyeBlinkEnabled(pendingEyeBlinkEnabled ?? true)
  pendingEyeBlinkRestore = false
  pendingEyeBlinkEnabled = null
}

function updateEyeOpenValue() {
  if (eyeTransitionStart === null) {
    eyeOpenCurrent = eyeOpenTarget
  }
  else {
    const progress = Math.min(1, (getNow() - eyeTransitionStart) / eyeTransitionDuration)
    const eased = progress * (2 - progress)
    eyeOpenCurrent = eyeTransitionFrom + (eyeTransitionTo - eyeTransitionFrom) * eased
    if (progress >= 1) {
      eyeTransitionStart = null
      eyeOpenCurrent = eyeTransitionTo
      if (!eyeHoldClosed) {
        restoreEyeBlinkIfPending()
        if (!logEnabled.value) {
          detachEyeClosure()
        }
      }
    }
  }
  setEyeOpenValue(eyeOpenCurrent)
}

function attachEyeClosure() {
  const internalModel = live2dModel?.internalModel
  if (!internalModel) {
    return
  }
  if (!eyeClosureHandler) {
    eyeClosureHandler = () => {
      if (!eyeHoldClosed && eyeTransitionStart === null) {
        return
      }
      updateEyeOpenValue()
    }
  }
  if (!eyeClosureAttached) {
    internalModel.on('beforeModelUpdate', eyeClosureHandler)
    eyeClosureAttached = true
  }
}

function detachEyeClosure() {
  const internalModel = live2dModel?.internalModel
  if (!internalModel || !eyeClosureHandler || !eyeClosureAttached) {
    return
  }
  internalModel.off('beforeModelUpdate', eyeClosureHandler)
  eyeClosureAttached = false
}

function applyLogLive2DState(enabled: boolean) {
  if (!live2dModel) {
    return
  }
  if (initialAutoFocus === null) {
    initialAutoFocus = live2dModel.automator.autoFocus
  }
  if (initialEyeBlinkEnabled === null) {
    initialEyeBlinkEnabled = live2dModel.isEyeBlinkEnabled()
  }

  if (enabled) {
    live2dModel.automator.autoFocus = false
    live2dModel.setEyeBlinkEnabled(false)
    live2dModel.internalModel?.focusController.focus(0, 0, false)
    pendingEyeBlinkRestore = false
    pendingEyeBlinkEnabled = null
    eyeHoldClosed = true
    startEyeTransition(eyeClosedValue)
    attachEyeClosure()
    return
  }

  live2dModel.automator.autoFocus = initialAutoFocus ?? true
  const wasHoldingClosed = eyeHoldClosed
  eyeHoldClosed = false
  if (wasHoldingClosed) {
    pendingEyeBlinkRestore = true
    pendingEyeBlinkEnabled = initialEyeBlinkEnabled ?? true
    live2dModel.setEyeBlinkEnabled(false)
    const transitionStarted = startEyeTransition(eyeOpenValue, eyeOpenCurrent)
    if (transitionStarted) {
      attachEyeClosure()
      return
    }
    restoreEyeBlinkIfPending()
    detachEyeClosure()
    return
  }
  live2dModel.setEyeBlinkEnabled(initialEyeBlinkEnabled ?? true)
  detachEyeClosure()
}

async function loadCubismCore() {
  if (globalThis.window === undefined) {
    return
  }

  const globalWindow = globalThis as unknown as GlobalWindow
  if (globalWindow.Live2DCubismCore) {
    return
  }

  if (!cubismCorePromise) {
    cubismCorePromise = new Promise((resolve, reject) => {
      const existingScript = document.querySelector<HTMLScriptElement>(
        `script[src="${cubismCoreSrc}"]`,
      )

      if (existingScript) {
        if (existingScript.dataset.loaded === 'true') {
          resolve()
          return
        }

        existingScript.addEventListener('load', () => {
          existingScript.dataset.loaded = 'true'
          resolve()
        })
        existingScript.addEventListener('error', () => {
          reject(new Error(`Failed to load ${cubismCoreSrc}`))
        })
        return
      }

      const script = document.createElement('script')
      script.src = cubismCoreSrc
      script.async = true
      script.addEventListener('load', () => {
        script.dataset.loaded = 'true'
        resolve()
      })
      script.addEventListener('error', () => {
        reject(new Error(`Failed to load ${cubismCoreSrc}`))
      })
      document.head.append(script)
    })
  }

  await cubismCorePromise

  if (!globalWindow.Live2DCubismCore) {
    throw new Error('Live2DCubismCore is not available after loading the runtime.')
  }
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
  applyLogLive2DState(enabled)
})

// 立绘在模型画布（1200 × 2000）里实际占的范围，按比例记。模型只画到膝盖，底边是一刀切的
const figureBox = { left: 0.12, right: 0.88, top: 0.055, bottom: 0.875 } as const
// 矮而宽的舞台（窄屏的页眉）只露上半身，高的舞台放下整个立绘
const bustAspect = 1.2
const figureHeadroom = 0.04
// 底边溶解带备好的几档长度（px），和 scripts/gen-dither-patterns.ts 的 fadeLengths 是同一份。
// 图案按整像素画、不能随意拉伸，所以按立绘大小挑最接近的一档
const fadeLengths = [32, 48, 64, 80, 96, 128, 160, 192] as const

function fitModel() {
  const container = containerRef.value
  if (!app || !app.renderer || !live2dModel || !container) {
    return
  }

  const { width, height } = app.screen
  if (width === 0 || height === 0) {
    return
  }

  const bounds = live2dModel.getLocalBounds()
  if (bounds.width === 0 || bounds.height === 0) {
    return
  }

  const figureWidth = bounds.width * (figureBox.right - figureBox.left)
  const figureHeight = bounds.height * (figureBox.bottom - figureBox.top)
  const centerX = bounds.x + bounds.width * (figureBox.left + figureBox.right) / 2
  const isBust = height < width * bustAspect

  let fadeTarget: number
  if (isBust) {
    // 撑满宽度、头顶贴上沿，下半身被舞台底边裁掉
    const scale = width / figureWidth
    live2dModel.pivot.set(centerX, bounds.y + bounds.height * figureBox.top)
    live2dModel.scale.set(scale)
    live2dModel.position.set(width / 2, height * figureHeadroom)
    fadeTarget = height * 0.22
  }
  else {
    // 脚下贴住舞台底边，尽量放大但不超出舞台
    const scale = Math.min(width / figureWidth, height * (1 - figureHeadroom) / figureHeight)
    live2dModel.pivot.set(centerX, bounds.y + bounds.height * figureBox.bottom)
    live2dModel.scale.set(scale)
    live2dModel.position.set(width / 2, height)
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

// 侧栏、右侧面板开合只改变舞台宽度、不触发 window resize，所以盯着容器本身；
// 开合动画期间会连续触发，合并到每帧最多重算一次
let stageResizeFrame: number | null = null
function syncStageSize() {
  if (stageResizeFrame !== null) {
    return
  }
  stageResizeFrame = globalThis.requestAnimationFrame(() => {
    stageResizeFrame = null
    if (!app || !app.renderer) {
      return
    }
    app.resize()
    fitModel()
  })
}

onMounted(async () => {
  if (!containerRef.value || !canvasRef.value) {
    return
  }

  try {
    await loadCubismCore()
  }
  catch (error) {
    console.error('Failed to load Live2D Cubism Core.', error)
    return
  }

  const [pixiModule, live2dModule] = await Promise.all([
    import('pixi.js'),
    import('@jannchie/pixi-live2d-display/cubism4'),
  ])
  const { Application, Ticker } = pixiModule
  const { Live2DModel } = live2dModule

  const globalWindow = globalThis as unknown as GlobalWindow
  globalWindow.PIXI = pixiModule
  Live2DModel.registerTicker(Ticker)

  if (disposed || !containerRef.value) {
    return
  }

  app = new Application()
  await (app as PixiAppInit).init({
    resizeTo: containerRef.value,
    canvas: canvasRef.value,
    antialias: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
    autoDensity: true,
    backgroundAlpha: 0,
    powerPreference: 'high-performance',
    premultipliedAlpha: false,
  })

  if (disposed || !app.renderer) {
    app.destroy(true)
    app = null
    return
  }

  try {
    live2dModel = await Live2DModel.from(modelPath, {
      ticker: app.ticker,
    })
  }
  catch (error) {
    console.error('Failed to load Live2D model.', error)
    return
  }

  if (disposed || !app) {
    live2dModel.destroy({
      children: true,
      texture: true,
      baseTexture: true,
    })
    live2dModel = null
    return
  }

  applyLogLive2DState(logEnabled.value)

  // 看板娘多数时间只是待机动画，30 帧足够
  app.ticker.maxFPS = 30
  live2dModel.setRenderer(app.renderer as PixiRenderer)
  app.stage.addChild(live2dModel)

  fitModel()
  resizeObserver = new ResizeObserver(syncStageSize)
  resizeObserver.observe(containerRef.value)

  fadeTimer = globalThis.setTimeout(() => {
    if (!disposed) {
      canvasVisible.value = true
    }
  }, canvasFadeDelay)
})

onBeforeUnmount(() => {
  disposed = true

  disconnectLogStream()
  resetLogState()
  detachEyeClosure()

  if (fadeTimer) {
    globalThis.clearTimeout(fadeTimer)
    fadeTimer = null
  }

  resizeObserver?.disconnect()
  resizeObserver = null
  if (stageResizeFrame !== null) {
    globalThis.cancelAnimationFrame(stageResizeFrame)
    stageResizeFrame = null
  }

  if (live2dModel) {
    live2dModel.destroy({
      children: true,
      texture: true,
      baseTexture: true,
    })
    live2dModel = null
  }

  if (app) {
    app.destroy(true, {
      children: true,
      texture: true,
    })
    app = null
  }
})
</script>

<template>
  <div class="zr-page zr-page--wide zr-home">
    <!--
      首页是一整块舞台：看板娘直接站在页面右缘（宽屏随滚动留在视口里），日志流铺在她身后；
      搜索、入口、榜单预览顺着左边排下来，不再各自装进卡片。窄屏时她退到页眉右上角，只露上半身
    -->
    <div class="zr-home-stage" role="img" aria-label="看板娘">
      <div class="zr-home-stage-pin">
        <div v-if="logEnabled" class="zr-home-log" aria-hidden="true">
          <div
            v-for="line in logLines"
            :key="line.id"
            class="whitespace-pre-wrap break-all"
          >
            {{ line.text }}
          </div>
        </div>
        <div ref="containerRef" class="zr-home-figure">
          <canvas
            ref="canvasRef"
            class="block h-full w-full transition-opacity duration-500 ease-out"
            :class="canvasVisible ? 'opacity-100' : 'opacity-0'"
          />
        </div>
      </div>
    </div>
    <header class="zr-home-head">
      <div class="min-w-0">
        <h1 class="zr-home-title">
          ZeroRoku
        </h1>
        <p class="zr-home-sub">
          06 数据观测站
        </p>
      </div>
      <AuxlineBtn
        size="sm"
        variant="outline"
        :aria-pressed="logEnabled"
        @click="toggleLogStream"
      >
        <span class="zr-dot" :class="logEnabled ? 'text-[var(--zr-success)]' : 'text-[var(--auxline-line-strong)]'" aria-hidden="true" />
        {{ logToggleLabel }}
      </AuxlineBtn>
    </header>
    <div class="zr-home-main">
      <form class="zr-home-search" role="search" @submit.prevent="submitSearch">
        <BilibiliAuthorSearchBox v-model="searchQuery" />
      </form>
      <nav class="zr-home-links" aria-label="常用入口">
        <NuxtLink
          v-for="item in quickLinks"
          :key="item.to"
          :to="item.to"
          class="zr-home-link"
        >
          <span class="zr-home-link-icon" aria-hidden="true">
            <span class="zr-icon" :class="item.icon" />
          </span>
          <span class="zr-home-link-label">{{ item.label }}</span>
        </NuxtLink>
      </nav>
      <div class="zr-home-previews">
        <BilibiliRankPreview
          title="7 日涨粉"
          to="/bilibili/rank/rate7/desc"
          api-url="/api/bilibili/fans-trend?period=7&direction=up"
          value-key="delta"
          show-sign
        />
        <BilibiliRankPreview
          title="粉丝总榜"
          to="/bilibili/rank"
          api-url="/api/bilibili/fans-ranking"
          value-key="fans"
        />
      </div>
    </div>
  </div>
</template>

<style>
/*
 * 首页：一整块舞台，没有卡片。
 * 两种形态按内容区宽度（容器查询，容器是 layouts/default.vue 的 .zr-app-content）切换——
 * 侧栏、右侧面板开合都会改变内容区宽度，所以不看视口：
 *   窄（< 700）：看板娘在页眉右上角露上半身，下沿藏进搜索框背后
 *   宽（≥ 700）：看板娘站在页面右缘，高度跟视口走，内容滚动时她留在原地
 */
/* 写成 .zr-page.zr-home：gap / padding 要压过 base.css 的 .zr-page，不能指望样式表加载顺序 */
.zr-page.zr-home {
  position: relative; flex: 1; gap: 16px;
  --zr-home-stage-w: min(58cqw, 280px);
  --zr-home-hero-h: 196px;
  /* 舞台底边溶解带：窄屏舞台矮，留给它的只有 30 来 px */
  --zr-home-fade-img: var(--dz-fade-48); --zr-home-fade-len: 48px;
}

/* —— 舞台 —— */
.zr-home-stage { position: absolute; top: 0; right: 0; z-index: 0; width: var(--zr-home-stage-w); height: var(--zr-home-hero-h); pointer-events: none; }
.zr-home-stage-pin { position: relative; height: 100%; overflow: hidden; }
/*
 * 舞台上的渐隐都用有序抖动（Bayer）溶解，不用渐变：遮罩 = 上面一块实心 + 贴底一条「上密下疏」的图案横向平铺。
 * 图案是 assets/css/dither-patterns.css 里的 --dz-*（1px 一格的位图），尺寸乘 --dz-u、再加 pixelated，让每格对齐设备像素、保持硬边
 */
.zr-home-log, .zr-home-figure {
  image-rendering: pixelated;
  --zr-home-fade-h: calc(var(--zr-home-fade-len) * var(--dz-u));
  --zr-mask:
    var(--zr-home-fade-img) 0 100% / calc(16px * var(--dz-u)) var(--zr-home-fade-h) repeat-x,
    var(--dz-solid) 0 0 / 100% calc(100% - var(--zr-home-fade-h)) no-repeat;
  -webkit-mask: var(--zr-mask); mask: var(--zr-mask);
}
/* 日志流：铺在看板娘身后，朝内容一侧和底部溶解 */
.zr-home-log {
  position: absolute; inset: 0; overflow: hidden; padding: 12px var(--zr-gutter) 0 12px;
  font-family: var(--zr-font-mono); font-size: 12px; line-height: 20px; color: var(--auxline-fg-muted); opacity: .75;
}
/* 立绘：模型只画到膝盖（宽屏）或被舞台底边裁掉下半身（窄屏），底部溶解，把切边化进页面 */
.zr-home-figure { position: absolute; inset: 0; }
.zr-home-figure > canvas { image-rendering: auto; }

/* —— 页眉：标题 + 日志开关 —— */
.zr-home-head { position: relative; z-index: 2; display: flex; flex-direction: column; align-items: flex-start; gap: 14px; min-height: 140px; padding: 4px 2px 0; }
.zr-home-title { font-size: 30px; font-weight: 700; line-height: 1.15; letter-spacing: -.02em; }
.zr-home-sub { margin-top: 4px; font-size: 13px; color: var(--auxline-fg-muted); }

/* —— 左侧内容 —— */
.zr-home-main { position: relative; z-index: 1; display: flex; min-width: 0; flex-direction: column; gap: 20px; container: homemain / inline-size; }
.zr-home-search .zr-search { height: 52px; padding: 0 8px 0 16px; border-radius: var(--zr-radius-lg); box-shadow: var(--zr-shadow-sm); }
.zr-home-search .zr-search:focus-within { box-shadow: 0 0 0 3px var(--zr-accent-soft), var(--zr-shadow-sm); }
.zr-home-search .zr-search input { font-size: 15px; }

/* 入口：不带边框的一排图标链接，悬停才有底。窄的时候图标在上、文字在下 */
.zr-home-links { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px; margin: 0 -8px; }
.zr-home-link {
  display: flex; min-width: 0; flex-direction: column; align-items: center; gap: 6px; padding: 10px 4px;
  border-radius: var(--zr-radius-lg); font-size: 13px; font-weight: 500; line-height: 1.35; text-align: center; color: var(--auxline-fg);
  transition: background-color var(--zr-dur-fast);
}
.zr-home-link:hover { background: var(--auxline-bg-hover); }
.zr-home-link:active { background: var(--zr-bg-active); }
.zr-home-link-icon {
  display: inline-flex; flex: none; align-items: center; justify-content: center; width: 40px; height: 40px;
  border-radius: var(--zr-radius-lg); background: var(--zr-accent-soft); color: var(--zr-accent);
}
.zr-home-link-label { min-width: 0; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.zr-home-previews { display: grid; grid-template-columns: minmax(0, 1fr); gap: 24px 32px; }

@container homemain (min-width: 400px) {
  .zr-home-link { flex-direction: row; gap: 10px; padding: 8px; font-size: 14px; text-align: left; }
  .zr-home-link-icon { width: 36px; height: 36px; border-radius: var(--zr-radius); }
}
@container homemain (min-width: 620px) {
  .zr-home-previews { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@container homemain (min-width: 780px) {
  .zr-home-links { grid-template-columns: repeat(6, minmax(0, 1fr)); }
}

@container content (min-width: 700px) {
  .zr-page.zr-home {
    gap: 28px; padding-top: 32px; --zr-home-stage-w: clamp(290px, 42cqw, 600px);
    --zr-home-fade-img: var(--dz-fade-128); --zr-home-fade-len: 128px;
  }
  .zr-home-stage { bottom: 0; height: auto; }
  .zr-home-stage-pin { position: sticky; top: 0; height: min(100%, calc(100svh - var(--zr-topbar-h))); }
  /* 朝内容一侧再加一层「左疏右密」的图案（768px 宽，够盖住最宽 600px 的舞台），和底边那两层求交 */
  .zr-home-log {
    padding-top: 76px;
    --zr-mask:
      var(--dz-side) 0 0 / calc(768px * var(--dz-u)) calc(16px * var(--dz-u)) repeat-y,
      var(--zr-home-fade-img) 0 100% / calc(16px * var(--dz-u)) var(--zr-home-fade-h) repeat-x,
      var(--dz-solid) 0 0 / 100% calc(100% - var(--zr-home-fade-h)) no-repeat;
    -webkit-mask-composite: source-in, source-over, source-over;
    mask-composite: intersect, add, add;
  }
  .zr-home-head { flex-direction: row; justify-content: space-between; min-height: 0; }
  .zr-home-title { font-size: 40px; }
  .zr-home-sub { font-size: 14px; }
  .zr-home-main { gap: 28px; padding-right: calc(var(--zr-home-stage-w) - var(--zr-gutter)); }
}
/* 有底部标签栏的视口：看板娘的高度让出标签栏 */
@media (max-width: 1023px) {
  .zr-home-stage-pin { max-height: calc(100svh - var(--zr-topbar-h) - var(--zr-tabbar-h) - env(safe-area-inset-bottom)); }
}
</style>
