<script setup lang="ts">
import { RButton } from '@roku-ui/vue'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

// UP 主页的「互关距离」：选另一位 UP 主，选中的写进 ?with=，链接可以直接分享
const props = defineProps<{ mid: string }>()

const route = useRoute()
const router = useRouter()
const { recentAuthors } = useRecentAuthors()
const other = computed(() => {
  const value = String(route.query.with ?? '')
  return /^\d+$/.test(value) && value !== props.mid ? value : ''
})

function select(mid: string | undefined): void {
  void router.replace({ query: { ...route.query, with: mid }, hash: route.hash })
}
</script>

<template>
  <section class="section">
    <div class="section-head">
      <h2 class="section-title">
        互关距离
      </h2>
      <RButton v-if="other" size="sm" @click="select(undefined)">
        换一位
      </RButton>
    </div>
    <BilibiliAuthorConnectionResult v-if="other" :key="other" :from="mid" :to="other" />
    <BilibiliAuthorPicker
      v-else
      class="max-w-md"
      label="搜索另一位 UP 主"
      placeholder="另一位 UP 主的昵称或 MID"
      :suggestions="recentAuthors"
      :exclude="mid"
      @select="select"
    />
  </section>
</template>
