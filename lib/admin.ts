// 站长的 UID。页面用它决定是否显示管理入口，接口用它把关（server/utils/admin.ts）
export const ADMIN_UID = 1

export function isAdminUid(uid: unknown): boolean {
  return Number(uid) === ADMIN_UID
}
