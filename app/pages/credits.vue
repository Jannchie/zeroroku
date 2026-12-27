<script setup lang="ts">
import { COMMENT_COST, COMMENT_EXP, DAILY_REWARD, OBSERVE_COST, OBSERVE_EXP } from '~~/lib/credit'

useSeoMeta({
  title: '积分规则',
  description: `每天登录访问领 ${DAILY_REWARD} 积分，观测一次用 ${OBSERVE_COST} 积分，评论一条用 ${COMMENT_COST} 积分。`,
})

const rules = [
  { label: '每日登录', hint: '登录后打开网站自动到账，每天中午 12:00（北京时间）刷新', credit: DAILY_REWARD, exp: DAILY_REWARD },
  { label: '观测 UP 主', hint: '把该 UP 主排到采集队伍最前面，优先更新粉丝数、视频和资料；还没收录的会被收录，之后自动定期更新', credit: -OBSERVE_COST, exp: OBSERVE_EXP },
  { label: '发表评论', hint: '在任意页面的评论栏留言或回复，所有人可见；可以插入 UP 主的粉丝数据卡片', credit: -COMMENT_COST, exp: COMMENT_EXP },
]

function formatDelta(value: number): string {
  return value > 0 ? `+${value}` : `−${Math.abs(value)}`
}
</script>

<template>
  <AppPage title="积分规则" reading>
    <table class="table">
      <thead>
        <tr>
          <th scope="col">
            操作
          </th>
          <th scope="col" class="text-right">
            积分
          </th>
          <th scope="col" class="text-right">
            经验
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="rule in rules" :key="rule.label">
          <td class="whitespace-normal">
            {{ rule.label }}
            <div class="text-xs text-text-3">
              {{ rule.hint }}
            </div>
          </td>
          <td class="num whitespace-nowrap text-right" :class="{ 'text-success': rule.credit > 0 }">
            {{ formatDelta(rule.credit) }}
          </td>
          <td class="num whitespace-nowrap text-right" :class="{ 'text-success': rule.exp > 0 }">
            {{ formatDelta(rule.exp) }}
          </td>
        </tr>
      </tbody>
    </table>
    <p class="mt-4 text-sm text-text-2">
      经验不会消耗，用于<NuxtLink to="/rank" class="text-link">观测者榜</NuxtLink>排名。
    </p>
  </AppPage>
</template>
