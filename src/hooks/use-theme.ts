import { useEffect } from 'react'
import { subscribeTheme, themeConfig } from '@/utils/theme'
import { useForceUpdate } from './use-force-update'

/**
 * 读取运行时主题配置，并在 setTheme 调用后触发组件重新渲染
 */
export function useTheme() {
  const forceUpdate = useForceUpdate()

  useEffect(() => subscribeTheme(forceUpdate), [forceUpdate])

  return themeConfig
}
