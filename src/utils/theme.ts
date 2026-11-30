import React from 'react'

export interface ThemeConfig {
  primaryColor: string
  disabledColor: string
  specialDisabledColor: string
  maskColor: string
  whiteColor: string
  successColor: string
}

export const themeConfig: ThemeConfig = {
  primaryColor: '#ff0f23',
  disabledColor: '#c2c4cc',
  specialDisabledColor: '#ffadbe',
  maskColor: 'rgba(0, 0, 0, 0.2)',
  whiteColor: '#ffffff',
  successColor: '#14cc33',
}

type ThemeListener = (theme: ThemeConfig) => void

const themeListeners = new Set<ThemeListener>()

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
 * 更新主题配置；传入的色值与当前完全一致时不做任何通知
 */
export const setTheme = (custom: Partial<ThemeConfig>) => {
  const changed = Object.keys(custom).some(
    (key) =>
      custom[key as keyof ThemeConfig] !== themeConfig[key as keyof ThemeConfig]
  )
  if (!changed) return
  Object.assign(themeConfig, custom)
  themeListeners.forEach((listener) => {
    listener(themeConfig)
  })
}

export const renderIconWithColor = (
  icon: React.ReactNode,
  fallbackColor?: string
): React.ReactNode => {
  if (!React.isValidElement(icon)) return icon
  if (!fallbackColor || (icon.props as any)?.color) return icon
  return React.cloneElement(icon as React.ReactElement<any>, {
    color: fallbackColor,
  })
}
