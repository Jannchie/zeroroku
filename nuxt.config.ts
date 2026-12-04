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
    '@nuxt/icon',
    '@nuxt/fonts',
    '@nuxtjs/seo',
    'nuxt-gtag',
    '@unocss/nuxt',
  ],
  // 设计 token 与通用部件：先变量，后样式
  css: [
    '~/assets/css/tokens.css',
    '~/assets/css/base.css',
    // 有序抖动的溶解图案（首页舞台、榜单数值条用来代替渐变）
    '~/assets/css/dither-patterns.css',
  ],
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
