/* eslint-disable global-require */
import * as React from 'react'
import { act, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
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

const mockedEnv = vi.hoisted(() => ({ current: 'WEAPP' }))
const nextTickQueue = vi.hoisted(() => [] as Array<() => void>)
const flushNextTick = () => {
  const tasks = nextTickQueue.splice(0, nextTickQueue.length)
  tasks.forEach((task) => task())
}

vi.mock('@tarojs/components', () => ({
  View: MockView,
  Input: MockInput,
}))
vi.mock('@tarojs/taro', () => ({
  default: { getEnv: () => mockedEnv.current },
  getEnv: () => mockedEnv.current,
  nextTick: (cb: () => void) => {
    nextTickQueue.push(cb)
  },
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
    mockedEnv.current = 'WEAPP'
    nextTickQueue.length = 0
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

  it('挂载时固定所属页面的 Skyline 判定，setTheme 重渲染不会因当前页面切换而丢失 Skyline 类名', () => {
    mockedIsSkyline.mockReturnValue(true)
    const { container } = render(
      <SearchBar leftIn={<i className="nut-icon mock-leftin" />} />
    )
    const icon = () => container.querySelector<HTMLElement>('.mock-leftin')
    const input = container.querySelector<HTMLInputElement>(
      '.nut-searchbar-input'
    )!

    expect(container.firstElementChild?.className).toContain(
      'nut-searchbar-skyline'
    )
    expect(icon()?.getAttribute('color')).toBe('#ff0f23')

    // 模拟 Skyline 页面留在栈中，进入 WebView 页面后触发 setTheme
    mockedIsSkyline.mockReturnValue(false)
    act(() => {
      setTheme({ primaryColor: '#10b981' })
    })

    expect(container.firstElementChild?.className).toContain(
      'nut-searchbar-skyline'
    )
    expect(icon()?.getAttribute('color')).toBe('#10b981')
    expect(input.getAttribute('data-cursor-color')).toBe('#10b981')
  })
})

describe('SearchBar (Taro) Skyline 聚焦与失焦', () => {
  const setupSearchBar = (
    props: React.ComponentProps<typeof SearchBar> = {}
  ) => {
    const utils = render(<SearchBar {...props} />)
    const input = utils.container.querySelector<HTMLInputElement>(
      '.nut-searchbar-input'
    )!
    const clearBtn = utils.container.querySelector<HTMLElement>(
      '.nut-searchbar-clear'
    )!
    return { ...utils, input, clearBtn }
  }

  afterEach(() => {
    mockedEnv.current = 'WEAPP'
    nextTickQueue.length = 0
    mockedIsSkyline.mockReturnValue(true)
    act(() => {
      resetTheme()
    })
  })

  it('聚焦与失焦同步 focus 状态，点击清除后可重新聚焦', () => {
    const onFocus = vi.fn()
    const onBlur = vi.fn()
    const onClear = vi.fn()
    const { container, input, clearBtn } = setupSearchBar({
      defaultValue: '奶茶',
      onFocus,
      onBlur,
      onClear,
    })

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
    const { input, clearBtn } = setupSearchBar({
      defaultValue: '奶茶',
      readOnly: true,
    })

    fireEvent.click(clearBtn)
    expect(input.value).toBe('奶茶')
    expect(input.getAttribute('data-focus')).toBe('false')
  })

  it('autoFocus 为 true 时初始即处于聚焦态，失焦后可正常同步', () => {
    const { input } = setupSearchBar({ autoFocus: true })

    expect(input.getAttribute('data-focus')).toBe('true')

    fireEvent.blur(input)
    expect(input.getAttribute('data-focus')).toBe('false')
  })

  it('Skyline 默认透传主题色 cursorColor，且支持通过 inputProps 覆盖', () => {
    const { input, rerender } = setupSearchBar()
    expect(input.getAttribute('data-cursor-color')).toBe('#ff0f23')

    rerender(<SearchBar inputProps={{ cursorColor: '#123456' }} />)
    expect(input.getAttribute('data-cursor-color')).toBe('#123456')
  })

  it('已聚焦时点击清除先重置再在 nextTick 恢复聚焦', () => {
    const { input, clearBtn } = setupSearchBar({ defaultValue: '奶茶' })

    fireEvent.focus(input)
    expect(input.getAttribute('data-focus')).toBe('true')

    fireEvent.click(clearBtn)
    expect(input.getAttribute('data-focus')).toBe('false')
    expect(nextTickQueue).toHaveLength(1)

    act(() => {
      flushNextTick()
    })
    expect(input.getAttribute('data-focus')).toBe('true')
  })

  it('延迟聚焦执行前发生失焦时不会回弹聚焦', () => {
    const { input, clearBtn } = setupSearchBar({ defaultValue: '奶茶' })

    fireEvent.focus(input)
    fireEvent.click(clearBtn)
    fireEvent.blur(input)

    act(() => {
      flushNextTick()
    })
    expect(input.getAttribute('data-focus')).toBe('false')
  })

  it('延迟聚焦执行前切换为 disabled 或 readOnly 时不会触发聚焦', () => {
    ;([{ disabled: true }, { readOnly: true }] as const).forEach(
      (nextProps) => {
        const { input, clearBtn, rerender, unmount } = setupSearchBar({
          defaultValue: '奶茶',
        })
        const focusSpy = vi.spyOn(input, 'focus')

        fireEvent.focus(input)
        fireEvent.click(clearBtn)
        expect(nextTickQueue).toHaveLength(1)

        rerender(<SearchBar defaultValue="奶茶" {...nextProps} />)
        act(() => {
          flushNextTick()
        })
        expect(input.getAttribute('data-focus')).toBe('false')
        expect(focusSpy).not.toHaveBeenCalled()
        unmount()
      }
    )
  })

  it('延迟聚焦执行前组件卸载时不会触发原生聚焦', () => {
    const { input, clearBtn, unmount } = setupSearchBar({
      defaultValue: '奶茶',
    })
    const focusSpy = vi.spyOn(input, 'focus')

    fireEvent.focus(input)
    fireEvent.click(clearBtn)
    unmount()

    act(() => {
      flushNextTick()
    })
    expect(focusSpy).not.toHaveBeenCalled()
  })

  it('disabled 或 readOnly 时即使传入 autoFocus 初始也不聚焦', () => {
    ;([{ disabled: true }, { readOnly: true }] as const).forEach(
      (extraProps) => {
        const { input, unmount } = setupSearchBar({
          autoFocus: true,
          ...extraProps,
        })
        expect(input.getAttribute('data-focus')).toBe('false')
        unmount()
      }
    )
  })

  it('Web 端通过原生 focus 处理聚焦，不入队 nextTick 且不透传 cursorColor', () => {
    mockedEnv.current = 'WEB'
    const onBlur = vi.fn()
    const { input, clearBtn } = setupSearchBar({
      defaultValue: '奶茶',
      onBlur,
    })
    const focusSpy = vi.spyOn(input, 'focus')

    expect(input.getAttribute('data-cursor-color')).toBeNull()

    fireEvent.click(clearBtn)
    expect(focusSpy).toHaveBeenCalledTimes(1)
    expect(nextTickQueue).toHaveLength(0)

    fireEvent.blur(input)
    expect(onBlur).toHaveBeenCalledTimes(1)
    expect(nextTickQueue).toHaveLength(0)
  })
})
