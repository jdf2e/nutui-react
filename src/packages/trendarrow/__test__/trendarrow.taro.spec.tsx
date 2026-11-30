/* eslint-disable global-require */
import * as React from 'react'
import { act, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { setTheme } from '@/utils/theme'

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
    act(() => {
      setTheme({
        primaryColor: '#ff0f23',
        successColor: '#14cc33',
      })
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
})
