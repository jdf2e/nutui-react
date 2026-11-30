/* eslint-disable global-require */
import * as React from 'react'
import { act, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { setTheme, resetTheme } from '@/utils/theme'

// 默认按 Skyline 环境、非鸿蒙端断言；其余用例会单独切换
const mockedIsSkyline = vi.hoisted(() => vi.fn(() => true))
const mockedHarmony = vi.hoisted(() => vi.fn(() => false))
vi.mock('@/utils/taro/is-skyline', () => ({
  default: mockedIsSkyline,
  isSkyline: mockedIsSkyline,
}))
vi.mock('@/utils/taro/platform', () => ({
  harmony: mockedHarmony,
}))

const { MockView, MockText } = vi.hoisted(() => {
  const React = require('react')
  const passThrough = (tag: string) => {
    const Comp = React.forwardRef(({ children, ...props }: any, ref: any) =>
      React.createElement(tag, { ...props, ref }, children)
    )
    Comp.displayName = `Mock${tag}`
    return Comp
  }
  return { MockView: passThrough('div'), MockText: passThrough('span') }
})

vi.mock('@tarojs/components', () => ({
  View: MockView,
  Text: MockText,
}))
vi.mock('@tarojs/taro', () => ({
  getEnv: () => 'WEAPP',
  nextTick: (cb: () => void) => cb(),
}))

// 依赖上方对 @tarojs/components 的 mock，需在 vi.mock 之后引入
// eslint-disable-next-line import/first
import { TrendArrow } from '../trendarrow.taro'

describe('TrendArrow (Taro) 主题响应', () => {
  afterEach(() => {
    mockedIsSkyline.mockReturnValue(true)
    mockedHarmony.mockReturnValue(false)
    act(() => {
      resetTheme()
    })
  })

  it('未传 riseColor/dropColor 时跟随主题，并在 setTheme 后更新', () => {
    const { container } = render(<TrendArrow value={12.325} />)
    const value = () =>
      container.querySelector<HTMLElement>('.nut-trendarrow-value')
    const icon = () =>
      container.querySelector<HTMLElement>('.nut-trendarrow .nut-icon')

    expect(value()?.style.color).toBe('#ff0f23')
    expect(icon()?.getAttribute('color')).toBe('#ff0f23')

    act(() => {
      setTheme({ primaryColor: '#10b981' })
    })

    expect(value()?.style.color).toBe('#10b981')
    expect(icon()?.getAttribute('color')).toBe('#10b981')
  })

  it('下跌态 dropColor 跟随主题 successColor', () => {
    const { container } = render(<TrendArrow value={-12.325} />)
    const value = () =>
      container.querySelector<HTMLElement>('.nut-trendarrow-value')
    const icon = () =>
      container.querySelector<HTMLElement>('.nut-trendarrow .nut-icon')

    expect(value()?.style.color).toBe('#14cc33')
    expect(icon()?.getAttribute('color')).toBe('#14cc33')

    act(() => {
      setTheme({ successColor: '#0000ff' })
    })

    expect(value()?.style.color).toBe('#0000ff')
    expect(icon()?.getAttribute('color')).toBe('#0000ff')
  })

  it('显式传入的 riseColor 不被主题覆盖', () => {
    const { container } = render(<TrendArrow value={12.325} riseColor="pink" />)
    act(() => {
      setTheme({ primaryColor: '#10b981' })
    })
    expect(
      container.querySelector<HTMLElement>('.nut-trendarrow-value')?.style.color
    ).toBe('pink')
  })

  it('非 Skyline 端未显式设置主题色时沿用 CSS 变量取色，setTheme 后才注入', () => {
    mockedIsSkyline.mockReturnValue(false)
    const { container } = render(<TrendArrow value={12.325} />)
    const value = () =>
      container.querySelector<HTMLElement>('.nut-trendarrow-value')
    const icon = () =>
      container.querySelector<HTMLElement>('.nut-trendarrow .nut-icon')

    expect(value()?.style.color).toBe('var(--nutui-brand-6)')
    expect(icon()?.getAttribute('color')).toBe('var(--nutui-brand-6)')

    act(() => {
      setTheme({ primaryColor: '#10b981' })
    })
    expect(value()?.style.color).toBe('#10b981')
    expect(icon()?.getAttribute('color')).toBe('#10b981')
  })

  it('鸿蒙端未显式设置主题色时沿用 themeConfig 默认色值', () => {
    mockedIsSkyline.mockReturnValue(false)
    mockedHarmony.mockReturnValue(true)
    const { container } = render(<TrendArrow value={-12.325} />)
    expect(
      container.querySelector<HTMLElement>('.nut-trendarrow-value')?.style.color
    ).toBe('#14cc33')
  })
})
