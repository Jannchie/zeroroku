import * as fs from 'node:fs'
import { rokuPreset } from '@roku-ui/preset'
import { defineConfig } from 'unocss'

const file = fs.readFileSync('node_modules/@roku-ui/vue/dist/index.js', 'utf8')

// 设计 token（颜色、圆角、阴影、字体等）定义在 app/assets/css/tokens.css，通用部件在 app/assets/css/base.css。
// 这里只做两件事：把 font-sans / font-mono 接到 token 上，以及声明必须排在 UnoCSS 图标类之后的 .zr-icon。
// 注意：.zr-* 部件类与原子类设置同一个属性时，谁生效取决于样式表加载顺序（开发 / 生产并不一致），
// 需要覆盖时给原子类加 !（如 max-sm:!hidden），不要依赖书写顺序。
export default defineConfig({
  presets: [
    rokuPreset(),
  ],
  content: {
    inline: [file],
  },
  theme: {
    font: {
      sans: 'var(--zr-font-sans)',
      mono: 'var(--zr-font-mono)',
    },
  },
  rules: [
    // 界面图标统一 20px：图标类自带 width / height: 1em，这条规则在同一份样式里排在它后面
    ['zr-icon', { display: 'inline-block', flex: 'none', width: 'var(--zr-icon)', height: 'var(--zr-icon)' }],
  ],
})
