/* eslint-disable global-require */
import * as React from 'react'
import { act, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { setTheme, resetTheme } from '@/utils/theme'

// 默认按 Skyline 环境断言；非 Skyline 用例会单独切换为 false
const mockedIsSkyline = vi.hoisted(() => vi.fn(() => true))
vi.mock('@/utils/taro/is-skyline', () => ({
  default: mockedIsSkyline,
  isSkyline: mockedIsSkyline,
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
  default: { getEnv: () => 'WEAPP' },
  getEnv: () => 'WEAPP',
  nextTick: (cb: () => void) => cb(),
}))

// 依赖上方对 @tarojs/components 的 mock，需在 vi.mock 之后引入
// eslint-disable-next-line import/first
import { Radio } from '../radio.taro'

const iconColor = (container: HTMLElement) =>
  container
    .querySelector<HTMLElement>('.nut-radio__icon .nut-icon')
    ?.getAttribute('color') ??
  container
    .querySelector<HTMLElement>('.nut-radio .nut-icon')
    ?.getAttribute('color')

describe('Radio (Taro) 主题响应', () => {
  afterEach(() => {
    mockedIsSkyline.mockReturnValue(true)
    act(() => {
      resetTheme()
    })
  })

  it('选中态图标跟随主题色，并在 setTheme 后更新', () => {
    const { container } = render(<Radio checked />)
    expect(iconColor(container)).toBe('#ff0f23')

    act(() => {
      setTheme({ primaryColor: '#10b981' })
    })
    expect(iconColor(container)).toBe('#10b981')
  })

  it('禁用选中态使用 specialDisabledColor 并响应主题更新', () => {
    const { container } = render(<Radio checked disabled />)
    expect(iconColor(container)).toBe('#ffadbe')

    act(() => {
      setTheme({ specialDisabledColor: '#0000ff' })
    })
    expect(iconColor(container)).toBe('#0000ff')
  })

  it('未选中态使用 disabledColor 并响应主题更新', () => {
    const { container } = render(<Radio />)
    expect(iconColor(container)).toBe('#c2c4cc')

    act(() => {
      setTheme({ disabledColor: '#123456' })
    })
    expect(iconColor(container)).toBe('#123456')
  })

  it('非 Skyline 端默认不注入内联颜色（交由 CSS 变量），setTheme 后才注入', () => {
    mockedIsSkyline.mockReturnValue(false)
    const { container } = render(<Radio checked />)
    expect(iconColor(container)).toBeNull()

    act(() => {
      setTheme({ primaryColor: '#10b981' })
    })
    expect(iconColor(container)).toBe('#10b981')
  })

  it('未选中态自定义 icon 保留 nut-radio-icon 基础类，禁用未选中态统一渲染内置禁用图标', () => {
    const { container, rerender } = render(
      <Radio icon={<span data-testid="custom-icon" className="biz-icon" />} />
    )
    const customEl = container.querySelector<HTMLElement>(
      '[data-testid="custom-icon"]'
    )!

    expect(customEl.className).toContain('biz-icon')
    expect(customEl.className).toContain('nut-radio-icon')
    expect(customEl.className).not.toContain('nut-radio-icon-checked')
    expect(customEl.getAttribute('color')).toBe('#c2c4cc')

    rerender(
      <Radio
        disabled
        icon={<span data-testid="custom-icon" className="biz-icon" />}
      />
    )
    expect(container.querySelector('[data-testid="custom-icon"]')).toBeNull()
    const disabledIcon = container.querySelector<HTMLElement>('.nut-icon')!
    expect(disabledIcon.className).toContain('nut-radio-icon-disabled')
    expect(disabledIcon.getAttribute('color')).toBe('#c2c4cc')
  })

  it('选中态自定义 activeIcon：Skyline 跳过圆点阴影类，非 Skyline 保留选中与禁用类', () => {
    const { container, unmount } = render(
      <Radio
        checked
        activeIcon={<span data-testid="custom-active" className="biz-active" />}
      />
    )
    const skylineEl = container.querySelector<HTMLElement>(
      '[data-testid="custom-active"]'
    )!
    expect(skylineEl.className).toBe('biz-active')
    expect(skylineEl.getAttribute('color')).toBe('#ff0f23')
    unmount()

    mockedIsSkyline.mockReturnValue(false)
    const { container: webContainer } = render(
      <Radio
        checked
        disabled
        activeIcon={<span data-testid="custom-active" className="biz-active" />}
      />
    )
    const webEl = webContainer.querySelector<HTMLElement>(
      '[data-testid="custom-active"]'
    )!
    expect(webEl.className).toContain('biz-active')
    expect(webEl.className).toContain('nut-radio-icon-checked')
    expect(webEl.className).toContain('nut-radio-icon-disabled')
    expect(webEl.getAttribute('color')).toBeNull()
  })
})
