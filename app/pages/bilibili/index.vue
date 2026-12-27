<script setup lang="ts">
import type { RankRow } from '~/components/app/RankList.vue'
import { RButton } from '@roku-ui/vue'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { authClient } from '~~/lib/client'

interface AuthorSearchItem extends AuthorRef {
  fans: number
}

const pageDescription = 'ZeroRoku 06数据观测站的 Bilibili 分区，提供 UP 主粉丝总榜、1/7 日涨粉与掉粉榜、UP 主搜索与观测入口、最近访问与热门账号速览。'
useSeoMeta({
  title: 'Bilibili',
  description: pageDescription,
  ogTitle: 'Bilibili',
  ogDescription: pageDescription,
})

const route = useRoute()
const router = useRouter()
const session = authClient.useSession()
const user = computed(() => session.value?.data?.user ?? null)
const toast = useAppToast()
const { recentAuthors } = useRecentAuthors()

// 搜索。关键词同步到地址栏 ?q=，首页搜索跳过来、从 UP 主页返回时都能还原结果
const searchQuery = ref('')
const searchResults = ref<AuthorSearchItem[]>([])
const searchError = ref<unknown>(null)
const isSearching = ref(false)
const hasSearched = ref(false)

const resultRows = computed<RankRow[]>(() => searchResults.value.map(item => ({
  id: item.mid,
  name: authorName(item),
  face: item.face,
  to: authorLink(item.mid),
  sub: `MID ${item.mid}`,
  value: formatCount(item.fans),
  note: '粉丝',
})))

function routeKeyword(): string {
  const raw = route.query.q
  return typeof raw === 'string' ? raw.trim() : ''
}

async function searchAuthors(): Promise<void> {
  const keyword = searchQuery.value.trim()
  if (!keyword || isSearching.value) {
    return
  }
  if (routeKeyword() !== keyword) {
    router.replace({ query: { ...route.query, q: keyword } })
  }
  isSearching.value = true
  searchError.value = null
  try {
    const response = await $fetch<{ items: AuthorSearchItem[] }>('/api/bilibili/search', { query: { q: keyword } })
    searchResults.value = response.items
  }
  catch (error) {
    searchError.value = error
    searchResults.value = []
  }
  finally {
    isSearching.value = false
    hasSearched.value = true
  }
}

watch(searchQuery, (value) => {
  if (value.trim()) {
    return
  }
  searchResults.value = []
  searchError.value = null
  hasSearched.value = false
  if (routeKeyword()) {
    const { q: _q, ...rest } = route.query
    router.replace({ query: rest })
  }
})

// 已经在本页时，从命令面板搜另一个词只会换 ?q=
watch(() => route.query.q, () => {
  const keyword = routeKeyword()
  if (keyword && keyword !== searchQuery.value.trim()) {
    searchQuery.value = keyword
    void searchAuthors()
  }
})

onMounted(() => {
  const keyword = routeKeyword()
  if (keyword) {
    searchQuery.value = keyword
    void searchAuthors()
  }
})

const observeMid = ref('')
const { observe, pending: isObserving, cost: observeCost } = useObserveAuthor()

async function observeAuthor(): Promise<void> {
  const target = observeMid.value.trim()
  if (!target) {
    return
  }
  // 未登录时按钮换成了登录链接，但在输入框里回车仍会提交表单
  if (!user.value) {
    toast.show({ message: '请先登录', tone: 'danger' })
    return
  }
  if (await observe(target)) {
    observeMid.value = ''
  }
}
</script>

<template>
  <AppPage title="UP 主">
    <form role="search" @submit.prevent="searchAuthors">
      <BilibiliAuthorSearch v-model="searchQuery" :loading="isSearching" />
    </form>

    <section v-if="isSearching || hasSearched" class="section mt-6" aria-live="polite">
      <div class="section-head">
        <h2 class="section-title">
          搜索结果
        </h2>
        <span v-if="!isSearching && !searchError" class="num text-xs text-text-3">{{ formatCount(searchResults.length) }} 位</span>
      </div>
      <AppRankList
        :rows="resultRows"
        :pending="isSearching"
        :error="searchError"
        unranked
        two-line
        :skeleton="6"
        empty-title="没有找到匹配的 UP 主"
        empty-icon="i-jannchie-user-search"
        @retry="searchAuthors"
      />
    </section>

    <BilibiliVisitTop class="mt-6" />

    <ClientOnly>
      <section v-if="recentAuthors.length > 0" class="section">
        <div class="section-head">
          <h2 class="section-title">
            最近访问
          </h2>
        </div>
        <ul class="visit-top">
          <li v-for="item in recentAuthors" :key="item.mid" class="list-row relative">
            <AppAvatar :src="item.face" :name="authorName(item)" />
            <NuxtLink :to="authorLink(item.mid)" class="list-row__title row-link min-w-0">
              {{ authorName(item) }}
            </NuxtLink>
          </li>
        </ul>
      </section>
    </ClientOnly>

    <section class="section">
      <div class="section-head">
        <h2 class="section-title">
          观测 UP 主
        </h2>
        <span class="num text-xs text-text-3">
          每次 {{ observeCost }} 积分<template v-if="user"> · 剩余 {{ formatCount(user.credit) }}</template>
          · <NuxtLink to="/credits" class="text-link">如何获取</NuxtLink>
        </span>
      </div>
      <p class="mb-3 mt-0 text-sm text-text-2">
        排到采集队伍最前面，更新粉丝数、视频和资料；未收录的 UP 主会被收录，之后自动定期更新。
      </p>
      <form class="flex max-w-md gap-2" @submit.prevent="observeAuthor">
        <input
          v-model="observeMid"
          type="text"
          inputmode="numeric"
          pattern="[0-9]*"
          autocomplete="off"
          placeholder="1850091"
          aria-label="UP 主 MID"
          class="input flex-1"
        >
        <RButton v-if="user" type="submit" :loading="isObserving" :disabled="observeMid.trim().length === 0">
          观测
        </RButton>
        <NuxtLink v-else to="/login?redirect=/bilibili" class="btn">
          登录后观测
        </NuxtLink>
      </form>
    </section>
  </AppPage>
</template>
