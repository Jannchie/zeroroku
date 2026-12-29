export const CHINA_OFFSET_MS = 8 * 60 * 60 * 1000

/** 北京时间的日期，YYYY-MM-DD */
export function chinaDate(date: Date = new Date()): string {
  return new Date(date.getTime() + CHINA_OFFSET_MS).toISOString().slice(0, 10)
}
