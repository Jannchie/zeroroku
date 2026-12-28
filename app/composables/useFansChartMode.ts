import { type CandlePeriod, type FansSample, listCandlePeriods } from '~~/lib/fans-candles'

const CANDLE_LABELS: Record<CandlePeriod, string> = { week: '周 K', month: '月 K', quarter: '季 K' }
type ChartMode = 'line' | CandlePeriod

// 一年只有十来根月线、四根季线，看不出什么，选中时要取全程
function needsFullRange(mode: ChartMode): boolean {
  return mode === 'month' || mode === 'quarter'
}

/** 粉丝历史图的类型：折线，加上该 UP 主采样够画的 K 线周期。选中的周期需要全程数据时调用 loadTrend */
export function useFansChartMode(options: {
  chartItems: Ref<FansSample[]>
  hasOlderTrend: Ref<boolean>
  loadTrend: () => Promise<void>
}) {
  const { chartItems, hasOlderTrend, loadTrend } = options

  const periods = computed<CandlePeriod[]>(() => {
    const available = listCandlePeriods(chartItems.value)
    // 只有一年数据时凑不够季线的根数，能画月 K 就先列出季 K
    return hasOlderTrend.value && available.includes('month') && !available.includes('quarter') ? [...available, 'quarter'] : available
  })
  const modes = computed(() => [
    { value: 'line' as ChartMode, label: '折线' },
    ...periods.value.map(value => ({ value: value as ChartMode, label: CANDLE_LABELS[value] })),
  ])

  const picked = ref<ChartMode>('line')
  // 换到另一位 UP 主时，选中的周期可能没有了
  const mode = computed<ChartMode>({
    get: () => (modes.value.some(item => item.value === picked.value) ? picked.value : 'line'),
    set: (value) => {
      picked.value = value
    },
  })
  watch([mode, hasOlderTrend], () => {
    if (needsFullRange(mode.value) && hasOlderTrend.value) {
      void loadTrend()
    }
  })

  return { mode, modes }
}
