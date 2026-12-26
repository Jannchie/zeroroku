import { useToast } from '@roku-ui/vue'

// 库的 useToast 之上加一个「请求失败」：标题说明哪件事失败，第二行用服务端给的原因
export function useAppToast() {
  const { show } = useToast()

  function error(message: string, cause: unknown): number {
    return show({ message, description: getFetchErrorMessage(cause, '请稍后再试。'), tone: 'danger' })
  }

  return { show, error }
}
