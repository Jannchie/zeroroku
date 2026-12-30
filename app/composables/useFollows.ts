// 当前用户关注了哪些 UP 主，全站共用一份。布局在登录态变化时调 setFollowOwner，按钮只读
export function useFollows() {
  const toast = useAppToast()
  /** 登录用户的 ID，没登录为 null */
  const owner = useState<string | null>('zr-follows-owner', () => null)
  /** 没取到时为 null */
  const mids = useState<string[] | null>('zr-follows', () => null)
  const isLoading = useState('zr-follows-loading', () => false)

  async function load(): Promise<void> {
    const current = owner.value
    isLoading.value = true
    try {
      const response = await $fetch<{ mids: string[] }>('/api/user/follows/mids')
      if (owner.value === current) {
        mids.value = response.mids
      }
    }
    catch (error) {
      console.error('Failed to load follows.', error)
    }
    finally {
      if (owner.value === current) {
        isLoading.value = false
      }
    }
  }

  function setFollowOwner(id: string | null): void {
    if (owner.value === id) {
      return
    }
    owner.value = id
    mids.value = null
    isLoading.value = false
    if (id !== null) {
      void load()
    }
  }

  function isFollowed(mid: string): boolean {
    return mids.value?.includes(mid) ?? false
  }

  async function setFollowed(mid: string, followed: boolean): Promise<void> {
    try {
      await $fetch(`/api/user/follows/${encodeURIComponent(mid)}`, { method: followed ? 'PUT' : 'DELETE' })
    }
    catch (error) {
      toast.error(followed ? '关注失败' : '取消关注失败', error)
      return
    }
    if (mids.value === null) {
      // 之前没取到，补取一次
      await load()
      return
    }
    const others = mids.value.filter(item => item !== mid)
    mids.value = followed ? [mid, ...others] : others
  }

  return { owner, mids, isLoading, setFollowOwner, isFollowed, setFollowed }
}
