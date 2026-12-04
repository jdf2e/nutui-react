/* eslint-disable global-require */
import * as React from 'react'
import { act, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const mockedEnv = vi.hoisted(() => ({ current: 'WEAPP' }))
const mockedIsSkyline = vi.hoisted(() => vi.fn(() => true))
const nextTickQueue = vi.hoisted(() => [] as Array<() => void>)
const flushNextTick = () => {
  const tasks = nextTickQueue.splice(0, nextTickQueue.length)
  tasks.forEach((task) => task())
}

vi.mock('@/utils/taro/is-skyline', () => ({
  default: mockedIsSkyline,
  isSkyline: mockedIsSkyline,
}))

vi.mock('@/utils/taro/platform', () => ({
  harmony: () => false,
  td: () => false,
}))

vi.mock('@tarojs/taro', () => ({
  default: {
    getEnv: () => mockedEnv.current,
    nextTick: (cb: () => void) => {
      nextTickQueue.push(cb)
    },
  },
  getEnv: () => mockedEnv.current,
  nextTick: (cb: () => void) => {
    nextTickQueue.push(cb)
  },
}))

const { MockView, MockTextarea } = vi.hoisted(() => {
  const React = require('react')
  const passThrough = (tag: string) => {
    const Comp = React.forwardRef(({ children, ...props }: any, ref: any) =>
      React.createElement(tag, { ...props, ref }, children)
    )
    Comp.displayName = `Mock${tag}`
    return Comp
  }
  const MockTextarea = React.forwardRef(
    (
      {
        focus,
        cursorColor,
        autoHeight,
        showCount,
        nativeProps,
        maxlength,
        onInput,
        ...props
      }: any,
      ref: any
    ) =>
      React.createElement('textarea', {
        ...props,
        maxLength: maxlength,
        'data-focus': String(Boolean(focus)),
        'data-cursor-color': cursorColor,
        onChange: onInput,
        ref,
      })
  )
  MockTextarea.displayName = 'Mocktextarea'
  return {
    MockView: passThrough('div'),
    MockTextarea,
  }
})

vi.mock('@tarojs/components', () => ({
  View: MockView,
  Textarea: MockTextarea,
}))

// eslint-disable-next-line import/first
import { TextArea } from '../textarea.taro'

describe('TextArea (Taro) Skyline 聚焦与失焦兼容', () => {
  afterEach(() => {
    mockedEnv.current = 'WEAPP'
    nextTickQueue.length = 0
    mockedIsSkyline.mockReturnValue(true)
  })

  it('聚焦与失焦同步 focus 状态，点击容器与 ref.focus/blur 可驱动聚焦态', () => {
    const ref = React.createRef<any>()
    const onFocus = vi.fn()
    const onBlur = vi.fn()
    const { container } = render(
      <TextArea ref={ref} onFocus={onFocus} onBlur={onBlur} />
    )
    const root = container.firstElementChild as HTMLElement
    const textarea = container.querySelector<HTMLTextAreaElement>(
      '.nut-textarea-textarea'
    )!

    expect(textarea.getAttribute('data-focus')).toBe('false')
    expect(textarea.getAttribute('data-cursor-color')).toBe('#ff0f23')
    expect(textarea.style.caretColor).toBe('#ff0f23')

    fireEvent.focus(textarea)
    expect(onFocus).toHaveBeenCalledTimes(1)
    expect(textarea.getAttribute('data-focus')).toBe('true')

    fireEvent.blur(textarea)
    expect(onBlur).toHaveBeenCalledTimes(1)
    expect(textarea.getAttribute('data-focus')).toBe('false')

    act(() => {
      ref.current?.focus()
    })
    expect(textarea.getAttribute('data-focus')).toBe('true')
    expect(nextTickQueue).toHaveLength(0)

    act(() => {
      ref.current?.blur()
    })
    expect(textarea.getAttribute('data-focus')).toBe('false')

    fireEvent.click(root)
    expect(textarea.getAttribute('data-focus')).toBe('true')
  })

  it('onBlur 内同步调用 ref.focus() 时先提交 false 再在 nextTick 恢复聚焦', () => {
    const ref = React.createRef<any>()
    const { container } = render(
      <TextArea ref={ref} onBlur={() => ref.current?.focus()} />
    )
    const textarea = container.querySelector<HTMLTextAreaElement>(
      '.nut-textarea-textarea'
    )!

    fireEvent.focus(textarea)
    expect(textarea.getAttribute('data-focus')).toBe('true')

    fireEvent.blur(textarea)
    expect(textarea.getAttribute('data-focus')).toBe('false')
    expect(nextTickQueue).toHaveLength(1)

    act(() => {
      flushNextTick()
    })
    expect(textarea.getAttribute('data-focus')).toBe('true')
  })

  it('已聚焦时调用 ref.focus() 会先置 false 再在 nextTick 恢复聚焦', () => {
    const ref = React.createRef<any>()
    const { container } = render(<TextArea ref={ref} />)
    const textarea = container.querySelector<HTMLTextAreaElement>(
      '.nut-textarea-textarea'
    )!

    fireEvent.focus(textarea)
    expect(textarea.getAttribute('data-focus')).toBe('true')

    act(() => {
      ref.current?.focus()
    })
    expect(textarea.getAttribute('data-focus')).toBe('false')
    expect(nextTickQueue).toHaveLength(1)

    act(() => {
      flushNextTick()
    })
    expect(textarea.getAttribute('data-focus')).toBe('true')
  })

  it('已聚焦时同一处理器内依次调用 ref.focus() 和 ref.blur() 不会在 nextTick 后重新聚焦', () => {
    const ref = React.createRef<any>()
    const { container } = render(<TextArea ref={ref} />)
    const textarea = container.querySelector<HTMLTextAreaElement>(
      '.nut-textarea-textarea'
    )!

    fireEvent.focus(textarea)
    expect(textarea.getAttribute('data-focus')).toBe('true')

    act(() => {
      ref.current?.focus()
      ref.current?.blur()
    })
    expect(textarea.getAttribute('data-focus')).toBe('false')
    expect(nextTickQueue).toHaveLength(1)

    act(() => {
      flushNextTick()
    })
    expect(textarea.getAttribute('data-focus')).toBe('false')
  })

  it('受控 focus 属性：挂载不重复排入 nextTick，失焦或更新 focus={false} 会使旧聚焦回调失效', () => {
    const ref = React.createRef<any>()
    const { container, rerender } = render(<TextArea ref={ref} focus />)
    const textarea = container.querySelector<HTMLTextAreaElement>(
      '.nut-textarea-textarea'
    )!

    expect(textarea.getAttribute('data-focus')).toBe('true')
    expect(nextTickQueue).toHaveLength(0)

    rerender(<TextArea ref={ref} focus />)
    expect(textarea.getAttribute('data-focus')).toBe('true')

    act(() => {
      ref.current?.focus()
    })
    expect(textarea.getAttribute('data-focus')).toBe('false')
    expect(nextTickQueue).toHaveLength(1)

    rerender(<TextArea ref={ref} focus={false} />)
    expect(textarea.getAttribute('data-focus')).toBe('false')

    act(() => {
      flushNextTick()
    })
    expect(textarea.getAttribute('data-focus')).toBe('false')
  })

  it('disabled 或 readOnly 时不会触发聚焦，且可使排队中的聚焦回调失效', () => {
    const ref = React.createRef<any>()
    const { container, rerender } = render(<TextArea ref={ref} />)
    const root = container.firstElementChild as HTMLElement
    const textarea = container.querySelector<HTMLTextAreaElement>(
      '.nut-textarea-textarea'
    )!

    fireEvent.focus(textarea)
    act(() => {
      ref.current?.focus()
    })
    expect(nextTickQueue).toHaveLength(1)

    rerender(<TextArea ref={ref} disabled />)
    act(() => {
      flushNextTick()
    })
    expect(textarea.getAttribute('data-focus')).toBe('false')

    rerender(<TextArea ref={ref} readOnly />)
    act(() => {
      ref.current?.focus()
    })
    fireEvent.click(root)
    expect(textarea.getAttribute('data-focus')).toBe('false')
  })

  it('支持自定义 cursorColor 覆盖主题主色，且 Web 端不注入光标属性并调用原生焦点方法', () => {
    const customProps: Record<string, any> = { cursorColor: '#00aa00' }
    const { container, unmount } = render(<TextArea {...customProps} />)
    const textarea = container.querySelector<HTMLTextAreaElement>(
      '.nut-textarea-textarea'
    )!

    expect(textarea.getAttribute('data-cursor-color')).toBe('#00aa00')
    expect(textarea.style.caretColor).toBe('#00aa00')
    unmount()

    mockedEnv.current = 'WEB'
    const ref = React.createRef<any>()
    const webResult = render(<TextArea ref={ref} />)
    const webTextarea = webResult.container.querySelector<HTMLTextAreaElement>(
      '.nut-textarea-textarea'
    )!
    const focusSpy = vi.spyOn(webTextarea, 'focus')
    const blurSpy = vi.spyOn(webTextarea, 'blur')

    expect(webTextarea.getAttribute('data-cursor-color')).toBeNull()
    expect(webTextarea.style.caretColor).toBe('')

    act(() => {
      ref.current?.focus()
      ref.current?.blur()
    })
    expect(focusSpy).toHaveBeenCalledTimes(1)
    expect(blurSpy).toHaveBeenCalledTimes(1)
  })

  it('字数统计以单个文本节点渲染，避免 Skyline 下拆成多行显示', () => {
    const { container, rerender } = render(
      <TextArea showCount maxLength={20} />
    )
    const limit = container.querySelector<HTMLElement>('.nut-textarea-limit')!

    expect(limit.textContent).toBe('0/20')
    expect(limit.childNodes).toHaveLength(1)

    rerender(<TextArea showCount maxLength={20} value="abcd" />)
    expect(limit.textContent).toBe('4/20')
    expect(limit.childNodes).toHaveLength(1)
  })
})
