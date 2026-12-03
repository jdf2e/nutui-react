import React from 'react'

export interface ThemeConfig {
  primaryColor: string
  disabledColor: string
  specialDisabledColor: string
  maskColor: string
  whiteColor: string
  successColor: string
}

/**
 * 组件实际注入的内联色值；为 undefined 表示不注入，交由 CSS 变量取色
 */
export type ThemeColors = { [K in keyof ThemeConfig]: string | undefined }

const defaultTheme: ThemeConfig = {
  primaryColor: '#ff0f23',
  disabledColor: '#c2c4cc',
  specialDisabledColor: '#ffadbe',
  maskColor: 'rgba(0, 0, 0, 0.2)',
  whiteColor: '#ffffff',
  successColor: '#14cc33',
}

export const themeConfig: ThemeConfig = { ...defaultTheme }

type ThemeListener = (theme: ThemeConfig) => void

const themeListeners = new Set<ThemeListener>()

// 业务通过 setTheme 显式设置过的键
const themeOverrides = new Set<keyof ThemeConfig>()

// 缓存不同模式下的计算结果，避免每次组件渲染重复构造对象
let cachedWithDefault: ThemeColors | null = null
let cachedWithoutDefault: ThemeColors | null = null

const invalidateThemeCache = () => {
  cachedWithDefault = null
  cachedWithoutDefault = null
}

/**
 * 订阅主题变化，返回取消订阅函数
 */
export const subscribeTheme = (listener: ThemeListener) => {
  themeListeners.add(listener)
  return () => {
    themeListeners.delete(listener)
  }
}

/**
 * 判断指定主题键是否已被 setTheme 显式覆盖
 */
export const hasThemeOverride = (key: keyof ThemeConfig): boolean =>
  themeOverrides.has(key)

/**
 * 解析组件应注入的内联色值
 *
 * - 被 setTheme 显式设置过的键，所有端都注入内联色值
 * - 未显式设置的键：useDefault 为 true（如 Skyline / 鸿蒙，CSS 无法作用到图标）时
 *   回退到 themeConfig 默认色值；否则返回 undefined，由 CSS 变量取色
 *
 * 优先级：组件 props 显式颜色 > setTheme 设置 > ConfigProvider theme（Skyline/鸿蒙） > CSS 变量 / themeConfig 默认值
 */
export const resolveThemeColors = (useDefault: boolean): ThemeColors => {
  if (useDefault && cachedWithDefault) return cachedWithDefault
  if (!useDefault && cachedWithoutDefault) return cachedWithoutDefault

  const colors = {} as ThemeColors
  ;(Object.keys(defaultTheme) as (keyof ThemeConfig)[]).forEach((key) => {
    colors[key] =
      themeOverrides.has(key) || useDefault ? themeConfig[key] : undefined
  })

  if (useDefault) {
    cachedWithDefault = colors
  } else {
    cachedWithoutDefault = colors
  }

  return colors
}

/**
 * 更新主题配置
 *
 * - 传入的合法键视为业务显式设置，此后所有端都会注入该键的内联色值
 * - 忽略未知键或空/非字符串值，防止破坏默认色兜底
 * - 色值未变且已显式设置过时不做任何通知
 */
export const setTheme = (custom: Partial<ThemeConfig>) => {
  if (!custom || typeof custom !== 'object') return
  const keys = (Object.keys(custom) as (keyof ThemeConfig)[]).filter(
    (key) =>
      Object.prototype.hasOwnProperty.call(defaultTheme, key) &&
      typeof custom[key] === 'string' &&
      custom[key] !== ''
  )
  if (keys.length === 0) return
  const valueChanged = keys.some((key) => custom[key] !== themeConfig[key])
  // 色值未变但首次被显式设置时，取色方式会从 CSS 变量切换为内联注入，同样需要通知
  const overrideChanged = keys.some((key) => !themeOverrides.has(key))
  if (!valueChanged && !overrideChanged) return
  keys.forEach((key) => {
    themeOverrides.add(key)
    themeConfig[key] = custom[key] as string
  })
  invalidateThemeCache()
  themeListeners.forEach((listener) => {
    listener(themeConfig)
  })
}

/**
 * 恢复默认主题并清除 setTheme 的显式设置，
 * 此后非 Skyline / 非鸿蒙端重新交由 CSS 变量取色
 */
export const resetTheme = () => {
  let changed = themeOverrides.size > 0
  themeOverrides.clear()
  invalidateThemeCache()
  ;(Object.keys(defaultTheme) as (keyof ThemeConfig)[]).forEach((key) => {
    if (themeConfig[key] !== defaultTheme[key]) {
      changed = true
      themeConfig[key] = defaultTheme[key]
    }
  })
  if (changed) {
    themeListeners.forEach((listener) => {
      listener(themeConfig)
    })
  }
}

export const renderIconWithColor = (
  icon: React.ReactNode,
  fallbackColor?: string
): React.ReactNode => {
  if (!React.isValidElement(icon)) return icon
  if (
    !fallbackColor ||
    (icon.props as any)?.color ||
    (icon.props as any)?.style?.color
  ) {
    return icon
  }
  return React.cloneElement(icon as React.ReactElement<any>, {
    color: fallbackColor,
  })
}
