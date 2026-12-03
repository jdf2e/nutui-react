import { CSSProperties, useEffect, useMemo } from 'react'
import {
  hasThemeOverride,
  resolveThemeColors,
  subscribeTheme,
  ThemeColors,
  ThemeConfig,
} from '@/utils/theme'
import { useConfig } from '@/packages/configprovider/configprovider.taro'
import isSkyline from '@/utils/taro/is-skyline'
import { harmony } from '@/utils/taro/platform'
import { useForceUpdate } from '../use-force-update'

const PROVIDER_TOKEN_MAP: Record<keyof ThemeConfig, string[]> = {
  primaryColor: [
    'nutuiColorPrimary',
    '--nutui-color-primary',
    'nutuiBrand6',
    '--nutui-brand-6',
  ],
  disabledColor: ['nutuiColorTextDisabled', '--nutui-color-text-disabled'],
  specialDisabledColor: [
    'nutuiColorPrimaryDisabledSpecial',
    '--nutui-color-primary-disabled-special',
  ],
  maskColor: [
    'nutuiBlack5',
    '--nutui-black-5',
    'nutuiColorMask',
    '--nutui-color-mask',
  ],
  whiteColor: ['nutuiWhite', '--nutui-white'],
  successColor: [
    'nutuiColorSuccess',
    '--nutui-color-success',
    'nutuiSecondary1',
    '--nutui-secondary-1',
  ],
}

const pickProviderColor = (
  providerTheme: Record<string, any>,
  candidates: string[]
): string | undefined => {
  for (let i = 0; i < candidates.length; i++) {
    const val = providerTheme[candidates[i]]
    if (typeof val === 'string' && val && !val.includes('var(')) {
      return val
    }
  }
  return undefined
}

/**
 * 获取组件应注入的内联主题色，并在 setTheme 更新后触发重新渲染
 *
 * Skyline 与鸿蒙端由于渲染引擎限制，CSS 变量无法正常作用到图标，
 * 未显式调用 setTheme 时优先读取 ConfigProvider theme，再回退到 themeConfig 默认色值；
 * 其他标准 WebView 端返回 undefined，交由 CSS 变量取色（支持暗黑主题与业务自定义变量）
 */
export function useTheme(): ThemeColors {
  const forceUpdate = useForceUpdate()
  const { theme: providerTheme } = useConfig()
  // 渲染引擎在组件生命周期内不会变化，挂载时判定一次即可；
  // 此时栈顶页面即组件所在页面，比每次渲染取栈顶更准确
  const useDefault = useMemo(() => isSkyline() || harmony(), [])
  const baseColors = resolveThemeColors(useDefault)

  useEffect(() => {
    const unsubscribe = subscribeTheme(forceUpdate)
    // 若渲染读取颜色之后、订阅建立之前主题已变更（如父组件在同一次提交的
    // useLayoutEffect 中调用 setTheme），补触发一次重渲染。
    // resolveThemeColors 按模式缓存结果且 setTheme 会清空缓存，引用不同即代表发生过变更
    if (resolveThemeColors(useDefault) !== baseColors) {
      forceUpdate()
    }
    return unsubscribe
  }, [forceUpdate, useDefault, baseColors])

  // 无 ConfigProvider theme 或非默认注入端时，直接返回按模式缓存的对象，引用稳定零额外开销
  return useMemo(() => {
    if (!useDefault || !providerTheme) return baseColors
    let merged: ThemeColors | null = null
    ;(Object.keys(PROVIDER_TOKEN_MAP) as (keyof ThemeConfig)[]).forEach(
      (key) => {
        if (hasThemeOverride(key)) return
        const fromProvider = pickProviderColor(
          providerTheme,
          PROVIDER_TOKEN_MAP[key]
        )
        if (fromProvider && fromProvider !== baseColors[key]) {
          if (!merged) merged = { ...baseColors }
          merged[key] = fromProvider
        }
      }
    )
    return merged || baseColors
  }, [baseColors, useDefault, providerTheme])
}

/**
 * 获取组件自定义 CSS 变量对应的内联色值（仅 Skyline / 鸿蒙端生效）
 */
export function useThemeColor(
  defaultColor: string,
  tokens?: string[],
  style?: CSSProperties
): string | undefined {
  const { theme: providerTheme } = useConfig()
  const useDefault = useMemo(() => isSkyline() || harmony(), [])
  if (!useDefault) return undefined
  return (
    (tokens && style && pickProviderColor(style, tokens)) ||
    (tokens && providerTheme && pickProviderColor(providerTheme, tokens)) ||
    defaultColor
  )
}
