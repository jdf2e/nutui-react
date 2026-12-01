/* eslint-disable global-require */
import * as React from 'react'
import { fireEvent, render } from '@testing-library/react'
import '@testing-library/jest-dom'
import { BackTop } from '../backtop.taro'

const {
  MockView,
  mockGetEnv,
  mockPageScrollTo,
  mockUsePageScroll,
  mockSelect,
  mockNode,
  mockExec,
  mockGetSystemInfo,
} = vi.hoisted(() => {
  const React = require('react')
  const MockView = React.forwardRef(({ children, ...props }: any, ref: any) =>
    React.createElement('div', { ...props, ref }, children)
  )
  MockView.displayName = 'MockView'
  const mockExec = vi.fn()
  const mockNode = vi.fn(() => ({ exec: mockExec }))
  const mockSelect = vi.fn(() => ({ node: mockNode }))
  return {
    MockView,
    mockGetEnv: vi.fn(() => 'WEAPP'),
    mockPageScrollTo: vi.fn(),
    mockUsePageScroll: vi.fn(),
    mockSelect,
    mockNode,
    mockExec,
    mockGetSystemInfo: vi.fn(() => Promise.resolve({})),
  }
})

vi.mock('@tarojs/components', () => ({
  View: MockView,
}))

vi.mock('@tarojs/taro', () => ({
  default: {
    getEnv: mockGetEnv,
    pxTransform: (size: number) => `${size}px`,
  },
  getEnv: mockGetEnv,
  getSystemInfo: mockGetSystemInfo,
  pageScrollTo: mockPageScrollTo,
  usePageScroll: mockUsePageScroll,
  createSelectorQuery: () => ({
    select: mockSelect,
  }),
}))

describe('BackTop (Taro)', () => {
  beforeEach(() => {
    mockGetEnv.mockReturnValue('WEAPP')
    mockPageScrollTo.mockClear()
    mockUsePageScroll.mockClear()
    mockSelect.mockClear()
    mockNode.mockClear()
    mockExec.mockReset()
  })

  test('scrollRes 达到阈值后展示底部图标并在回落时隐藏', () => {
    const { container, rerender } = render(
      <BackTop threshold={200} scrollRes={{ scrollTop: 100 }} />
    )

    const root = container.querySelector('.nut-backtop') as HTMLElement
    expect(root).toBeInTheDocument()
    expect(root).not.toHaveClass('nut-backtop-show')

    rerender(<BackTop threshold={200} scrollRes={{ scrollTop: 240 }} />)
    expect(root).toHaveClass('nut-backtop-show')
    expect(
      container.querySelector('.nut-hoverbutton-item-icon .nut-icon-Top')
    ).toBeInTheDocument()

    rerender(<BackTop threshold={200} scrollRes={{ scrollTop: 0 }} />)
    expect(root).not.toHaveClass('nut-backtop-show')
  })

  test('传入 target 时点击通过 ScrollViewContext.scrollTo 回到顶部', () => {
    const scrollTo = vi.fn()
    mockExec.mockImplementation((cb: any) => cb([{ node: { scrollTo } }]))
    const onClick = vi.fn()

    const { container } = render(
      <BackTop
        target="backtop-scroll"
        duration={300}
        scrollRes={{ scrollTop: 260 }}
        onClick={onClick}
      />
    )

    fireEvent.click(
      container.querySelector('.nut-hoverbutton-item-container') as HTMLElement
    )

    expect(onClick).toHaveBeenCalledTimes(1)
    expect(mockSelect).toHaveBeenCalledWith('#backtop-scroll')
    expect(mockNode).toHaveBeenCalledTimes(1)
    expect(scrollTo).toHaveBeenCalledWith({
      top: 0,
      duration: 300,
      animated: true,
    })
    expect(mockPageScrollTo).not.toHaveBeenCalled()
  })

  test('传入 target 但未找到 ScrollViewContext 时回退到 pageScrollTo', () => {
    mockExec.mockImplementation((cb: any) => cb([null]))

    const { container } = render(
      <BackTop
        target="backtop-scroll"
        duration={0}
        scrollRes={{ scrollTop: 260 }}
      />
    )

    fireEvent.click(
      container.querySelector('.nut-hoverbutton-item-container') as HTMLElement
    )

    expect(mockSelect).toHaveBeenCalledWith('#backtop-scroll')
    expect(mockPageScrollTo).toHaveBeenCalledWith({
      scrollTop: 0,
      duration: 0,
    })
  })

  test('未传 target 时点击调用 pageScrollTo 且支持自定义 children', () => {
    const onClick = vi.fn()

    const { container } = render(
      <BackTop threshold={100} scrollRes={{ scrollTop: 150 }} onClick={onClick}>
        <span>顶部</span>
      </BackTop>
    )

    expect(container.querySelector('.nut-backtop')).toHaveClass(
      'nut-backtop-show'
    )

    fireEvent.click(
      container.querySelector('.nut-hoverbutton-item-container') as HTMLElement
    )

    expect(onClick).toHaveBeenCalledTimes(1)
    expect(mockSelect).not.toHaveBeenCalled()
    expect(mockPageScrollTo).toHaveBeenCalledWith({
      scrollTop: 0,
      duration: 1000,
    })
  })

  test('WEB 端传入 target 时点击滚动对应 DOM 元素回到顶部', () => {
    mockGetEnv.mockReturnValue('WEB')
    const el = document.createElement('div')
    el.id = 'backtop-scroll'
    const domScrollTo = vi.fn()
    el.scrollTo = domScrollTo
    document.body.appendChild(el)

    const { container } = render(
      <BackTop
        target="backtop-scroll"
        duration={300}
        scrollRes={{ scrollTop: 260 }}
      />
    )

    fireEvent.click(
      container.querySelector('.nut-hoverbutton-item-container') as HTMLElement
    )

    expect(domScrollTo).toHaveBeenCalledWith({
      top: 0,
      behavior: 'smooth',
    })
    expect(mockPageScrollTo).not.toHaveBeenCalled()
    document.body.removeChild(el)
  })
})
