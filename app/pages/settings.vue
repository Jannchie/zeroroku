<script setup lang="ts">
import type { SchemeMode, SegmentedOption } from '@roku-ui/vue'
import { hotkeyLabel, RSegmented, RSwitch, useScheme } from '@roku-ui/vue'
import { computed, onMounted, ref } from 'vue'

useSeoMeta({ title: '设置' })

const { mode } = useScheme()
const { showSponsorsSidebar, setShowSponsorsSidebar } = useSponsorSidebar()
const { navCollapsed, panelOpen, trendGreenUp, setNavCollapsed, setPanelOpen, setTrendGreenUp } = useAppShell()

const schemeOptions: SegmentedOption<SchemeMode>[] = [
  { value: 'system', label: '跟随系统' },
  { value: 'light', label: '日间' },
  { value: 'dark', label: '夜间' },
]

const trendOptions = [
  { value: 'red-up', label: '红涨绿跌' },
  { value: 'green-up', label: '绿涨红跌' },
] as const

// 当前主题和按键写法要到浏览器里才知道
const isMounted = ref(false)
onMounted(() => {
  isMounted.value = true
})
const schemeModel = computed({
  get: () => (isMounted.value ? mode.value : null),
  set: (value) => {
    if (value) {
      mode.value = value
    }
  },
})

const trendModel = computed<typeof trendOptions[number]['value'] | null>({
  get: () => (trendGreenUp.value ? 'green-up' : 'red-up'),
  set: value => setTrendGreenUp(value === 'green-up'),
})

const collapseModel = computed({ get: () => navCollapsed.value, set: setNavCollapsed })
const panelModel = computed({ get: () => panelOpen.value, set: setPanelOpen })
const sponsorModel = computed({ get: () => showSponsorsSidebar.value, set: setShowSponsorsSidebar })

const shortcuts = [
  { label: '搜索与命令', keys: 'mod+k' },
  { label: '发送评论', keys: 'mod+enter' },
]
</script>

<template>
  <AppPage title="设置" reading>
    <section class="section">
      <h2 class="section-title">
        外观
      </h2>
      <div class="form-row">
        <span>主题</span>
        <RSegmented v-model="schemeModel" :options="schemeOptions" label="主题" size="sm" />
      </div>
      <div class="form-row">
        <span>涨跌颜色</span>
        <RSegmented v-model="trendModel" :options="trendOptions" label="涨跌颜色" size="sm" />
      </div>
      <!-- 侧栏和停靠的评论栏只在宽屏上有 -->
      <label class="form-row max-md:hidden">
        收起侧栏
        <RSwitch v-model="collapseModel" label="收起侧栏" />
      </label>
      <label class="form-row max-xl:hidden">
        显示评论栏
        <RSwitch v-model="panelModel" label="显示评论栏" />
      </label>
      <label class="form-row">
        评论栏里显示赞助者
        <RSwitch v-model="sponsorModel" label="评论栏里显示赞助者" />
      </label>
    </section>
    <section class="section max-md:hidden">
      <h2 class="section-title">
        快捷键
      </h2>
      <div v-for="item in shortcuts" :key="item.keys" class="form-row">
        <span>{{ item.label }}</span>
        <kbd class="kbd">{{ isMounted ? hotkeyLabel(item.keys) : '' }}</kbd>
      </div>
    </section>
  </AppPage>
</template>
