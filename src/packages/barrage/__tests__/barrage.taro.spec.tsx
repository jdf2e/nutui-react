/* eslint-disable global-require */
import * as React from 'react'
import { act, render } from '@testing-library/react'
import '@testing-library/jest-dom'

const { MockView } = vi.hoisted(() => {
  const React = require('react')
  const MockView = React.forwardRef(({ children, ...props }: any, ref: any) =>
    React.createElement('div', { ...props, ref }, children)
  )
  MockView.displayName = 'MockView'
  return { MockView }
})

vi.mock('@tarojs/components', () => ({ View: MockView }))
vi.mock('@/utils/taro/get-rect', () => ({
  getRectInMultiPlatform: vi.fn(async () => ({ width: 100, height: 20 })),
}))

// eslint-disable-next-line import/first
import { Barrage } from '../barrage.taro'

const originalCreateElement = document.createElement

afterEach(() => {
  document.createElement = originalCreateElement
  vi.clearAllTimers()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

test('creates barrage items through the real Taro play path in a DOM host', async () => {
  vi.useFakeTimers()
  const createSpy = vi.spyOn(document, 'createElement')
  const { container } = render(
    <Barrage list={['第一条弹幕']} interval={500} loop={false} />
  )
  createSpy.mockClear()

  await act(async () => {
    await vi.advanceTimersByTimeAsync(800)
  })

  expect(createSpy).toHaveBeenCalledWith('View')
  expect(container.querySelector('.barrage-item')).toHaveTextContent(
    '第一条弹幕'
  )
})

test('skips the real Taro play path when createElement is unavailable', async () => {
  vi.useFakeTimers()
  const { container } = render(
    <Barrage list={['第一条弹幕']} interval={500} loop={false} />
  )
  // @ts-expect-error simulate a non-DOM Taro host
  document.createElement = undefined

  await act(async () => {
    await vi.advanceTimersByTimeAsync(800)
  })

  expect(container.querySelector('.barrage-item')).toBeNull()
})
