/* eslint-disable global-require */
import * as React from 'react'
import { act, render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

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

vi.mock('@/utils/taro/get-rect', () => ({
  getRectInMultiPlatform: vi.fn(() =>
    Promise.resolve({
      width: 300,
      height: 30,
      top: 0,
      left: 0,
      right: 300,
      bottom: 30,
    })
  ),
}))

// eslint-disable-next-line import/first
import { Barrage } from '../barrage.taro'

describe('Barrage (Taro) document.createElement 守卫', () => {
  it('缺少 document.createElement 时播放不会创建元素或抛错', async () => {
    const originalCreateElement = document.createElement
    vi.useFakeTimers()
    try {
      const { container, unmount } = render(
        <Barrage list={['弹幕1', '弹幕2']} interval={100} />
      )

      // 保持 render 阶段正常，仅在播放触发前模拟非 H5 缺少 createElement
      // @ts-expect-error simulate non-H5 Taro env
      document.createElement = undefined

      await act(async () => {
        await vi.advanceTimersByTimeAsync(500)
      })

      expect(container.querySelectorAll('.barrage-item')).toHaveLength(0)
      unmount()
    } finally {
      document.createElement = originalCreateElement
      vi.useRealTimers()
    }
  })

  it('正常环境下播放会创建并挂载弹幕元素', async () => {
    vi.useFakeTimers()
    try {
      const { container, unmount } = render(
        <Barrage list={['弹幕1', '弹幕2']} interval={100} />
      )

      await act(async () => {
        await vi.advanceTimersByTimeAsync(500)
      })

      expect(
        container.querySelectorAll('.barrage-item').length
      ).toBeGreaterThan(0)
      unmount()
    } finally {
      vi.useRealTimers()
    }
  })
})
