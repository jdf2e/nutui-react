/* eslint-disable global-require */
import * as React from 'react'
import { act, render } from '@testing-library/react'
import '@testing-library/jest-dom'
import { resetTheme, setTheme } from '@/utils/theme'

const mockedIsSkyline = vi.hoisted(() => vi.fn(() => true))
const mockedHarmony = vi.hoisted(() => vi.fn(() => false))

vi.mock('@/utils/taro/is-skyline', () => ({
  default: mockedIsSkyline,
  isSkyline: mockedIsSkyline,
}))

vi.mock('@/utils/taro/platform', () => ({
  harmony: mockedHarmony,
}))

const { MockView } = vi.hoisted(() => {
  const React = require('react')
  const MockView = React.forwardRef(
    ({ children, catchMove, ariaRole, ariaLabel, ...props }: any, ref: any) =>
      React.createElement('div', { ...props, ref }, children)
  )
  MockView.displayName = 'MockView'
  return { MockView }
})

vi.mock('@tarojs/components', () => ({
  View: MockView,
}))

vi.mock('@tarojs/taro', () => ({
  default: {
    getEnv: () => 'WEAPP',
    eventCenter: { on: vi.fn(), off: vi.fn(), trigger: vi.fn() },
    getCurrentInstance: () => ({ router: { path: '/pages/dialog/index' } }),
    nextTick: (cb: () => void) => cb(),
  },
  getEnv: () => 'WEAPP',
  eventCenter: { on: vi.fn(), off: vi.fn(), trigger: vi.fn() },
  getCurrentInstance: () => ({ router: { path: '/pages/dialog/index' } }),
  nextTick: (cb: () => void) => cb(),
}))

// eslint-disable-next-line import/first
import { BaseDialog as Dialog } from '../dialog.taro'

const closeIconColor = (container: HTMLElement) =>
  container
    .querySelector<HTMLElement>('.nut-dialog-close .nut-icon')
    ?.getAttribute('color')

describe('Dialog (Taro)', () => {
  afterEach(() => {
    mockedIsSkyline.mockReturnValue(true)
    mockedHarmony.mockReturnValue(false)
    act(() => {
      resetTheme()
    })
  })

  test('非 Skyline 环境保持原有结构与图标行为', () => {
    mockedIsSkyline.mockReturnValue(false)
    const { container } = render(
      <Dialog visible title="Title" closeIcon>
        Content
      </Dialog>
    )

    expect(container.querySelector('.nut-dialog-wrapper')).toBeNull()
    const outer = container.querySelector('.nut-dialog-outer') as HTMLElement
    expect(outer).toBeInTheDocument()
    const overlay = container.querySelector('.nut-overlay') as HTMLElement
    expect(overlay).toBeInTheDocument()
    expect(overlay).not.toHaveClass('nut-overlay-skyline')
    expect(closeIconColor(container)).toBeNull()
  })

  test('Skyline 环境渲染结构、保留属性并注入底部关闭图标禁用色', () => {
    mockedIsSkyline.mockReturnValue(true)
    const { container, rerender } = render(
      <Dialog
        visible
        title="Title"
        closeIcon
        className="custom-dialog"
        style={{ zIndex: 5000 }}
        segment="left"
      >
        Content
      </Dialog>
    )

    expect(container.querySelector('.nut-dialog-wrapper')).toBeNull()
    const outer = container.querySelector('.nut-dialog-outer') as HTMLElement
    expect(outer).toHaveClass('nut-dialog-outer-segment-left')
    expect(outer).toHaveClass('custom-dialog')
    expect(outer).toHaveStyle({ zIndex: '5000' })
    expect(container.querySelector('.nut-overlay')).toHaveClass(
      'nut-overlay-skyline'
    )
    expect(closeIconColor(container)).toBe('#c2c4cc')

    act(() => {
      setTheme({ disabledColor: '#999999' })
    })
    expect(closeIconColor(container)).toBe('#999999')

    rerender(
      <Dialog
        visible
        title="Title"
        style={{ position: 'absolute', top: 0, left: 0 }}
        segment="center"
      >
        Content
      </Dialog>
    )
    expect(outer).toHaveClass('nut-dialog-outer-segment-center')
    expect(outer).toHaveStyle({ position: 'absolute', top: '0px', left: '0px' })
  })
})
