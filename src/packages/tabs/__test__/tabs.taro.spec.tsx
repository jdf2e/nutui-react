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

const { MockView, MockScrollView } = vi.hoisted(() => {
  const React = require('react')
  const passThrough = (tag: string) => {
    const Comp = React.forwardRef(({ children, ...props }: any, ref: any) =>
      React.createElement(tag, { ...props, ref }, children)
    )
    Comp.displayName = `Mock${tag}`
    return Comp
  }
  return {
    MockView: passThrough('div'),
    MockScrollView: passThrough('div'),
  }
})

vi.mock('@tarojs/components', () => ({
  View: MockView,
  ScrollView: MockScrollView,
}))
vi.mock('@tarojs/taro', () => {
  const createQuery = (isAll = false): any => ({
    in: () => createQuery(isAll),
    select: () => createQuery(false),
    selectAll: () => createQuery(true),
    boundingClientRect: () => createQuery(isAll),
    scrollOffset: () => createQuery(isAll),
    exec: (cb: (rect: unknown[]) => void) => cb([isAll ? [] : undefined]),
  })
  return {
    default: { getEnv: () => 'WEAPP' },
    createSelectorQuery: () => createQuery(),
    nextTick: (cb: () => void) => cb(),
  }
})
vi.mock('@/utils/raf', () => ({
  default: (cb: () => void) => cb(),
}))
vi.mock('@/utils/taro/platform', () => ({
  harmony: () => false,
  td: () => false,
}))

// 依赖上方对 @tarojs/components 的 mock，需在 vi.mock 之后引入
// eslint-disable-next-line import/first
import { Tabs } from '../tabs.taro'
// eslint-disable-next-line import/first
import TabPane from '../../tabpane/index.taro'

const smileIconColor = (container: HTMLElement) =>
  container
    .querySelector<HTMLElement>('.nut-tabs-titles-item-smile .nut-icon')
    ?.getAttribute('color')

describe('Tabs (Taro) 主题响应', () => {
  afterEach(() => {
    mockedIsSkyline.mockReturnValue(true)
    act(() => {
      resetTheme()
    })
  })

  it('smile 类型未传 activeColor 时图标跟随主题色，并在 setTheme 后更新', () => {
    const { container } = render(
      <Tabs activeType="smile" defaultValue={0}>
        <TabPane title="Tab1" />
        <TabPane title="Tab2" />
      </Tabs>
    )
    expect(smileIconColor(container)).toBe('#ff0f23')

    act(() => {
      setTheme({ primaryColor: '#10b981' })
    })
    expect(smileIconColor(container)).toBe('#10b981')
  })

  it('显式 activeColor 优先于主题色', () => {
    const { container } = render(
      <Tabs activeType="smile" defaultValue={0} activeColor="blue">
        <TabPane title="Tab1" />
      </Tabs>
    )
    expect(smileIconColor(container)).toBe('blue')
  })

  it('非 Skyline 端默认不注入内联颜色（交由 CSS 变量），setTheme 后才注入', () => {
    mockedIsSkyline.mockReturnValue(false)
    const { container } = render(
      <Tabs activeType="smile" defaultValue={0}>
        <TabPane title="Tab1" />
      </Tabs>
    )
    expect(smileIconColor(container)).toBeNull()

    act(() => {
      setTheme({ primaryColor: '#10b981' })
    })
    expect(smileIconColor(container)).toBe('#10b981')
  })
})
