/* eslint-disable global-require */
import * as React from 'react'
import { render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const mockedEnv = vi.hoisted(() => ({ current: 'WEAPP' }))
const mockedIsSkyline = vi.hoisted(() => vi.fn(() => true))

vi.mock('@tarojs/taro', () => ({
  default: { getEnv: () => mockedEnv.current },
  getEnv: () => mockedEnv.current,
}))

vi.mock('@/utils/taro/is-skyline', () => ({
  default: mockedIsSkyline,
  isSkyline: mockedIsSkyline,
}))

vi.mock('@/utils/taro/platform', () => ({
  harmony: () => false,
  td: () => false,
}))

vi.mock('@tarojs/components', () => {
  const React = require('react')
  const passThrough = (tag: string) => {
    const Comp = React.forwardRef(({ children, ...props }: any, ref: any) =>
      React.createElement(tag, { ...props, ref }, children)
    )
    Comp.displayName = `Mock${tag}`
    return Comp
  }
  return {
    View: passThrough('div'),
  }
})

// eslint-disable-next-line import/first
import { InputNumber } from '../inputnumber.taro'

describe('InputNumber (Taro) Skyline 兼容', () => {
  afterEach(() => {
    mockedEnv.current = 'WEAPP'
    mockedIsSkyline.mockReturnValue(true)
    vi.restoreAllMocks()
  })

  it('非 WEB 端默认透传主题色 cursorColor，WEB 端不透传', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const getReactProps = (el: HTMLElement) => {
      const key = Object.keys(el).find((k) => k.startsWith('__reactProps$'))
      return key ? (el as any)[key] : undefined
    }

    const { container: weappContainer } = render(
      <InputNumber defaultValue={1} />
    )
    const weappInput = weappContainer.querySelector<HTMLInputElement>(
      '.nut-inputnumber-input'
    )!
    expect(getReactProps(weappInput)?.cursorColor).toBe('#ff0f23')

    mockedEnv.current = 'WEB'
    const { container: webContainer } = render(<InputNumber defaultValue={1} />)
    const webInput = webContainer.querySelector<HTMLInputElement>(
      '.nut-inputnumber-input'
    )!
    expect(getReactProps(webInput)?.cursorColor).toBeUndefined()
  })

  it('非 WEB 端 readOnly 时同步设置 disabled', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { container } = render(<InputNumber defaultValue={2} readOnly />)
    const input = container.querySelector<HTMLInputElement>(
      '.nut-inputnumber-input'
    )!
    expect(input.disabled).toBe(true)
    expect(input.readOnly).toBe(true)
  })
})
