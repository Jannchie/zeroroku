// 登录态要等水合后问过接口才知道，在那之前只能先按未登录画：登录用户每次打开页面，
// 顶栏的「登录 / 注册」会换成账号按钮、评论栏的登录入口会换成输入框，旁边的内容跟着挪一下。
// 所以把上次的结果记在 localStorage，首屏内联脚本先写到 <html data-authed>，
// 顶栏和评论栏的 CSS 据此先按登录后的尺寸留位，会话结果回来时不再跳。
const AUTH_KEY = 'zr-authed'
const ACCOUNT_WIDTH_KEY = 'zr-account-w'

/** 放进 <head> 的内联脚本：在首次绘制前还原「上次是登录状态」和账号按钮的宽度 */
export const authBootScript = `try{var d=document.documentElement;if(localStorage.getItem('${AUTH_KEY}')==='1'){d.dataset.authed='';var w=parseInt(localStorage.getItem('${ACCOUNT_WIDTH_KEY}'),10);if(w>0)d.style.setProperty('--zr-account-w',w+'px')}}catch(e){}`

/** 会话结果回来后记下是否登录；accountWidth 是顶栏账号按钮的宽度（带名字的宽屏样式），下次留位用 */
export function rememberAuth(isLoggedIn: boolean, accountWidth?: number): void {
  const root = globalThis.document?.documentElement
  if (root) {
    if (isLoggedIn) {
      root.dataset.authed = ''
    }
    else {
      delete root.dataset.authed
      root.style.removeProperty('--zr-account-w')
    }
  }
  try {
    const storage = globalThis.localStorage
    if (!storage) {
      return
    }
    if (isLoggedIn) {
      storage.setItem(AUTH_KEY, '1')
      if (accountWidth && accountWidth > 0) {
        storage.setItem(ACCOUNT_WIDTH_KEY, String(Math.round(accountWidth)))
      }
    }
    else {
      storage.removeItem(AUTH_KEY)
      storage.removeItem(ACCOUNT_WIDTH_KEY)
    }
  }
  catch {
    // 隐私模式下写不进去：下次照旧按未登录画，只是多跳一下
  }
}
