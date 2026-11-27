<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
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
const logLines = ref<string[]>([])
const modelPath = '/l2d/06-v2.1024/06-v2.model3.json'
const logToggleLabel = computed(() => (logEnabled.value ? '关闭日志' : '开启日志'))

useSeoMeta({
  title: '首页',
})

const searchQuery = ref('')
const quickLinks = [
  { label: '粉丝总榜', desc: '粉丝数最多的 50 位 UP 主', to: '/bilibili/rank' },
  { label: '涨粉榜', desc: '近 7 日粉丝增长最多', to: '/bilibili/rank/rate7/desc' },
  { label: '掉粉榜', desc: '近 7 日粉丝流失最多', to: '/bilibili/rank/rate7/asc' },
  { label: '观测者榜', desc: '站内用户按经验值排名', to: '/rank' },
  { label: '关于本站', desc: '致观测者的一封公开信', to: '/open-letter' },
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
let resizeHandler: (() => void) | null = null
let fadeTimer: ReturnType<typeof setTimeout> | null = null
let logSource: EventSource | null = null
let logFlushTimer: ReturnType<typeof setTimeout> | null = null
let disposed = false

const cubismCoreSrc = '/vendor/live2d/live2dcubismcore.min.js'
const canvasFadeDelay = 500
const maxLogLines = 32
const logLineLimit = maxLogLines
const logFlushInterval = 60
const logStreamUrl = '/api/logs/stream'
let cubismCorePromise: Promise<void> | null = null
const logBuffer: string[] = []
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
  logBuffer.length = 0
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
  if (!logFlushTimer) {
    logFlushTimer = globalThis.setTimeout(flushLogBuffer, logFlushInterval)
  }
}

function flushLogBuffer() {
  logFlushTimer = null
  if (logBuffer.length === 0) {
    return
  }

  const nextLines = logLines.value
  nextLines.push(...logBuffer)
  logBuffer.length = 0
  if (nextLines.length > logLineLimit) {
    nextLines.splice(0, nextLines.length - logLineLimit)
  }
}

function appendLogLines(raw: string, eventType?: string) {
  const payload = formatLogPayload(raw, eventType)
  const lines = payload.split('\n').filter(line => line.trim().length > 0)
  queueLogLines(lines)
}

function connectLogStream() {
  if (!logEnabled.value || logSource || globalThis.EventSource === undefined) {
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

function fitModel() {
  if (!app || !app.renderer || !live2dModel) {
    return
  }

  const { width, height } = app.renderer
  if (width === 0 || height === 0) {
    return
  }

  const bounds = live2dModel.getLocalBounds()
  if (bounds.width === 0 || bounds.height === 0) {
    return
  }

  const scale = Math.min(width / bounds.width, height / bounds.height) * 0.8

  live2dModel.pivot.set(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
  live2dModel.scale.set(scale)
  live2dModel.position.set(width / 2, height / 2)
}

onMounted(async () => {
  if (!containerRef.value || !canvasRef.value) {
    return
  }

  canvasVisible.value = false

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
    resolution: window.devicePixelRatio || 1,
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

  live2dModel.setRenderer(app.renderer as PixiRenderer)
  app.stage.addChild(live2dModel)

  fitModel()
  resizeHandler = () => {
    fitModel()
  }
  window.addEventListener('resize', resizeHandler)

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

  if (resizeHandler) {
    window.removeEventListener('resize', resizeHandler)
    resizeHandler = null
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
  <!-- 左：标题、搜索、常用入口；右：看板娘。窄屏上下排，看板娘在后 -->
  <div class="zr-home">
  <section class="zr-home-intro">
    <header>
      <h1 class="zr-page-title">
        ZeroRoku
      </h1>
      <p class="zr-page-sub">
        06 数据观测站 · 持续记录 B 站 UP 主的粉丝变化
      </p>
    </header>
    <form class="mt-8" role="search" @submit.prevent="submitSearch">
      <label class="zr-search">
        <span class="i-heroicons-magnifying-glass h-[18px] w-[18px] shrink-0 text-[var(--auxline-fg-muted)]" aria-hidden="true" />
        <input
          v-model="searchQuery"
          type="search"
          autocomplete="off"
          placeholder="搜索 UP 主昵称或 MID"
          aria-label="搜索 UP 主"
        >
        <AuxlineBtn type="submit" variant="contrast" :disabled="searchQuery.trim().length === 0">
          搜索
        </AuxlineBtn>
      </label>
    </form>
    <nav class="zr-home-links" aria-label="常用入口">
      <NuxtLink
        v-for="item in quickLinks"
        :key="item.to"
        :to="item.to"
        class="zr-home-link"
      >
        <span class="flex min-w-0 flex-1 flex-col">
          <span class="text-sm font-medium">{{ item.label }}</span>
          <span class="truncate text-xs text-[var(--auxline-fg-muted)]">{{ item.desc }}</span>
        </span>
        <span class="i-heroicons-chevron-right h-4 w-4 shrink-0 text-[var(--auxline-fg-muted)]" aria-hidden="true" />
      </NuxtLink>
    </nav>
  </section>
  <div class="zr-home-stage">
    <div class="pointer-events-none absolute inset-0 z-0">
      <div v-if="logEnabled" class="w-full max-h-[46rem] overflow-hidden">
        <div class="flex flex-col gap-0 px-[var(--zr-gutter)] py-6 font-mono text-xs leading-5 text-[var(--auxline-fg-muted)] opacity-60">
          <div
            v-for="(line, index) in logLines"
            :key="`log-line-${index}`"
            class="whitespace-pre-wrap break-all"
          >
            {{ line }}
          </div>
        </div>
      </div>
    </div>
    <div class="absolute right-5 top-4 z-20 sm:right-8">
      <AuxlineBtn
        size="xs"
        :variant="logEnabled ? 'contrast' : 'solid'"
        :aria-pressed="logEnabled"
        @click="toggleLogStream"
      >
        {{ logToggleLabel }}
      </AuxlineBtn>
    </div>
    <div ref="containerRef" class="relative z-10 h-full w-full">
      <canvas
        ref="canvasRef"
        class="block h-full w-full transition-opacity duration-500 ease-out"
        :class="canvasVisible ? 'opacity-100' : 'opacity-0'"
      />
    </div>
  </div>
  </div>
</template>

<style>
/* 首页两栏：左栏 440 定宽放文字与入口，右栏放看板娘；整体至少撑满首屏 */
.zr-home { display: flex; flex-direction: column; min-height: calc(100vh - var(--zr-header-h) - 57px); }
.zr-home-intro { display: flex; flex-direction: column; padding: 40px var(--zr-gutter) 32px; }
.zr-home-stage { position: relative; flex: 1; min-height: 60vh; overflow: hidden; border-top: 1px solid var(--auxline-line); }
.zr-home-links { display: flex; flex-direction: column; margin-top: 32px; border-top: 1px solid var(--auxline-line); }
.zr-home-link {
  display: flex; align-items: center; gap: 12px; min-height: 56px; padding: 8px 12px; margin: 0 -12px;
  border-bottom: 1px solid var(--auxline-line); border-radius: 0; transition: background-color .15s;
}
.zr-home-link:hover { background: var(--auxline-bg-emphasis); }
@media (min-width: 1024px) {
  .zr-home { flex-direction: row; }
  .zr-home-intro { width: 440px; flex: none; padding-top: 56px; border-right: 1px solid var(--auxline-line); }
  .zr-home-stage { min-height: 0; border-top: 0; }
}
</style>
