import { act, renderHook } from '@testing-library/react'
import Taro from '@tarojs/taro'
import { useDuoLayout } from '../use-duo-layout'

const taroMock = vi.hoisted(() => {
  let systemInfo: any = {
    windowWidth: 867,
    windowHeight: 669,
    screenWidth: 951,
    screenHeight: 669,
    foldState: 'fullyOpen',
    deviceOrientation: 'landscape',
    platform: 'ios',
  }
  const asyncCallbacks: Array<(info: any) => void> = []
  const resizeCallbacks: Array<() => void> = []
  const getSystemInfoSync = vi.fn(() => {
    if (systemInfo instanceof Error) throw systemInfo
    return systemInfo
  })
  const getSystemInfo = vi.fn((options: any) => {
    asyncCallbacks.push(options.success)
  })
  return {
    getSystemInfoSync,
    getSystemInfo,
    asyncCallbacks,
    resizeCallbacks,
    setSystemInfo(info: any) {
      systemInfo = info
    },
    triggerResize() {
      ;[...resizeCallbacks].forEach((callback) => callback())
    },
    reset() {
      systemInfo = {
        windowWidth: 867,
        windowHeight: 669,
        screenWidth: 951,
        screenHeight: 669,
        foldState: 'fullyOpen',
        deviceOrientation: 'landscape',
        platform: 'ios',
      }
      asyncCallbacks.length = 0
      resizeCallbacks.length = 0
      getSystemInfoSync.mockClear()
      getSystemInfo.mockClear()
    },
  }
})

vi.mock('@tarojs/taro', () => {
  // eslint-disable-next-line global-require
  const React = require('react')
  const mocked = {
    getSystemInfoSync: taroMock.getSystemInfoSync,
    getSystemInfo: taroMock.getSystemInfo,
    useResize(callback: () => void) {
      React.useEffect(() => {
        taroMock.resizeCallbacks.push(callback)
        return () => {
          const index = taroMock.resizeCallbacks.indexOf(callback)
          if (index >= 0) taroMock.resizeCallbacks.splice(index, 1)
        }
      }, [callback])
    },
  }
  return { ...mocked, default: mocked }
})

afterEach(() => {
  vi.useRealTimers()
  delete (Taro as any).JDNavigationBar
  taroMock.reset()
})

test('ignores a stale async system-info result after bottom changes to top', () => {
  taroMock.setSystemInfo({
    windowWidth: 900,
    windowHeight: 600,
    screenWidth: 900,
    isFoldable: true,
    platform: 'ios',
  })
  const { result, rerender } = renderHook(
    ({ kind }) => useDuoLayout(true, kind),
    { initialProps: { kind: 'bottom' as 'bottom' | 'top' } }
  )

  rerender({ kind: 'top' })
  expect(taroMock.asyncCallbacks).toHaveLength(2)

  act(() => {
    taroMock.asyncCallbacks[1]({
      windowWidth: 600,
      windowHeight: 600,
      screenWidth: 600,
      foldState: 'fullyOpen',
      platform: 'ios',
    })
  })
  expect(result.current.popupStyle).toMatchObject({ top: 0, width: 600 })
  const currentLayout = result.current

  act(() => {
    taroMock.asyncCallbacks[0]({
      windowWidth: 800,
      windowHeight: 600,
      screenWidth: 800,
      foldState: 'fullyOpen',
      platform: 'ios',
    })
  })
  expect(result.current).toBe(currentLayout)
  expect(result.current.popupStyle).toMatchObject({ top: 0, width: 600 })
})

test('cancels a queued resize when the overlay closes', () => {
  vi.useFakeTimers()
  const { rerender } = renderHook(
    ({ active }) => useDuoLayout(active, 'center'),
    {
      initialProps: { active: true },
    }
  )
  const readsBeforeResize = taroMock.getSystemInfoSync.mock.calls.length

  act(() => taroMock.triggerResize())
  rerender({ active: false })
  const readsAfterClose = taroMock.getSystemInfoSync.mock.calls.length
  act(() => vi.advanceTimersByTime(30))

  expect(readsBeforeResize).toBeGreaterThan(0)
  expect(taroMock.getSystemInfoSync).toHaveBeenCalledTimes(readsAfterClose)
})

test('refreshes immediately when segment, splitSide, and centerBase change', () => {
  const { result, rerender } = renderHook(
    ({ segment, splitSide, centerBase }) =>
      useDuoLayout(true, 'center', { segment, splitSide, centerBase }),
    {
      initialProps: {
        segment: 'left' as string | undefined,
        splitSide: undefined as 'left' | 'right' | undefined,
        centerBase: undefined as 'safeArea' | 'full' | undefined,
      },
    }
  )
  expect(result.current.popupStyle.left).toBe(237.5)

  rerender({ segment: 'center', splitSide: undefined, centerBase: undefined })
  expect(result.current.popupStyle.left).toBe(433.5)

  taroMock.setSystemInfo({
    windowWidth: 391,
    windowHeight: 844,
    screenWidth: 951,
    screenHeight: 844,
    foldState: 'fullyOpen',
    deviceOrientation: 'landscape',
    platform: 'ios',
    avoidAreas: [{ x: 0, y: 0, width: 84, height: 844 }],
  })
  rerender({ segment: undefined, splitSide: 'left', centerBase: 'full' })
  expect(result.current.baseRect).toMatchObject({ left: -84, width: 475 })

  rerender({ segment: undefined, splitSide: 'right', centerBase: 'full' })
  expect(result.current.baseRect).toMatchObject({ left: 0, width: 475 })

  rerender({ segment: undefined, splitSide: 'right', centerBase: 'safeArea' })
  expect(result.current.baseRect).toMatchObject({ left: 0, width: 391 })
})

test('does not call the native appearance bridge on ordinary iOS', () => {
  taroMock.setSystemInfo({
    windowWidth: 390,
    windowHeight: 844,
    screenWidth: 390,
    platform: 'ios',
  })
  const setIOSDialogAppearanceSync = vi.fn(() => true)
  ;(Taro as any).JDNavigationBar = { setIOSDialogAppearanceSync }

  const { unmount } = renderHook(() =>
    useDuoLayout(true, 'center', {}, { enabled: true, color: '#000000B3' })
  )
  unmount()

  expect(setIOSDialogAppearanceSync).not.toHaveBeenCalled()
})

test('degrades to an empty layout when system info throws', () => {
  taroMock.setSystemInfo(new Error('unsupported host'))

  const { result } = renderHook(() => useDuoLayout(true, 'center'))

  expect(result.current.enabled).toBe(false)
  expect(result.current.contentStyle).toEqual({})
})
