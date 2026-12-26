// 首次绘制前定好亮暗，和浏览器端的 useScheme({ storageKey: 'scheme' }) 读同一个键（旧值 auto 等同跟随系统）
import { schemeScript } from '@roku-ui/vue'

const script = `<script>${schemeScript({ storageKey: 'scheme' })}</script>`

export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('render:html', (html) => {
    html.head.push(script)
  })
})
