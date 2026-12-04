/* eslint-disable global-require */
import * as React from 'react'
import { render } from '@testing-library/react'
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

vi.mock('@tarojs/taro', () => ({
  default: {
    getEnv: () => 'WEAPP',
  },
  getEnv: () => 'WEAPP',
  createSelectorQuery: vi.fn(() => ({
    in: vi.fn().mockReturnThis(),
    select: vi.fn(() => ({
      boundingClientRect: vi.fn(() => ({
        exec: vi.fn((cb: any) => cb([])),
      })),
    })),
  })),
  nextTick: (cb: () => void) => cb(),
  useReady: (cb: () => void) => cb(),
}))

// eslint-disable-next-line import/first
import { Swipe } from '../swipe.taro'

describe('Swipe (Taro) document.addEventListener 守卫', () => {
  it('缺少 document.addEventListener 时安全退出不抛错', () => {
    // 先完成一次 React root 挂载以初始化 document 级事件委托，避免受 React 自身初始化影响
    const setup = render(<div />)
    setup.unmount()

    const originalAddEventListener = document.addEventListener
    try {
      // @ts-expect-error simulate non-H5 Taro env
      document.addEventListener = undefined
      const { container } = render(
        <Swipe>
          <div>内容</div>
        </Swipe>
      )
      expect(container.querySelector('.nut-swipe')).not.toBeNull()
    } finally {
      document.addEventListener = originalAddEventListener
    }
  })

  it('正常环境下注册并在卸载时清理 touchstart 监听器', () => {
    const addSpy = vi.spyOn(document, 'addEventListener')
    const removeSpy = vi.spyOn(document, 'removeEventListener')
    try {
      const { unmount } = render(
        <Swipe>
          <div>内容</div>
        </Swipe>
      )
      const touchstartCall = addSpy.mock.calls.find(
        ([eventName]) => eventName === 'touchstart'
      )
      expect(touchstartCall).toBeDefined()

      const handler = touchstartCall?.[1]
      unmount()

      expect(removeSpy).toHaveBeenCalledWith('touchstart', handler)
    } finally {
      addSpy.mockRestore()
      removeSpy.mockRestore()
    }
  })
})
