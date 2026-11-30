import { onMounted } from 'vue'

// 应用外壳的界面状态：侧栏折叠、右侧面板、窄屏抽屉、命令面板。
// 折叠与面板开合记在 localStorage，并同步到 <html data-nav / data-panel>，
// 布局宽度由 CSS 读这两个属性决定——首屏内联脚本先写好属性，避免加载后跳一下。
export type ShellPanelTab = 'comments' | 'sponsors'

const NAV_KEY = 'zr-nav-collapsed'
const PANEL_KEY = 'zr-panel-open'
const DOCK_QUERY = '(min-width: 1280px)'
let isInitialized = false

/** 放进 <head> 的内联脚本：在首次绘制前还原侧栏 / 面板状态 */
export const shellBootScript = `try{var d=document.documentElement;if(localStorage.getItem('${NAV_KEY}')==='1')d.dataset.nav='collapsed';if(localStorage.getItem('${PANEL_KEY}')==='0')d.dataset.panel='closed'}catch(e){}`

function readFlag(key: string, fallback: boolean): boolean {
  try {
    const stored = globalThis.localStorage?.getItem(key)
    if (stored === '1') {
      return true
    }
    if (stored === '0') {
      return false
    }
  }
  catch {
    // 隐私模式下 localStorage 可能不可用，退回默认值
  }
  return fallback
}

function writeFlag(key: string, value: boolean): void {
  try {
    globalThis.localStorage?.setItem(key, value ? '1' : '0')
  }
  catch {
    // 同上，写不进去就只在本次会话生效
  }
}

export function useAppShell() {
  const navCollapsed = useState<boolean>('zr-shell-nav-collapsed', () => false)
  const panelOpen = useState<boolean>('zr-shell-panel-open', () => true)
  const panelTab = useState<ShellPanelTab>('zr-shell-panel-tab', () => 'comments')
  // 窄屏下侧栏、右侧面板都变成抽屉，开合不记忆
  const navDrawerOpen = useState<boolean>('zr-shell-nav-drawer', () => false)
  const panelDrawerOpen = useState<boolean>('zr-shell-panel-drawer', () => false)
  const paletteOpen = useState<boolean>('zr-shell-palette', () => false)
  // 视口够宽（≥1280）时右侧面板停靠在内容旁边，否则是抽屉
  const panelDocked = useState<boolean>('zr-shell-panel-docked', () => true)

  function applyAttributes(): void {
    const root = globalThis.document?.documentElement
    if (!root) {
      return
    }
    if (navCollapsed.value) {
      root.dataset.nav = 'collapsed'
    }
    else {
      delete root.dataset.nav
    }
    if (panelOpen.value) {
      delete root.dataset.panel
    }
    else {
      root.dataset.panel = 'closed'
    }
  }

  function setNavCollapsed(value: boolean): void {
    navCollapsed.value = value
    writeFlag(NAV_KEY, value)
    applyAttributes()
  }

  function setPanelOpen(value: boolean): void {
    panelOpen.value = value
    writeFlag(PANEL_KEY, value)
    applyAttributes()
  }

  /** 顶栏 / 标签栏的面板按钮：宽屏切换停靠面板，窄屏开合抽屉；带 tab 时先切到那一页 */
  function togglePanel(tab?: ShellPanelTab): void {
    const switching = tab !== undefined && tab !== panelTab.value
    if (tab) {
      panelTab.value = tab
    }
    if (panelDocked.value) {
      setPanelOpen(switching ? true : !panelOpen.value)
      return
    }
    panelDrawerOpen.value = switching ? true : !panelDrawerOpen.value
    if (panelDrawerOpen.value) {
      navDrawerOpen.value = false
    }
  }

  function closeDrawers(): void {
    navDrawerOpen.value = false
    panelDrawerOpen.value = false
  }

  function openPalette(): void {
    closeDrawers()
    paletteOpen.value = true
  }

  onMounted(() => {
    if (isInitialized) {
      return
    }
    isInitialized = true
    navCollapsed.value = readFlag(NAV_KEY, false)
    panelOpen.value = readFlag(PANEL_KEY, true)
    applyAttributes()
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
    panelTab,
    panelDocked,
    navDrawerOpen,
    panelDrawerOpen,
    paletteOpen,
    setNavCollapsed,
    setPanelOpen,
    togglePanel,
    closeDrawers,
    openPalette,
  }
}
