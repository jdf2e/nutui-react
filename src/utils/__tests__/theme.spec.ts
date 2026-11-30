import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  themeConfig,
  setTheme,
  renderIconWithColor,
  subscribeTheme,
} from '../theme'

describe('ThemeConfig', () => {
  const defaults: Partial<typeof themeConfig> = {
    primaryColor: '#ff0f23',
    disabledColor: '#c2c4cc',
    specialDisabledColor: '#ffadbe',
    maskColor: 'rgba(0, 0, 0, 0.2)',
    whiteColor: '#ffffff',
    successColor: '#14cc33',
  }

  afterEach(() => {
    setTheme(defaults)
  })

  it('should have default theme colors', () => {
    expect(themeConfig.primaryColor).toBe('#ff0f23')
    expect(themeConfig.disabledColor).toBe('#c2c4cc')
    expect(themeConfig.specialDisabledColor).toBe('#ffadbe')
    expect(themeConfig.maskColor).toBe('rgba(0, 0, 0, 0.2)')
    expect(themeConfig.whiteColor).toBe('#ffffff')
    expect(themeConfig.successColor).toBe('#14cc33')
  })

  it('should update theme colors with setTheme', () => {
    setTheme({ primaryColor: '#10b981' })
    expect(themeConfig.primaryColor).toBe('#10b981')
    // reset back
    setTheme({ primaryColor: '#ff0f23' })
    expect(themeConfig.primaryColor).toBe('#ff0f23')
  })

  it('should inject color into icon element when color is missing', () => {
    const icon = React.createElement('div', { className: 'test-icon' })
    const result = renderIconWithColor(icon, '#ff0f23') as React.ReactElement
    expect(result.props.color).toBe('#ff0f23')
  })

  it('should preserve existing color on icon element', () => {
    const icon = React.createElement('div', { color: 'green' })
    const result = renderIconWithColor(icon, '#ff0f23') as React.ReactElement
    expect(result.props.color).toBe('green')
  })

  it('setTheme 更新色值时通知订阅者，并可取消订阅', () => {
    const listener = vi.fn()
    const unsubscribe = subscribeTheme(listener)

    setTheme({ primaryColor: '#10b981' })
    expect(listener).toHaveBeenCalledTimes(1)
    expect(listener).toHaveBeenLastCalledWith(themeConfig)

    unsubscribe()
    setTheme({ primaryColor: '#0000ff' })
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('setTheme 传入的色值与当前一致时不通知订阅者', () => {
    const listener = vi.fn()
    const unsubscribe = subscribeTheme(listener)

    setTheme({ primaryColor: themeConfig.primaryColor })
    setTheme(defaults)
    expect(listener).not.toHaveBeenCalled()

    // 只有真正变化的键才会触发通知
    setTheme({ ...defaults, maskColor: 'rgba(0, 0, 0, 0.5)' })
    expect(listener).toHaveBeenCalledTimes(1)
    unsubscribe()
  })
})
