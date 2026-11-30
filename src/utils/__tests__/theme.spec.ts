import React from 'react'
import { describe, expect, it } from 'vitest'
import { themeConfig, setTheme, renderIconWithColor } from '../theme'

describe('ThemeConfig', () => {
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
})
