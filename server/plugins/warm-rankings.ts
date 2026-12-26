// 首页和榜单要的几条聚合，冷查询十几秒起：启动后先依次跑一遍，访客不用等第一次
const paths = [
  '/api/bilibili/visit-top',
  '/api/bilibili/fans-ranking',
  '/api/bilibili/fans-trend?period=7&direction=up',
  '/api/bilibili/fans-trend?period=7&direction=down',
  '/api/bilibili/fans-trend?period=1&direction=up',
  // 任意一个 mid 都行，要预热的是全站名次分布
  '/api/bilibili/author/1850091/ranking',
]

export default defineNitroPlugin((nitroApp) => {
  if (import.meta.dev) {
    return
  }
  void (async () => {
    for (const path of paths) {
      try {
        const response = await nitroApp.localFetch(path, {})
        if (!response.ok) {
          console.error(`Failed to warm ${path}: ${response.status}`)
        }
      }
      catch (error) {
        console.error(`Failed to warm ${path}.`, error)
      }
    }
  })()
})
