import { useEffect, useMemo } from 'react'
import { resolveThemeColors, subscribeTheme, ThemeColors } from '@/utils/theme'
import isSkyline from '@/utils/taro/is-skyline'
import { harmony } from '@/utils/taro/platform'
import { useForceUpdate } from '../use-force-update'

/**
 * 获取组件应注入的内联主题色，并在 setTheme 更新后触发重新渲染
 *
 * Skyline 与鸿蒙端由于渲染引擎限制，CSS 变量无法正常作用到图标，
 * 未显式设置时回退到 themeConfig 默认色值；
 * 其他标准 WebView 端返回 undefined，交由 CSS 变量取色（支持暗黑主题与业务自定义变量）
 */
export function useTheme(): ThemeColors {
  const forceUpdate = useForceUpdate()
  // 渲染引擎在组件生命周期内不会变化，挂载时判定一次即可；
  // 此时栈顶页面即组件所在页面，比每次渲染取栈顶更准确
  const useDefault = useMemo(() => isSkyline() || harmony(), [])

  useEffect(() => subscribeTheme(forceUpdate), [forceUpdate])

  // 结果按模式缓存，主题未变化时引用稳定，可直接作为 memo 依赖
  return resolveThemeColors(useDefault)
}
