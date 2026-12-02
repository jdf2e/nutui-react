/* eslint-disable global-require */
import * as React from 'react'
import { act, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const mockedIsSkyline = vi.hoisted(() => vi.fn(() => true))
vi.mock('@/utils/taro/is-skyline', () => ({
  default: mockedIsSkyline,
  isSkyline: mockedIsSkyline,
}))

vi.mock('@/utils/taro/platform', () => ({
  harmony: () => false,
  td: () => false,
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
      {
        focus,
        onInput,
        placeholderClass,
        confirmType,
        cursorColor,
        password,
        maxlength,
        ...props
      }: any,
      ref: any
    ) =>
      React.createElement('input', {
        ...props,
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

const mockedEnv = vi.hoisted(() => ({ current: 'WEAPP' }))
const nextTickQueue = vi.hoisted(() => [] as Array<() => void>)
const flushNextTick = () => {
  const tasks = nextTickQueue.splice(0, nextTickQueue.length)
  tasks.forEach((task) => task())
}
vi.mock('@tarojs/taro', () => ({
  default: { getEnv: () => mockedEnv.current },
  getEnv: () => mockedEnv.current,
  nextTick: (cb: () => void) => {
    nextTickQueue.push(cb)
  },
}))

// 依赖上方对 @tarojs/components 的 mock，需在 vi.mock 之后引入
// eslint-disable-next-line import/first
import { Input } from '../input.taro'

describe('Input (Taro) 聚焦与失焦兼容', () => {
  afterEach(() => {
    mockedIsSkyline.mockReturnValue(true)
    mockedEnv.current = 'WEAPP'
    nextTickQueue.length = 0
  })

  it('聚焦与失焦时同步 focus 状态', () => {
    const onFocus = vi.fn()
    const onBlur = vi.fn()
    const { container } = render(
      <Input defaultValue="测试" onFocus={onFocus} onBlur={onBlur} />
    )
    const input =
      container.querySelector<HTMLInputElement>('.nut-input-native')!

    expect(input.getAttribute('data-focus')).toBe('false')
    expect(input.getAttribute('data-cursor-color')).toBe('#ff0f23')

    fireEvent.focus(input)
    expect(onFocus).toHaveBeenCalledTimes(1)
    expect(input.getAttribute('data-focus')).toBe('true')

    fireEvent.blur(input)
    expect(onBlur).toHaveBeenCalledTimes(1)
    expect(input.getAttribute('data-focus')).toBe('false')
    expect(input.getAttribute('data-cursor-color')).toBe('#ff0f23')
  })

  it('ref.focus() 与 ref.blur() 通过 focus 状态驱动聚焦与失焦', () => {
    const ref = React.createRef<any>()
    const { container } = render(<Input ref={ref} />)
    const input =
      container.querySelector<HTMLInputElement>('.nut-input-native')!

    act(() => {
      ref.current?.focus()
    })
    expect(input.getAttribute('data-focus')).toBe('true')

    act(() => {
      ref.current?.blur()
    })
    expect(input.getAttribute('data-focus')).toBe('false')
    expect(input.getAttribute('data-cursor-color')).toBe('#ff0f23')
  })

  it('disabled 或 readOnly 时不会通过 ref.focus() 或点击容器触发聚焦', () => {
    const disabledRef = React.createRef<any>()
    const { container: c1 } = render(<Input ref={disabledRef} disabled />)
    const input1 = c1.querySelector<HTMLInputElement>('.nut-input-native')!

    act(() => {
      disabledRef.current?.focus()
    })
    fireEvent.click(c1.firstElementChild as HTMLElement)
    expect(input1.getAttribute('data-focus')).toBe('false')

    const readonlyRef = React.createRef<any>()
    const { container: c2 } = render(<Input ref={readonlyRef} readOnly />)
    const input2 = c2.querySelector<HTMLInputElement>('.nut-input-native')!

    act(() => {
      readonlyRef.current?.focus()
    })
    fireEvent.click(c2.firstElementChild as HTMLElement)
    expect(input2.getAttribute('data-focus')).toBe('false')
  })

  it('点击外层容器时可聚焦输入框', () => {
    const { container } = render(<Input placeholder="点击容器聚焦" />)
    const root = container.firstElementChild as HTMLElement
    const input =
      container.querySelector<HTMLInputElement>('.nut-input-native')!

    expect(input.getAttribute('data-focus')).toBe('false')
    expect(input.getAttribute('data-cursor-color')).toBe('#ff0f23')
    fireEvent.click(root)
    expect(input.getAttribute('data-focus')).toBe('true')
  })

  it('autoFocus 与受控 focus 属性正确同步聚焦态', () => {
    const { container, rerender } = render(<Input autoFocus />)
    const input =
      container.querySelector<HTMLInputElement>('.nut-input-native')!

    expect(input.getAttribute('data-focus')).toBe('true')

    fireEvent.blur(input)
    expect(input.getAttribute('data-focus')).toBe('false')
    expect(input.getAttribute('data-cursor-color')).toBe('#ff0f23')

    rerender(<Input focus />)
    expect(input.getAttribute('data-focus')).toBe('true')

    rerender(<Input focus={false} />)
    expect(input.getAttribute('data-focus')).toBe('false')
    expect(input.getAttribute('data-cursor-color')).toBe('#ff0f23')
  })

  it('已聚焦时再次调用 ref.focus() 会在 nextTick 后重新聚焦', () => {
    const ref = React.createRef<any>()
    const { container } = render(<Input ref={ref} />)
    const input =
      container.querySelector<HTMLInputElement>('.nut-input-native')!
    const focusSpy = vi.spyOn(input, 'focus')

    act(() => {
      ref.current?.focus()
    })
    expect(input.getAttribute('data-focus')).toBe('true')
    expect(focusSpy).toHaveBeenCalledTimes(1)

    act(() => {
      ref.current?.focus()
    })
    expect(input.getAttribute('data-focus')).toBe('false')
    expect(nextTickQueue).toHaveLength(1)
    expect(focusSpy).toHaveBeenCalledTimes(1)

    act(() => {
      flushNextTick()
    })
    expect(input.getAttribute('data-focus')).toBe('true')
    expect(focusSpy).toHaveBeenCalledTimes(2)
  })

  it('已聚焦后连续调用 focus() 与 blur() 时，延迟聚焦回调不会覆盖失焦状态', () => {
    const ref = React.createRef<any>()
    const { container } = render(<Input ref={ref} />)
    const input =
      container.querySelector<HTMLInputElement>('.nut-input-native')!
    const focusSpy = vi.spyOn(input, 'focus')
    const blurSpy = vi.spyOn(input, 'blur')

    act(() => {
      ref.current?.focus()
    })
    expect(input.getAttribute('data-focus')).toBe('true')
    expect(focusSpy).toHaveBeenCalledTimes(1)

    act(() => {
      ref.current?.focus()
      ref.current?.blur()
    })
    expect(input.getAttribute('data-focus')).toBe('false')
    expect(blurSpy).toHaveBeenCalledTimes(1)
    expect(nextTickQueue).toHaveLength(1)

    act(() => {
      flushNextTick()
    })
    expect(input.getAttribute('data-focus')).toBe('false')
    expect(focusSpy).toHaveBeenCalledTimes(1)
  })

  it('聚焦任务排队后改为 disabled 或 readOnly 时，延迟聚焦回调不会生效', () => {
    ;([{ disabled: true }, { readOnly: true }] as const).forEach(
      (nextProps) => {
        const ref = React.createRef<any>()
        const { container, rerender, unmount } = render(<Input ref={ref} />)
        const input =
          container.querySelector<HTMLInputElement>('.nut-input-native')!
        const focusSpy = vi.spyOn(input, 'focus')

        act(() => {
          ref.current?.focus()
        })
        expect(input.getAttribute('data-focus')).toBe('true')

        act(() => {
          ref.current?.focus()
        })
        expect(nextTickQueue).toHaveLength(1)

        rerender(<Input ref={ref} {...nextProps} />)
        expect(input.getAttribute('data-focus')).toBe('false')

        act(() => {
          flushNextTick()
        })
        expect(input.getAttribute('data-focus')).toBe('false')
        expect(focusSpy).toHaveBeenCalledTimes(1)
        unmount()
      }
    )
  })

  it('Web 端通过原生 focus/blur 聚焦与失焦，不入队 nextTick', () => {
    mockedEnv.current = 'WEB'
    const ref = React.createRef<any>()
    const { container } = render(<Input ref={ref} />)
    const input =
      container.querySelector<HTMLInputElement>('.nut-input-native')!
    const focusSpy = vi.spyOn(input, 'focus')
    const blurSpy = vi.spyOn(input, 'blur')

    act(() => {
      ref.current?.focus()
    })
    act(() => {
      ref.current?.blur()
    })

    expect(focusSpy).toHaveBeenCalledTimes(1)
    expect(blurSpy).toHaveBeenCalledTimes(1)
    expect(nextTickQueue).toHaveLength(0)
  })

  it('聚焦任务排队后组件卸载时，延迟聚焦回调不会触发原生聚焦', () => {
    const ref = React.createRef<any>()
    const { container, unmount } = render(<Input ref={ref} />)
    const input =
      container.querySelector<HTMLInputElement>('.nut-input-native')!
    const focusSpy = vi.spyOn(input, 'focus')

    act(() => {
      ref.current?.focus()
    })
    expect(input.getAttribute('data-focus')).toBe('true')

    act(() => {
      ref.current?.focus()
    })
    expect(nextTickQueue).toHaveLength(1)

    unmount()

    act(() => {
      flushNextTick()
    })
    expect(focusSpy).toHaveBeenCalledTimes(1)
  })
})
