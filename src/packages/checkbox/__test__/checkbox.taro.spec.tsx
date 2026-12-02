/* eslint-disable global-require */
import * as React from 'react'
import { act, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { setTheme, resetTheme } from '@/utils/theme'

// 默认按 Skyline 环境断言；非 Skyline 用例会单独切换为 false
const mockedIsSkyline = vi.hoisted(() => vi.fn(() => true))
const mockedHarmony = vi.hoisted(() => vi.fn(() => false))
vi.mock('@/utils/taro/is-skyline', () => ({
  default: mockedIsSkyline,
  isSkyline: mockedIsSkyline,
}))
vi.mock('@/utils/taro/platform', () => ({
  harmony: mockedHarmony,
}))

const { MockView } = vi.hoisted(() => {
  const React = require('react')
  const Comp = React.forwardRef(({ children, ...props }: any, ref: any) =>
    React.createElement('div', { ...props, ref }, children)
  )
  Comp.displayName = 'MockView'
  return { MockView: Comp }
})

vi.mock('@tarojs/components', () => ({
  View: MockView,
}))
vi.mock('@tarojs/taro', () => ({
  getEnv: () => 'WEAPP',
  nextTick: (cb: () => void) => cb(),
}))

// 依赖上方对 @tarojs/components 的 mock，需在 vi.mock 之后引入
// eslint-disable-next-line import/first
import { Checkbox } from '../checkbox.taro'
// eslint-disable-next-line import/first
import { ConfigProvider } from '@/packages/configprovider/configprovider.taro'

const iconColor = (container: HTMLElement) =>
  container
    .querySelector<HTMLElement>('.nut-checkbox .nut-icon')
    ?.getAttribute('color')

describe('Checkbox (Taro) 主题响应', () => {
  afterEach(() => {
    mockedIsSkyline.mockReturnValue(true)
    mockedHarmony.mockReturnValue(false)
    act(() => {
      resetTheme()
    })
  })

  it('选中态图标跟随主题色，并在 setTheme 后更新', () => {
    const { container } = render(<Checkbox checked />)
    expect(iconColor(container)).toBe('#ff0f23')

    act(() => {
      setTheme({ primaryColor: '#10b981' })
    })
    expect(iconColor(container)).toBe('#10b981')
  })

  it('禁用选中态使用 specialDisabledColor 并响应主题更新', () => {
    const { container } = render(<Checkbox checked disabled />)
    expect(iconColor(container)).toBe('#ffadbe')

    act(() => {
      setTheme({ specialDisabledColor: '#0000ff' })
    })
    expect(iconColor(container)).toBe('#0000ff')
  })

  it('未选中态使用 disabledColor 并响应主题更新', () => {
    const { container } = render(<Checkbox />)
    expect(iconColor(container)).toBe('#c2c4cc')

    act(() => {
      setTheme({ disabledColor: '#123456' })
    })
    expect(iconColor(container)).toBe('#123456')
  })

  it('非 Skyline 端默认不注入内联颜色（交由 CSS 变量），setTheme 后才注入', () => {
    mockedIsSkyline.mockReturnValue(false)
    const { container } = render(<Checkbox checked />)
    expect(iconColor(container)).toBeNull()

    act(() => {
      setTheme({ primaryColor: '#10b981' })
    })
    expect(iconColor(container)).toBe('#10b981')
  })

  it('鸿蒙端（非 Skyline）未显式设置时沿用默认色值注入内联颜色', () => {
    mockedIsSkyline.mockReturnValue(false)
    mockedHarmony.mockReturnValue(true)
    const { container } = render(<Checkbox checked />)
    expect(iconColor(container)).toBe('#ff0f23')
  })

  it('禁用态统一渲染内置禁用图标，与 H5 行为保持一致', () => {
    mockedIsSkyline.mockReturnValue(false)
    const { container } = render(
      <Checkbox
        checked
        disabled
        activeIcon={<span data-testid="custom-active" />}
      />
    )
    expect(container.querySelector('[data-testid="custom-active"]')).toBeNull()
    expect(
      container.querySelector(
        '.nut-checkbox-icon-checked.nut-checkbox-icon-disabled'
      )
    ).toBeTruthy()
  })

  it('Skyline 下读取 ConfigProvider theme 兜底，且 setTheme 优先级更高', () => {
    const { container } = render(
      <ConfigProvider theme={{ nutuiColorPrimary: '#722ed1' }}>
        <Checkbox checked />
      </ConfigProvider>
    )
    expect(iconColor(container)).toBe('#722ed1')

    act(() => {
      setTheme({ primaryColor: '#10b981' })
    })
    expect(iconColor(container)).toBe('#10b981')
  })

  it('父组件在 useLayoutEffect 中调用 setTheme 时子组件也能同步更新', () => {
    const Parent = () => {
      React.useLayoutEffect(() => {
        setTheme({ primaryColor: '#ef4444' })
      }, [])
      return <Checkbox checked />
    }
    const { container } = render(<Parent />)
    expect(iconColor(container)).toBe('#ef4444')
  })
})
