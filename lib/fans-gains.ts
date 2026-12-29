import { CHINA_OFFSET_MS } from './china-date'

const DAY_MS = 86_400_000
// 最近这么多个周期里大半算得出净增，才提供这种周期
const RECENT_PERIODS = { week: 52, month: 24, quarter: 12 }
const MIN_RECENT_SHARE = 0.6
const MIN_BARS = 6
// 一个周期里至少这么多天有采样，才分得清某一天是不是爆发
const MIN_DAILY_SHARE = 0.6
// 判断爆发时，和前后各这么多天比
const BURST_WINDOW = 30

export type GainPeriod = 'week' | 'month' | 'quarter'

export interface FansSample {
  createdAt: string | null
  fans: number | null
}

export interface FansGain {
  /** 周期的起止，单位是天（FansPoint.day），不含 end。最后一个周期可能还没过完 */
  start: number
  end: number
  /** 粉丝净变化 */
  gain: number
  /** 其中由单日爆发带来的部分；采样不够密，分不出来时为 null */
  burst: number | null
  /** 周期结束时的粉丝数 */
  fans: number
}

export interface FansPoint {
  /** 北京时间从 1970-01-01 起的天数，带小数 */
  day: number
  fans: number
}

/** YYYY-MM-DD */
export function dayText(day: number): string {
  return new Date(Math.floor(day) * DAY_MS).toISOString().slice(0, 10)
}

function monthStart(month: number): number {
  return Date.UTC(1970, month, 1) / DAY_MS
}

function periodIndex(day: number, period: GainPeriod): number {
  if (period === 'week') {
    // 1970-01-01 是周四，加 3 天后每 7 天一组正好从周一开始
    return Math.floor((day + 3) / 7)
  }
  const date = new Date(Math.floor(day) * DAY_MS)
  const month = (date.getUTCFullYear() - 1970) * 12 + date.getUTCMonth()
  return period === 'month' ? month : Math.floor(month / 3)
}

function periodStart(index: number, period: GainPeriod): number {
  if (period === 'week') {
    return index * 7 - 3
  }
  return monthStart(period === 'month' ? index : index * 3)
}

/** 去掉缺值，按时间从早到晚排 */
export function toFansPoints(samples: readonly FansSample[]): FansPoint[] {
  return samples
    .map(item => ({ day: (Date.parse(item.createdAt ?? '') + CHINA_OFFSET_MS) / DAY_MS, fans: item.fans }))
    .filter((item): item is FansPoint => !Number.isNaN(item.day) && item.fans !== null)
    .toSorted((a, b) => a.day - b.day)
}

function median(values: number[]): number {
  const sorted = values.toSorted((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)] ?? 0
}

/** 按时间查粉丝数，两次采样之间线性插值。gap 是夹着这个时刻的两次采样隔了几天，正好在两端时为 0 */
function createLookup(points: readonly FansPoint[]) {
  return (day: number): { fans: number, gap: number } => {
    let low = 0
    let high = points.length - 1
    while (low < high) {
      const middle = Math.floor((low + high) / 2)
      if (points[middle]!.day < day) {
        low = middle + 1
      }
      else {
        high = middle
      }
    }
    const after = points[low]!
    const before = points[low - 1]
    if (!before || after.day <= day) {
      return { fans: after.fans, gap: 0 }
    }
    const gap = after.day - before.day
    return { fans: before.fans + (after.fans - before.fans) * (day - before.day) / gap, gap }
  }
}

/**
 * 每个周期的粉丝净增，从早到晚。周期首尾附近没有采样时算不准，不返回。
 * 采样够密的周期再分出爆发（较慢，用不到时关掉 withBurst）：某天的涨跌远远偏离前后一个月的常态，超出常态的部分算爆发。
 */
export function buildFansGains(points: readonly FansPoint[], period: GainPeriod, withBurst = true): FansGain[] {
  const first = points[0]
  const latest = points.at(-1)
  if (!first || !latest || first === latest) {
    return []
  }
  const lookup = createLookup(points)
  const sampledDays = new Set(points.map(item => Math.floor(item.day)))
  const firstDay = Math.ceil(first.day)
  const daily = Array.from({ length: Math.max(Math.floor(latest.day) - firstDay, 0) }, (_, index) => lookup(firstDay + index + 1).fans - lookup(firstDay + index).fans)

  function burstOn(index: number): number {
    const nearby = daily.slice(Math.max(index - BURST_WINDOW, 0), index + BURST_WINDOW + 1)
    const usual = median(nearby)
    const spread = median(nearby.map(value => Math.abs(value - usual)))
    const extra = daily[index]! - usual
    // 平稳的账号波动极小，再和日常速度、粉丝总数比一次，免得把几十个粉的起伏也算成爆发
    const threshold = Math.max(spread * 6, Math.abs(usual) * 1.5, lookup(firstDay + index).fans * 0.0005, 50)
    return Math.abs(extra) > threshold ? extra : 0
  }

  const gains: FansGain[] = []
  for (let index = periodIndex(first.day, period); index <= periodIndex(latest.day, period); index += 1) {
    const fullStart = periodStart(index, period)
    const fullEnd = periodStart(index + 1, period)
    const start = Math.max(fullStart, first.day)
    const end = Math.min(fullEnd, latest.day)
    const from = lookup(start)
    const to = lookup(end)
    // 边界落在比一个周期还长的空白里，净增该算给哪个周期全凭插值猜
    if (end <= start || Math.max(from.gap, to.gap) > fullEnd - fullStart) {
      continue
    }
    const days = Array.from({ length: Math.ceil(end) - Math.floor(start) }, (_, offset) => Math.floor(start) + offset)
    const isDaily = withBurst && days.filter(day => sampledDays.has(day)).length >= days.length * MIN_DAILY_SHARE
    const burst = isDaily
      ? days.map(day => day - firstDay).filter(day => day >= 0 && day < daily.length).reduce((sum, day) => sum + burstOn(day), 0)
      : null
    gains.push({ start, end, gain: Math.round(to.fans - from.fans), burst: burst === null ? null : Math.round(burst), fans: Math.round(to.fans) })
  }
  return gains
}

/** 采样够密、值得提供的周期。采得太稀的 UP 主可能一个都没有 */
export function listGainPeriods(samples: readonly FansSample[]): GainPeriod[] {
  const points = toFansPoints(samples)
  if (points.length === 0) {
    return []
  }
  return (['week', 'month', 'quarter'] as const).filter((period) => {
    const latest = periodIndex(points.at(-1)!.day, period)
    const from = Math.max(latest - RECENT_PERIODS[period] + 1, periodIndex(points[0]!.day, period))
    const recentStart = periodStart(from, period)
    const recent = buildFansGains(points.filter(item => item.day >= recentStart - 31), period, false).filter(item => item.end > recentStart).length
    return recent >= MIN_BARS && recent >= (latest - from + 1) * MIN_RECENT_SHARE
  })
}
