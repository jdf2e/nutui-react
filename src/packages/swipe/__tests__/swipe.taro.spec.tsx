/* eslint-disable global-require */
import * as React from 'react'
import { render } from '@testing-library/react'

vi.mock('@/utils/taro/platform', () => ({
  harmony: () => false,
  td: () => false,
}))

const { MockView } = vi.hoisted(() => {
  const React = require('react')
  const MockView = React.forwardRef(({ children, ...props }: any, ref: any) =>
    React.createElement('div', { ...props, ref }, children)
  )
  MockView.displayName = 'MockView'
  return { MockView }
})

vi.mock('@tarojs/components', () => ({ View: MockView }))
vi.mock('@tarojs/taro', () => ({
  createSelectorQuery: vi.fn(),
  nextTick: (callback: () => void) => callback(),
  useReady: (callback: () => void) => callback(),
}))

// eslint-disable-next-line import/first
import { Swipe } from '../swipe.taro'

afterEach(() => {
  vi.restoreAllMocks()
})

test('registers and cleans up the real outside-touch listener', () => {
  const addSpy = vi.spyOn(document, 'addEventListener')
  const removeSpy = vi.spyOn(document, 'removeEventListener')
  const { unmount } = render(<Swipe>滑动内容</Swipe>)

  expect(addSpy).toHaveBeenCalledWith('touchstart', expect.any(Function))
  const handler = addSpy.mock.calls.find(([name]) => name === 'touchstart')?.[1]
  unmount()
  expect(removeSpy).toHaveBeenCalledWith('touchstart', handler)
})

test('does not require document.addEventListener in a non-DOM Taro host', () => {
  const original = document.addEventListener
  // @ts-expect-error simulate a non-DOM Taro host
  document.addEventListener = undefined
  try {
    const { unmount } = render(<Swipe>滑动内容</Swipe>)
    unmount()
  } finally {
    document.addEventListener = original
  }
})
