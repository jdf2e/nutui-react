/* eslint-disable global-require */
import * as React from 'react'
import { act, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const mockedEnv = vi.hoisted(() => ({ current: 'WEAPP' }))
const mockedIsSkyline = vi.hoisted(() => vi.fn(() => true))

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
    nextTick: (cb: () => void) => cb(),
  },
  getEnv: () => mockedEnv.current,
  nextTick: (cb: () => void) => cb(),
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

    act(() => {
      ref.current?.blur()
    })
    expect(textarea.getAttribute('data-focus')).toBe('false')

    fireEvent.click(root)
    expect(textarea.getAttribute('data-focus')).toBe('true')
  })

  it('disabled 或 readOnly 时不会通过 ref.focus() 或点击容器触发聚焦', () => {
    const ref = React.createRef<any>()
    const { container } = render(<TextArea ref={ref} readOnly />)
    const root = container.firstElementChild as HTMLElement
    const textarea = container.querySelector<HTMLTextAreaElement>(
      '.nut-textarea-textarea'
    )!

    act(() => {
      ref.current?.focus()
    })
    fireEvent.click(root)
    expect(textarea.getAttribute('data-focus')).toBe('false')
  })
})
