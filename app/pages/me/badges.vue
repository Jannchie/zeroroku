<script setup lang="ts">
import { RButton } from '@roku-ui/vue'
import { ref } from 'vue'
import { isAdminUid } from '~~/lib/admin'
import { type BadgeKey, badges, grantableBadges, MAX_BADGE_NOTE_LENGTH } from '~~/lib/badges'
import { authClient } from '~~/lib/client'
import { formatDateTime } from '~~/lib/formatDateTime'

// 站长专用：把徽章发给指定用户。接口另有身份校验，这里只是不让别人看到页面
definePageMeta({
  middleware: [
    async () => {
      const { data } = await authClient.useSession(useFetch)
      if (!isAdminUid(data.value?.user?.id)) {
        // 不用 abortNavigation：await 之后它拿不到中间件上下文，会变成 500
        return createError({ statusCode: 404, statusMessage: 'Page not found' })
      }
    },
  ],
})
useSeoMeta({ title: '徽章发放' })

const toast = useAppToast()
const keyword = ref('')
const searched = ref('')
const note = ref('')
const isBusy = ref(false)

const { data: found, status, error: searchError, execute: search } = useFetch('/api/admin/users', {
  query: { q: searched },
  immediate: false,
  watch: false,
})
const { data: grants, pending, error, refresh } = useFetch('/api/admin/badges')

async function submitSearch(): Promise<void> {
  searched.value = keyword.value.trim()
  if (searched.value) {
    await search()
  }
}

async function change(message: string, request: () => Promise<unknown>): Promise<void> {
  isBusy.value = true
  try {
    await request()
    toast.show({ message, tone: 'success' })
    await Promise.all([refresh(), searched.value ? search() : undefined])
  }
  catch (cause) {
    toast.error('操作失败', cause)
  }
  finally {
    isBusy.value = false
  }
}

async function grant(user: { id: number, name: string }, badge: BadgeKey): Promise<void> {
  await change(`已把「${badges[badge].label}」发给 ${user.name}`, async () => {
    await $fetch('/api/admin/badges', { method: 'POST', body: { userId: user.id, badge, note: note.value } })
    note.value = ''
  })
}

async function revoke(item: { userId: number, name: string, badge: string }): Promise<void> {
  await change(`已收回 ${item.name} 的「${badgeLabel(item.badge)}」`, () =>
    $fetch('/api/admin/badges', { method: 'DELETE', query: { userId: item.userId, badge: item.badge } }))
}

function badgeLabel(key: string): string {
  return key in badges ? badges[key as BadgeKey].label : key
}
</script>

<template>
  <div class="grid gap-6">
    <section class="grid gap-3">
      <form class="flex items-center gap-2" @submit.prevent="submitSearch">
        <input v-model="keyword" type="search" class="input flex-1" aria-label="用户 UID 或用户名" placeholder="UID 或用户名">
        <RButton type="submit" :loading="status === 'pending'" :disabled="!keyword.trim()">
          查找
        </RButton>
      </form>
      <AppEmptyState v-if="searchError" failed title="查找失败" @retry="search()" />
      <template v-else-if="searched && found">
        <AppEmptyState v-if="found.items.length === 0" icon="i-jannchie-user-search" title="没有找到用户" />
        <template v-else>
          <input v-model="note" class="input" :maxlength="MAX_BADGE_NOTE_LENGTH" aria-label="备注" placeholder="备注：赞助平台昵称或订单号（选填）">
          <div v-for="item in found.items" :key="item.id" class="flex items-center gap-3">
            <AppAvatar :src="item.image" :name="item.name" />
            <div class="grid min-w-0 flex-1 gap-1">
              <span class="truncate text-sm font-medium">{{ item.name }}</span>
              <span class="num text-xs text-text-3">#{{ item.id }} · {{ formatDateTime(item.createdAt, { fallback: '--' }) }} 注册</span>
              <AppBadges :keys="item.badges" />
            </div>
            <template v-for="badge in grantableBadges" :key="badge">
              <RButton v-if="!item.badges.includes(badge)" size="sm" :disabled="isBusy" @click="grant(item, badge)">
                发放「{{ badges[badge].label }}」
              </RButton>
            </template>
          </div>
        </template>
      </template>
    </section>

    <section>
      <h2 class="group-label">
        已发放
      </h2>
      <span v-if="pending && !grants" class="skeleton mt-3 block h-3" aria-hidden="true" />
      <AppEmptyState v-else-if="error" failed title="发放记录加载失败" @retry="refresh()" />
      <AppEmptyState v-else-if="!grants?.items.length" icon="i-jannchie-heart" title="还没有发放过徽章" />
      <div v-for="item in grants?.items" v-else :key="`${item.userId}-${item.badge}`" class="form-row">
        <div class="grid min-w-0 gap-1">
          <span class="truncate">{{ item.name }} <span class="num text-xs text-text-3">#{{ item.userId }}</span></span>
          <span class="num text-xs text-text-3 break-all">{{ badgeLabel(item.badge) }} · {{ formatDateTime(item.grantedAt, { fallback: '--' }) }}<template v-if="item.note"> · {{ item.note }}</template></span>
        </div>
        <RButton size="sm" variant="ghost" :disabled="isBusy" @click="revoke(item)">
          收回
        </RButton>
      </div>
    </section>
  </div>
</template>
