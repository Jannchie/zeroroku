// https://nuxt.com/docs/api/configuration/nuxt-config
import process from 'node:process'

interface ModuleMeta {
  getModuleIds: () => IterableIterator<string>
  getModuleInfo: (id: string) => { isEntry: boolean, importedIds: readonly string[] } | null
}

/** 入口静态引用到的模块。它们留在入口里：分出去就成了入口和那个文件互相引用。 */
function entryModules(meta: ModuleMeta): Set<string> {
  const reached = new Set<string>()
  const queue = [...meta.getModuleIds()].filter(id => meta.getModuleInfo(id)?.isEntry)
  for (const id of queue) {
    if (!reached.has(id)) {
      reached.add(id)
      queue.push(...meta.getModuleInfo(id)?.importedIds ?? [])
    }
  }
  return reached
}

let inEntry: Set<string> | undefined

/** 总是一起用到的模块归到同一个文件，其余交给 Rollup。 */
function chunkOf(id: string, meta: ModuleMeta): string | undefined {
  const file = id.replaceAll('\\', '/')
  if (/node_modules\/(?:@jannchie\/kasane|pixi\.js|@pixi|earcut|eventemitter3|ismobilejs|parse-svg-path)\//.test(file)) {
    // 没用到的渲染器也在内：和其余部分互相引用，拆不干净，压缩后只有 20 KB
    return 'kasane'
  }
  // 布局和各页面共用的零碎
  if (/\/app\/(?:components\/app|composables|layouts|utils)\/|^(?!.*node_modules).*\/lib\/|\/@nuxt\/image\/|image-options\.mjs|\/nuxt-link\.|plugin-vue:export-helper|virtual:public/.test(file)) {
    inEntry ??= entryModules(meta)
    return inEntry.has(id) ? undefined : 'app'
  }
}

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  devServer: { port: 6066 },
  experimental: {
    defaults: {
      // 指到链接上才预取：侧栏的链接一直在视口里，默认会让首页把所有页面的脚本都下载一遍
      nuxtLink: { prefetchOn: { visibility: false, interaction: true } },
    },
  },
  vite: {
    $client: {
      build: {
        rollupOptions: {
          output: {
            // 默认按引用关系拆，首页要请求几十个不到 2 KB 的文件，pixi 还要分三轮才下载完
            onlyExplicitManualChunks: true,
            manualChunks: chunkOf,
          },
        },
      },
    },
    server: {
      allowedHosts: ['next.zeroroku.com'],
    },
  },
  modules: [
    '@nuxt/image',
    '@nuxtjs/seo',
    'nuxt-gtag',
    '@unocss/nuxt',
  ],
  // Roku UI 的加载顺序有要求（见 @roku-ui/vue/docs/setup.md）：重置 → 部件类 → UnoCSS → token → 本站自己的样式。
  // UnoCSS 由下面的 virtual:uno.css 指定位置，@unocss/nuxt 不再自动插入
  css: [
    '@roku-ui/vue/reset.css',
    '@roku-ui/vue/components.css',
    'virtual:uno.css',
    '@roku-ui/vue/tokens.css',
    '~/assets/css/app.css',
    // 有序抖动的溶解图案：首页看板娘的底边和日志流用它代替渐变
    '~/assets/css/dither-patterns.css',
  ],
  unocss: {
    autoImport: false,
  },
  gtag: {
    id: 'G-BKT69PTJLE',
  },
  image: {
    provider: 'ipx',
    domains: [
      'i0.hdslb.com',
      'i1.hdslb.com',
      'i2.hdslb.com',
      'i3.hdslb.com',
      'avatars.githubusercontent.com',
      'lh3.googleusercontent.com',
    ],
  },
  app: {
    head: {
      htmlAttrs: { lang: 'zh-CN' },
      viewport: 'width=device-width, initial-scale=1, viewport-fit=cover',
      title: 'ZeroRoku · 06数据观测站',
      titleTemplate: '%s | ZeroRoku · 06数据观测站',
      link: [
        {
          rel: 'icon',
          type: 'image/svg+xml',
          href: '/light-icon.svg',
          media: '(prefers-color-scheme: light)',
        },
        {
          rel: 'icon',
          type: 'image/svg+xml',
          href: '/dark-icon.svg',
          media: '(prefers-color-scheme: dark)',
        },
      ],
    },
  },
  routeRules: {
    // 退款政策已撤下，旧链接转到服务条款
    '/refund': { redirect: { to: '/terms', statusCode: 301 } },
  },
  nitro: {
    // 源站到 CDN 之间没有压缩，提前压好
    compressPublicAssets: { gzip: true, brotli: true },
    prerender: {
      crawlLinks: false,
      routes: [],
    },
  },
  site: {
    url: process.env.NUXT_PUBLIC_SITE_URL ?? 'https://zeroroku.com',
    name: 'ZeroRoku · 06数据观测站',
    description: 'ZeroRoku 06数据观测站',
    defaultLocale: 'zh-CN',
  },
  sitemap: {
    sitemapName: 'sitemap.xml',
    exclude: [
      '/_**',
      /^\/login(?:\/|$)/,
      /^\/register(?:\/|$)/,
      /^\/verify-email(?:\/|$)/,
      /^\/forgot-password(?:\/|$)/,
      /^\/reset-password(?:\/|$)/,
      /^\/settings(?:\/|$)/,
      /^\/me(?:\/|$)/,
    ],
  },
  robots: {
    sitemap: ['/sitemap.xml'],
    disallow: ['/login', '/register', '/verify-email', '/forgot-password', '/reset-password', '/settings', '/me'],
  },
})
