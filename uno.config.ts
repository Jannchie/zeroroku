// 组件类和 token 在 @roku-ui/vue；工具类只管布局，颜色名（text-text-3、border-line……）由 presetRoku 指到那套 token 上
import { presetRoku } from '@roku-ui/vue/uno'
import { defineConfig, presetWind4 } from 'unocss'

export default defineConfig({
  presets: [presetRoku(), presetWind4()],
  // navigation.ts 里也写着图标类名
  content: { pipeline: { include: [/\.(vue|ts)($|\?)/] } },
})
