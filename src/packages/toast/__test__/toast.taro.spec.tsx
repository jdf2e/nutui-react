/* eslint-disable global-require */
import * as React from 'react'
import { act, render } from '@testing-library/react'
import '@testing-library/jest-dom'
import { afterEach, describe, expect, it } from 'vitest'
import { setTheme, resetTheme } from '@/utils/theme'

// 默认按 Skyline 环境断言；非 Skyline 用例会单独切换为 false
const mockedIsSkyline = vi.hoisted(() => vi.fn(() => true))
const mockedHarmony = vi.hoisted(() => vi.fn(() => false))
const mockedUseLockScrollTaro = vi.hoisted(() =>
  vi.fn(() => ({ current: null }))
)
vi.mock('@/utils/taro/is-skyline', () => ({
  default: mockedIsSkyline,
  isSkyline: mockedIsSkyline,
}))
vi.mock('@/utils/taro/platform', () => ({
  harmony: mockedHarmony,
  td: () => false,
}))
vi.mock('@/hooks/taro/use-lock-scoll', () => ({
  useLockScrollTaro: mockedUseLockScrollTaro,
}))

const { MockView, MockText } = vi.hoisted(() => {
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
    MockText: passThrough('span'),
  }
})

vi.mock('@tarojs/components', () => ({
  View: MockView,
  Text: MockText,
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
import { Toast } from '../toast.taro'
// eslint-disable-next-line import/first
import { ConfigProvider } from '@/packages/configprovider/configprovider.taro'

const iconEl = (container: HTMLElement) =>
  container.querySelector<HTMLElement>('.nut-toast-icon-wrapper .nut-icon')

const iconColor = (container: HTMLElement) =>
  iconEl(container)?.getAttribute('color')

describe('Toast (Taro) icon 色值与主题响应', () => {
  afterEach(() => {
    mockedUseLockScrollTaro.mockClear()
    mockedIsSkyline.mockReturnValue(true)
    mockedHarmony.mockReturnValue(false)
    act(() => {
      resetTheme()
    })
  })

  it.each(['success', 'fail', 'warn', 'loading'] as const)(
    'Skyline 下内置 %s 图标注入默认白色，并在 setTheme 后更新',
    (iconType) => {
      const { container } = render(
        <Toast visible icon={iconType} title="提示" />
      )
      expect(iconColor(container)).toBe('#ffffff')

      act(() => {
        setTheme({ whiteColor: '#f5f5f5' })
      })
      expect(iconColor(container)).toBe('#f5f5f5')
    }
  )

  it('非 Skyline 端内置图标默认不注入内联颜色（交由 CSS），setTheme 后才注入', () => {
    mockedIsSkyline.mockReturnValue(false)
    const { container } = render(<Toast visible icon="success" title="成功" />)
    expect(iconColor(container)).toBeNull()

    act(() => {
      setTheme({ whiteColor: '#f5f5f5' })
    })
    expect(iconColor(container)).toBe('#f5f5f5')
  })

  it('鸿蒙端（非 Skyline）内置图标未显式设置时沿用默认白色注入内联颜色', () => {
    mockedIsSkyline.mockReturnValue(false)
    mockedHarmony.mockReturnValue(true)
    const { container } = render(<Toast visible icon="success" title="成功" />)
    expect(iconColor(container)).toBe('#ffffff')
  })

  it('Skyline 下自定义 icon 未设置 color 时补齐白色，显式 color 或 style.color 时保持原值', () => {
    const { container: defaultContainer } = render(
      <Toast
        visible
        icon={<i className="nut-icon mock-custom" />}
        content="自定义"
      />
    )
    expect(
      defaultContainer
        .querySelector<HTMLElement>('.mock-custom')
        ?.getAttribute('color')
    ).toBe('#ffffff')

    const { container: colorPropContainer } = render(
      <Toast
        visible
        icon={<i className="nut-icon mock-custom" color="#ff0f23" />}
        content="显式 color"
      />
    )
    expect(
      colorPropContainer
        .querySelector<HTMLElement>('.mock-custom')
        ?.getAttribute('color')
    ).toBe('#ff0f23')

    const { container: styleColorContainer } = render(
      <Toast
        visible
        icon={
          <i className="nut-icon mock-custom" style={{ color: '#00ff00' }} />
        }
        content="显式 style.color"
      />
    )
    const styleIcon =
      styleColorContainer.querySelector<HTMLElement>('.mock-custom')
    expect(styleIcon?.getAttribute('color')).toBeNull()
    expect(styleIcon?.style.color).toBe('#00ff00')
  })

  it('Skyline 下读取 ConfigProvider nutuiWhite 兜底，且 setTheme 优先级更高', () => {
    const { container } = render(
      <ConfigProvider theme={{ nutuiWhite: '#fafafa' }}>
        <Toast visible icon="success" title="成功" />
      </ConfigProvider>
    )
    expect(iconColor(container)).toBe('#fafafa')

    act(() => {
      setTheme({ whiteColor: '#eeeeee' })
    })
    expect(iconColor(container)).toBe('#eeeeee')
  })

  it('icon="text" 不渲染图标容器', () => {
    const { container } = render(<Toast visible icon="text" content="纯文本" />)
    expect(container.querySelector('.nut-toast-icon-wrapper')).toBeNull()
  })

  it('keeps wrapper zIndex and separates overlay and content styles', () => {
    const { container } = render(
      <Toast
        visible
        zIndex={1688}
        style={{ backgroundColor: 'rgb(1, 2, 3)' }}
        overlayStyle={{ opacity: 0.4 }}
        contentStyle={{ color: 'rgb(4, 5, 6)' }}
        content="分层样式"
      />
    )
    const wrapper = container.querySelector('.nut-toast-wrapper') as HTMLElement
    const overlay = container.querySelector('.nut-toast-overlay') as HTMLElement
    const inner = container.querySelector('.nut-toast-inner') as HTMLElement

    expect(wrapper).toHaveStyle({ zIndex: '1688' })
    expect(overlay).toHaveStyle({
      backgroundColor: 'rgb(1, 2, 3)',
      opacity: '0.4',
    })
    expect(inner).toHaveStyle({ color: 'rgb(4, 5, 6)' })
    expect(inner.style.backgroundColor).toBe('')
  })

  it('locks scrolling on the wrapper even without an overlay', () => {
    const { container, rerender, unmount } = render(
      <Toast visible hasOverlay={false} lockScroll content="非阻断提示" />
    )

    expect(container.querySelector('.nut-toast-wrapper')).toBeInTheDocument()
    expect(container.querySelector('.nut-toast-overlay')).toBeNull()
    expect(mockedUseLockScrollTaro).toHaveBeenLastCalledWith(true)

    rerender(
      <Toast
        visible={false}
        hasOverlay={false}
        lockScroll
        content="非阻断提示"
      />
    )
    expect(mockedUseLockScrollTaro).toHaveBeenLastCalledWith(false)
    unmount()
  })
})
