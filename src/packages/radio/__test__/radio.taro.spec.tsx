/* eslint-disable global-require */
import * as React from 'react'
import { act, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { setTheme } from '@/utils/theme'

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
    act(() => {
      setTheme({
        primaryColor: '#ff0f23',
        specialDisabledColor: '#ffadbe',
        disabledColor: '#c2c4cc',
      })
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
})
