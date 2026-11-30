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

const { MockView, MockInput } = vi.hoisted(() => {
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
    MockInput: passThrough('input'),
  }
})

vi.mock('@tarojs/components', () => ({
  View: MockView,
  Input: MockInput,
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
  td: () => false,
}))

// 依赖上方对 @tarojs/components 的 mock，需在 vi.mock 之后引入
// eslint-disable-next-line import/first
import { SearchBar } from '../searchbar.taro'

describe('SearchBar (Taro) 主题响应', () => {
  afterEach(() => {
    mockedIsSkyline.mockReturnValue(true)
    act(() => {
      resetTheme()
    })
  })

  it('leftIn 未显式设置颜色时使用主题色，并在 setTheme 后更新', () => {
    const { container } = render(
      <SearchBar leftIn={<i className="nut-icon mock-leftin" />} />
    )
    const icon = () => container.querySelector<HTMLElement>('.mock-leftin')

    expect(icon()?.getAttribute('color')).toBe('#ff0f23')

    act(() => {
      setTheme({ primaryColor: '#10b981' })
    })
    expect(icon()?.getAttribute('color')).toBe('#10b981')
  })

  it('非 Skyline 端默认不注入内联颜色（交由 CSS 变量），setTheme 后才注入', () => {
    mockedIsSkyline.mockReturnValue(false)
    const { container } = render(
      <SearchBar leftIn={<i className="nut-icon mock-leftin" />} />
    )
    const icon = () => container.querySelector<HTMLElement>('.mock-leftin')

    expect(icon()?.getAttribute('color')).toBeNull()

    act(() => {
      setTheme({ primaryColor: '#10b981' })
    })
    expect(icon()?.getAttribute('color')).toBe('#10b981')
  })
})
