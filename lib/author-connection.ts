/** UP 主页「关注 TA 的 UP 主」列几位 */
export const TOP_FOLLOWERS_LIMIT = 20

interface ConnectionAuthor {
  mid: string
  name: string | null
  face: string | null
  fans: number | null
}

interface ConnectionEnd extends ConnectionAuthor {
  /** 查到几个互关。关注列表未公开或没采集时会偏少，不代表真的没有 */
  mutualCount: number
  /** 关注了另一方 */
  follows: boolean
}

/** 两个 UP 主之间的互关距离 */
export interface AuthorConnection {
  from: ConnectionEnd
  to: ConnectionEnd
  /** 1 是互关，2 是隔一个人；没有互关路径时为 null */
  degree: number | null
  pathCount: number
  /** 2 度时最多 20 条，更远的最多 5 条 */
  paths: ConnectionAuthor[][]
}
