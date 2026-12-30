// useSeoMeta 第一次调用时才注册展开 meta 的插件。nuxt-schema-org 若排在它前面，就读不到各页的描述，结构化数据里全变成站点描述
export default defineNuxtPlugin({
  name: 'seo-meta-order',
  enforce: 'pre',
  setup() {
    useSeoMeta({})
  },
})
