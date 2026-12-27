// https://nuxt.com/docs/api/configuration/nuxt-config
import process from 'node:process'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  devServer: { port: 6066 },
  vite: {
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
    prerender: {
      crawlLinks: false,
      routes: [],
    },
  },
  site: {
    url: process.env.NUXT_PUBLIC_SITE_URL ?? 'https://zeroroku.com',
    name: 'ZeroRoku · 06数据观测站',
    description: 'ZeroRoku 06数据观测站',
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
