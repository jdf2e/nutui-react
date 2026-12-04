/* eslint-disable global-require, @typescript-eslint/no-var-requires */
import * as React from 'react'
import { render, act, fireEvent } from '@testing-library/react'
import '@testing-library/jest-dom'
import Taro from '@tarojs/taro'
import { Popup } from '../popup.taro'

const mockedIsSkyline = vi.hoisted(() => vi.fn(() => false))

vi.mock('@/utils/taro/is-skyline', () => ({
  default: mockedIsSkyline,
  isSkyline: mockedIsSkyline,
}))

vi.mock('@tarojs/taro', () => {
  const React = require('react')
  const defaultSystemInfo = {
    windowWidth: 867,
    windowHeight: 669,
    screenWidth: 951,
    foldState: 'fullyOpen',
    deviceOrientation: 'landscape',
  }
  let systemInfo: any = { ...defaultSystemInfo }

  const resizeCallbacks: Array<() => void> = []

  const mocked = {
    getSystemInfoSync: () => systemInfo,
    getSystemInfo: (opts: any) => opts?.success?.(systemInfo),
    useResize: (cb: any) => {
      React.useEffect(() => {
        resizeCallbacks.push(cb)
        return () => {
          const index = resizeCallbacks.indexOf(cb)
          if (index >= 0) resizeCallbacks.splice(index, 1)
        }
      }, [cb])
    },
    __triggerResize: () => {
      ;[...resizeCallbacks].forEach((cb) => cb())
    },
    getEnv: () => 'WEAPP',
    nextTick: (cb: any) => setTimeout(cb, 0),
    __setMockSystemInfo: (info: any) => {
      systemInfo = { ...systemInfo, ...info }
    },
    __resetMockSystemInfo: () => {
      systemInfo = { ...defaultSystemInfo }
    },
  }

  return {
    ...mocked,
    default: mocked,
  }
})

const { MockView } = vi.hoisted(() => {
  const React = require('react')
  const MockView = React.forwardRef(
    ({ children, catchMove, ariaRole, ariaLabel, ...props }: any, ref: any) =>
      React.createElement(
        'div',
        { ...props, role: ariaRole, 'aria-label': ariaLabel, ref },
        children
      )
  )
  MockView.displayName = 'MockView'
  return { MockView }
})

vi.mock('@tarojs/components', () => ({
  View: MockView,
  Text: ({ children, ...props }: any) => {
    const React = require('react')
    return React.createElement('span', props, children)
  },
}))

describe('Popup Taro Component & Duo Adaptation', () => {
  afterEach(() => {
    vi.clearAllMocks()
    ;(Taro as any).__resetMockSystemInfo()
    delete (Taro as any).JDNavigationBar
    vi.useRealTimers()
  })

  test('should expose an accessible dialog name', () => {
    const { container, rerender } = render(
      <Popup visible title="选择地址">
        内容
      </Popup>
    )
    expect(container.querySelector('.nut-popup')).toHaveAttribute(
      'role',
      'dialog'
    )
    expect(container.querySelector('.nut-popup')).toHaveAttribute(
      'aria-label',
      '选择地址'
    )

    rerender(<Popup visible ariaLabel="地址弹层" />)
    expect(container.querySelector('.nut-popup')).toHaveAttribute(
      'aria-label',
      '地址弹层'
    )
  })

  test('should open once and stay closed after an internal overlay close', () => {
    const onOpen = vi.fn()
    const onClose = vi.fn()
    const { container, rerender } = render(
      <Popup visible={false} onOpen={onOpen} onClose={onClose} />
    )
    rerender(<Popup visible onOpen={onOpen} onClose={onClose} />)
    expect(onOpen).toHaveBeenCalledTimes(1)

    fireEvent.click(container.querySelector('.nut-overlay') as HTMLElement)
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onOpen).toHaveBeenCalledTimes(1)
  })

  test('should keep Popup-controlled overlay behavior and merge custom styles', () => {
    const overlayClick = vi.fn()
    const onClose = vi.fn()
    const { container } = render(
      <Popup
        visible
        zIndex={1400}
        onClose={onClose}
        overlayProps={{
          onClick: overlayClick,
          style: { backgroundColor: 'rgb(255, 0, 0)' },
        }}
      />
    )
    const overlay = container.querySelector('.nut-overlay') as HTMLElement
    expect(overlay).toHaveStyle({
      backgroundColor: 'rgb(255, 0, 0)',
      zIndex: '1400',
    })
    fireEvent.click(overlay)
    expect(overlayClick).not.toHaveBeenCalled()
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test('should disable both overlay and content animation when animated is false', () => {
    const { container } = render(<Popup visible animated={false} />)
    const overlay = container.querySelector('.nut-overlay') as HTMLElement
    const popup = container.querySelector('.nut-popup') as HTMLElement

    expect(
      overlay.style.getPropertyValue('--nutui-overlay-animation-duration')
    ).toBe('0ms')
    expect(
      popup.style.getPropertyValue('--nutui-popup-animation-duration')
    ).toBe('0ms')
  })

  test('should render both overlay and popup content with correct zIndex', () => {
    ;(Taro as any).__setMockSystemInfo({
      foldState: 'fullyOpen',
      deviceOrientation: 'landscape',
    })

    const { container } = render(
      <Popup visible position="bottom" zIndex={1200}>
        <div data-testid="popup-child">弹层内容</div>
      </Popup>
    )

    const overlayEle = container.querySelector('.nut-overlay') as HTMLElement
    const popupEle = container.querySelector('.nut-popup') as HTMLElement

    expect(overlayEle).toBeInTheDocument()
    expect(popupEle).toBeInTheDocument()

    // Content zIndex must be strictly greater than Overlay zIndex
    expect(Number(popupEle.style.zIndex)).toBeGreaterThan(
      Number(overlayEle.style.zIndex)
    )
  })

  test('should adapt to Duo halfOpen microBent posture', () => {
    ;(Taro as any).__setMockSystemInfo({
      foldState: 'halfOpen',
      deviceOrientation: 'landscape',
      windowWidth: 867,
      windowHeight: 669,
      screenWidth: 951,
    })

    const { container } = render(
      <Popup visible position="center">
        Duo 居中弹层
      </Popup>
    )

    const popupEle = container.querySelector('.nut-popup') as HTMLElement
    expect(popupEle).toBeInTheDocument()
    expect(popupEle.className).toContain('nut-popup-duo')
    expect(popupEle.style.left).toBe('237.5px')
  })

  test('should smoothly transition from fullyOpen center to halfOpen left', () => {
    vi.useFakeTimers()
    ;(Taro as any).__setMockSystemInfo({
      foldState: 'fullyOpen',
      deviceOrientation: 'landscape',
      windowWidth: 867,
      windowHeight: 669,
      screenWidth: 951,
    })

    const { container } = render(
      <Popup visible position="center">
        Duo 动态居中弹层
      </Popup>
    )

    const popupEle = container.querySelector('.nut-popup') as HTMLElement
    expect(popupEle).toBeInTheDocument()
    expect(popupEle.className).not.toContain('nut-popup-duo')
    expect(popupEle.style.left).toBe('433.5px')

    // Bending device into halfOpen
    ;(Taro as any).__setMockSystemInfo({
      foldState: 'halfOpen',
    })

    act(() => {
      ;(Taro as any).__triggerResize()
    })

    // Advance 300ms: rAF animation completes, reaching halfOpen left center
    act(() => {
      vi.advanceTimersByTime(300)
    })

    expect(popupEle.className).toContain('nut-popup-duo')
    expect(popupEle.style.left).toBe('237.5px')

    vi.useRealTimers()
  })

  test('should center bottom and top popup with max-width 653px on fullyOpen dual-screen', () => {
    ;(Taro as any).__setMockSystemInfo({
      foldState: 'fullyOpen',
      deviceOrientation: 'landscape',
      windowWidth: 933,
      windowHeight: 669,
      screenWidth: 933,
    })

    const { container: bottomContainer } = render(
      <Popup visible position="bottom">
        底部面板
      </Popup>
    )

    const bottomEle = bottomContainer.querySelector('.nut-popup') as HTMLElement
    expect(bottomEle).toBeInTheDocument()
    expect(bottomEle.className).toContain('nut-popup-duo')
    expect(bottomEle.className).toContain('nut-popup-bottom')
    expect(bottomEle.style.width).toBe('653px')
    expect(bottomEle.style.maxWidth).toBe('653px')
    // (933 - 653) / 2 = 140
    expect(bottomEle.style.left).toBe('140px')

    const { container: topContainer } = render(
      <Popup visible position="top">
        顶部面板
      </Popup>
    )

    const topEle = topContainer.querySelector('.nut-popup') as HTMLElement
    expect(topEle).toBeInTheDocument()
    expect(topEle.className).toContain('nut-popup-duo')
    expect(topEle.className).toContain('nut-popup-top')
    expect(topEle.style.width).toBe('653px')
    expect(topEle.style.maxWidth).toBe('653px')
    expect(topEle.style.left).toBe('140px')
  })

  test.each(['bottom', 'top'] as const)(
    'should keep a closed Duo %s popup out of the right safe area when navigation is covered',
    (position) => {
      vi.useFakeTimers()
      const setIOSDialogAppearanceSync = vi.fn(() => true)
      ;(Taro as any).JDNavigationBar = { setIOSDialogAppearanceSync }
      ;(Taro as any).__setMockSystemInfo({
        platform: 'ios',
        foldState: 'closed',
        deviceOrientation: 'portrait',
        windowWidth: 375,
        windowHeight: 669,
        screenWidth: 459,
        lengthScaleRatio: 0.9,
      })

      const { container, unmount } = render(
        <Popup visible overlay position={position}>
          闭合态面板
        </Popup>
      )
      const popup = container.querySelector('.nut-popup') as HTMLElement
      const overlay = container.querySelector('.nut-overlay') as HTMLElement

      expect(setIOSDialogAppearanceSync).toHaveBeenCalledWith(
        expect.objectContaining({ active: true })
      )
      expect(popup.style.left).toBe('0px')
      expect(parseFloat(popup.style.width)).toBeCloseTo(375 / 0.9)
      expect(overlay.style.width).toBe('')

      // 展开后恢复整窗居中限宽，闭合后重新避开右侧安全区。
      ;(Taro as any).__setMockSystemInfo({
        foldState: 'fullyOpen',
        deviceOrientation: 'landscape',
        windowWidth: 867,
        screenWidth: 951,
        lengthScaleRatio: 1,
      })
      act(() => (Taro as any).__triggerResize())
      act(() => vi.advanceTimersByTime(300))
      expect(popup.style.width).toBe('653px')
      expect(popup.style.left).toBe('149px')
      ;(Taro as any).__setMockSystemInfo({
        foldState: 'closed',
        deviceOrientation: 'portrait',
        windowWidth: 375,
        screenWidth: 459,
      })
      act(() => (Taro as any).__triggerResize())
      act(() => vi.advanceTimersByTime(300))
      expect(popup.style.width).toBe('375px')
      expect(popup.style.left).toBe('0px')

      unmount()
    }
  )

  test('should acquire and release iOS native navigation appearance for Popup with overlay', () => {
    const setIOSDialogAppearanceSync = vi.fn(() => true)
    ;(Taro as any).JDNavigationBar = {
      setIOSDialogAppearanceSync,
    }
    ;(Taro as any).__setMockSystemInfo({
      platform: 'ios',
      foldState: 'fullyOpen',
      deviceOrientation: 'landscape',
      windowWidth: 867,
      windowHeight: 669,
      screenWidth: 951,
      lengthScaleRatio: 1,
    })

    const { unmount } = render(
      <Popup visible overlay position="bottom">
        底部导航外观测试
      </Popup>
    )

    expect(setIOSDialogAppearanceSync).toHaveBeenCalledWith(
      expect.objectContaining({
        active: true,
        viewBackgroundColor: '#000000B3',
      })
    )

    unmount()

    expect(setIOSDialogAppearanceSync).toHaveBeenCalledWith(
      expect.objectContaining({
        active: false,
      })
    )
  })

  test('should adapt Popup to split-screen mode for both left and right split', () => {
    const setIOSDialogAppearanceSync = vi.fn(() => true)
    ;(Taro as any).JDNavigationBar = {
      setIOSDialogAppearanceSync,
    }

    // 1. 左侧分屏：Popup center 严格以 50% 居中，Popup bottom 铺满单屏宽度（466px）
    ;(Taro as any).__setMockSystemInfo({
      platform: 'ios',
      foldState: 'fullyOpen',
      deviceOrientation: 'landscape',
      windowWidth: 466,
      windowHeight: 844,
      screenWidth: 951,
      screenHeight: 844,
      splitSide: 'left',
      avoidAreas: [{ x: 466, y: 0, width: 9, height: 844 }],
    })

    const { container: leftCenterContainer, unmount: unmountLeftCenter } =
      render(
        <Popup visible overlay position="center">
          左侧分屏居中
        </Popup>
      )
    const leftCenterPopup = leftCenterContainer.querySelector(
      '.nut-popup'
    ) as HTMLElement
    expect(leftCenterPopup.style.left).toBe('50%')
    expect(leftCenterPopup.style.transform).toBe('translate(-50%, -50%)')
    unmountLeftCenter()

    const { container: leftBottomContainer, unmount: unmountLeftBottom } =
      render(
        <Popup visible overlay position="bottom">
          左侧分屏底部
        </Popup>
      )
    const leftBottomPopup = leftBottomContainer.querySelector(
      '.nut-popup'
    ) as HTMLElement
    expect(leftBottomPopup.style.left).toBe('0px')
    expect(leftBottomPopup.style.width).toBe('466px')
    unmountLeftBottom()

    // 2. 右侧分屏（覆盖安全区）：Popup center 居中于 237.5px，Popup bottom 避开右侧安全区（382px）
    ;(Taro as any).__setMockSystemInfo({
      platform: 'ios',
      foldState: 'fullyOpen',
      deviceOrientation: 'landscape',
      windowWidth: 382,
      windowHeight: 844,
      screenWidth: 951,
      screenHeight: 844,
      splitSide: 'right',
      avoidAreas: [{ x: 382, y: 0, width: 84, height: 844 }],
    })

    const { container: rightCenterContainer, unmount: unmountRightCenter } =
      render(
        <Popup visible overlay position="center">
          右侧分屏居中
        </Popup>
      )
    const rightCenterPopup = rightCenterContainer.querySelector(
      '.nut-popup'
    ) as HTMLElement
    expect(rightCenterPopup.style.left).toBe('50%')
    unmountRightCenter()

    const {
      container: rightCenterSafeAreaContainer,
      unmount: unmountRightCenterSafeArea,
    } = render(
      <Popup visible overlay position="center" centerBase="safeArea">
        右侧分屏安全区居中
      </Popup>
    )
    const rightCenterSafeAreaPopup = rightCenterSafeAreaContainer.querySelector(
      '.nut-popup'
    ) as HTMLElement
    expect(rightCenterSafeAreaPopup.style.left).toBe('50%')
    unmountRightCenterSafeArea()

    const { container: rightBottomContainer, unmount: unmountRightBottom } =
      render(
        <Popup visible overlay position="bottom">
          右侧分屏底部
        </Popup>
      )
    const rightBottomPopup = rightBottomContainer.querySelector(
      '.nut-popup'
    ) as HTMLElement
    expect(rightBottomPopup.style.left).toBe('0px')
    // 避开右侧安全区（84px 侧边栏），面板宽度对齐业务窗宽 382px，蒙层覆盖整窗
    expect(rightBottomPopup.style.width).toBe('382px')
    unmountRightBottom()
  })
})

describe('Popup (Taro Skyline)', () => {
  beforeEach(() => {
    mockedIsSkyline.mockReset()
  })

  afterEach(() => {
    mockedIsSkyline.mockReturnValue(false)
  })

  test('非 Skyline 环境不渲染 wrapper 且不追加 skyline 类，保持原有结构', () => {
    mockedIsSkyline.mockReturnValue(false)
    const { container } = render(
      <Popup visible position="bottom">
        Content
      </Popup>
    )

    expect(container.querySelector('.nut-popup-wrapper')).toBeNull()
    const popup = container.querySelector('.nut-popup') as HTMLElement
    expect(popup).toBeInTheDocument()
    const overlay = container.querySelector('.nut-overlay') as HTMLElement
    expect(overlay).toBeInTheDocument()
    expect(overlay).not.toHaveClass('nut-overlay-skyline')
  })

  test('Skyline 环境使用固定定位 wrapper 包裹弹层，overlay 追加 skyline 类', () => {
    mockedIsSkyline.mockReturnValue(true)
    const { container } = render(
      <Popup visible position="bottom">
        Content
      </Popup>
    )

    const wrapper = container.querySelector(
      '.nut-popup-wrapper.nut-popup-wrapper-bottom'
    ) as HTMLElement
    expect(wrapper).toBeInTheDocument()
    expect(wrapper.firstElementChild).toHaveClass('nut-popup')
    const overlay = container.querySelector('.nut-overlay') as HTMLElement
    expect(overlay).toHaveClass('nut-overlay-skyline')
  })

  test('Skyline 环境将调用方 style.zIndex 透传到 wrapper', () => {
    mockedIsSkyline.mockReturnValue(true)
    const { container, rerender } = render(
      <Popup visible position="center" style={{ zIndex: 5000 }}>
        Content
      </Popup>
    )

    const wrapper = container.querySelector('.nut-popup-wrapper') as HTMLElement
    expect(wrapper).toHaveStyle({ zIndex: '5000' })

    rerender(
      <Popup visible position="center" style={{ zIndex: 0 }}>
        Content
      </Popup>
    )
    expect(wrapper).toHaveStyle({ zIndex: '0' })
  })

  test('Skyline 环境设置自定义 style.position 时不渲染 wrapper，保留原定位参照容器', () => {
    mockedIsSkyline.mockReturnValue(true)
    const { container } = render(
      <div style={{ position: 'relative' }}>
        <Popup
          visible
          portal={false as any}
          style={{ position: 'absolute', top: 0, left: 0 }}
          overlayStyle={{ position: 'absolute' }}
        >
          Content
        </Popup>
      </div>
    )

    expect(container.querySelector('.nut-popup-wrapper')).toBeNull()
    const popup = container.querySelector('.nut-popup') as HTMLElement
    expect(popup).toHaveStyle({ position: 'absolute', top: '0px', left: '0px' })
    const overlay = container.querySelector('.nut-overlay') as HTMLElement
    expect(overlay).not.toHaveClass('nut-overlay-skyline')
  })
})
