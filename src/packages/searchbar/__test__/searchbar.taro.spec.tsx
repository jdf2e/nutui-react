/* eslint-disable global-require */
import * as React from 'react'
import { act, fireEvent, render } from '@testing-library/react'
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
  const MockInput = React.forwardRef(
    (
      { focus, cursorColor, maxlength, onInput, onConfirm, ...props }: any,
      ref: any
    ) =>
      React.createElement('input', {
        ...props,
        maxLength: maxlength,
        'data-focus': String(Boolean(focus)),
        'data-cursor-color': cursorColor,
        onChange: onInput,
        ref,
      })
  )
  MockInput.displayName = 'Mockinput'
  return {
    MockView: passThrough('div'),
    MockInput,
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
    expect(container.firstElementChild?.className).not.toContain(
      'nut-searchbar-skyline'
    )

    act(() => {
      setTheme({ primaryColor: '#10b981' })
    })
    expect(icon()?.getAttribute('color')).toBe('#10b981')
  })
})

describe('SearchBar (Taro) Skyline 聚焦与失焦', () => {
  afterEach(() => {
    mockedIsSkyline.mockReturnValue(true)
  })

  it('聚焦与失焦同步 focus 状态，点击清除后可重新聚焦', () => {
    const onFocus = vi.fn()
    const onBlur = vi.fn()
    const onClear = vi.fn()
    const { container } = render(
      <SearchBar
        defaultValue="奶茶"
        onFocus={onFocus}
        onBlur={onBlur}
        onClear={onClear}
      />
    )
    const input = container.querySelector<HTMLInputElement>(
      '.nut-searchbar-input'
    )!
    const clearBtn = container.querySelector<HTMLElement>(
      '.nut-searchbar-clear'
    )!

    expect(container.firstElementChild?.className).toContain(
      'nut-searchbar-skyline'
    )
    expect(input.getAttribute('data-focus')).toBe('false')
    expect(clearBtn.style.pointerEvents).toBe('auto')

    fireEvent.focus(input)
    expect(onFocus).toHaveBeenCalledTimes(1)
    expect(input.getAttribute('data-focus')).toBe('true')

    fireEvent.blur(input)
    expect(onBlur).toHaveBeenCalledTimes(1)
    expect(input.getAttribute('data-focus')).toBe('false')

    fireEvent.click(clearBtn)
    expect(onClear).toHaveBeenCalledTimes(1)
    expect(input.value).toBe('')
    expect(input.getAttribute('data-focus')).toBe('true')
    expect(clearBtn.style.pointerEvents).toBe('none')
  })

  it('disabled 或 readOnly 时点击清除不会触发聚焦', () => {
    const { container } = render(<SearchBar defaultValue="奶茶" readOnly />)
    const input = container.querySelector<HTMLInputElement>(
      '.nut-searchbar-input'
    )!
    const clearBtn = container.querySelector<HTMLElement>(
      '.nut-searchbar-clear'
    )!

    fireEvent.click(clearBtn)
    expect(input.value).toBe('奶茶')
    expect(input.getAttribute('data-focus')).toBe('false')
  })

  it('autoFocus 为 true 时初始即处于聚焦态，失焦后可正常同步', () => {
    const { container } = render(<SearchBar autoFocus />)
    const input = container.querySelector<HTMLInputElement>(
      '.nut-searchbar-input'
    )!

    expect(input.getAttribute('data-focus')).toBe('true')

    fireEvent.blur(input)
    expect(input.getAttribute('data-focus')).toBe('false')
  })

  it('Skyline 默认透传主题色 cursorColor，且支持通过 inputProps 覆盖', () => {
    const { container, rerender } = render(<SearchBar />)
    const input = container.querySelector<HTMLInputElement>(
      '.nut-searchbar-input'
    )!
    expect(input.getAttribute('data-cursor-color')).toBe('#ff0f23')

    rerender(<SearchBar inputProps={{ cursorColor: '#123456' }} />)
    expect(input.getAttribute('data-cursor-color')).toBe('#123456')
  })
})
