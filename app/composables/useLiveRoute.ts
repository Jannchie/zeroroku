// eslint-disable-next-line no-restricted-imports -- 只在这里引入，别处按名字选用
import { useRoute as useRouterRoute } from 'vue-router'

/**
 * 地址栏当前的路由，一点链接就变。给侧栏、评论栏这些不随页面切换的外壳用。
 * 页面和页面里的组件用自动导入的 useRoute：换页时旧页面仍保持自己的地址，不会拿新地址去取数。
 */
export function useLiveRoute() {
  return useRouterRoute()
}
