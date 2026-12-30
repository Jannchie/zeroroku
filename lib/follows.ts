/** 每人最多关注多少位 UP 主：关注页一次全部列出，再多查起来太慢 */
export const FOLLOW_LIMIT = 200

export interface FollowedAuthor {
  mid: string
  name: string | null
  face: string | null
  fans: number | null
  rate7: number | null
  rate1: number | null
}
