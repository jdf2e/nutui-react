/* eslint-disable global-require */
import * as React from 'react'
import { act, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const {
  nextTickQueue,
  selectMock,
  createSelectorQueryMock,
  MockView,
  MockText,
} = vi.hoisted(() => {
  const React = require('react')
  const queue: Array<() => any> = []
  const rectMap: Record<string, any> = {
    '#target-id': {
      left: 20,
      top: 40,
      right: 120,
      bottom: 70,
      width: 100,
      height: 30,
    },
    '#content-node': {
      left: 0,
      top: 0,
      right: 80,
      bottom: 50,
      width: 80,
      height: 50,
    },
  }
  const select = vi.fn((selector: string) => ({
    boundingClientRect: vi.fn(() => ({
      exec: vi.fn((cb: (res: any[]) => void) => {
        cb([rectMap[selector] || rectMap['#content-node']])
      }),
    })),
  }))
  const createSelectorQuery = vi.fn(() => ({
    in: vi.fn(() => ({ select })),
    select,
  }))
  const passThrough = (tag: string) => {
    const Comp = React.forwardRef(({ children, ...props }: any, ref: any) =>
      React.createElement(tag, { ...props, ref }, children)
    )
    Comp.displayName = `Mock${tag}`
    return Comp
  }
  return {
    nextTickQueue: queue,
    selectMock: select,
    createSelectorQueryMock: createSelectorQuery,
    MockView: passThrough('div'),
    MockText: passThrough('span'),
  }
})

vi.mock('@tarojs/taro', () => ({
  default: {
    getEnv: () => 'WEAPP',
    nextTick: (cb: () => any) => nextTickQueue.push(cb),
    createSelectorQuery: createSelectorQueryMock,
  },
  getEnv: () => 'WEAPP',
  nextTick: (cb: () => any) => nextTickQueue.push(cb),
  createSelectorQuery: createSelectorQueryMock,
}))

vi.mock('@tarojs/components', () => ({
  View: MockView,
  Text: MockText,
}))

vi.mock('@nutui/icons-react-taro', () => ({
  ArrowRadius: () => <span data-testid="arrow-radius" />,
}))

vi.mock('@/packages/popup/index.taro', () => ({
  default: ({ visible, children, className }: any) =>
    visible ? <div className={className}>{children}</div> : null,
}))

// eslint-disable-next-line import/first
import { Popover } from '../popover.taro'

const flushNextTick = async () => {
  while (nextTickQueue.length > 0) {
    const cb = nextTickQueue.shift()
    if (cb) {
      await cb()
    }
  }
}

describe('Popover (Taro) targetId 测量路径', () => {
  afterEach(() => {
    nextTickQueue.length = 0
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('无 document 时仍按 targetId 通过平台选择器测量并定位', async () => {
    const { container } = render(
      <Popover
        visible
        targetId="target-id"
        location="bottom"
        list={[{ key: '1', name: '选项一' }]}
      />
    )

    try {
      vi.stubGlobal('document', undefined)
      await act(async () => {
        await flushNextTick()
      })
    } finally {
      vi.unstubAllGlobals()
    }

    expect(createSelectorQueryMock).toHaveBeenCalled()
    expect(selectMock).toHaveBeenCalledWith('#target-id')

    const popoverEl = container.querySelector('.nut-popover') as HTMLElement
    expect(popoverEl.style.top).toBe('78px')
    expect(popoverEl.style.left).toBe('30px')
    expect(popoverEl.style.visibility).toBe('initial')
  })

  it('存在 document 时继续使用 document.querySelector 测量 targetId', async () => {
    const targetEl = document.createElement('div')
    targetEl.id = 'target-id'
    vi.spyOn(targetEl, 'getBoundingClientRect').mockReturnValue({
      left: 10,
      top: 20,
      right: 110,
      bottom: 60,
      width: 100,
      height: 40,
      x: 10,
      y: 20,
      toJSON: () => ({}),
    })
    document.body.appendChild(targetEl)

    try {
      const querySpy = vi.spyOn(document, 'querySelector')
      const { container } = render(
        <Popover
          visible
          targetId="target-id"
          location="bottom"
          list={[{ key: '1', name: '选项一' }]}
        />
      )

      await act(async () => {
        await flushNextTick()
      })

      expect(querySpy).toHaveBeenCalledWith('#target-id')
      expect(selectMock).not.toHaveBeenCalledWith('#target-id')

      const popoverEl = container.querySelector('.nut-popover') as HTMLElement
      expect(popoverEl.style.top).toBe('68px')
    } finally {
      targetEl.remove()
    }
  })
})
