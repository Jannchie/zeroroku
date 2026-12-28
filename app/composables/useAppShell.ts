import { onMounted } from 'vue'

// 应用外壳的界面状态：侧栏折叠、评论栏、命令面板、涨跌配色。侧栏在手机上的抽屉由库的 useSidebar 管。
// 折叠、评论栏开合和配色记在 localStorage，并同步到 <html data-nav / data-panel / data-trend>，样式由 CSS 读这些属性决定：
// 首屏内联脚本先写好属性，避免加载后跳一下
export type ShellPanelTab = 'comments' | 'sponsors'

const NAV_KEY = 'zr-nav-collapsed'
const PANEL_KEY = 'zr-panel-open'
const AUTH_KEY = 'zr-authed'
const TREND_KEY = 'zr-trend-green-up'
const DOCK_QUERY = '(min-width: 1280px)'
let isInitialized = false

/** 放进 <head> 的内联脚本：在首次绘制前还原侧栏、评论栏、涨跌配色，以及「上次是登录状态」 */
export const shellBootScript = `try{var d=document.documentElement;if(localStorage.getItem('${NAV_KEY}')==='1')d.dataset.nav='collapsed';if(localStorage.getItem('${PANEL_KEY}')==='0')d.dataset.panel='closed';if(localStorage.getItem('${TREND_KEY}')==='1')d.dataset.trend='green-up';if(localStorage.getItem('${AUTH_KEY}')==='1')d.dataset.authed=''}catch(e){}`

function readFlag(key: string): string | null {
  try {
    return globalThis.localStorage?.getItem(key) ?? null
  }
  catch {
    // 隐私模式下 localStorage 可能不可用，退回默认值
    return null
  }
}

function writeFlag(key: string, value: boolean): void {
  try {
    globalThis.localStorage?.setItem(key, value ? '1' : '0')
  }
  catch {
    // 同上，写不进去就只在本次会话生效
  }
}

function setRootFlag(name: string, value: string | null): void {
  const root = globalThis.document?.documentElement
  if (!root) {
    return
  }
  if (value === null) {
    delete root.dataset[name]
  }
  else {
    root.dataset[name] = value
  }
}

/** 会话结果回来后记下是否登录：下次打开时，评论栏在结果回来前先按它留位，列表不被顶下去 */
export function rememberAuth(isLoggedIn: boolean): void {
  setRootFlag('authed', isLoggedIn ? '' : null)
  writeFlag(AUTH_KEY, isLoggedIn)
}

export function useAppShell() {
  const navCollapsed = useState<boolean>('zr-shell-nav-collapsed', () => false)
  const panelOpen = useState<boolean>('zr-shell-panel-open', () => true)
  // 默认红涨绿跌（国内习惯），打开后是绿涨红跌
  const trendGreenUp = useState<boolean>('zr-shell-trend-green-up', () => false)
  const panelTab = useState<ShellPanelTab>('zr-shell-panel-tab', () => 'comments')
  // 窗口够宽（≥1280）时评论栏停靠在内容旁边，否则是抽屉；抽屉的开合不记忆
  const panelDocked = useState<boolean>('zr-shell-panel-docked', () => true)
  const panelDrawerOpen = useState<boolean>('zr-shell-panel-drawer', () => false)
  const paletteOpen = useState<boolean>('zr-shell-palette', () => false)

  function setNavCollapsed(value: boolean): void {
    navCollapsed.value = value
    writeFlag(NAV_KEY, value)
    setRootFlag('nav', value ? 'collapsed' : null)
  }

  function setPanelOpen(value: boolean): void {
    panelOpen.value = value
    writeFlag(PANEL_KEY, value)
    setRootFlag('panel', value ? null : 'closed')
  }

  function setTrendGreenUp(value: boolean): void {
    trendGreenUp.value = value
    writeFlag(TREND_KEY, value)
    setRootFlag('trend', value ? 'green-up' : null)
  }

  /** 宽屏开合停靠的评论栏，窄屏打开抽屉 */
  function togglePanel(): void {
    if (panelDocked.value) {
      setPanelOpen(!panelOpen.value)
      return
    }
    panelDrawerOpen.value = !panelDrawerOpen.value
  }

  function showComments(): void {
    panelTab.value = 'comments'
    if (panelDocked.value) {
      setPanelOpen(true)
      return
    }
    panelDrawerOpen.value = true
  }

  onMounted(() => {
    if (isInitialized) {
      return
    }
    isInitialized = true
    navCollapsed.value = readFlag(NAV_KEY) === '1'
    panelOpen.value = readFlag(PANEL_KEY) !== '0'
    trendGreenUp.value = readFlag(TREND_KEY) === '1'
    const media = globalThis.matchMedia?.(DOCK_QUERY)
    if (media) {
      panelDocked.value = media.matches
      media.addEventListener('change', (event) => {
        panelDocked.value = event.matches
        if (event.matches) {
          panelDrawerOpen.value = false
        }
      })
    }
  })

  return {
    navCollapsed,
    panelOpen,
    trendGreenUp,
    panelTab,
    panelDocked,
    panelDrawerOpen,
    paletteOpen,
    setNavCollapsed,
    setPanelOpen,
    setTrendGreenUp,
    togglePanel,
    showComments,
  }
}
