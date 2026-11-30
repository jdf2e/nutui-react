/* eslint-disable global-require */
import * as React from 'react'
import { act, render } from '@testing-library/react'
import '@testing-library/jest-dom'
import { afterEach, describe, expect, it } from 'vitest'
import { setTheme, resetTheme } from '@/utils/theme'

// 默认按 Skyline 环境断言；非 Skyline 用例会单独切换为 false
const mockedIsSkyline = vi.hoisted(() => vi.fn(() => true))
vi.mock('@/utils/taro/is-skyline', () => ({
  default: mockedIsSkyline,
  isSkyline: mockedIsSkyline,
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
  default: { getEnv: () => 'WEAPP' },
  getEnv: () => 'WEAPP',
  nextTick: (cb: () => void) => cb(),
}))
vi.mock('@/utils/taro/px-transform', () => ({
  pxTransform: (v: unknown) => v,
}))
vi.mock('@/utils/taro/platform', () => ({
  harmony: () => false,
}))

// 依赖上方对 @tarojs/components 的 mock，需在 vi.mock 之后引入
// eslint-disable-next-line import/first
import { Tabbar } from '../tabbar.taro'
// eslint-disable-next-line import/first
import { TabbarItem } from '../../tabbaritem/tabbaritem.taro'

const MockIcon = ({ color }: { color?: string }) => (
  <i className="nut-icon" color={color} />
)

describe('TabbarItem (Taro) 主题响应', () => {
  afterEach(() => {
    mockedIsSkyline.mockReturnValue(true)
    act(() => {
      resetTheme()
    })
  })

  it('激活项标题与图标默认使用主题色，并在 setTheme 后更新', () => {
    const { container } = render(
      <Tabbar defaultValue={0}>
        <TabbarItem icon={<MockIcon />} title="首页" />
        <TabbarItem icon={<MockIcon />} title="我的" />
      </Tabbar>
    )
    const items = () =>
      container.querySelectorAll<HTMLElement>('.nut-tabbar-item')
    const titleColor = (i: number) =>
      items()
        [i].querySelector<HTMLElement>('.nut-tabbar-item-text')
        ?.getAttribute('style')
    const iconColor = (i: number) =>
      items()[i].querySelector<HTMLElement>('.nut-icon')?.getAttribute('color')

    expect(items()[0]).toHaveClass('nut-tabbar-item-active')
    expect(titleColor(0)).toContain('color: #ff0f23')
    expect(iconColor(0)).toBe('#ff0f23')

    act(() => {
      setTheme({ primaryColor: '#10b981' })
    })

    expect(titleColor(0)).toContain('color: #10b981')
    expect(iconColor(0)).toBe('#10b981')
  })

  it('显式 activeColor 优先于主题色', () => {
    const { container } = render(
      <Tabbar defaultValue={0} activeColor="blue">
        <TabbarItem icon={<MockIcon />} title="首页" />
      </Tabbar>
    )
    act(() => {
      setTheme({ primaryColor: '#10b981' })
    })
    const item = container.querySelector<HTMLElement>('.nut-tabbar-item')
    expect(item?.getAttribute('style')).toContain('color: blue')
    expect(
      item
        ?.querySelector<HTMLElement>('.nut-tabbar-item-text')
        ?.getAttribute('style')
    ).toContain('color: blue')
    expect(
      item?.querySelector<HTMLElement>('.nut-icon')?.getAttribute('color')
    ).toBe('blue')
  })

  it('非 Skyline 端默认不注入内联颜色（交由 CSS 变量），setTheme 后才注入', () => {
    mockedIsSkyline.mockReturnValue(false)
    const { container } = render(
      <Tabbar defaultValue={0}>
        <TabbarItem icon={<MockIcon />} title="首页" />
      </Tabbar>
    )
    const item = () =>
      container.querySelector<HTMLElement>('.nut-tabbar-item') as HTMLElement

    expect(
      item()
        .querySelector<HTMLElement>('.nut-tabbar-item-text')
        ?.getAttribute('style')
    ).toBeNull()
    expect(
      item().querySelector<HTMLElement>('.nut-icon')?.getAttribute('color')
    ).toBeNull()

    act(() => {
      setTheme({ primaryColor: '#10b981' })
    })

    expect(
      item()
        .querySelector<HTMLElement>('.nut-tabbar-item-text')
        ?.getAttribute('style')
    ).toContain('color: #10b981')
    expect(
      item().querySelector<HTMLElement>('.nut-icon')?.getAttribute('color')
    ).toBe('#10b981')
  })
})
