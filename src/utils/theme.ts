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

export const setTheme = (custom: Partial<ThemeConfig>) => {
  Object.assign(themeConfig, custom)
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
