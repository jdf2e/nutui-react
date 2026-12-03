/* eslint-disable global-require */
import * as React from 'react'
import { render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const mockedIsSkyline = vi.hoisted(() => vi.fn(() => true))
const mockedHarmony = vi.hoisted(() => vi.fn(() => false))
vi.mock('@/utils/taro/is-skyline', () => ({
  default: mockedIsSkyline,
  isSkyline: mockedIsSkyline,
}))
vi.mock('@/utils/taro/platform', () => ({
  harmony: mockedHarmony,
  td: () => false,
}))
vi.mock('@/utils/taro/get-rect', () => ({
  getRectInMultiPlatform: vi.fn(async () => ({ width: 100, height: 40 })),
}))

const { MockView } = vi.hoisted(() => {
  const React = require('react')
  const passThrough = (tag: string) => {
    const Comp = React.forwardRef(({ children, ...props }: any, ref: any) =>
      React.createElement(tag, { ...props, ref }, children)
    )
    Comp.displayName = `Mock${tag}`
    return Comp
  }
  return {
    MockView: passThrough('div'),
  }
})

vi.mock('@tarojs/components', () => ({
  View: MockView,
}))
vi.mock('@tarojs/taro', () => ({
  default: {
    getEnv: () => 'WEAPP',
    eventCenter: { on: vi.fn(), off: vi.fn(), trigger: vi.fn() },
    getCurrentInstance: () => ({ router: { path: '' } }),
  },
  getEnv: () => 'WEAPP',
  eventCenter: { on: vi.fn(), off: vi.fn(), trigger: vi.fn() },
  getCurrentInstance: () => ({ router: { path: '' } }),
  nextTick: (cb: () => void) => cb(),
}))

// 依赖上方对 @tarojs/components 的 mock，需在 vi.mock 之后引入
// eslint-disable-next-line import/first
import { NoticeBar } from '../noticebar.taro'
// eslint-disable-next-line import/first
import { ConfigProvider } from '@/packages/configprovider/configprovider.taro'

const leftIconEl = (container: HTMLElement) =>
  container.querySelector<HTMLElement>('.nut-noticebar-box-left-icon .nut-icon')

const rightIconEl = (container: HTMLElement) =>
  container.querySelector<HTMLElement>(
    '.nut-noticebar-box-right-icon .nut-icon'
  )

describe('NoticeBar (Taro) icon 色值与主题响应', () => {
  afterEach(() => {
    mockedIsSkyline.mockReturnValue(true)
    mockedHarmony.mockReturnValue(false)
    vi.clearAllTimers()
    vi.useRealTimers()
  })

  it('Skyline 横向与纵向模式下默认左侧和关闭图标注入 #d9500b', () => {
    const { container } = render(<NoticeBar content="公告内容" closeable />)
    expect(leftIconEl(container)?.getAttribute('color')).toBe('#d9500b')
    expect(rightIconEl(container)?.getAttribute('color')).toBe('#d9500b')

    vi.useFakeTimers()
    const { container: verticalContainer, unmount } = render(
      <NoticeBar direction="vertical" list={['公告一', '公告二']} closeable />
    )
    expect(leftIconEl(verticalContainer)?.getAttribute('color')).toBe('#d9500b')
    expect(rightIconEl(verticalContainer)?.getAttribute('color')).toBe(
      '#d9500b'
    )
    unmount()
  })

  it('非 Skyline 且非鸿蒙端不注入内联颜色，鸿蒙端注入默认色值 #d9500b', () => {
    mockedIsSkyline.mockReturnValue(false)
    const { container } = render(<NoticeBar content="公告内容" closeable />)
    expect(leftIconEl(container)?.getAttribute('color')).toBeNull()
    expect(rightIconEl(container)?.getAttribute('color')).toBeNull()

    mockedHarmony.mockReturnValue(true)
    const { container: harmonyContainer } = render(
      <NoticeBar content="公告内容" closeable />
    )
    expect(leftIconEl(harmonyContainer)?.getAttribute('color')).toBe('#d9500b')
    expect(rightIconEl(harmonyContainer)?.getAttribute('color')).toBe('#d9500b')
  })

  it('Skyline 下自定义图标自动补齐默认色值，保留显式 color 与 style.color', () => {
    const { container: defaultCustom } = render(
      <NoticeBar
        content="自定义图标"
        leftIcon={<i className="nut-icon mock-left" />}
        rightIcon={<i className="nut-icon mock-right" />}
      />
    )
    expect(
      defaultCustom
        .querySelector<HTMLElement>('.mock-left')
        ?.getAttribute('color')
    ).toBe('#d9500b')
    expect(
      defaultCustom
        .querySelector<HTMLElement>('.mock-right')
        ?.getAttribute('color')
    ).toBe('#d9500b')

    const { container: explicitColor } = render(
      <NoticeBar
        content="显式 color"
        leftIcon={<i className="nut-icon mock-left" color="#f0250f" />}
        rightIcon={<i className="nut-icon mock-right" color="#f0250f" />}
      />
    )
    expect(
      explicitColor
        .querySelector<HTMLElement>('.mock-left')
        ?.getAttribute('color')
    ).toBe('#f0250f')
    expect(
      explicitColor
        .querySelector<HTMLElement>('.mock-right')
        ?.getAttribute('color')
    ).toBe('#f0250f')

    const { container: explicitStyleColor } = render(
      <NoticeBar
        content="显式 style.color"
        leftIcon={
          <i className="nut-icon mock-left" style={{ color: '#00ff00' }} />
        }
        rightIcon={
          <i className="nut-icon mock-right" style={{ color: '#00ff00' }} />
        }
      />
    )
    const styleLeft =
      explicitStyleColor.querySelector<HTMLElement>('.mock-left')
    const styleRight =
      explicitStyleColor.querySelector<HTMLElement>('.mock-right')
    expect(styleLeft?.getAttribute('color')).toBeNull()
    expect(styleLeft?.style.color).toBe('#00ff00')
    expect(styleRight?.getAttribute('color')).toBeNull()
    expect(styleRight?.style.color).toBe('#00ff00')
  })

  it('Skyline 下读取 ConfigProvider 与 style 中的主题色，style 优先级更高且忽略 var(...) 值', () => {
    const { container: camelProvider } = render(
      <ConfigProvider theme={{ nutuiNoticebarColor: '#3768FA' }}>
        <NoticeBar content="主题色" closeable />
      </ConfigProvider>
    )
    expect(leftIconEl(camelProvider)?.getAttribute('color')).toBe('#3768FA')
    expect(rightIconEl(camelProvider)?.getAttribute('color')).toBe('#3768FA')

    const { container: styleOverride } = render(
      <ConfigProvider theme={{ nutuiNoticebarColor: '#3768FA' }}>
        <NoticeBar
          content="style 覆盖"
          closeable
          style={
            { '--nutui-noticebar-color': '#123456' } as React.CSSProperties
          }
        />
      </ConfigProvider>
    )
    expect(leftIconEl(styleOverride)?.getAttribute('color')).toBe('#123456')
    expect(rightIconEl(styleOverride)?.getAttribute('color')).toBe('#123456')

    const { container: varFallback } = render(
      <ConfigProvider theme={{ nutuiNoticebarColor: 'var(--custom-color)' }}>
        <NoticeBar
          content="var 回退"
          closeable
          style={
            {
              '--nutui-noticebar-color': 'var(--another-color)',
            } as React.CSSProperties
          }
        />
      </ConfigProvider>
    )
    expect(leftIconEl(varFallback)?.getAttribute('color')).toBe('#d9500b')
    expect(rightIconEl(varFallback)?.getAttribute('color')).toBe('#d9500b')
  })
})
