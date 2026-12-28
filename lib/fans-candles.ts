const DAY_MS = 86_400_000
const CHINA_OFFSET_MS = 8 * 60 * 60 * 1000
// 一根蜡烛里至少这么多格有实测，否则开高低收大半是插值猜的，不画
const MIN_SAMPLED_SHARE = 0.6
// 最近这么多个周期里大半画得出来，才提供这种周期
const RECENT_PERIODS = { week: 52, month: 24, quarter: 12 }
const MIN_RECENT_SHARE = 0.6
const MIN_CANDLES = 6
// 月 K、季 K 在每个月里的格子边界，离 1 日的天数
const MONTH_EDGE_DAYS = [0, 7, 14, 21]
const QUARTER_EDGE_DAYS = [0, 15]
/** 上面两种边界合起来。只取部分采样时，要保证这些边界前后都有点（trend 接口） */
export const CANDLE_EDGE_DAYS = [...new Set([...MONTH_EDGE_DAYS, ...QUARTER_EDGE_DAYS])]

export type CandlePeriod = 'week' | 'month' | 'quarter'

export interface FansSample {
  createdAt: string | null
  fans: number | null
}

export interface FansCandle {
  /** 周期序号，相邻周期差 1 */
  period: number
  /** 周期内第一天和最后一天，YYYY-MM-DD，北京时间 */
  from: string
  to: string
  /** 开高低收都是增速：每天涨多少粉 */
  open: number
  high: number
  low: number
  close: number
  /** 周期内粉丝净变化 */
  gain: number
}

interface Point {
  /** 北京时间从 1970-01-01 起的天数，带小数 */
  day: number
  fans: number
}

function dayText(day: number): string {
  return new Date(day * DAY_MS).toISOString().slice(0, 10)
}

function monthStart(month: number): number {
  return Date.UTC(1970, month, 1) / DAY_MS
}

function periodIndex(day: number, period: CandlePeriod): number {
  if (period === 'week') {
    // 1970-01-01 是周四，加 3 天后每 7 天一组正好从周一开始
    return Math.floor((day + 3) / 7)
  }
  const date = new Date(Math.floor(day) * DAY_MS)
  const month = (date.getUTCFullYear() - 1970) * 12 + date.getUTCMonth()
  return period === 'month' ? month : Math.floor(month / 3)
}

// 一个周期切成几格，返回各格的边界。周按天，月按周，季按半月：周期越长，格子越粗，要求的采样越稀
function periodSteps(index: number, period: CandlePeriod): number[] {
  if (period === 'week') {
    const start = index * 7 - 3
    return Array.from({ length: 8 }, (_, step) => start + step)
  }
  if (period === 'month') {
    return [...MONTH_EDGE_DAYS.map(day => monthStart(index) + day), monthStart(index + 1)]
  }
  const months = [index * 3, index * 3 + 1, index * 3 + 2]
  return [...months.flatMap(month => QUARTER_EDGE_DAYS.map(day => monthStart(month) + day)), monthStart(index * 3 + 3)]
}

function toPoints(samples: readonly FansSample[]): Point[] {
  return samples
    .map(item => ({ day: (Date.parse(item.createdAt ?? '') + CHINA_OFFSET_MS) / DAY_MS, fans: item.fans }))
    .filter((item): item is Point => !Number.isNaN(item.day) && item.fans !== null)
    .toSorted((a, b) => a.day - b.day)
}

/**
 * 粉丝数的 K 线。粉丝数本身几乎只朝一个方向走，画出来全是同色的实心柱，
 * 所以拿增速（一阶导）当价格：实体是增速的变化（二阶导），涨粉变快为阳，变慢为阴。
 *
 * 各 UP 主的采样间隔从几小时到一个月不等，同一个人前后也会变。直接用相邻两次采样算增速，
 * 采得稀的一段会被平均得很平，看着像没有波动。所以先把粉丝数插值到等长的格子上再算，
 * 实测不够的周期空着。
 */
export function buildFansCandles(samples: readonly FansSample[], period: CandlePeriod): FansCandle[] {
  return toCandles(toPoints(samples), period)
}

function toCandles(points: readonly Point[], period: CandlePeriod): FansCandle[] {
  const first = points[0]
  const latest = points.at(-1)
  if (!first || !latest || first === latest) {
    return []
  }

  // 时间只往前走，下标跟着走，不必每次从头找
  let cursor = 1
  function fansAt(day: number): number {
    while (cursor < points.length - 1 && points[cursor]!.day < day) {
      cursor += 1
    }
    const before = points[cursor - 1]!
    const after = points[cursor]!
    if (after.day === before.day) {
      return after.fans
    }
    return before.fans + (after.fans - before.fans) * (day - before.day) / (after.day - before.day)
  }

  const candles: FansCandle[] = []
  let sampleIndex = 0
  for (let index = periodIndex(first.day, period); index <= periodIndex(latest.day, period); index += 1) {
    const edges = periodSteps(index, period)
    const speeds: number[] = []
    let sampled = 0
    let gain = 0
    for (const [step, stepStart] of edges.slice(0, -1).entries()) {
      const stepEnd = edges[step + 1]!
      let hasSample = false
      while (sampleIndex < points.length && points[sampleIndex]!.day < stepEnd) {
        hasSample = true
        sampleIndex += 1
      }
      // 头尾两格只算有数据的部分，不到半格的增速不可靠，舍去
      const start = Math.max(stepStart, first.day)
      const end = Math.min(stepEnd, latest.day)
      if (end - start < (stepEnd - stepStart) / 2) {
        continue
      }
      const change = fansAt(end) - fansAt(start)
      speeds.push(change / (end - start))
      gain += change
      sampled += hasSample ? 1 : 0
    }
    if (speeds.length < 2 || sampled < speeds.length * MIN_SAMPLED_SHARE) {
      continue
    }
    const last = candles.at(-1)
    // 从上一根的收盘接着开；中间空着就从自己的第一格开
    const open = last?.period === index - 1 ? last.close : speeds[0]!
    candles.push({
      period: index,
      from: dayText(edges[0]!),
      to: dayText(edges.at(-1)! - 1),
      open,
      high: Math.max(open, ...speeds),
      low: Math.min(open, ...speeds),
      close: speeds.at(-1)!,
      gain: Math.round(gain),
    })
  }
  return candles
}

/** 采样够密、值得提供的周期。采得太稀的 UP 主可能一个都没有 */
export function listCandlePeriods(samples: readonly FansSample[]): CandlePeriod[] {
  const points = toPoints(samples)
  if (points.length === 0) {
    return []
  }
  return (['week', 'month', 'quarter'] as const).filter((period) => {
    const latest = periodIndex(points.at(-1)!.day, period)
    const from = Math.max(latest - RECENT_PERIODS[period] + 1, periodIndex(points[0]!.day, period))
    const recent = toCandles(points, period).filter(item => item.period >= from).length
    return recent >= MIN_CANDLES && recent >= (latest - from + 1) * MIN_RECENT_SHARE
  })
}
