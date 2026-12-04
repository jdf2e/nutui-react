import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  themeConfig,
  setTheme,
  resetTheme,
  resolveThemeColors,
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
    resetTheme()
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

  it('should preserve existing style.color on icon element without injecting color', () => {
    const icon = React.createElement('div', { style: { color: '#00ff00' } })
    const result = renderIconWithColor(icon, '#ff0f23') as React.ReactElement
    expect(result.props.color).toBeUndefined()
    expect(result.props.style.color).toBe('#00ff00')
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

  it('setTheme 首次显式设置默认色值时通知一次，之后传入相同色值不再通知', () => {
    const listener = vi.fn()
    const unsubscribe = subscribeTheme(listener)

    // 色值未变，但取色方式从 CSS 变量切换为内联注入，需要通知
    setTheme({ primaryColor: themeConfig.primaryColor })
    expect(listener).toHaveBeenCalledTimes(1)

    // 其余键首次显式设置同样通知一次
    setTheme(defaults)
    expect(listener).toHaveBeenCalledTimes(2)

    // 已显式设置且色值未变，不再通知
    setTheme(defaults)
    expect(listener).toHaveBeenCalledTimes(2)

    // 只有真正变化的键才会触发通知
    setTheme({ ...defaults, maskColor: 'rgba(0, 0, 0, 0.5)' })
    expect(listener).toHaveBeenCalledTimes(3)
    unsubscribe()
  })

  it('未显式设置时：仅 useDefault 为 true 才注入默认色值', () => {
    const cssDriven = resolveThemeColors(false)
    expect(Object.values(cssDriven)).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
    ])

    expect(resolveThemeColors(true)).toEqual(defaults)
  })

  it('setTheme 设置过的键在所有端都注入内联色值，未设置的键不受影响', () => {
    setTheme({ primaryColor: '#10b981' })

    const cssDriven = resolveThemeColors(false)
    expect(cssDriven.primaryColor).toBe('#10b981')
    expect(cssDriven.disabledColor).toBeUndefined()
    expect(cssDriven.successColor).toBeUndefined()

    expect(resolveThemeColors(true)).toEqual({
      ...defaults,
      primaryColor: '#10b981',
    })
  })

  it('setTheme 传入与默认值相同的色值也视为显式设置', () => {
    setTheme({ maskColor: defaults.maskColor })
    expect(resolveThemeColors(false).maskColor).toBe(defaults.maskColor)
  })

  it('resetTheme 恢复默认色值并清除显式设置，仅在发生变化时通知', () => {
    const listener = vi.fn()
    const unsubscribe = subscribeTheme(listener)

    resetTheme()
    expect(listener).not.toHaveBeenCalled()

    setTheme({ primaryColor: '#10b981' })
    resetTheme()

    expect(themeConfig).toEqual(defaults)
    expect(resolveThemeColors(false).primaryColor).toBeUndefined()
    expect(listener).toHaveBeenCalledTimes(2)
    unsubscribe()
  })

  it('resolveThemeColors 在未更新主题时返回缓存的同一对象引用，更新后重新计算', () => {
    const first = resolveThemeColors(false)
    const second = resolveThemeColors(false)
    expect(first).toBe(second)

    const firstDefault = resolveThemeColors(true)
    const secondDefault = resolveThemeColors(true)
    expect(firstDefault).toBe(secondDefault)

    setTheme({ primaryColor: '#10b981' })
    const afterSet = resolveThemeColors(false)
    expect(afterSet).not.toBe(first)
    expect(afterSet.primaryColor).toBe('#10b981')
  })

  it('setTheme 忽略未知键、空串与 undefined，不破坏默认兜底且不通知', () => {
    const listener = vi.fn()
    const unsubscribe = subscribeTheme(listener)

    setTheme({
      primaryColor: undefined,
      disabledColor: '',
      unknownKey: '#000',
    } as any)

    expect(listener).not.toHaveBeenCalled()
    expect(themeConfig.primaryColor).toBe('#ff0f23')
    expect(themeConfig.disabledColor).toBe('#c2c4cc')
    expect((themeConfig as any).unknownKey).toBeUndefined()
    expect(resolveThemeColors(false).primaryColor).toBeUndefined()
    unsubscribe()
  })
})
