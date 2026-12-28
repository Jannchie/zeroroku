// 全站的数字格式：缺值一律显示 --
const countFormatter = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 })
const deltaFormatter = new Intl.NumberFormat('zh-CN', { signDisplay: 'exceptZero', maximumFractionDigits: 0 })
const compactFormatter = new Intl.NumberFormat('zh-CN', { notation: 'compact', maximumFractionDigits: 2 })

function isNumber(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

export function formatCount(value: number | null | undefined): string {
  return isNumber(value) ? countFormatter.format(value) : '--'
}

/** 图表刻度用的短写，如 1.2万 */
export function formatCompact(value: number): string {
  return compactFormatter.format(value)
}

export function formatDelta(value: number | null | undefined): string {
  return isNumber(value) ? deltaFormatter.format(value) : '--'
}

export function formatYuan(value: number | null | undefined): string {
  return isNumber(value) ? `¥${countFormatter.format(value)}` : '--'
}

/** 涨跌着色，哪边红哪边绿由设置决定；持平和缺值不着色 */
export function trendClass(value: number | null | undefined): string {
  if (!isNumber(value) || value === 0) {
    return ''
  }
  return value > 0 ? 'text-trend-up' : 'text-trend-down'
}
