/* eslint-disable global-require, @typescript-eslint/no-var-requires */
import * as React from 'react'
import { render, act, createEvent, fireEvent } from '@testing-library/react'
import '@testing-library/jest-dom'
import Taro from '@tarojs/taro'
import { ScrollView, Swiper, View } from '@tarojs/components'
import { Popup } from '../popup.taro'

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
    __resizeCount: () => resizeCallbacks.length,
    __triggerResize: () => {
      ;[...resizeCallbacks].forEach((cb) => cb())
    },
    getEnv: () => {
      if (systemInfo.env) return systemInfo.env
      if (systemInfo.platform === 'harmony') return 'HARMONY'
      return ['ios', 'android'].includes(systemInfo.platform)
        ? 'DYNAMIC'
        : 'WEAPP'
    },
    createSelectorQuery: () => {
      const selectors: string[] = []
      const query = {
        select: (selector: string) => {
          selectors.push(selector)
          return query
        },
        fields: () => query,
        boundingClientRect: () => query,
        exec: (callback: (rects: unknown[]) => void) => {
          const result = selectors.map((selector) => {
            const node = document.querySelector(selector)
            if (selector.startsWith('#'))
              return {
                height: selector.endsWith('-surface')
                  ? (systemInfo.hostRectHeight?.() ?? 720)
                  : (systemInfo.rectHeight?.(node) ??
                    systemInfo.panelRectHeight ??
                    400),
                left: 0,
              }
            if (!node) return null
            if (selector.endsWith('-end'))
              return {
                bottom:
                  systemInfo.listBottom ?? 1000 - node.parentElement!.scrollTop,
              }
            systemInfo.readList?.(node.id)
            return {
              height: 300,
              top: 100,
              scrollTop: node.scrollTop,
              scrollHeight:
                systemInfo.listHeights?.[node.id] ?? systemInfo.listHeight,
            }
          })
          if (selectors[0].startsWith('#') && systemInfo.pressDelay)
            setTimeout(() => callback(result), systemInfo.pressDelay)
          else callback(result)
        },
      }
      return query
    },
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

const layoutHandlers = vi.hoisted(() => new Map<string, (event: any) => void>())
const { MockView, MockScroll, scrollHandlers } = vi.hoisted(() => {
  const React = require('react')
  const MockView = React.forwardRef(
    (
      { children, catchMove, ariaRole, ariaLabel, onLayout, ...props }: any,
      ref: any
    ) => {
      if (onLayout) layoutHandlers.set(props.id, onLayout)
      else layoutHandlers.delete(props.id)
      return React.createElement(
        'div',
        {
          ...props,
          role: ariaRole,
          'aria-label': ariaLabel,
          ref,
          'data-catch-move': catchMove,
          'data-top': props.style?.top,
          'data-max-height': props.style?.maxHeight,
          'data-padding-top': props.style?.paddingTop,
          'data-margin-top': props.style?.marginTop,
          'data-height': props.style?.height,
        },
        children
      )
    }
  )
  MockView.displayName = 'MockView'
  const scrollHandlers = new Map<string, Record<string, (event: any) => void>>()
  const MockScroll = React.forwardRef(
    (
      { children, id, className, bounces, scrollY, style, ...handlers }: any,
      ref: any
    ) => {
      const scrollTo = React.useMemo(() => vi.fn(), [])
      if (id) {
        scrollHandlers.set(id, { ...handlers, scrollTo })
      }
      React.useImperativeHandle(ref, () => ({
        scrollTo,
        get scrollTop() {
          return document.getElementById(id)?.scrollTop
        },
      }))
      return React.createElement(
        'div',
        {
          id,
          className: handlers.scrollX
            ? `taro-scroll-view__scroll-x ${className || ''}`
            : className,
          onClick: handlers.onClick,
          // Taro React H5 ScrollView does not forward touchstart to its div.
          onTouchStart: handlers.omitStart ? undefined : handlers.onTouchStart,
          onTouchMove: handlers.onTouchMove,
          'data-bounces': String(bounces),
          'data-scroll-y': String(scrollY),
          'data-height': style?.height,
          style,
          'data-transform': style?.transform,
        },
        children
      )
    }
  )
  MockScroll.displayName = 'MockScroll'
  return { MockView, MockScroll, scrollHandlers }
})

vi.mock('@tarojs/components', () => ({
  View: MockView,
  Swiper: (props: any) => require('react').createElement('div', props),
  ScrollView: MockScroll,
  Text: ({ children, ...props }: any) => {
    const React = require('react')
    return React.createElement('span', props, children)
  },
}))

describe('Popup Taro Component & Duo Adaptation', () => {
  afterEach(() => {
    vi.clearAllMocks()
    scrollHandlers.clear()
    layoutHandlers.clear()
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

  test('finishes legacy transitions with the latest callbacks after a rerender', () => {
    vi.useFakeTimers()
    const afterShow = vi.fn()
    const afterClose = vi.fn()
    const popup = (visible: boolean, value: string) => (
      <Popup
        visible={visible}
        position="top"
        destroyOnClose
        duration={200}
        afterShow={() => afterShow(value)}
        afterClose={() => afterClose(value)}
      >
        {value}
      </Popup>
    )
    const { container, rerender } = render(popup(false, '初始'))
    rerender(popup(true, '打开'))
    act(() => vi.advanceTimersByTime(100))
    rerender(popup(true, '已更新'))
    act(() => vi.advanceTimersByTime(100))
    expect(afterShow.mock.calls).toEqual([['已更新']])

    rerender(popup(false, '关闭'))
    act(() => vi.advanceTimersByTime(100))
    rerender(popup(false, '退场中'))
    expect(container).toHaveTextContent('退场中')
    act(() => vi.advanceTimersByTime(100))
    expect(afterClose.mock.calls).toEqual([['退场中']])
    expect(container.querySelector('.nut-popup')).toBeNull()
  })

  test.each(['position', 'duration'])(
    'finishes the original exit when %s changes and reopens with fresh content',
    (change) => {
      vi.useFakeTimers()
      const afterClose = vi.fn()
      const maskClosed = vi.fn()
      const popup = (visible: boolean, changed = false) => (
        <Popup
          visible={visible}
          destroyOnClose
          duration={changed && change === 'duration' ? 600 : 200}
          position={changed && change === 'position' ? 'top' : 'bottom'}
          afterClose={afterClose}
          overlayProps={{ afterClose: () => maskClosed(changed) }}
        >
          <input defaultValue="original" />
        </Popup>
      )
      const { container, getByRole, rerender } = render(popup(true))
      fireEvent.change(getByRole('textbox'), { target: { value: 'edited' } })
      rerender(popup(false))
      act(() => vi.advanceTimersByTime(100))
      rerender(popup(false, true))
      if (change === 'duration') {
        for (const selector of ['.nut-popup', '.nut-overlay']) {
          expect(
            container.querySelector<HTMLElement>(selector)?.style
              .animationDuration
          ).toBe('200ms')
        }
      }
      act(() => vi.advanceTimersByTime(100))
      expect(container.querySelector('.nut-popup, .nut-overlay')).toBeNull()
      expect(afterClose).toHaveBeenCalledTimes(1)
      expect(maskClosed.mock.calls).toEqual([[true]])
      rerender(popup(true, true))
      expect(getByRole('textbox')).toHaveValue('original')
    }
  )

  test('reopening during exit cancels destruction of the current content', () => {
    vi.useFakeTimers()
    const afterClose = vi.fn()
    const popup = (visible: boolean) => (
      <Popup
        visible={visible}
        destroyOnClose
        duration={200}
        afterClose={afterClose}
      >
        <input />
      </Popup>
    )
    const { getByRole, rerender } = render(popup(true))
    const input = getByRole('textbox')
    rerender(popup(false))
    act(() => vi.advanceTimersByTime(100))
    rerender(popup(true))
    act(() => vi.advanceTimersByTime(200))
    expect(getByRole('textbox')).toBe(input)
    expect(afterClose).not.toHaveBeenCalled()
  })

  test.each([false, true])(
    'respects destroyOnClose=%s without animation',
    (destroyOnClose) => {
      vi.useFakeTimers()
      const afterClose = vi.fn()
      const { container, getByRole } = render(
        <Popup
          visible
          animated={false}
          destroyOnClose={destroyOnClose}
          afterClose={afterClose}
        >
          <input />
        </Popup>
      )
      const input = getByRole('textbox')
      fireEvent.click(container.querySelector('.nut-overlay')!)
      act(() => vi.advanceTimersByTime(0))
      expect(container.querySelector('input')).toBe(
        destroyOnClose ? null : input
      )
      expect(afterClose).toHaveBeenCalledTimes(1)
    }
  )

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

  function openPanel(
    props: Partial<React.ComponentProps<typeof Popup>> = {},
    platform = 'ios'
  ) {
    vi.useFakeTimers()
    ;(Taro as any).__setMockSystemInfo({
      platform,
      windowWidth: 375,
      windowHeight: 800,
    })
    const onClose = vi.fn()
    const body = (
      <ScrollView id="body" scrollY {...{ nestedScroll: true }}>
        正文
      </ScrollView>
    )
    const popup = (
      overrides: typeof props = {},
      content: React.ReactNode = body
    ) => (
      <Popup
        visible
        position="bottom"
        animated={false}
        closeOnPullDown
        onClose={onClose}
        {...props}
        {...overrides}
      >
        {content}
      </Popup>
    )
    const view = render(popup())
    const update = (overrides: typeof props, content?: React.ReactNode) =>
      view.rerender(popup(overrides, content))
    act(() => {
      vi.runAllTimers()
    })
    act(() => {
      vi.runAllTimers()
    })
    if (platform === 'harmony') {
      act(() => {
        vi.runAllTimers()
      })
    }
    const panel = view.container.querySelector(
      '.nut-popup-gesture-panel'
    ) as HTMLElement
    const surface = panel.closest<HTMLElement>('.nut-popup-gesture-surface')!
    const events = scrollHandlers.get(surface.id)!
    const scroll = (scrollTop: number) => ({
      target: { id: surface.id },
      detail: { scrollTop },
    })
    return { ...view, panel, surface, events, scroll, onClose, update }
  }

  test('reports leaving the top when the last gesture is disabled', () => {
    const onReachTopChange = vi.fn()
    const { panel, update } = openPanel(
      { expandable: true, closeOnPullDown: false, onReachTopChange },
      'android'
    )
    pullEvent(panel, 'touchStart', 0, 0)
    pullEvent(panel, 'touchMove', -100, 120)
    pullEvent(panel, 'touchEnd', -100, 140)
    update({ expandable: false })
    expect(onReachTopChange.mock.calls).toEqual([[true], [false]])
  })

  test('cancels an active swipe when disabled', () => {
    const { panel, surface, update, onClose } = openPanel(
      { closeOnSwipeRight: true },
      'android'
    )
    pullEvent(panel, 'touchStart', 0, 0, 15)
    pullEvent(panel, 'touchMove', 0, 120, 180)
    expect(surface.style.transform).toBe('translateY(155vp)')
    update({ closeOnSwipeRight: false })
    expect(surface.style.transform).toBe('translateY(0vp)')
    expect(panel.querySelector('#body')).toHaveAttribute(
      'data-scroll-y',
      'true'
    )
    pullEvent(panel, 'touchEnd', 0, 140, 180)
    expect(onClose).not.toHaveBeenCalled()
  })

  test('preserves the form when switching between default and custom masks', () => {
    const { update, container } = openPanel({}, 'android')
    const form = <input defaultValue="initial" />
    update({}, form)
    const input = container.querySelector('input')!
    input.value = 'business draft'
    update({ overlayStyle: { backgroundColor: 'red' } }, form)
    expect(container.querySelector('input')).toBe(input)
    update({}, form)
    expect(container.querySelector('input')!.value).toBe('business draft')
  })

  test('ignores removed lists when checking a header flick', () => {
    const { panel, update, onClose } = openPanel({ title: '配送' }, 'android')
    scrollHandlers.get('body')!.onScroll({
      currentTarget: panel.querySelector('#body'),
      detail: { scrollTop: 100 },
    })
    update({}, '短正文')
    const header = panel.querySelector('.nut-popup-gesture-header')!
    pullEvent(header, 'touchStart', 0, 100)
    pullEvent(header, 'touchMove', 20, 120)
    pullEvent(header, 'touchEnd', 50, 140)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test.each([
    ['ios', 'DYNAMIC', 800, 1],
    ['android', 'DYNAMIC', 800, 1.25],
    ['harmony', 'HARMONY', 720, 1],
    ['ios', 'WEB', 800, 1],
    ['android', 'WEAPP', 800, 1],
  ] as const)(
    '%s %s measures the real panel without overriding className height',
    (platform, env, full, ratio) => {
      const rectHeight = (node: Element) =>
        node.matches('.nut-popup.discount')
          ? (full * 0.8) / ratio
          : full / ratio
      ;(Taro as any).__setMockSystemInfo({
        env,
        rectHeight,
        lengthScaleRatio: ratio,
      })
      const rect = vi
        .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
        .mockImplementation(function measurePanel(this: HTMLElement) {
          return new DOMRect(0, 0, 375, rectHeight(this))
        })
      try {
        const { panel, surface, events, update } = openPanel(
          { className: 'discount', expandable: true, closeOnSwipeRight: true },
          platform
        )
        const unit = env === 'WEB' || env === 'WEAPP' ? 'px' : 'vp'
        expect(surface).toHaveAttribute(
          'data-height',
          platform === 'harmony' ? '100%' : `${full / ratio}${unit}`
        )
        expect(panel).not.toHaveAttribute('data-height')
        expect(panel).not.toHaveAttribute('data-max-height')
        if (unit === 'px') {
          expect(surface.style.justifyContent).toBe('flex-end')
          expect(surface.style.transform).toBe('translateY(0px)')
          pullEvent(panel, 'touchStart', 0, 100)
          pullEvent(panel, 'touchMove', -50, 200)
          expect(panel).toHaveAttribute('data-height', '690px')
          fireEvent.touchCancel(panel)
        } else if (platform === 'harmony') {
          expect(panel.parentElement).not.toBe(surface)
          expect(panel.parentElement).toHaveAttribute('data-height', '720vp')
          expect(panel.style.position).toBe('absolute')
          expect(panel.style.bottom).toBe('0px')
          expect(surface.style.transform).toBe('translateY(0vp)')
        } else if (platform === 'ios') {
          expect(events.scrollTo).toHaveBeenCalledWith({
            top: 640,
            animated: false,
          })
        } else {
          expect(surface.style.transform).toBe(
            `translateY(${(full * 0.2) / ratio}${unit})`
          )
        }
        update({}, '内容更新')
        act(() => vi.runAllTimers())
        expect(panel).not.toHaveAttribute('data-height')
      } finally {
        rect.mockRestore()
      }
    }
  )

  test('native layout events update the dock without a parent render or double scaling', () => {
    ;(Taro as any).__setMockSystemInfo({
      lengthScaleRatio: 1.25,
      panelRectHeight: 320,
    })
    const { panel, events } = openPanel()
    expect(events.scrollTo).toHaveBeenLastCalledWith({
      top: 400,
      animated: false,
    })
    for (const height of [550, 310]) {
      act(() => layoutHandlers.get(panel.id)!({ detail: { height } }))
      expect(events.scrollTo).toHaveBeenLastCalledWith({
        top: height,
        animated: false,
      })
      expect(panel).not.toHaveAttribute('data-height')
    }
  })

  test('uses the actual CSS cap even when the requested height is an inline percentage', () => {
    ;(Taro as any).__setMockSystemInfo({ panelRectHeight: 560 })
    const { panel, events } = openPanel({
      className: 'limited',
      style: { height: '80%' },
    })
    expect(panel).not.toHaveAttribute('data-max-height')
    expect(events.scrollTo).toHaveBeenLastCalledWith({
      top: 560,
      animated: false,
    })
  })

  test('updates auto height as content grows or shrinks without reopening', () => {
    const afterShow = vi.fn()
    const { panel, events, update } = openPanel({
      style: { height: 'auto' },
      afterShow,
    })
    const body = panel.querySelector('.nut-popup-gesture-body')
    for (const height of [400, 540, 300, 540]) {
      ;(Taro as any).__setMockSystemInfo({ panelRectHeight: height })
      update({}, height)
      act(() => vi.runAllTimers())
      expect(panel).toHaveAttribute('data-height', 'auto')
      expect(panel.querySelector('.nut-popup-gesture-body')).toBe(body)
      expect(events.scrollTo).toHaveBeenLastCalledWith({
        top: height,
        animated: false,
      })
    }
    expect(afterShow).toHaveBeenCalledTimes(1)
  })

  test('converts measured auto height to window units only once', () => {
    ;(Taro as any).__setMockSystemInfo({
      lengthScaleRatio: 1.25,
      panelRectHeight: 300,
    })
    const { panel, events } = openPanel(
      { style: { height: 'auto' } },
      'android'
    )
    expect(panel).toHaveAttribute('data-height', 'auto')
    expect(events.scrollTop).toBe(375)
  })

  test('defers auto measurement until a drag settles', () => {
    const { panel, update, surface } = openPanel({}, 'android')
    update({}, '加载中')
    pullEvent(panel, 'touchStart', 0, 100)
    pullEvent(panel, 'touchMove', 60, 300)
    ;(Taro as any).__setMockSystemInfo({ panelRectHeight: 540 })
    update({}, '加载完成')
    act(() => vi.runAllTimers())
    expect(surface.style.transform).toBe('translateY(60vp)')
    expect(scrollHandlers.get(surface.id)?.scrollTop).toBe(400)
    expect(panel).not.toHaveAttribute('data-height')
    fireEvent.touchCancel(panel)
    act(() => vi.runAllTimers())
    expect(scrollHandlers.get(surface.id)?.scrollTop).toBe(540)
    expect(surface).toHaveAttribute('data-scroll-y', 'false')
    expect(scrollHandlers.get(surface.id)?.version).toBe('v2')
  })

  test('uses the dialog name on the panel only', () => {
    const { panel, rerender, container } = openPanel({ title: '配送' })
    expect(panel).toHaveAttribute('role', 'dialog')
    expect(panel).toHaveAttribute('aria-label', '配送')
    rerender(
      <Popup visible position="bottom" closeOnPullDown ariaLabel="配送地址" />
    )
    expect(panel).toHaveAttribute('aria-label', '配送地址')
    expect(container.querySelector('.nut-popup-modal')).not.toHaveAttribute(
      'role'
    )
  })

  test.each(['ios', 'android', 'harmony'])(
    '%s limits native hit testing to the panel without shortening the scroll range',
    (platform) => {
      const { surface, panel, update, events, scroll } = openPanel(
        { overlay: false, expandable: true },
        platform
      )
      const viewport = surface.parentElement!
      expect(viewport).toHaveAttribute('data-height', '400vp')
      expect(viewport.style.overflow).toBe('hidden')
      expect(surface.style.position).toBe('absolute')
      expect(surface).toHaveAttribute(
        'data-height',
        platform === 'harmony' ? '100%' : '800vp'
      )
      if (platform === 'ios') {
        act(() => events.onScroll(scroll(650)))
        expect(viewport).toHaveAttribute('data-height', '650vp')
        act(() => events.onScroll(scroll(400)))
      }
      update({ overlay: true, overlayStyle: { top: '40%' }, expandable: false })
      act(() => vi.runAllTimers())
      expect(viewport).toHaveAttribute('data-height', '400vp')
      expect(viewport.contains(panel)).toBe(true)
      update({ overlay: true, overlayStyle: { backgroundColor: 'red' } })
      expect(viewport).toHaveAttribute('data-height', '400vp')
      update({ overlay: true })
      expect(viewport).toHaveClass('nut-popup-modal')
      expect(viewport).not.toHaveAttribute('data-height')
    }
  )

  test('retains the Harmony scroll range below half height and after expanding', () => {
    ;(Taro as any).__setMockSystemInfo({ panelRectHeight: 240 })
    const { surface, panel, update } = openPanel({ overlay: false }, 'harmony')
    const spacer = panel.parentElement!
    expect(surface.parentElement).toHaveAttribute('data-height', '240vp')
    // 720 - 240 - 240 = 240，留给下拉的行程仍为完整的面板高度。
    expect(spacer).toHaveAttribute('data-height', '720vp')
    expect(spacer).toHaveAttribute('data-margin-top', '-240vp')
    update({ expandable: true })
    act(() => vi.runAllTimers())
    expect(spacer).toHaveAttribute('data-margin-top', '240vp')
    const point = (pageY: number) => ({ identifier: 1, pageX: 110, pageY })
    fireEvent.touchStart(panel, { touches: [point(600)] })
    fireEvent.touchMove(panel, { touches: [point(110)] })
    expect(surface.parentElement).toHaveAttribute('data-height', '720vp')
    expect(spacer).toHaveAttribute('data-margin-top', '720vp')
  })

  test.each(['ios', 'android', 'harmony'])(
    '%s includes the top accessory and keeps the body mounted when removing it',
    (platform) => {
      ;(Taro as any).__setMockSystemInfo({
        rectHeight: (node: Element) => (node?.id?.endsWith('-top') ? 36 : 400),
      })
      const { surface, panel, update } = openPanel(
        { overlay: false, top: <div id="accessory">挂件</div> },
        platform
      )
      const viewport = surface.parentElement!
      const accessory = viewport.querySelector('#accessory')
      expect(accessory).toBeTruthy()
      update({ overlay: true })
      act(() => vi.runAllTimers())
      expect(viewport.querySelector('#accessory')).toBe(accessory)
      update({ overlay: false })
      act(() => vi.runAllTimers())
      expect(viewport.querySelector('#accessory')).toBe(accessory)
      expect(viewport).toHaveAttribute('data-height', '436vp')
      update({ top: undefined })
      act(() => vi.runAllTimers())
      expect(viewport).toHaveAttribute('data-height', '400vp')
      expect(viewport.contains(panel)).toBe(true)
    }
  )

  test.each([true, false])(
    'reserves Android accessory space inside the expansion range (overlay %s)',
    (overlay) => {
      ;(Taro as any).__setMockSystemInfo({
        rectHeight: (node: Element) => (node?.id?.endsWith('-top') ? 36 : 400),
      })
      const { surface, panel } = openPanel(
        { overlay, expandable: true, top: <div>挂件</div> },
        'android'
      )
      const spacer = surface.querySelector('.nut-popup-gesture-accessory')!
      expect(surface).toHaveAttribute('data-height', '800vp')
      expect(spacer).toHaveAttribute('data-height', '836vp')
      expect(panel.nextElementSibling).toHaveAttribute('data-height', '364vp')
      expect(surface.style.transform).toBe('translateY(364vp)')
      const point = (pageY: number) => ({ identifier: 1, pageX: 110, pageY })
      fireEvent.touchStart(panel, { touches: [point(600)] })
      fireEvent.touchMove(panel, { touches: [point(150)] })
      expect(surface.style.transform).toBe('translateY(0vp)')
      expect(spacer).toHaveAttribute('data-height', '800vp')
      expect(panel.nextElementSibling).toBeNull()
    }
  )

  test('uses the effective overlay bounds even when overlayProps.style is empty', () => {
    const { container, onClose } = openPanel({
      overlayStyle: { top: '50%' },
      overlayProps: { style: {} },
    })
    expect(container.querySelector('.nut-popup-modal')).toBeNull()
    fireEvent.click(container.querySelector('.nut-overlay')!)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test('restores base height when expansion is disabled without reopening', () => {
    const afterShow = vi.fn()
    const onReachTopChange = vi.fn()
    const props = {
      afterShow,
      onReachTopChange,
      animated: false,
      closeOnPullDown: true,
    }
    const { rerender, surface, panel } = openPanel(
      { ...props, expandable: true },
      'android'
    )
    const point = (pageY: number) => ({ identifier: 1, pageX: 110, pageY })
    fireEvent.touchStart(panel, { touches: [point(500)] })
    fireEvent.touchMove(panel, { touches: [point(400)] })
    fireEvent.touchEnd(panel, { changedTouches: [point(400)] })
    expect(onReachTopChange).toHaveBeenLastCalledWith(true)
    rerender(
      <Popup {...props} visible position="bottom" expandable title="更新" />
    )
    expect(surface.style.transform).toBe('translateY(0vp)')
    rerender(<Popup {...props} visible position="bottom" expandable={false} />)
    act(() => vi.runAllTimers())
    expect(surface.style.transform).toBe('translateY(0vp)')
    expect(scrollHandlers.get(surface.id)?.scrollTop).toBe(400)
    expect(panel).not.toHaveAttribute('data-height')
    expect(
      panel.querySelector('.nut-popup-gesture-content')
    ).not.toHaveAttribute('data-height')
    expect(onReachTopChange).toHaveBeenLastCalledWith(false)
    expect(afterShow).toHaveBeenCalledTimes(1)
  })

  test('cancels a pending snap when the expansion range changes', () => {
    const afterShow = vi.fn()
    const onReachTopChange = vi.fn()
    const props = {
      afterShow,
      onReachTopChange,
      duration: 300,
      animated: true,
      closeOnPullDown: true,
    }
    const { rerender, surface, panel } = openPanel(
      { ...props, expandable: true },
      'android'
    )
    const point = (pageY: number) => ({ identifier: 1, pageX: 110, pageY })
    fireEvent.touchStart(panel, { touches: [point(500)] })
    fireEvent.touchMove(panel, { touches: [point(400)] })
    fireEvent.touchEnd(panel, { changedTouches: [point(400)] })
    rerender(<Popup {...props} visible position="bottom" expandable={false} />)
    act(() => {
      vi.runAllTimers()
    })
    expect(surface.style.transform).toBe('translateY(0vp)')
    expect(scrollHandlers.get(surface.id)?.scrollTop).toBe(400)
    expect(onReachTopChange).not.toHaveBeenCalled()
    expect(afterShow).toHaveBeenCalledTimes(1)
  })

  test('corrects the initial Harmony window once the navigation bar takes space', () => {
    const hostRectHeight = vi.fn().mockReturnValueOnce(800).mockReturnValue(720)
    ;(Taro as any).__setMockSystemInfo({ hostRectHeight })
    const { panel } = openPanel({ className: 'discount' }, 'harmony')
    act(() => vi.runAllTimers())
    expect(panel.parentElement).toHaveAttribute('data-height', '720vp')
    expect(panel).not.toHaveAttribute('data-height')
  })

  test('uses the Harmony host bounds even when the OS platform is reported as ohos', () => {
    ;(Taro as any).__setMockSystemInfo({
      env: 'JDHARMONY',
      safeArea: { top: 40, bottom: 780 },
    })
    const { surface, panel } = openPanel({ expandable: true }, 'ohos')
    act(() => {
      vi.runAllTimers()
    })
    expect(surface.style.transform).toBe('translateY(0vp)')
    expect(panel.parentElement).toHaveAttribute('data-height', '720vp')
    const point = (pageY: number) => ({ identifier: 1, pageX: 110, pageY })
    fireEvent.touchStart(panel, { touches: [point(600)] })
    fireEvent.touchMove(panel, { touches: [point(280)] })
    expect(panel.querySelector('.nut-popup-gesture-content')).toHaveAttribute(
      'data-padding-top',
      '40vp'
    )
  })

  test.each(['ios', 'android', 'harmony'])(
    'uses a text default close icon on %s',
    (platform) => {
      const { panel, onClose } = openPanel({ closeable: true }, platform)
      const button = panel.querySelector('.nut-popup-title-right')!
      expect(
        button.querySelector('.nut-popup-title-dismiss')
      ).toHaveTextContent('×')
      fireEvent.click(button)
      expect(onClose).toHaveBeenCalledTimes(1)
    }
  )

  test('preserves a custom close icon on Harmony', () => {
    const { panel } = openPanel(
      { closeable: true, closeIcon: <span>关闭</span> },
      'harmony'
    )
    expect(panel.querySelector('.nut-popup-title-right')).toHaveTextContent(
      '关闭'
    )
    expect(panel.querySelector('.nut-popup-title-dismiss')).toBeNull()
  })

  test.each([false, true])(
    'keeps the iOS accessory in the scroll surface (expandable %s)',
    (expandable) => {
      const { surface, panel, onClose } = openPanel({
        expandable,
        top: <div id="accessory">挂件</div>,
      })
      const spacer = surface.querySelector('.nut-popup-gesture-accessory')!
      expect(spacer).toHaveAttribute('data-height', '800vp')
      expect(panel).not.toHaveAttribute('data-height')
      if (expandable)
        expect(panel.nextElementSibling).toHaveAttribute('data-height', '400vp')
      else expect(panel.nextElementSibling).toBeNull()
      fireEvent.click(spacer.querySelector('#accessory')!)
      expect(onClose).not.toHaveBeenCalled()
      fireEvent.click(spacer)
      expect(onClose).toHaveBeenCalledTimes(1)
    }
  )

  test.each(['overlay', 'root', 'surface', 'spacer'] as const)(
    'closes once from the %s without treating content as a mask',
    (area) => {
      const onOverlayClick = vi.fn(() => true)
      const { container, panel, surface, onClose } = openPanel({
        expandable: area === 'surface' || area === 'spacer',
        onOverlayClick,
      })
      fireEvent.click(panel)
      fireEvent.click(container.querySelector('#body')!)
      expect(onOverlayClick).not.toHaveBeenCalled()
      const targets = {
        overlay: container.querySelector('.nut-overlay')!,
        root: container.querySelector('.nut-popup-modal')!,
        surface,
        spacer: container.querySelector('.nut-popup-gesture-spacer')!,
      }
      fireEvent.click(targets[area])
      expect(onOverlayClick).toHaveBeenCalledTimes(1)
      expect(onClose).toHaveBeenCalledTimes(1)
    }
  )

  test.each([
    { overlay: false },
    { closeOnOverlayClick: false },
    { onOverlayClick: () => false },
  ])('respects mask restrictions %o', (props) => {
    const { surface, onClose } = openPanel({ expandable: true, ...props })
    fireEvent.click(surface)
    expect(onClose).not.toHaveBeenCalled()
  })

  test('does not close on a tiny but fast native drag', () => {
    const { panel, events, scroll, onClose } = openPanel()
    pullEvent(panel, 'touchStart', 0, 100)
    act(() => events.onDragStart(scroll(400)))
    pullEvent(panel, 'touchMove', 1, 101)
    pullEvent(panel, 'touchEnd', 2, 102)
    act(() => events.onDragEnd(scroll(398)))
    expect(onClose).not.toHaveBeenCalled()
  })

  test('hands a vertical edge drag to the native panel and ignores duplicate releases', () => {
    const { panel, surface, events, scroll, onClose } = openPanel({
      closeOnSwipeRight: true,
    })
    const finger = { identifier: 1, pageX: 20, pageY: 50 }
    fireEvent.touchStart(panel, { touches: [finger] })
    // iOS 不会为按下时被禁用的 ScrollView 补发本次原生拖动。
    expect(surface).toHaveAttribute('data-scroll-y', 'true')
    fireEvent.touchMove(panel, { touches: [{ ...finger, pageY: 200 }] })
    act(() => {
      events.onDragStart(scroll(400))
      events.onScroll(scroll(260))
      events.onDragEnd(scroll(260))
    })
    fireEvent.touchEnd(panel, { changedTouches: [{ ...finger, pageY: 200 }] })
    act(() => {
      events.onScrollEnd(scroll(260))
    })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test.each(['ios', 'android'])(
    'keeps the existing panel-level move listener on %s',
    (platform) => {
      openPanel({ closeOnSwipeRight: true }, platform)
      expect(scrollHandlers.get('body')?.onTouchMove).toBeUndefined()
    }
  )

  test('subscribes to Harmony touch events for nested vertical drags even without side swipes', () => {
    const { update, panel, onClose } = openPanel({}, 'harmony')
    const sequence = {
      onTouchStart: expect.any(Function),
      onTouchMove: expect.any(Function),
      onTouchEnd: expect.any(Function),
      onTouchCancel: expect.any(Function),
    }
    expect(scrollHandlers.get('body')).toMatchObject(sequence)
    update({ closeOnSwipeRight: false }, <ScrollView id="body" scrollY />)
    expect(scrollHandlers.get('body')?.onTouchMove).toBeUndefined()
    expect(scrollHandlers.get('body')?.onTouchEnd).toBeUndefined()
    expect(scrollHandlers.get('body')?.onTouchCancel).toBeUndefined()
    update({ closeOnSwipeRight: true }, <ScrollView id="body" scrollY />)
    expect(scrollHandlers.get('body')).toMatchObject(sequence)

    const onTouchMove = vi.fn()
    const onTouchEnd = vi.fn()
    update(
      { closeOnSwipeRight: true, closeOnPullDown: false },
      <ScrollView
        id="body"
        scrollY
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
      />
    )
    expect(scrollHandlers.get('body')?.onTouchEnd).toBe(onTouchEnd)
    const body = panel.querySelector('#body')!
    pullEvent(body, 'touchStart', 0, 0, 20)
    pullEvent(body, 'touchMove', 0, 250, 200)
    pullEvent(body, 'touchEnd', 0, 300, 200)
    expect(onTouchMove).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test('locks the vertical body only after confirming a right swipe and restores it on cancel', () => {
    const { panel, surface, container, onClose } = openPanel({
      closeOnSwipeRight: true,
    })
    const body = container.querySelector('#body')!
    const finger = { identifier: 1, pageX: 20, pageY: 50 }
    fireEvent.touchStart(panel, { touches: [finger] })
    expect(surface).toHaveAttribute('data-scroll-y', 'true')
    fireEvent.touchMove(panel, { touches: [{ ...finger, pageX: 29 }] })
    expect(body).toHaveAttribute('data-scroll-y', 'true')
    fireEvent.touchMove(panel, { touches: [{ ...finger, pageX: 150 }] })
    expect(body).toHaveAttribute('data-scroll-y', 'false')
    expect(body).toHaveClass('nut-popup-gesture-scroll')
    expect(surface).toHaveAttribute('data-scroll-y', 'false')
    fireEvent.touchCancel(panel)
    expect(container.querySelector('#body')).toBe(body)
    expect(body).toHaveAttribute('data-scroll-y', 'true')
    expect(surface).toHaveAttribute('data-scroll-y', 'true')
    expect(onClose).not.toHaveBeenCalled()
  })

  test('moves fullscreen content as a unit through swipe and rejected close', () => {
    ;(Taro as any).__setMockSystemInfo({ safeArea: { top: 44, bottom: 780 } })
    const { panel, events, scroll, container } = openPanel({
      expandable: true,
      closeOnSwipeRight: true,
      onCloseOnSwipeRight: () => false,
    })
    const body = container.querySelector('#body')!
    const content = panel.querySelector('.nut-popup-gesture-content')!
    const finger = { identifier: 1, pageX: 15, pageY: 100 }
    fireEvent.touchStart(panel, { touches: [finger] })
    fireEvent.touchMove(panel, { touches: [{ ...finger, pageY: 40 }] })
    expect(body).toHaveAttribute('data-scroll-y', 'true')
    act(() => {
      events.onDragStart(scroll(400))
      events.onDragEnd(scroll(800))
    })
    fireEvent.touchEnd(panel, { changedTouches: [finger] })
    expect(panel).toHaveAttribute('data-height', '800vp')
    fireEvent.touchStart(panel, { touches: [finger] })
    const right = { ...finger, pageX: 300, pageY: 123 }
    fireEvent.touchMove(panel, { touches: [right] })
    expect(panel).toHaveAttribute('data-height', '800vp')
    expect(content).toHaveAttribute('data-padding-top', '44vp')
    expect(events.scrollTo).toHaveBeenLastCalledWith({
      top: 525,
      animated: false,
    })
    fireEvent.touchEnd(panel, { changedTouches: [right] })
    expect(body).toHaveAttribute('data-scroll-y', 'true')
    expect(panel).toHaveAttribute('data-height', '800vp')
    expect(events.scrollTo).toHaveBeenLastCalledWith({
      top: 800,
      animated: false,
    })
  })

  test('a nested offset and diagonal drift cannot lift the panel while swiping', () => {
    const { panel, events, scroll, surface, container } = openPanel({
      closeOnSwipeRight: true,
    })
    const finger = { identifier: 1, pageX: 20, pageY: 200 }
    fireEvent.touchStart(panel, { touches: [finger] })
    fireEvent.touchMove(panel, {
      touches: [{ ...finger, pageX: 60, pageY: 195 }],
    })
    act(() => {
      events.onScroll({ target: { id: 'body' }, detail: { scrollTop: 60 } })
      events.onScroll(scroll(240))
    })
    fireEvent.touchMove(panel, {
      touches: [{ ...finger, pageX: 90, pageY: 180 }],
    })
    expect(events.scrollTo).toHaveBeenLastCalledWith({
      top: 340,
      animated: false,
    })
    expect(surface).not.toHaveAttribute('data-transform')
    expect(container.querySelector('#body')).toHaveAttribute(
      'data-scroll-y',
      'false'
    )
    fireEvent.touchCancel(panel)
    expect(events.scrollTo).toHaveBeenLastCalledWith({
      top: 400,
      animated: false,
    })
  })

  test.each(['top', 'left', 'right'] as const)(
    'reserves the header and bounds the %s scroll viewport',
    (position) => {
      ;(Taro as any).__setMockSystemInfo({ platform: 'ios' })
      const { container } = render(
        <Popup
          visible
          position={position}
          closeable
          title="title"
          style={{ height: '80%' }}
        >
          <ScrollView id="body" scrollY>
            正文
          </ScrollView>
        </Popup>
      )
      const body = container.querySelector('#body')!
      expect(body.parentElement).toHaveClass('nut-popup-scroll-body')
      expect(body.parentElement?.parentElement).toHaveClass(
        'nut-popup-scroll-layout'
      )
      expect(
        container.querySelector('.nut-popup-title-right')
      ).toBeInTheDocument()
      expect(container.querySelector('.nut-popup-gesture-surface')).toBeNull()
    }
  )

  test.each(['top', 'left', 'right'] as const)(
    'positions %s below the Dynamic status bar in scaled units',
    (position) => {
      ;(Taro as any).__setMockSystemInfo({
        platform: 'ios',
        windowHeight: 800,
        windowWidth: 375,
        lengthScaleRatio: 1.25,
        safeArea: { top: 50, bottom: 780 },
      })
      const { container } = render(
        <Popup visible position={position} style={{ height: '100%' }} closeable>
          <ScrollView scrollY>正文</ScrollView>
        </Popup>
      )
      const panel = container.querySelector('.nut-popup')!
      expect(panel).toHaveAttribute('data-top', '40vp')
      expect(panel).toHaveAttribute('data-max-height', '600vp')
      expect(
        container.querySelector('.nut-popup-scroll-body')
      ).toBeInTheDocument()
    }
  )

  test.each(['DYNAMIC', 'HARMONY', 'WEB', 'WEAPP'])(
    '%s only installs an inset listener on automatic Dynamic edges',
    (env) => {
      const taro = Taro as any
      taro.__setMockSystemInfo({ env, safeArea: { top: 36, bottom: 600 } })
      const custom = <Popup visible position="left" style={{ top: 0 }} />
      const { rerender, container } = render(custom)
      const before = taro.__resizeCount()
      rerender(<Popup visible position="left" />)
      expect(taro.__resizeCount()).toBe(before + Number(env === 'DYNAMIC'))
      act(() => taro.__triggerResize())
      rerender(custom)
      expect(taro.__resizeCount()).toBe(before)
      if (env === 'DYNAMIC') {
        taro.__setMockSystemInfo({ safeArea: { top: 48, bottom: 600 } })
        rerender(<Popup visible position="left" />)
        expect(container.querySelector('.nut-popup')).toHaveAttribute(
          'data-top',
          '48vp'
        )
      }
    }
  )

  test('updates the edge inset on window resize', () => {
    const taro = Taro as any
    taro.__setMockSystemInfo({
      platform: 'ios',
      windowHeight: 800,
      safeArea: { top: 50, bottom: 780 },
    })
    const { container } = render(<Popup visible position="left" />)
    const panel = container.querySelector('.nut-popup')!
    expect(panel).toHaveAttribute('data-top', '50vp')
    taro.__setMockSystemInfo({
      windowHeight: 400,
      safeArea: { top: 20, bottom: 380 },
    })
    act(() => taro.__triggerResize())
    expect(panel).toHaveAttribute('data-top', '20vp')
    expect(panel).toHaveAttribute('data-max-height', '380vp')
  })

  test.each(['50%', '70%', '80%', '90%'])(
    'expands from %s with a window-sized surface independent of the initial cap',
    (height) => {
      ;(Taro as any).__setMockSystemInfo({
        lengthScaleRatio: 1.25,
        panelRectHeight: (640 * parseInt(height, 10)) / 100,
        safeArea: { top: 50, bottom: 780 },
      })
      const { surface, panel, events, scroll } = openPanel({
        expandable: true,
        style: { height, maxHeight: '90%' },
        title: '标题',
      })
      expect(surface).not.toHaveClass('nut-popup-bottom')
      expect(surface).toHaveAttribute('data-height', '640vp')
      expect(panel).toHaveAttribute('data-max-height', '90%')
      expect(panel).toHaveAttribute('data-height', height)
      const content = panel.querySelector('.nut-popup-gesture-content')!
      const header = panel.querySelector('.nut-popup-gesture-header')
      act(() => events.onScroll(scroll(750)))
      expect(content).not.toHaveAttribute('data-padding-top')
      act(() => events.onScroll(scroll(775)))
      expect(content).toHaveAttribute('data-padding-top', '20vp')
      act(() => events.onScroll(scroll(800)))
      expect(panel).toHaveAttribute('data-max-height', '640vp')
      expect(panel).toHaveAttribute('data-height', '640vp')
      expect(content).toHaveAttribute('data-padding-top', '40vp')
      act(() => events.onScroll(scroll((800 * parseInt(height, 10)) / 100)))
      expect(panel).toHaveAttribute('data-max-height', '90%')
      expect(panel).toHaveAttribute('data-height', height)
      expect(panel.querySelector('.nut-popup-gesture-header')).toBe(header)
    }
  )

  test('keeps edge placement during exit and respects an explicit top', () => {
    ;(Taro as any).__setMockSystemInfo({
      platform: 'ios',
      windowHeight: 800,
      safeArea: { top: 50, bottom: 780 },
    })
    const { container, rerender } = render(
      <Popup visible position="top">
        正文
      </Popup>
    )
    rerender(
      <Popup visible={false} position="top">
        正文
      </Popup>
    )
    expect(container.querySelector('.nut-popup')).toHaveAttribute(
      'data-top',
      '50vp'
    )
    rerender(
      <Popup visible position="top" style={{ top: '12px' }}>
        正文
      </Popup>
    )
    expect(container.querySelector('.nut-popup')).toHaveAttribute(
      'data-top',
      '12px'
    )
  })

  test('does not close from an interrupted pull', () => {
    const { panel, events, scroll, onClose } = openPanel()
    const finger = { identifier: 1, pageX: 100, pageY: 50 }
    fireEvent.touchStart(panel, { touches: [finger] })
    act(() => {
      events.onDragStart(scroll(400))
      events.onScroll(scroll(200))
    })
    fireEvent.touchCancel(panel)
    act(() => {
      events.onDragEnd(scroll(200))
    })
    expect(onClose).not.toHaveBeenCalled()
  })

  test.each(['center', 'left', 'right', 'top', 'bottom'] as const)(
    'keeps legacy %s when gestures are disabled',
    (position) => {
      ;(Taro as any).__setMockSystemInfo({ platform: 'ios' })
      const onClose = vi.fn()
      const { container } = render(
        <Popup
          visible
          position={position}
          onClose={onClose}
          closeOnPullDown={false}
          closeOnSwipeRight={false}
          expandable={false}
        >
          原有正文
        </Popup>
      )
      expect(container.querySelector('.nut-popup-gesture-surface')).toBeNull()
      expect(container.querySelector('.nut-popup')).toHaveTextContent(
        '原有正文'
      )
      fireEvent.click(container.querySelector('.nut-overlay')!)
      expect(onClose).toHaveBeenCalledTimes(1)
    }
  )

  test.each([{ resizable: true }, { transition: 'custom' }])(
    'keeps original drag or transition implementation %o',
    (props) => {
      ;(Taro as any).__setMockSystemInfo({ platform: 'ios' })
      const { container } = render(
        <Popup
          visible
          position="bottom"
          expandable
          closeOnPullDown
          {...props}
        />
      )
      expect(container.querySelector('.nut-popup-gesture-surface')).toBeNull()
    }
  )

  test('ignores gesture props on RN', () => {
    ;(Taro as any).__setMockSystemInfo({ env: 'RN' })
    const { container } = render(
      <Popup
        visible
        position="bottom"
        expandable
        closeOnPullDown
        closeOnSwipeRight
      />
    )
    expect(container.querySelector('.nut-popup-gesture-surface')).toBeNull()
  })

  test('notifies once per opening, supports external close, destroy and reopen', () => {
    const onOpen = vi.fn()
    const afterShow = vi.fn()
    const afterClose = vi.fn()
    const props = {
      onOpen,
      afterShow,
      afterClose,
      destroyOnClose: true,
      closeable: true,
    }
    const { container, rerender, onClose } = openPanel(props)
    const renderPopup = (visible: boolean) => (
      <Popup
        {...props}
        visible={visible}
        position="bottom"
        animated={false}
        closeOnPullDown
        onClose={onClose}
      >
        正文
      </Popup>
    )
    rerender(renderPopup(true))
    rerender(renderPopup(false))
    expect(afterClose).toHaveBeenCalledTimes(1)
    expect(container.querySelector('.nut-popup-gesture-panel')).toBeNull()
    rerender(renderPopup(true))
    act(() => {
      vi.runAllTimers()
    })
    act(() => {
      vi.runAllTimers()
    })
    expect(onOpen).toHaveBeenCalledTimes(2)
    expect(afterShow).toHaveBeenCalledTimes(2)
    fireEvent.click(container.querySelector('.nut-popup-title-right')!)
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  test('reports actual top transitions without repeats and collapses before closing', () => {
    const onReachTopChange = vi.fn()
    const { panel, events, scroll, onClose } = openPanel({
      expandable: true,
      onReachTopChange,
    })
    const finger = { identifier: 1, pageX: 100, pageY: 50 }
    function drag(from: number, to: number) {
      fireEvent.touchStart(panel, { touches: [finger] })
      act(() => {
        events.onDragStart(scroll(from))
        events.onScroll(scroll(to))
        events.onDragEnd(scroll(to))
      })
      fireEvent.touchEnd(panel, { changedTouches: [finger] })
    }
    drag(400, 800)
    drag(800, 200)
    expect(onReachTopChange.mock.calls).toEqual([[true], [false]])
    expect(onClose).not.toHaveBeenCalled()
    drag(400, 280)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test('leaves iOS back navigation to the host', () => {
    const host = Taro as any
    host.onNavigateBack = vi.fn()
    host.offNavigateBack = vi.fn()
    try {
      const { panel, unmount } = openPanel({ closeOnSwipeRight: true })
      pullEvent(panel, 'touchStart', 0, 0, 15)
      pullEvent(panel, 'touchMove', 0, 120, 160)
      pullEvent(panel, 'touchEnd', 0, 140, 160)
      unmount()
      expect(host.onNavigateBack).not.toHaveBeenCalled()
      expect(host.offNavigateBack).not.toHaveBeenCalled()
    } finally {
      delete host.onNavigateBack
      delete host.offNavigateBack
    }
  })

  test.each([
    ['ios', 'ScrollView', 'true'],
    ['android', 'ScrollView', 'true'],
    ['harmony', 'SCROLL-VIEW', true],
    ['ios', 'Swiper', undefined],
  ] as const)(
    '%s keeps a right swipe starting in %s with that child, even at the left boundary',
    (platform, tag, scrollX) => {
      const guard = vi.fn(() => true)
      const { panel, surface, onClose } = openPanel(
        { closeOnSwipeRight: true, onCloseOnSwipeRight: guard },
        platform
      )
      const body = panel.querySelector('#body')!
      const strip = document.createElement(tag)
      const item = document.createElement('span')
      // 安卓和 iOS 的原生属性为字符串，鸿蒙为布尔值。
      Object.defineProperty(strip, 'getAttribute', {
        value: (key: string) => key === 'scrollX' && scrollX,
      })
      body.appendChild(strip).appendChild(item)
      pullEvent(item, 'touchStart', 0, 0, 20)
      expect(surface).toHaveAttribute('data-scroll-y', 'true')
      pullEvent(body, 'touchMove', 5, 200, 220)
      expect(body).toHaveAttribute('data-scroll-y', 'true')
      pullEvent(body, 'touchEnd', 5, 240, 240)
      expect(guard).not.toHaveBeenCalled()
      expect(onClose).not.toHaveBeenCalled()

      pullEvent(body, 'touchStart', 0, 0, 20)
      pullEvent(body, 'touchMove', 0, 200, 220)
      pullEvent(body, 'touchEnd', 0, 240, 240)
      expect(onClose).toHaveBeenCalledTimes(1)
    }
  )

  test('a dual-axis list reserves right swipes only while scrollX is enabled', () => {
    const { panel, onClose } = openPanel({ closeOnSwipeRight: true }, 'android')
    const list = document.createElement('scrollview')
    panel.appendChild(list)
    list.setAttribute('scrollY', 'true')
    const swipe = (enabled: boolean) => {
      list.setAttribute('scrollX', String(enabled))
      pullEvent(list, 'touchStart', 0, 0, 35)
      pullEvent(list, 'touchMove', 0, 200, 220)
      pullEvent(list, 'touchEnd', 0, 240, 220)
    }
    swipe(true)
    expect(onClose).not.toHaveBeenCalled()
    swipe(false)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test('harmony resolves a horizontal child when the native event targets the vertical list', () => {
    const { panel, onClose } = openPanel({ closeOnSwipeRight: true }, 'harmony')
    const body = panel.querySelector('#body')!
    const strip = document.createElement('swiper')
    body.appendChild(strip)
    body.getBoundingClientRect = () => new DOMRect(10, 300, 320, 400)
    strip.getBoundingClientRect = () => new DOMRect(30, 350, 280, 80)
    const swipe = (clientX: number, clientY: number) => {
      const finger = { identifier: 1, pageX: 60, pageY: 460, clientX, clientY }
      fireEvent.touchStart(body, { touches: [finger] })
      pullEvent(body, 'touchMove', 260, 200, 270)
      pullEvent(body, 'touchEnd', 260, 250, 270)
    }
    swipe(50, 60)
    expect(onClose).not.toHaveBeenCalled()
    swipe(50, 140)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test.each(['ios', 'android', 'harmony'])(
    '%s accepts a right swipe only when it starts in the left half of the window',
    (platform) => {
      const { panel, onClose } = openPanel(
        { closeOnSwipeRight: true },
        platform
      )
      const body = panel.querySelector('#body')!
      const swipe = (x: number) => {
        pullEvent(body, 'touchStart', 0, 0, x)
        pullEvent(body, 'touchMove', 0, 250, x + 150)
        pullEvent(body, 'touchEnd', 0, 300, x + 150)
      }
      // openPanel uses a 375px window. Crossing the midpoint after start is valid.
      swipe(205)
      swipe(187.5)
      expect(onClose).not.toHaveBeenCalled()
      swipe(187)
      expect(onClose).toHaveBeenCalledTimes(1)
    }
  )

  test.each([
    ['android', 800],
    ['ios', 400],
    ['harmony', 720],
  ] as const)(
    '%s hands off in both directions in one drag and counts only panel travel',
    (platform, dock) => {
      const guard = vi.fn(() => true)
      const { container, surface, events, scroll, onClose } = openPanel(
        { expandable: true, onCloseOnPullDown: guard },
        platform
      )
      const body = container.querySelector('#body')!
      const list = scrollHandlers.get('body')!
      expect(list.nestedScroll).toBe(true)
      expect(list.scrollBackward).toBe(
        platform === 'harmony' ? 'selfOnly' : 'selfFirst'
      )
      expect(list.scrollForward).toBe('parentFirst')
      for (const distance of [0, 119, 120]) {
        body.scrollTop = 100
        pullEvent(body, 'touchStart', 0, 0)
        expect(surface).toHaveAttribute('data-scroll-y', 'true')
        expect(scrollHandlers.get('body')).toMatchObject({
          scrollBackward: 'selfFirst',
          scrollForward: 'parentFirst',
        })
        if (platform !== 'harmony') act(() => events.onDragStart(scroll(dock)))
        body.scrollTop = 0
        if (platform === 'android') {
          fireEvent.touchCancel(body)
        } else {
          pullEvent(body, 'touchMove', 250, 230)
        }
        act(() => {
          events.onScroll?.(scroll(dock - 150))
          events.onScrollEnd(scroll(dock - 150))
        })
        expect(onClose).not.toHaveBeenCalled()
        expect(body).toHaveAttribute('data-scroll-y', 'true')
        if (!distance) body.scrollTop = 30
        if (platform !== 'android') {
          pullEvent(body, 'touchEnd', 100 + distance, 260)
        }
        act(() => {
          events.onDragEnd(scroll(dock - distance))
          events.onDragEnd(scroll(dock - distance))
        })
        expect(guard).toHaveBeenCalledTimes(distance === 120 ? 1 : 0)
      }
      expect(onClose).toHaveBeenCalledTimes(1)
    }
  )

  test.each(['android', 'ios', 'harmony'])(
    '%s reduces the fullscreen inset during a native pull before release',
    (platform) => {
      ;(Taro as any).__setMockSystemInfo({ safeArea: { top: 44, bottom: 780 } })
      const { panel, surface, scroll, events } = openPanel(
        { expandable: true, title: '标题' },
        platform
      )
      const full = platform === 'harmony' ? 720 : 800
      const content = panel.querySelector('.nut-popup-gesture-content')!
      const header = panel.querySelector('.nut-popup-gesture-header')!
      if (platform === 'ios') {
        act(() => {
          events.onDragStart(scroll(400))
          events.onDragEnd(scroll(full))
        })
      } else {
        pullEvent(header, 'touchStart', 0, 0)
        pullEvent(header, 'touchMove', -200, 250)
        pullEvent(header, 'touchEnd', -200, 270)
      }
      expect(content).toHaveAttribute('data-padding-top', '44vp')

      const target =
        platform === 'android' ? header : panel.querySelector('#body')!
      pullEvent(target, 'touchStart', 0, 400)
      const drag = scrollHandlers.get(surface.id)!
      act(() => drag.onDragStart(scroll(full)))
      act(() => drag.onScroll(scroll(full - 20)))
      expect(content).toHaveAttribute('data-padding-top', '24vp')
      act(() => drag.onScroll(scroll(full - 80)))
      expect(content).not.toHaveAttribute('data-padding-top')
      expect(panel).toHaveAttribute('data-height', `${full}vp`)
      act(() => drag.onScroll(scroll(full)))
      expect(content).toHaveAttribute('data-padding-top', '44vp')
      act(() => drag.onScroll(scroll(full - 100)))
      act(() => drag.onDragEnd(scroll(full - 100)))
      pullEvent(target, 'touchEnd', 100, 650)
      expect(content).not.toHaveAttribute('data-padding-top')
    }
  )

  test.each(['android', 'ios'])(
    '%s reports leaving and reaching full height during a reversal',
    (platform) => {
      const onReachTopChange = vi.fn()
      const { panel, events, scroll, onClose } = openPanel(
        { expandable: true, onReachTopChange },
        platform
      )
      const body = panel.querySelector('#body')!
      if (platform === 'ios') {
        act(() => {
          events.onDragStart(scroll(400))
          events.onDragEnd(scroll(600))
        })
      } else {
        pullEvent(panel, 'touchStart', 0, 0)
        pullEvent(panel, 'touchMove', -200, 250)
        pullEvent(panel, 'touchEnd', -200, 270)
      }
      body.scrollTop = 60
      pullEvent(body, 'touchStart', 0, 300)
      act(() => {
        events.onDragStart(scroll(800))
        events.onScroll(scroll(760))
        events.onScroll(scroll(730))
        events.onScroll(scroll(800))
        events.onDragEnd(scroll(800))
      })
      pullEvent(body, 'touchEnd', 0, 920)
      expect(onReachTopChange.mock.calls).toEqual([[true], [false], [true]])
      expect(onClose).not.toHaveBeenCalled()
    }
  )

  test.each(['android', 'ios', 'harmony'])(
    '%s honors explicit nested scroll priorities independently',
    (platform) => {
      const { panel, update } = openPanel({ expandable: true }, platform)
      const priorities = [undefined, 'selfOnly', 'selfFirst', 'parentFirst']
      for (const scrollForward of priorities) {
        for (const scrollBackward of priorities) {
          update(
            {},
            <ScrollView
              id="body"
              scrollY
              {...{ nestedScroll: true, scrollForward, scrollBackward }}
            />
          )
          const body = panel.querySelector('#body')!
          pullEvent(body, 'touchStart', 0, 100)
          expect(scrollHandlers.get('body')).toMatchObject({
            scrollForward: scrollForward ?? 'parentFirst',
            scrollBackward: scrollBackward ?? 'selfFirst',
          })
          pullEvent(body, 'touchEnd', 0, 200)
          expect(scrollHandlers.get('body')).toMatchObject({
            scrollForward: scrollForward ?? 'parentFirst',
            scrollBackward:
              platform === 'harmony'
                ? 'selfOnly'
                : (scrollBackward ?? 'selfFirst'),
          })
        }
      }
    }
  )

  test('keeps selfOnly downward scrolling local and ignores a bubbling drag end', () => {
    const { update, container, events, surface, onClose } = openPanel({})
    update(
      {},
      <ScrollView
        id="body"
        scrollY
        {...{ nestedScroll: true, scrollBackward: 'selfOnly' }}
      >
        正文
      </ScrollView>
    )
    const body = container.querySelector('#body')!
    pullEvent(body, 'touchStart', 0, 10)
    expect(surface).toHaveAttribute('data-scroll-y', 'false')
    pullEvent(body, 'touchMove', 180, 250)
    act(() =>
      events.onDragEnd({ target: { id: 'body' }, detail: { scrollTop: 0 } })
    )
    pullEvent(body, 'touchEnd', 200, 300)
    expect(onClose).not.toHaveBeenCalled()
    expect(body).toHaveAttribute('data-scroll-y', 'true')
  })

  test('iOS caps native travel at the current height and expands only on a fresh drag from the bottom', () => {
    const { container, panel, events, scroll, onClose } = openPanel({
      expandable: true,
    })
    const body = container.querySelector('#body')!
    Object.defineProperties(body, {
      clientHeight: { value: 400 },
      scrollHeight: { value: 600 },
    })
    body.scrollTop = 100
    pullEvent(body, 'touchStart', 0, 0)
    expect(panel.nextElementSibling).toBeNull()
    body.scrollTop = 200
    pullEvent(body, 'touchMove', -100, 200)
    pullEvent(body, 'touchEnd', -100, 300)
    act(() => events.onDragEnd(scroll(400)))
    expect(body).toHaveAttribute('data-scroll-y', 'true')
    pullEvent(body, 'touchStart', 0, 400)
    pullEvent(body, 'touchMove', -100, 600)
    expect(panel).toHaveAttribute('data-height', '500vp')
    expect(panel.nextElementSibling).toHaveAttribute('data-height', '300vp')
    expect(events.scrollTo).toHaveBeenLastCalledWith({
      top: 500,
      animated: false,
    })
    fireEvent.touchCancel(body)
    expect(body).toHaveAttribute('data-scroll-y', 'true')
    expect(onClose).not.toHaveBeenCalled()
  })

  function pullEvent(
    target: Element,
    type: 'touchStart' | 'touchMove' | 'touchEnd',
    dy: number,
    time: number,
    pageX = 110
  ) {
    const finger = { identifier: 1, pageX, pageY: 200 + dy }
    const event = createEvent[type](target, {
      touches: type === 'touchEnd' ? [] : [finger],
      changedTouches: [finger],
    })
    Object.defineProperty(event, 'timeStamp', { value: time })
    fireEvent(target, event)
    return event
  }

  function openTouchPanel(
    props: Partial<React.ComponentProps<typeof Popup>> = {}
  ) {
    return openPanel({ style: { height: '50%' }, ...props })
  }

  test.each(['WEB', 'WEAPP'])(
    '%s keeps the accessory with the panel and releases a cancelled pull',
    (env) => {
      ;(Taro as any).__setMockSystemInfo({ env })
      const { panel, surface, container, onClose } = openTouchPanel({
        top: <View>挂件</View>,
        lockScroll: true,
      })
      const accessory = container.querySelector<HTMLElement>(
        '.nut-popup-gesture-top'
      )!
      const list = panel.querySelector('#body')!
      expect(container.querySelector('.nut-popup-gesture-spacer')).toBeNull()
      if (env === 'WEAPP') {
        expect(surface).toHaveAttribute('data-catch-move', 'true')
      }
      pullEvent(list, 'touchStart', 0, 10)
      pullEvent(list, 'touchMove', 70, 250)
      expect(surface.style.transform).toBe('translateY(70px)')
      expect(accessory.style.transform).toBe(surface.style.transform)
      fireEvent.touchCancel(list)
      expect(surface.style.transform).toBe('translateY(0px)')
      expect(accessory.style.transform).toBe(surface.style.transform)
      expect(list).toHaveAttribute('data-scroll-y', 'true')
      expect(onClose).not.toHaveBeenCalled()
      fireEvent.click(container.querySelector('.nut-overlay')!)
      expect(onClose).toHaveBeenCalledTimes(1)
    }
  )

  test('H5 measures a portal outside the Taro page', () => {
    vi.useFakeTimers()
    ;(Taro as any).__setMockSystemInfo({ env: 'WEB', windowHeight: 800 })
    const onClose = vi.fn()
    const { baseElement } = render(
      <Popup
        visible
        position="bottom"
        portal={document.body}
        closeOnPullDown
        onClose={onClose}
        animated={false}
        style={{ height: '320px' }}
      >
        正文
      </Popup>
    )
    const panel = baseElement.querySelector('.nut-popup-gesture-panel')!
    vi.spyOn(panel, 'getBoundingClientRect').mockReturnValue({
      height: 320,
    } as DOMRect)
    act(() => {
      vi.runAllTimers()
    })
    act(() => {
      vi.runAllTimers()
    })
    // 实测 320px 的关闭阈值为 96px，回退到窗口高度的 26% 时仅为 62.4px。
    const pull = (distance: number) => {
      pullEvent(panel, 'touchStart', 0, 100)
      pullEvent(panel, 'touchMove', distance, 600)
      pullEvent(panel, 'touchEnd', distance, 850)
    }
    pull(80)
    expect(onClose).not.toHaveBeenCalled()
    pull(100)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test.each(['WEB', 'WEAPP', 'ALIPAY', 'JD'])(
    '%s uses pixels, handles edge swipes and respects the close guard',
    (env) => {
      ;(Taro as any).__setMockSystemInfo({ env, lengthScaleRatio: 3 })
      const guard = vi.fn().mockReturnValueOnce(false).mockReturnValue(true)
      const { panel, surface, onClose } = openTouchPanel({
        closeOnPullDown: false,
        closeOnSwipeRight: true,
        onCloseOnSwipeRight: guard,
      })
      expect(panel).toHaveAttribute('data-height', '50%')
      const body = panel.querySelector('#body')!
      for (const allowed of [false, true]) {
        pullEvent(body, 'touchStart', 0, 100, 15)
        const move = pullEvent(body, 'touchMove', -5, 300, 180)
        expect(surface.style.transform).toBe('translateY(155px)')
        if (env === 'WEB') expect(move.defaultPrevented).toBe(true)
        else expect(body).toHaveAttribute('data-scroll-y', 'false')
        pullEvent(body, 'touchEnd', -5, 400, 180)
        expect(onClose).toHaveBeenCalledTimes(Number(allowed))
      }
      expect(guard).toHaveBeenCalledTimes(2)
    }
  )

  test.each(['WEB', 'WEAPP'])(
    '%s reserves horizontal lists for the child and keeps plain scrollY handoff',
    (env) => {
      ;(Taro as any).__setMockSystemInfo({ env })
      const { panel, update, onClose } = openTouchPanel({
        closeOnSwipeRight: true,
      })
      update({}, <ScrollView id="list" scrollX />)
      const list = panel.querySelector('#list')!
      pullEvent(list, 'touchStart', 0, 10, 20)
      pullEvent(list, 'touchMove', 5, 210, 220)
      pullEvent(list, 'touchEnd', 5, 250, 220)
      expect(onClose).not.toHaveBeenCalled()

      update({}, <ScrollView id="list" scrollY />)
      const vertical = panel.querySelector('#list')!
      pullEvent(vertical, 'touchStart', 0, 400)
      pullEvent(vertical, 'touchMove', 150, 700)
      pullEvent(vertical, 'touchEnd', 150, 900)
      expect(onClose).toHaveBeenCalledTimes(1)
    }
  )

  test.each(['WEB', 'WEAPP'])(
    '%s keeps nested horizontal swipes local and hands vertical pulls to the outer list',
    (env) => {
      ;(Taro as any).__setMockSystemInfo({ env })
      const { panel, update, onClose } = openTouchPanel({
        closeOnSwipeRight: true,
      })
      const start = vi.fn()
      const onStripStart = vi.fn()
      update(
        {},
        <ScrollView scrollY id="outer" onTouchStart={start}>
          <View>
            <ScrollView scrollX id="strip" onTouchStart={onStripStart} />
            {env === 'WEB' ? (
              <div className="swiper-container-wrapper" id="carousel" />
            ) : (
              <Swiper id="carousel" />
            )}
          </View>
        </ScrollView>
      )
      const strip = panel.querySelector('#strip')!
      const carousel = panel.querySelector('#carousel')!
      for (const node of [strip, carousel]) {
        pullEvent(node, 'touchStart', 0, 10, 20)
        pullEvent(node, 'touchMove', 5, 210, 220)
        pullEvent(node, 'touchEnd', 5, 250, 220)
        expect(onClose).not.toHaveBeenCalled()
      }
      const outer = panel.querySelector<HTMLElement>('#outer')!
      outer.style.overflowY = 'auto'
      Object.defineProperties(outer, {
        clientHeight: { value: 300 },
        scrollHeight: { value: 900 },
      })
      for (const top of [80, 0]) {
        outer.scrollTop = top
        scrollHandlers.get('outer')!.onScroll({ detail: { scrollTop: top } })
        pullEvent(strip, 'touchStart', 0, 300)
        pullEvent(strip, 'touchMove', 160, 600)
        pullEvent(strip, 'touchEnd', 160, 800)
        expect(onClose).toHaveBeenCalledTimes(top === 0 ? 1 : 0)
      }
      expect(start).toHaveBeenCalledTimes(4)
      expect(onStripStart).toHaveBeenCalledTimes(3)
    }
  )

  test('mini releases the horizontal reservation on the next ordinary touch', () => {
    ;(Taro as any).__setMockSystemInfo({ env: 'WEAPP' })
    const { panel, update, onClose } = openTouchPanel({
      closeOnSwipeRight: true,
    })
    update(
      {},
      <ScrollView scrollY>
        <View id="horizontal" style={{ overflowX: 'scroll' }} />
        <View id="ordinary" />
      </ScrollView>
    )
    for (const [i, id] of ['horizontal', 'ordinary'].entries()) {
      const node = panel.querySelector(`#${id}`)!
      pullEvent(node, 'touchStart', 0, 10, 20)
      pullEvent(node, 'touchMove', 5, 210, 220)
      pullEvent(node, 'touchEnd', 5, 250, 220)
      expect(onClose).toHaveBeenCalledTimes(i)
    }
  })

  test('mini keeps a vertical list inside a horizontal view eligible for pulls', () => {
    ;(Taro as any).__setMockSystemInfo({ env: 'WEAPP' })
    const { panel, update, onClose } = openTouchPanel({
      closeOnSwipeRight: true,
    })
    update(
      {},
      <View style={{ overflowX: 'auto' }}>
        <ScrollView scrollY id="vertical" />
      </View>
    )
    const list = panel.querySelector('#vertical')!
    pullEvent(list, 'touchStart', 0, 10)
    pullEvent(list, 'touchMove', 155, 320)
    pullEvent(list, 'touchEnd', 155, 650)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test('mini keeps the list measurement when a fixed panel rerenders with the same list', () => {
    ;(Taro as any).__setMockSystemInfo({ env: 'WEAPP' })
    const { update } = openTouchPanel()
    act(() => vi.runAllTimers())
    const queries = vi.spyOn(Taro, 'createSelectorQuery')
    try {
      update(
        {},
        <ScrollView id="body" scrollY>
          updated
        </ScrollView>
      )
      act(() => vi.runAllTimers())
      expect(queries).not.toHaveBeenCalled()
      update({}, <ScrollView id="body" scrollY scrollTop={80} />)
      act(() => vi.runAllTimers())
      expect(queries).toHaveBeenCalledTimes(1)
    } finally {
      queries.mockRestore()
    }
  })

  test('H5 skips horizontal layout reads inside a vertical list outside the swipe area', () => {
    ;(Taro as any).__setMockSystemInfo({ env: 'WEB' })
    const { panel, onClose } = openTouchPanel({ closeOnSwipeRight: true })
    const list = panel.querySelector('#body')!
    const width = vi.fn(() => 300)
    Object.defineProperty(list, 'scrollWidth', { get: width })
    pullEvent(list, 'touchStart', 0, 10, 300)
    pullEvent(list, 'touchMove', 155, 320, 300)
    pullEvent(list, 'touchEnd', 155, 650, 300)
    expect(width).not.toHaveBeenCalled()
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test('H5 reserves only overflowing horizontal DOM content for the child', () => {
    ;(Taro as any).__setMockSystemInfo({ env: 'WEB' })
    const { panel, update, onClose } = openTouchPanel({
      closeOnSwipeRight: true,
    })
    update(
      {},
      <div style={{ overflowX: 'auto' }}>
        <span>items</span>
      </div>
    )
    const label = panel.querySelector('span')!
    const strip = label.parentElement!
    Object.defineProperty(strip, 'clientWidth', { value: 200 })
    for (const width of [500, 200]) {
      Object.defineProperty(strip, 'scrollWidth', {
        value: width,
        configurable: true,
      })
      pullEvent(label, 'touchStart', 0, 10, 20)
      pullEvent(label, 'touchMove', 0, 210, 220)
      pullEvent(label, 'touchEnd', 0, 250, 220)
      expect(onClose).toHaveBeenCalledTimes(width > 200 ? 0 : 1)
    }
  })

  test('mini keeps list fields mounted when expandable changes', () => {
    ;(Taro as any).__setMockSystemInfo({ env: 'WEAPP' })
    const { panel, update } = openTouchPanel()
    const content = (
      <ScrollView scrollY>
        <input />
        <input />
      </ScrollView>
    )
    update({}, content)
    const input = panel.querySelector('input')!
    input.value = 'draft'
    for (const expandable of [true, false]) {
      update({ expandable }, content)
      act(() => vi.runAllTimers())
      expect(panel.querySelector('input')).toBe(input)
      expect(input.value).toBe('draft')
    }
  })

  test('StrictMode and dock changes notify exactly once per opening', () => {
    vi.useFakeTimers()
    ;(Taro as any).__setMockSystemInfo({ env: 'WEAPP' })
    const onOpen = vi.fn()
    const afterShow = vi.fn()
    const popup = (visible: boolean, height: string) => (
      <React.StrictMode>
        <Popup
          visible={visible}
          position="bottom"
          closeOnPullDown
          onOpen={onOpen}
          afterShow={afterShow}
          style={{ height }}
        />
      </React.StrictMode>
    )
    const { rerender } = render(popup(true, '50%'))
    function settle() {
      act(() => vi.runAllTimers())
      act(() => vi.runAllTimers())
    }
    settle()
    rerender(popup(true, '70%'))
    settle()
    expect(onOpen).toHaveBeenCalledTimes(1)
    expect(afterShow).toHaveBeenCalledTimes(1)
    rerender(popup(false, '70%'))
    settle()
    rerender(popup(true, '70%'))
    settle()
    expect(onOpen).toHaveBeenCalledTimes(2)
    expect(afterShow).toHaveBeenCalledTimes(2)
  })

  test('mini associates mixed scrollHeight markers with the correct list after reordering', () => {
    ;(Taro as any).__setMockSystemInfo({
      env: 'WEAPP',
      listHeights: { long: 900 },
      listBottom: 250,
    })
    const { panel, update } = openTouchPanel({ expandable: true })
    for (const order of [
      ['long', 'short'],
      ['short', 'long'],
    ]) {
      update(
        {},
        order.map((id) => <ScrollView scrollY key={id} id={id} />)
      )
      act(() => vi.runAllTimers())
      expect(panel.querySelector('#long')!.childElementCount).toBe(0)
      expect(panel.querySelector('#short')!.childElementCount).toBe(1)
    }
    for (const id of ['long', 'short']) {
      const list = panel.querySelector(`#${id}`)!
      pullEvent(list, 'touchStart', 0, 10)
      act(() => vi.runAllTimers())
      pullEvent(list, 'touchMove', -90, 130)
      pullEvent(list, 'touchEnd', -90, 230)
      expect(panel).toHaveAttribute(
        'data-height',
        id === 'short' ? '800px' : '50%'
      )
    }
  })

  test('mini measures only the touched list on press and calibrates only the list that scrolled', () => {
    const readList = vi.fn()
    ;(Taro as any).__setMockSystemInfo({
      env: 'WEAPP',
      listHeight: 900,
      readList,
    })
    const { panel, update } = openTouchPanel({ expandable: true })
    update(
      {},
      <>
        <ScrollView id="first" scrollY />
        <ScrollView id="second" scrollY />
      </>
    )
    act(() => vi.runAllTimers())
    readList.mockClear()
    const second = panel.querySelector<HTMLElement>('#second')!
    pullEvent(second, 'touchStart', 0, 10)
    expect(readList.mock.calls).toEqual([['second']])
    pullEvent(second, 'touchMove', 40, 210)
    pullEvent(second, 'touchEnd', 40, 410)
    act(() => vi.runAllTimers())
    expect(readList.mock.calls).toEqual([['second']])
    readList.mockClear()
    second.scrollTop = 80
    scrollHandlers.get('second')!.onScroll({ detail: { scrollTop: 75 } })
    act(() => vi.runAllTimers())
    expect(readList.mock.calls).toEqual([['second']])
  })

  test('mini header uses only live scroll offsets after removing a scrolled list', () => {
    ;(Taro as any).__setMockSystemInfo({ env: 'WEAPP' })
    const { panel, update, onClose } = openTouchPanel({ title: '标题' })
    const renderLists = (ids: string[]) =>
      update(
        {},
        ids.map((id) => <ScrollView key={id} id={id} scrollY />)
      )
    renderLists(['first', 'second'])
    act(() => vi.runAllTimers())
    const second = panel.querySelector<HTMLElement>('#second')!
    second.scrollTop = 100
    scrollHandlers.get('second')!.onScroll({ detail: { scrollTop: 100 } })
    const flick = () => {
      const header = panel.querySelector('.nut-popup-gesture-header')!
      pullEvent(header, 'touchStart', 0, 100)
      pullEvent(header, 'touchMove', 20, 120)
      pullEvent(header, 'touchEnd', 50, 140)
    }
    flick()
    expect(onClose).not.toHaveBeenCalled()
    renderLists(['first'])
    act(() => vi.runAllTimers())
    flick()
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test.each(['WEB', 'WEAPP', 'DYNAMIC', 'HARMONY'])(
    '%s preserves a keyed business draft across sibling changes',
    (env) => {
      ;(Taro as any).__setMockSystemInfo({ env })
      const { panel, update } = openTouchPanel({ closeOnSwipeRight: true })
      const mounted = vi.fn()
      function Draft() {
        React.useEffect(() => {
          mounted()
        }, [])
        return <input />
      }
      const draft = <Draft key="draft" />
      update({}, [draft, <View key="other" />])
      const field = panel.querySelector('input')!
      field.value = 'draft'
      update({}, [<ScrollView key="other" scrollY />, draft])
      update({}, [draft, <ScrollView key="other" scrollX />])
      update({}, [<View key="other" />, draft])
      expect(mounted).toHaveBeenCalledTimes(1)
      expect(panel.querySelector('input')).toBe(field)
      expect(field.value).toBe('draft')
    }
  )

  test('mini keeps a keyed draft across changes to a horizontal ancestor in a vertical list', () => {
    ;(Taro as any).__setMockSystemInfo({ env: 'WEAPP' })
    const { update, panel } = openTouchPanel({ closeOnSwipeRight: true })
    const content = (scroll: boolean) => (
      <ScrollView scrollY>
        <View style={{ overflowX: scroll ? 'auto' : 'hidden' }}>
          <input key="field" />
          <Swiper key="carousel" />
        </View>
      </ScrollView>
    )
    update({}, content(false))
    const field = panel.querySelector('input')!
    field.value = 'typed'
    update({}, content(true))
    expect(panel.querySelector('input')).toBe(field)
    update({}, content(false))
    expect(panel.querySelector('input')!.value).toBe('typed')
  })

  test('mini preserves a sibling field when a horizontal control becomes scrollable', () => {
    ;(Taro as any).__setMockSystemInfo({ env: 'WEAPP' })
    const { update, panel } = openTouchPanel({ closeOnSwipeRight: true })
    const controls = (scrollX: boolean) => (
      <>
        <input />
        <ScrollView scrollX={scrollX} />
      </>
    )
    update({}, controls(false))
    const field = panel.querySelector('input')!
    field.value = 'draft'
    update({}, controls(true))
    expect(panel.querySelector('input')).toBe(field)
    expect(field.value).toBe('draft')
  })

  test('mini uses scrollHeight without inserting an end marker when supplied', () => {
    ;(Taro as any).__setMockSystemInfo({ env: 'WEAPP', listHeight: 180 })
    const { panel } = openTouchPanel({ expandable: true })
    act(() => vi.runAllTimers())
    const body = panel.querySelector('#body')!
    expect(body.childElementCount).toBe(0)
    pullEvent(body, 'touchStart', 0, 10)
    act(() => vi.runAllTimers())
    pullEvent(body, 'touchMove', -90, 130)
    pullEvent(body, 'touchEnd', -90, 230)
    expect(panel).toHaveAttribute('data-height', '800px')
  })

  test.each(['WEAPP', 'DYNAMIC', 'HARMONY'])(
    '%s skips fixed panel queries for a content-only update',
    (env) => {
      const rectHeight = vi.fn(() => 400)
      ;(Taro as any).__setMockSystemInfo({ env, rectHeight })
      const { update } = openPanel(
        { style: { height: '50%' } },
        env === 'HARMONY' ? 'harmony' : 'android'
      )
      act(() => vi.runAllTimers())
      rectHeight.mockClear()
      update({}, <View>updated text</View>)
      act(() => vi.runAllTimers())
      expect(rectHeight).not.toHaveBeenCalled()
    }
  )

  test('mini takes panel dimensions from getWindowInfo when available', () => {
    ;(Taro as any).__setMockSystemInfo({ env: 'WEAPP' })
    ;(Taro as any).getWindowInfo = () => ({
      windowWidth: 375,
      windowHeight: 680,
    })
    try {
      const { surface } = openTouchPanel()
      expect(surface).toHaveAttribute('data-height', '680px')
    } finally {
      delete (Taro as any).getWindowInfo
    }
  })

  test('H5 respects selfOnly even when the list does not forward touchstart', () => {
    ;(Taro as any).__setMockSystemInfo({ env: 'WEB' })
    const { panel, update, onClose } = openTouchPanel()
    update(
      {},
      <ScrollView
        scrollY
        id="list"
        {...{ omitStart: true, scrollBackward: 'selfOnly' }}
      >
        <span>内容</span>
      </ScrollView>
    )
    const child = panel.querySelector('#list span')!
    pullEvent(child, 'touchStart', 0, 10)
    pullEvent(child, 'touchMove', 180, 200)
    pullEvent(child, 'touchEnd', 180, 400)
    expect(onClose).not.toHaveBeenCalled()
  })

  test('H5 leaves a slight rightward wobble followed by list scrolling alone', () => {
    ;(Taro as any).__setMockSystemInfo({ env: 'WEB' })
    const { panel, onClose } = openTouchPanel({ closeOnSwipeRight: true })
    const body = panel.querySelector('#body')!
    pullEvent(body, 'touchStart', 0, 10)
    expect(pullEvent(body, 'touchMove', 0, 20, 112).defaultPrevented).toBe(
      false
    )
    expect(pullEvent(body, 'touchMove', -80, 80).defaultPrevented).toBe(false)
    pullEvent(body, 'touchEnd', -80, 100)
    expect(onClose).not.toHaveBeenCalled()
  })

  test.each(['WEAPP', 'HARMONY'])(
    '%s uses the latest panel size for a drag after a child-only update',
    (env) => {
      ;(Taro as any).__setMockSystemInfo({ env })
      const { panel } = openPanel(
        { expandable: true },
        env === 'HARMONY' ? 'harmony' : 'ios'
      )
      act(() => vi.runAllTimers())
      ;(Taro as any).__setMockSystemInfo({ panelRectHeight: 540 })
      pullEvent(panel, 'touchStart', 0, 10)
      act(() => vi.runAllTimers())
      pullEvent(panel, 'touchMove', -50, 120)
      expect(panel).toHaveAttribute(
        'data-height',
        env === 'HARMONY' ? '590vp' : '590px'
      )
      pullEvent(panel, 'touchEnd', -50, 200)
      expect(panel).not.toHaveAttribute('data-height')
    }
  )

  test.each([
    [400, 600, 135, 0],
    [600, 400, 150, 1],
  ])(
    'mini measures pull and swipe thresholds after %i → %i without expandable',
    (before, after, distance, closed) => {
      for (const swipe of [false, true]) {
        ;(Taro as any).__setMockSystemInfo({
          env: 'WEAPP',
          panelRectHeight: before,
          pressDelay: 0,
        })
        const { panel, onClose, unmount } = openPanel({
          closeOnPullDown: !swipe,
          closeOnSwipeRight: swipe,
        })
        act(() => vi.runAllTimers())
        ;(Taro as any).__setMockSystemInfo({
          panelRectHeight: after,
          pressDelay: 80,
        })
        pullEvent(panel, 'touchStart', 0, 100, 50)
        pullEvent(panel, 'touchMove', swipe ? 0 : 30, 115, swipe ? 90 : 50)
        expect(panel.parentElement?.style.transform).toBe('translateY(30px)')
        act(() => vi.runAllTimers())
        expect(panel.parentElement?.style.transform).toBe('translateY(30px)')
        const x = swipe ? 60 + distance : 50
        pullEvent(panel, 'touchMove', swipe ? 0 : distance, 600, x)
        pullEvent(panel, 'touchEnd', swipe ? 0 : distance, 850, x)
        expect(onClose).toHaveBeenCalledTimes(closed)
        unmount()
      }
    }
  )

  test.each([0, 40])(
    'mini lets a child list grow and shrink with a %i ms query',
    (pressDelay) => {
      ;(Taro as any).__setMockSystemInfo({
        env: 'WEAPP',
        listBottom: 250,
        pressDelay,
      })
      const { panel } = openTouchPanel({ expandable: true })
      act(() => vi.runAllTimers())
      const body = panel.querySelector('#body')!
      for (const bottom of [1000, 250]) {
        ;(Taro as any).__setMockSystemInfo({ listBottom: bottom })
        pullEvent(body, 'touchStart', 0, 100)
        pullEvent(body, 'touchMove', -100, 115)
        if (pressDelay) expect(body).toHaveAttribute('data-scroll-y', 'true')
        act(() => vi.runAllTimers())
        expect(body).toHaveAttribute('data-scroll-y', String(bottom === 1000))
        pullEvent(body, 'touchEnd', -100, 500)
        expect(panel).toHaveAttribute(
          'data-height',
          bottom === 250 ? '800px' : '50%'
        )
      }
    }
  )

  test('mini discards a late list measurement after reversal or cancellation', () => {
    ;(Taro as any).__setMockSystemInfo({
      env: 'WEAPP',
      listBottom: 250,
      pressDelay: 80,
    })
    const { panel, onClose } = openTouchPanel({ expandable: true })
    const body = panel.querySelector('#body')!
    for (const cancel of [true, false]) {
      pullEvent(body, 'touchStart', 0, 100)
      pullEvent(body, 'touchMove', -80, 115)
      if (cancel) fireEvent.touchCancel(body)
      else pullEvent(body, 'touchMove', 140, 130)
      act(() => vi.runAllTimers())
      if (!cancel) pullEvent(body, 'touchEnd', 140, 400)
      expect(body).toHaveAttribute('data-scroll-y', 'true')
      expect(panel).toHaveAttribute('data-height', '50%')
      expect(onClose).not.toHaveBeenCalled()
    }
  })

  test.each(['removed', 'top'])(
    'H5 tracks a list scrolled during opening until %s',
    (reason) => {
      ;(Taro as any).__setMockSystemInfo({ env: 'WEB' })
      const { panel, update, onClose } = openTouchPanel({
        title: '标题',
        animated: true,
        duration: 200,
      })
      update({ visible: false })
      act(() => vi.runAllTimers())
      onClose.mockClear()
      const content = (
        <div id="plain" style={{ overflowY: 'auto' }}>
          正文
        </div>
      )
      update({ visible: true }, content)
      const body = panel.querySelector<HTMLElement>('#plain')!
      Object.defineProperties(body, {
        scrollHeight: { value: 900 },
        clientHeight: { value: 300 },
      })
      body.scrollTop = 100
      fireEvent.scroll(body)
      act(() => vi.runAllTimers())
      const flick = () => {
        const header = panel.querySelector('.nut-popup-gesture-header')!
        pullEvent(header, 'touchStart', 0, 100)
        pullEvent(header, 'touchMove', 20, 120)
        pullEvent(header, 'touchEnd', 50, 140)
      }
      flick()
      expect(onClose).not.toHaveBeenCalled()
      act(() => vi.runAllTimers())
      update({ expandable: true }, content)
      expect(panel.querySelector('#plain')).toBe(body)
      flick()
      expect(onClose).not.toHaveBeenCalled()
      act(() => vi.runAllTimers())
      if (reason === 'removed') update({ expandable: true }, '短正文')
      else {
        body.scrollTop = 0
        fireEvent.scroll(body)
      }
      flick()
      expect(onClose).toHaveBeenCalledTimes(1)
    }
  )

  test.each([false, true])(
    'mini expands a short list without scrollHeight (measurement ready: %s)',
    (ready) => {
      ;(Taro as any).__setMockSystemInfo({ env: 'WEAPP', listBottom: 250 })
      const { panel, surface } = openTouchPanel({ expandable: true })
      if (ready) act(() => vi.runAllTimers())
      const body = panel.querySelector('#body')!
      pullEvent(body, 'touchStart', 0, 10)
      pullEvent(body, 'touchMove', -100, 120)
      pullEvent(body, 'touchEnd', -100, 200)
      expect(panel).toHaveAttribute('data-height', '800px')
      expect(surface.style.transform).toBe('translateY(0px)')
    }
  )

  test.each([
    { expandable: true, reported: 537, actual: 600, dy: -100 },
    { expandable: false, reported: 32, actual: 0, dy: 140 },
  ])(
    'mini uses the settled list position $actual only on the next touch',
    ({ expandable, reported, actual, dy }) => {
      ;(Taro as any).__setMockSystemInfo({ env: 'WEAPP' })
      const { panel, surface, onClose } = openTouchPanel({ expandable })
      const body = panel.querySelector('#body')!
      scrollHandlers
        .get('body')!
        .onScroll({ detail: { scrollTop: reported, scrollHeight: 900 } })
      pullEvent(body, 'touchStart', 0, 100)
      // 微信模拟器的最后一个 scroll 事件早于惯性滚动的实际终点。
      body.scrollTop = actual
      act(() => {
        vi.runAllTimers()
      })
      pullEvent(body, 'touchMove', dy, 300)
      pullEvent(body, 'touchEnd', dy, 500)
      expect(onClose).not.toHaveBeenCalled()
      expect(surface.style.justifyContent).toBe('flex-end')
      expect(surface.style.transform).toBe('translateY(0px)')
      pullEvent(body, 'touchStart', 0, 600)
      pullEvent(body, 'touchMove', dy, 800)
      pullEvent(body, 'touchEnd', dy, 1000)
      if (expandable) expect(panel).toHaveAttribute('data-height', '800px')
      else expect(onClose).toHaveBeenCalledTimes(1)
    }
  )

  test.each(['WEB', 'WEAPP'])(
    '%s keeps scrolling through a boundary, then expands, collapses and closes on fresh drags',
    (env) => {
      ;(Taro as any).__setMockSystemInfo({ env })
      const onReachTopChange = vi.fn()
      const { panel, surface, onClose } = openTouchPanel({
        expandable: true,
        onReachTopChange,
      })
      const body = panel.querySelector<HTMLElement>('#body')!
      // Taro H5 ScrollView.handleTouchMove 阻止冒泡，面板仍要先拿到事件。
      if (env === 'WEB')
        body.addEventListener('touchmove', (event) => event.stopPropagation())
      body.style.overflowY = 'auto'
      Object.defineProperties(body, {
        clientHeight: { value: 300 },
        scrollHeight: { value: 900 },
      })
      function scroll(scrollTop: number) {
        body.scrollTop = scrollTop
        scrollHandlers
          .get('body')!
          .onScroll({ detail: { scrollTop, scrollHeight: 900 } })
      }
      function drag(dy: number, scrollTo?: number) {
        pullEvent(body, 'touchStart', 0, 100)
        if (scrollTo != null) scroll(scrollTo)
        const move = pullEvent(body, 'touchMove', dy, 300)
        if (env === 'WEB') expect(move.defaultPrevented).toBe(scrollTo == null)
        pullEvent(body, 'touchEnd', dy, 500)
      }
      scroll(150)
      drag(-140, 600)
      expect(onReachTopChange).not.toHaveBeenCalled()
      drag(-100)
      expect(surface.style.transform).toBe('translateY(0px)')
      expect(onReachTopChange).toHaveBeenLastCalledWith(true)
      drag(270, 0)
      expect(onReachTopChange).toHaveBeenCalledTimes(1)
      drag(270)
      expect(onReachTopChange.mock.calls).toEqual([[true], [false]])
      expect(panel).toHaveAttribute('data-height', '50%')
      expect(surface.style.justifyContent).toBe('flex-end')
      expect(onClose).not.toHaveBeenCalled()
      drag(125)
      expect(onClose).toHaveBeenCalledTimes(1)
    }
  )

  test.each(['WEB', 'WEAPP'])(
    '%s preserves list callbacks and respects selfOnly on vertical drags',
    (env) => {
      ;(Taro as any).__setMockSystemInfo({ env })
      const { panel, update, onClose } = openTouchPanel({ expandable: true })
      const onScroll = vi.fn()
      const onTouchStart = vi.fn()
      update(
        {},
        <ScrollView
          id="list"
          scrollY
          onScroll={onScroll}
          onTouchStart={onTouchStart}
          {...{ scrollBackward: 'selfOnly' }}
        >
          顶部
        </ScrollView>
      )
      const list = panel.querySelector('#list')!
      scrollHandlers.get('list')!.onScroll({ detail: { scrollTop: 0 } })
      pullEvent(list, 'touchStart', 0, 10)
      pullEvent(list, 'touchMove', 200, 100)
      pullEvent(list, 'touchEnd', 200, 120)
      expect(onClose).not.toHaveBeenCalled()
      expect(onScroll).toHaveBeenCalledTimes(1)
      expect(onTouchStart).toHaveBeenCalledTimes(1)
    }
  )

  test.each(['WEB', 'WEAPP'])(
    '%s restores scrolling after cancellation and preserves overlay closing',
    (env) => {
      ;(Taro as any).__setMockSystemInfo({ env })
      const { container, surface, onClose } = openTouchPanel()
      const body = container.querySelector('#body')!
      pullEvent(body, 'touchStart', 0, 10)
      pullEvent(body, 'touchMove', 150, 300)
      expect(surface.style.transform).toBe('translateY(150px)')
      fireEvent.touchCancel(body)
      expect(body).toHaveAttribute('data-scroll-y', 'true')
      expect(surface.style.transform).toBe('translateY(0px)')
      expect(onClose).not.toHaveBeenCalled()
      fireEvent.click(container.querySelector('.nut-overlay')!)
      expect(onClose).toHaveBeenCalledTimes(1)
    }
  )

  test.each(['android', 'ios', 'harmony'])(
    '%s ignores a fast return to the top and accepts a fresh downward flick there',
    (platform) => {
      const guard = vi.fn(() => true)
      const { container, events, scroll, onClose } = openPanel(
        { onCloseOnPullDown: guard },
        platform
      )
      const body = container.querySelector('#body')!
      body.scrollTop = 40
      pullEvent(body, 'touchStart', 0, 100)
      body.scrollTop = 0
      pullEvent(body, 'touchMove', 60, 130)
      pullEvent(body, 'touchEnd', 75, 140)
      act(() => events.onDragEnd(scroll(375)))
      expect(guard).not.toHaveBeenCalled()
      expect(onClose).not.toHaveBeenCalled()

      pullEvent(body, 'touchStart', 0, 200)
      pullEvent(body, 'touchMove', 20, 220)
      pullEvent(body, 'touchEnd', 30, 240)
      act(() => events.onDragEnd(scroll(370)))
      expect(guard).toHaveBeenCalledTimes(1)
      expect(onClose).toHaveBeenCalledTimes(1)
    }
  )

  test.each([
    ['small final movement', 79.5, 192],
    ['duplicate coordinates', 80, 196],
    ['duplicate timestamp', 79, 200],
    ['release jitter', 82, 196],
  ] as const)('uses the final drag trajectory despite %s', (_, y, time) => {
    const { container, events, scroll, onClose } = openPanel({}, 'android')
    const body = container.querySelector('#body')!
    pullEvent(body, 'touchStart', 0, 100)
    pullEvent(body, 'touchMove', 48, 160)
    pullEvent(body, 'touchMove', 64, 180)
    pullEvent(body, 'touchMove', 80, 190)
    pullEvent(body, 'touchMove', y, time)
    pullEvent(body, 'touchEnd', 80, 200)
    act(() => events.onDragEnd(scroll(320)))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test('a left-edge pull respects a rejected flick and does not reuse its speed', () => {
    const guard = vi.fn(() => false)
    const { container, events, scroll, onClose } = openPanel(
      {
        closeOnSwipeRight: true,
        onCloseOnPullDown: guard,
      },
      'android'
    )
    const body = container.querySelector('#body')!
    pullEvent(body, 'touchStart', 0, 100, 15)
    pullEvent(body, 'touchMove', 30, 130, 15)
    pullEvent(body, 'touchEnd', 30, 135, 15)
    act(() => events.onDragEnd(scroll(370)))
    expect(guard).toHaveBeenCalledTimes(1)
    pullEvent(body, 'touchStart', 0, 200)
    pullEvent(body, 'touchMove', 30, 230)
    pullEvent(body, 'touchEnd', 30, 450)
    act(() => events.onDragEnd(scroll(370)))
    expect(guard).toHaveBeenCalledTimes(1)
    expect(onClose).not.toHaveBeenCalled()
  })

  test.each(['android', 'ios', 'harmony'])(
    '%s uses the release speed when nested dragEnd arrives before touchEnd',
    (platform) => {
      const guard = vi.fn(() => true)
      const { panel, events, scroll, onClose } = openPanel(
        { onCloseOnPullDown: guard },
        platform
      )
      const body = panel.querySelector('#body')!
      pullEvent(body, 'touchStart', 0, 100)
      if (platform !== 'harmony') act(() => events.onDragStart(scroll(400)))
      pullEvent(body, 'touchMove', 24, 130)
      act(() => events.onDragEnd(scroll(360)))
      expect(guard).not.toHaveBeenCalled()
      pullEvent(body, 'touchEnd', 40, 150)
      act(() => {
        events.onDragEnd(scroll(360))
        events.onScrollEnd(scroll(360))
        vi.runAllTimers()
      })
      expect(guard).toHaveBeenCalledTimes(1)
      expect(onClose).toHaveBeenCalledTimes(1)
    }
  )

  test.each(['android', 'ios', 'harmony'])(
    '%s settles a nested drag once without dragEnd in either scrollEnd order',
    (platform) => {
      const guard = vi.fn(() => false)
      const { panel, surface, events, scroll, onClose } = openPanel(
        { onCloseOnPullDown: guard },
        platform
      )
      const body = panel.querySelector('#body')!
      const stop = () => act(() => events.onScrollEnd(scroll(250)))
      for (const stoppedFirst of [true, false]) {
        pullEvent(body, 'touchStart', 0, 100)
        if (platform !== 'harmony') act(() => events.onDragStart(scroll(400)))
        pullEvent(body, 'touchMove', 150, 500)
        if (stoppedFirst) {
          stop()
          act(() => vi.runAllTimers())
          expect(guard).not.toHaveBeenCalled()
        }
        pullEvent(body, 'touchEnd', 150, 650)
        if (!stoppedFirst) stop()
        act(() => vi.runAllTimers())
        expect(guard).toHaveBeenCalledTimes(stoppedFirst ? 1 : 2)
        if (platform === 'ios') {
          expect(events.scrollTo).toHaveBeenLastCalledWith({
            top: 400,
            animated: false,
          })
        } else {
          expect(scrollHandlers.get(surface.id)?.scrollTop).toBe(400)
        }
        stop()
        act(() => events.onDragEnd(scroll(250)))
        expect(guard).toHaveBeenCalledTimes(stoppedFirst ? 1 : 2)
        expect(onClose).not.toHaveBeenCalled()
      }
    }
  )

  test.each([true, false])(
    'discards a provisional nested stop after reversal (dragEnd present: %s)',
    (hasDragEnd) => {
      const { panel, events, scroll, onClose } = openPanel({}, 'harmony')
      const body = panel.querySelector('#body')!
      pullEvent(body, 'touchStart', 0, 100)
      pullEvent(body, 'touchMove', 160, 450)
      act(() => events.onScrollEnd(scroll(240)))
      pullEvent(body, 'touchMove', 20, 650)
      pullEvent(body, 'touchEnd', 20, 760)
      act(() => {
        if (hasDragEnd) events.onDragEnd(scroll(380))
        vi.runAllTimers()
      })
      expect(onClose).not.toHaveBeenCalled()
    }
  )

  test('settles by distance on scrollEnd when touchEnd has no coordinates and dragEnd is missing', () => {
    const { panel, events, scroll, onClose } = openPanel({}, 'harmony')
    const body = panel.querySelector('#body')!
    pullEvent(body, 'touchStart', 0, 100)
    pullEvent(body, 'touchMove', 150, 500)
    fireEvent.touchEnd(body, { touches: [], changedTouches: [] })
    act(() => {
      events.onScrollEnd(scroll(250))
      vi.runAllTimers()
    })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test.each(['android', 'harmony'])(
    '%s ignores a late scrollEnd during a new tap after a rejected pull',
    (platform) => {
      const guard = vi.fn(() => false)
      const { panel, events, scroll } = openPanel(
        { onCloseOnPullDown: guard, animated: true, duration: 250 },
        platform
      )
      const body = panel.querySelector('#body')!
      pullEvent(body, 'touchStart', 0, 100)
      pullEvent(body, 'touchMove', 150, 500)
      pullEvent(body, 'touchEnd', 150, 600)
      act(() => events.onDragEnd(scroll(250)))
      expect(guard).toHaveBeenCalledTimes(1)

      pullEvent(body, 'touchStart', 0, 650)
      if (platform === 'android') act(() => events.onDragStart(scroll(400)))
      act(() => events.onScrollEnd(scroll(250)))
      pullEvent(body, 'touchEnd', 2, 720)
      act(() => vi.runAllTimers())
      act(() => events.onDragEnd(scroll(400)))
      expect(guard).toHaveBeenCalledTimes(1)
    }
  )

  test.each([true, false])(
    'Android waits for the native drag end after touchCancel (cancel first: %s)',
    (cancelFirst) => {
      const { panel, events, scroll, onClose } = openPanel({}, 'android')
      const body = panel.querySelector('#body')!
      pullEvent(body, 'touchStart', 0, 100)
      if (cancelFirst) fireEvent.touchCancel(body)
      act(() => events.onDragStart(scroll(400)))
      if (!cancelFirst) fireEvent.touchCancel(body)
      act(() => {
        events.onScrollEnd(scroll(240))
        vi.runAllTimers()
      })
      expect(onClose).not.toHaveBeenCalled()
      act(() => events.onDragEnd(scroll(250)))
      expect(onClose).toHaveBeenCalledTimes(1)
    }
  )

  test('Android follows the next header pull when a body swipe has no dragEnd and the header has no dragStart', () => {
    const { panel, surface, events, scroll, update, onClose } = openPanel(
      { title: '配送', closeOnSwipeRight: true, animated: true, duration: 250 },
      'android'
    )
    const body = panel.querySelector('#body')!
    pullEvent(body, 'touchStart', 0, 0, 20)
    act(() => events.onDragStart(scroll(400)))
    pullEvent(body, 'touchMove', 1, 100, 170)
    expect(body).toHaveAttribute('data-scroll-y', 'false')
    expect(surface.style.transform).toBe('translateY(140vp)')
    pullEvent(body, 'touchEnd', 30, 300, 190)
    expect(onClose).toHaveBeenCalledTimes(1)
    update({ visible: false })
    act(() => vi.runAllTimers())
    act(() => events.onScrollEnd(scroll(0)))
    update({ visible: true })
    act(() => vi.runAllTimers())
    act(() => vi.runAllTimers())

    const header = panel.querySelector('.nut-popup-gesture-header')!
    pullEvent(header, 'touchStart', 0, 1400, 250)
    pullEvent(header, 'touchMove', 0, 1410, 250)
    pullEvent(header, 'touchMove', 12, 1530, 250)
    pullEvent(header, 'touchMove', 150, 3950, 250)
    expect(surface.style.transform).toBe('translateY(150vp)')
    pullEvent(header, 'touchEnd', 150, 4100, 250)
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  test('Android can cancel a header touch before the native drag starts', () => {
    const { panel, surface, events, scroll, onClose } = openPanel(
      { title: '配送', expandable: true, closeOnSwipeRight: true },
      'android'
    )
    const header = panel.querySelector('.nut-popup-gesture-header')!
    pullEvent(header, 'touchStart', 0, 0)
    pullEvent(header, 'touchMove', -100, 120)
    pullEvent(header, 'touchEnd', -100, 150)
    expect(surface.style.transform).toBe('translateY(0vp)')

    pullEvent(header, 'touchStart', 0, 300)
    expect(surface).toHaveAttribute('data-scroll-y', 'true')
    pullEvent(header, 'touchMove', 14, 330)
    fireEvent.touchCancel(header)
    act(() => {
      events.onDragStart(scroll(800))
      events.onDragEnd(scroll(590))
    })
    expect(surface.style.transform).toBe('translateY(400vp)')
    expect(onClose).not.toHaveBeenCalled()
  })

  test('Android ignores an unpaired drag end after a cancelled touch', () => {
    const { panel, events, scroll, onClose } = openPanel({}, 'android')
    pullEvent(panel, 'touchStart', 0, 100)
    fireEvent.touchCancel(panel)
    act(() => events.onDragEnd(scroll(200)))
    expect(onClose).not.toHaveBeenCalled()
  })

  test('a queued scrollEnd cannot close a replacement gesture or an unmounted popup', () => {
    const { panel, events, scroll, onClose, unmount } = openPanel({}, 'ios')
    const body = panel.querySelector('#body')!
    const pending = () => {
      pullEvent(body, 'touchStart', 0, 100)
      pullEvent(body, 'touchEnd', 150, 600)
      act(() => events.onScrollEnd(scroll(250)))
    }
    pending()
    pullEvent(body, 'touchStart', 0, 700)
    act(() => vi.runAllTimers())
    expect(onClose).not.toHaveBeenCalled()
    fireEvent.touchCancel(body)
    pending()
    unmount()
    act(() => vi.runAllTimers())
    expect(onClose).not.toHaveBeenCalled()
  })

  test.each([true, false])(
    'iOS waits for both release and native drag end (release first: %s)',
    (releaseFirst) => {
      const { panel, events, scroll, onClose } = openPanel()
      const release = () => pullEvent(panel, 'touchEnd', 40, 160)
      const finish = () => act(() => events.onDragEnd(scroll(360)))
      pullEvent(panel, 'touchStart', 0, 100)
      act(() => events.onDragStart(scroll(400)))
      pullEvent(panel, 'touchMove', 25, 140)
      if (releaseFirst) release()
      else finish()
      expect(onClose).not.toHaveBeenCalled()
      if (releaseFirst) finish()
      else release()
      expect(onClose).toHaveBeenCalledTimes(1)
    }
  )

  test('a header flick above a scrolled list cannot bypass the distance threshold', () => {
    const { panel, container, events, scroll, onClose } = openPanel(
      {},
      'android'
    )
    scrollHandlers.get('body')!.onScroll({
      currentTarget: container.querySelector('#body'),
      detail: { scrollTop: 100 },
    })
    pullEvent(panel, 'touchStart', 0, 100)
    pullEvent(panel, 'touchMove', 20, 120)
    pullEvent(panel, 'touchEnd', 50, 140)
    act(() => events.onDragEnd(scroll(350)))
    expect(onClose).not.toHaveBeenCalled()
    pullEvent(panel, 'touchStart', 0, 200)
    pullEvent(panel, 'touchMove', 130, 450)
    pullEvent(panel, 'touchEnd', 130, 600)
    act(() => events.onDragEnd(scroll(270)))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test('Harmony keeps a fling inside the body until the next press', () => {
    const { panel, surface, events, scroll, onClose } = openPanel({}, 'harmony')
    const body = panel.querySelector('#body')!
    body.scrollTop = 200
    pullEvent(body, 'touchStart', 0, 100)
    body.scrollTop = 60
    pullEvent(body, 'touchMove', 140, 180)
    pullEvent(body, 'touchEnd', 140, 190)
    expect(body).toHaveAttribute('data-scroll-y', 'true')
    expect(surface).toHaveAttribute('data-scroll-y', 'true')
    expect(scrollHandlers.get('body')?.scrollBackward).toBe('selfOnly')

    body.scrollTop = 0
    act(() => {
      events.onScrollEnd(scroll(180))
      vi.runAllTimers()
    })
    expect(onClose).not.toHaveBeenCalled()

    pullEvent(body, 'touchStart', 0, 600)
    expect(scrollHandlers.get('body')?.scrollBackward).toBe('selfFirst')
    pullEvent(body, 'touchMove', 150, 950)
    pullEvent(body, 'touchEnd', 150, 1000)
    act(() => events.onDragEnd(scroll(250)))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test('Harmony only hands off the touched list and stops on cancel or release', () => {
    const { panel, update } = openPanel({}, 'harmony')
    update(
      {},
      <>
        <ScrollView id="a" scrollY {...{ nestedScroll: true }} />
        <ScrollView id="b" scrollY {...{ nestedScroll: true }} />
        <ScrollView
          id="local"
          scrollY
          {...{ nestedScroll: true, scrollBackward: 'selfOnly' }}
        />
      </>
    )
    const modes = () =>
      ['a', 'b', 'local'].map((id) => scrollHandlers.get(id)?.scrollBackward)
    const idle = ['selfOnly', 'selfOnly', 'selfOnly']
    const a = panel.querySelector('#a')!
    const b = panel.querySelector('#b')!
    const local = panel.querySelector('#local')!
    expect(modes()).toEqual(idle)
    pullEvent(a, 'touchStart', 0, 0)
    expect(modes()).toEqual(['selfFirst', 'selfOnly', 'selfOnly'])
    fireEvent.touchCancel(a)
    expect(modes()).toEqual(idle)
    pullEvent(b, 'touchStart', 0, 200)
    expect(modes()).toEqual(['selfOnly', 'selfFirst', 'selfOnly'])
    pullEvent(b, 'touchEnd', 0, 240)
    expect(modes()).toEqual(idle)
    pullEvent(local, 'touchStart', 0, 400)
    expect(modes()).toEqual(idle)
  })

  test('Harmony does not restart a snap from the scroll end of the release position', () => {
    const { container, surface, events, scroll, onClose } = openPanel(
      { animated: true, duration: 250 },
      'harmony'
    )
    const body = container.querySelector('#body')!
    pullEvent(body, 'touchStart', 0, 0)
    pullEvent(body, 'touchMove', 80, 320)
    pullEvent(body, 'touchEnd', 80, 400)
    act(() => events.onDragEnd(scroll(320)))
    expect(scrollHandlers.get(surface.id)).toMatchObject({
      scrollTop: 400,
      scrollWithAnimation: true,
    })

    // 鸿蒙会在回弹途中先上报松手位置，再上报停靠位置。
    const writes = vi.spyOn(scrollHandlers, 'set')
    try {
      act(() => events.onScrollEnd(scroll(320)))
      act(() => events.onScrollEnd(scroll(400)))
      expect(writes).not.toHaveBeenCalledWith(
        surface.id,
        expect.objectContaining({ scrollTop: 320 })
      )
      expect(onClose).not.toHaveBeenCalled()
    } finally {
      writes.mockRestore()
    }
  })

  test('Android ignores inertia beyond the threshold and accepts the next pull', () => {
    const { container, events, scroll, onClose } = openPanel({}, 'android')
    const body = container.querySelector('#body')!
    expect(body).toHaveAttribute('data-bounces', 'false')
    pullEvent(body, 'touchStart', 0, 0)
    act(() => events.onDragStart(scroll(400)))
    fireEvent.touchCancel(body)
    act(() => events.onDragEnd(scroll(360)))
    act(() => events.onScrollEnd(scroll(190)))
    expect(onClose).not.toHaveBeenCalled()
    expect(
      scrollHandlers.get(
        (body.closest('.nut-popup-gesture-surface') as HTMLElement).id
      )?.scrollTop
    ).toBe(400)
    expect(body).toHaveAttribute('data-scroll-y', 'true')
    pullEvent(body, 'touchStart', 0, 400)
    pullEvent(body, 'touchEnd', 150, 800)
    act(() => events.onDragEnd(scroll(250)))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test('Android follows the first pull after animated open and releases the list after a snap', () => {
    ;(Taro as any).__setMockSystemInfo({ panelRectHeight: 640 })
    const { container, surface, events, scroll, onClose } = openPanel(
      { animated: true, duration: 250, style: { height: '80%' } },
      'android'
    )
    const body = container.querySelector('#body')!
    const finger = (pageY: number) => ({ identifier: 1, pageX: 110, pageY })
    fireEvent.touchStart(body, { touches: [finger(300)] })
    fireEvent.touchMove(body, { touches: [finger(400)] })
    expect(surface).toHaveAttribute('data-scroll-y', 'true')
    fireEvent.touchEnd(body, { changedTouches: [finger(400)] })
    expect(surface.style.transform).toBe('translateY(0vp)')
    act(() => events.onDragEnd(scroll(540)))
    expect(scrollHandlers.get(surface.id)?.scrollWithAnimation).toBe(true)
    act(() => {
      vi.advanceTimersByTime(250)
    })
    expect(body).toHaveAttribute('data-scroll-y', 'true')
    expect(onClose).not.toHaveBeenCalled()
    fireEvent.touchStart(body, { touches: [finger(300)] })
    fireEvent.touchMove(body, { touches: [finger(520)] })
    fireEvent.touchEnd(body, { changedTouches: [finger(520)] })
    act(() => events.onDragEnd(scroll(420)))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test('Android starts every pull from rest even if the previous release was lost', () => {
    const { container, surface, events, scroll, onClose } = openPanel(
      { animated: true, duration: 250 },
      'android'
    )
    const body = container.querySelector('#body')!
    const finger = (identifier: number, pageY: number) => ({
      identifier,
      pageX: 110,
      pageY,
    })
    ;[1, 2, 3, 4, 5, 6].forEach((id) => {
      const distance = id === 6 ? 150 : 60
      const end = finger(id, 200 + distance)
      fireEvent.touchStart(body, { touches: [finger(id, 200)] })
      fireEvent.touchMove(body, { touches: [end] })
      expect(surface).toHaveAttribute('data-scroll-y', 'true')
      act(() => events.onDragStart(scroll(400)))
      if (id === 1) return
      if (id === 3) {
        fireEvent.touchCancel(body)
      } else {
        fireEvent.touchEnd(body, {
          touches: [],
          changedTouches: id === 4 ? [] : [end],
        })
      }
      act(() => events.onDragEnd(scroll(400 - distance)))
      expect(body).toHaveAttribute('data-scroll-y', 'true')
      if (id === 2) {
        act(() => {
          vi.advanceTimersByTime(250)
        })
      }
    })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test.each(['android', 'harmony'])(
    '%s keeps a list drag through reversal and expands on a fresh drag',
    (platform) => {
      const { container, surface, panel, onClose, events, scroll } = openPanel(
        { expandable: true },
        platform
      )
      const body = container.querySelector('#body')!
      Object.defineProperties(body, {
        clientHeight: { value: 400 },
        scrollHeight: { value: platform === 'harmony' ? undefined : 600 },
      })
      const finger = (pageY: number) => ({ identifier: 1, pageX: 110, pageY })
      body.scrollTop = 100
      fireEvent.touchStart(body, { touches: [finger(600)] })
      body.scrollTop = 200
      if (platform === 'harmony') {
        scrollHandlers.get('body')?.onScroll({
          currentTarget: body,
          detail: { scrollTop: 200, scrollHeight: 600 },
        })
      }
      fireEvent.touchMove(body, { touches: [finger(450)] })
      fireEvent.touchMove(body, { touches: [finger(650)] })
      expect(surface.style.transform).toBe(
        platform === 'harmony' ? 'translateY(0vp)' : 'translateY(400vp)'
      )
      fireEvent.touchEnd(body, { changedTouches: [finger(450)] })
      fireEvent.touchStart(body, { touches: [finger(600)] })
      fireEvent.touchMove(body, { touches: [finger(500)] })
      expect(surface.style.transform).toBe(
        platform === 'harmony' ? 'translateY(220vp)' : 'translateY(300vp)'
      )
      fireEvent.touchEnd(body, { changedTouches: [finger(500)] })
      expect(surface.style.transform).toBe('translateY(0vp)')
      fireEvent.touchStart(panel, { touches: [finger(100)] })
      if (platform === 'android') act(() => events.onDragStart(scroll(800)))
      fireEvent.touchMove(panel, { touches: [finger(250)] })
      // Android 的原生下拉不能再叠加一份 transform 位移。
      expect(surface.style.transform).toBe(
        platform === 'android' ? 'translateY(0vp)' : 'translateY(150vp)'
      )
      fireEvent.touchCancel(panel)
      expect(surface.style.transform).toBe('translateY(0vp)')
      expect(body).toHaveAttribute('data-scroll-y', 'true')
      expect(onClose).not.toHaveBeenCalled()
    }
  )

  test('closes on the first pull before native body measurements arrive', () => {
    const { container, events, scroll, onClose } = openPanel()
    const body = container.querySelector('#body')!
    const finger = { identifier: 1, pageX: 110, pageY: 200 }
    const end = { ...finger, pageY: 350 }
    fireEvent.touchStart(body, { touches: [finger] })
    fireEvent.touchMove(body, { touches: [end] })
    expect(body).toHaveAttribute('data-scroll-y', 'true')
    fireEvent.touchEnd(body, { changedTouches: [end] })
    act(() => events.onDragEnd(scroll(250)))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test.each([
    [90, 150, 1],
    [150, 90, 0],
  ])(
    'settles the first pull at release (move %i, end %i)',
    (move, end, count) => {
      const { container, events, scroll, onClose } = openPanel()
      const body = container.querySelector('#body')!
      Object.defineProperties(body, {
        clientHeight: { value: 400 },
        scrollHeight: { value: 600 },
      })
      const point = (dy: number) => ({
        identifier: 1,
        pageX: 110,
        pageY: 200 + dy,
      })
      fireEvent.touchStart(body, { touches: [point(0)] })
      fireEvent.touchMove(body, { touches: [point(move)] })
      fireEvent.touchEnd(body, { changedTouches: [point(end)] })
      act(() => events.onDragEnd(scroll(400 - end)))
      expect(onClose).toHaveBeenCalledTimes(count)
    }
  )

  test.each([0, 200])(
    'accepts the first outward drag from %s despite native overscroll',
    (edge) => {
      const { container, events, scroll } = openPanel({
        expandable: true,
        closeOnPullDown: true,
      })
      const body = container.querySelector('#body')!
      Object.defineProperties(body, {
        clientHeight: { value: 400 },
        scrollHeight: { value: 600 },
      })
      const finger = { identifier: 1, pageX: 110, pageY: 200 }
      body.scrollTop = edge
      fireEvent.touchStart(body, { touches: [finger] })
      body.scrollTop = edge ? 203 : -3
      fireEvent.touchMove(body, {
        touches: [{ ...finger, pageY: edge ? 100 : 300 }],
      })
      if (!edge) act(() => events.onDragEnd(scroll(300)))
      expect(events.scrollTo).toHaveBeenLastCalledWith({
        top: edge ? 500 : 400,
        animated: false,
      })
      expect(body).toHaveAttribute('data-scroll-y', String(!edge))
    }
  )

  test('keeps the native list locked through a reversed panel drag and snaps on release', () => {
    const { surface, events, container, onClose } = openPanel({
      expandable: true,
      closeable: true,
    })
    expect(container.querySelector('.nut-popup-title-right')).toHaveAttribute(
      'role',
      'button'
    )
    const body = container.querySelector('#body')!
    Object.defineProperties(body, {
      clientHeight: { value: 391.38 },
      scrollHeight: { value: 1246.77 },
    })
    body.scrollTop = 854.06
    const point = (pageY: number) => ({ identifier: 1, pageX: 110, pageY })
    fireEvent.touchStart(body, { touches: [point(300)] })
    fireEvent.touchMove(body, { touches: [point(140)] })
    fireEvent.touchMove(body, { touches: [point(200)] })
    expect(events.scrollTo).toHaveBeenLastCalledWith({
      top: 500,
      animated: false,
    })
    expect(body).toHaveAttribute('data-scroll-y', 'false')
    fireEvent.touchEnd(body, { changedTouches: [point(200)] })
    expect(events.scrollTo).toHaveBeenLastCalledWith({
      top: 800,
      animated: false,
    })
    expect(surface).toHaveAttribute('data-scroll-y', 'true')
    expect(body).toHaveAttribute('data-scroll-y', 'true')
    expect(onClose).not.toHaveBeenCalled()
  })

  test('uses final offset even if the edge drag has no intermediate scroll events', () => {
    const guard = vi
      .fn()
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(undefined)
      .mockReturnValueOnce(true)
    const { panel, events, scroll, onClose } = openPanel({
      closeOnSwipeRight: true,
      onCloseOnPullDown: guard,
    })
    const finger = { identifier: 1, pageX: 20, pageY: 50 }
    for (let i = 0; i < 3; i++) {
      fireEvent.touchStart(panel, { touches: [finger] })
      act(() => {
        events.onDragStart(scroll(400))
      })
      fireEvent.touchMove(panel, { touches: [{ ...finger, pageY: 200 }] })
      act(() => {
        events.onDragEnd(scroll(250))
      })
      fireEvent.touchEnd(panel, { changedTouches: [finger] })
      expect(guard).toHaveBeenCalledTimes(i + 1)
      expect(onClose).toHaveBeenCalledTimes(i === 2 ? 1 : 0)
    }
  })

  test('does not turn partial overlays into a full window click target', () => {
    const { surface, onClose, container } = openPanel({
      expandable: true,
      overlayStyle: { height: '50%', bottom: 0, top: 'auto' },
    })
    fireEvent.click(surface)
    expect(onClose).not.toHaveBeenCalled()
    fireEvent.click(container.querySelector('.nut-overlay')!)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test('ignores a surface click when the panel is already full height', () => {
    ;(Taro as any).__setMockSystemInfo({ panelRectHeight: 800 })
    const { surface, onClose } = openPanel({
      expandable: true,
      style: { height: '100%', maxHeight: 'none' },
    })
    fireEvent.click(surface)
    expect(onClose).not.toHaveBeenCalled()
  })

  test('does not reopen or report a late close after an interrupted exit', () => {
    const afterClose = vi.fn()
    const { container, rerender } = openPanel({ animated: true, afterClose })
    const popup = (visible: boolean) => (
      <Popup
        visible={visible}
        position="bottom"
        closeOnPullDown
        afterClose={afterClose}
      >
        正文
      </Popup>
    )
    rerender(popup(false))
    rerender(popup(true))
    act(() => {
      vi.runAllTimers()
    })
    expect(afterClose).not.toHaveBeenCalled()
    expect(
      container.querySelector('.nut-popup-gesture-panel')
    ).toBeInTheDocument()
  })

  test('keeps a vertical or diagonal gesture from switching to swipe', () => {
    const guard = vi.fn(() => true)
    const { panel, onClose } = openPanel({
      closeOnSwipeRight: true,
      onCloseOnSwipeRight: guard,
    })
    for (const pageX of [20, 100]) {
      const finger = { identifier: 1, pageX, pageY: 50 }
      fireEvent.touchStart(panel, { touches: [finger] })
      fireEvent.touchMove(panel, {
        touches: [{ ...finger, pageX: pageX === 20 ? 40 : pageX, pageY: 70 }],
      })
      fireEvent.touchMove(panel, { touches: [{ ...finger, pageX: 260 }] })
      fireEvent.touchEnd(panel, { changedTouches: [{ ...finger, pageX: 260 }] })
    }
    expect(guard).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  test('can settle from scrollEnd before touchEnd when dragEnd is missing', () => {
    const { panel, events, scroll, onClose } = openPanel()
    const finger = { identifier: 1, pageX: 120, pageY: 50 }
    fireEvent.touchStart(panel, { touches: [finger] })
    act(() => {
      events.onScroll(scroll(250))
      events.onScrollEnd(scroll(250))
    })
    expect(onClose).not.toHaveBeenCalled()
    fireEvent.touchEnd(panel, { changedTouches: [finger] })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test('iOS waits for the native top after the snap timeout and still reports a real reversal', () => {
    const onReachTopChange = vi.fn()
    const { events, scroll } = openPanel({
      animated: true,
      duration: 300,
      expandable: true,
      onReachTopChange,
    })
    act(() => {
      events.onDragStart(scroll(400))
      events.onDragEnd(scroll(510))
      events.onScroll(scroll(770))
      vi.advanceTimersByTime(380)
    })
    expect(onReachTopChange).not.toHaveBeenCalled()
    act(() => {
      events.onScroll(scroll(791))
      events.onScroll(scroll(800))
      events.onScrollEnd(scroll(800))
      vi.runAllTimers()
    })
    expect(onReachTopChange.mock.calls).toEqual([[true]])
    act(() => {
      events.onDragStart(scroll(800))
      events.onScroll(scroll(791))
      events.onScroll(scroll(800))
      events.onDragEnd(scroll(800))
    })
    expect(onReachTopChange.mock.calls).toEqual([[true], [false], [true]])
  })

  test('iOS confirms a missing last frame only at the active snap target', () => {
    const onReachTopChange = vi.fn()
    const { events, scroll } = openPanel({
      animated: true,
      expandable: true,
      onReachTopChange,
    })
    act(() => {
      events.onDragStart(scroll(400))
      events.onDragEnd(scroll(510))
      events.onScrollEnd(scroll(510))
      vi.runAllTimers()
    })
    expect(onReachTopChange).not.toHaveBeenCalled()
    act(() => events.onScrollEnd(scroll(800)))
    expect(onReachTopChange.mock.calls).toEqual([[true]])
    act(() => {
      events.onDragStart(scroll(800))
      events.onDragEnd(scroll(620))
      events.onScrollEnd(scroll(800))
      vi.runAllTimers()
    })
    expect(onReachTopChange.mock.calls).toEqual([[true], [false]])
  })

  test.each([
    { ratio: 1.005, top: 800, reached: true },
    { ratio: 0.9, top: 720, reached: false },
  ])(
    'iOS checks the native position at scale $ratio without final events',
    ({ ratio, top, reached }) => {
      ;(Taro as any).__setMockSystemInfo({
        lengthScaleRatio: ratio,
        panelRectHeight: 400 / ratio,
      })
      const onReachTopChange = vi.fn()
      const { surface, events, scroll } = openPanel({
        animated: true,
        expandable: true,
        onReachTopChange,
      })
      act(() => {
        events.onDragStart(scroll(400))
        events.onDragEnd(scroll(510))
        surface.scrollTop = top / ratio
        vi.runAllTimers()
      })
      expect(onReachTopChange.mock.calls).toEqual(reached ? [[true]] : [])
    }
  )

  test('does not discard an expansion on a tap during its animation', () => {
    const onReachTopChange = vi.fn()
    const { panel, surface, events, scroll } = openPanel({
      animated: true,
      expandable: true,
      onReachTopChange,
    })
    act(() => {
      vi.runAllTimers()
    })
    const finger = { identifier: 1, pageX: 120, pageY: 50 }
    fireEvent.touchStart(panel, { touches: [finger] })
    act(() => {
      events.onDragStart(scroll(400))
      events.onDragEnd(scroll(510))
    })
    fireEvent.touchEnd(panel, { changedTouches: [finger] })
    fireEvent.touchStart(panel, { touches: [finger] })
    fireEvent.touchEnd(panel, { changedTouches: [finger] })
    // 原生已到顶，但末帧和结束事件均未送达。
    surface.scrollTop = 800
    act(() => {
      vi.runAllTimers()
    })
    expect(onReachTopChange.mock.calls).toEqual([[true]])
  })

  test('Dynamic iOS gesture Popup disables body bounce and respects the swipe close guard', () => {
    vi.useFakeTimers()
    ;(Taro as any).__setMockSystemInfo({
      platform: 'ios',
      windowWidth: 375,
      windowHeight: 800,
    })
    const onClose = vi.fn()
    const onCloseOnSwipeRight = vi
      .fn()
      .mockReturnValueOnce(undefined)
      .mockReturnValueOnce(true)
    const { container } = render(
      <Popup
        visible
        animated={false}
        position="bottom"
        closeOnSwipeRight
        title="NutUI Popup"
        onClose={onClose}
        onCloseOnSwipeRight={onCloseOnSwipeRight}
      >
        <ScrollView id="body" scrollY bounces>
          正文
        </ScrollView>
      </Popup>
    )
    act(() => {
      vi.runAllTimers()
    })
    act(() => {
      vi.runAllTimers()
    })
    expect(container.querySelector('#body')).toHaveAttribute(
      'data-bounces',
      'false'
    )
    const panel = container.querySelector(
      '.nut-popup-gesture-panel'
    ) as HTMLElement
    const body = container.querySelector('#body')
    const surface = panel.parentElement as HTMLElement
    // Dynamic can report a native offset different from the logical docking height.
    expect(
      container.querySelector(
        '.nut-popup-gesture-header .nut-popup-title-title'
      )
    ).toHaveTextContent('NutUI Popup')
    expect(body?.parentElement).toHaveClass('nut-popup-gesture-body')
    const from = { identifier: 1, pageX: 20, pageY: 50 }
    const fromBody = { ...from, pageX: 80 }
    fireEvent.touchStart(panel, { touches: [fromBody] })
    expect(body).toHaveAttribute('data-scroll-y', 'true')
    fireEvent.touchEnd(panel, { changedTouches: [fromBody] })

    fireEvent.touchStart(panel, { touches: [from] })
    expect(body).toHaveAttribute('data-scroll-y', 'true')
    fireEvent.touchCancel(panel)
    expect(body).toHaveAttribute('data-scroll-y', 'true')

    const to = { ...from, pageX: 160 }
    for (let attempt = 0; attempt < 2; attempt++) {
      act(() => {
        scrollHandlers.get(surface.id)!.onScroll({
          target: { id: surface.id },
          detail: { scrollTop: 320 },
        })
      })
      fireEvent.touchStart(panel, { touches: [from] })
      fireEvent.touchMove(panel, { touches: [to] })
      expect(surface).not.toHaveAttribute('data-transform')
      expect(scrollHandlers.get(surface.id)!.scrollTo).toHaveBeenLastCalledWith(
        { top: 270, animated: false }
      )
      expect(body).toHaveAttribute('data-scroll-y', 'false')
      fireEvent.touchEnd(panel, { changedTouches: [to] })
      expect(container.querySelector('#body')).toBe(body)
      expect(body).toHaveAttribute('data-scroll-y', 'true')
      expect(onCloseOnSwipeRight).toHaveBeenCalledTimes(attempt + 1)
      expect(onClose).toHaveBeenCalledTimes(attempt)
    }
  })

  test('settles a downward drag from the outer native offset after both releases', () => {
    vi.useFakeTimers()
    ;(Taro as any).__setMockSystemInfo({
      platform: 'ios',
      windowWidth: 375,
      windowHeight: 800,
    })
    const onClose = vi.fn()
    const { container } = render(
      <Popup
        visible
        animated={false}
        position="bottom"
        closeOnPullDown
        onClose={onClose}
      >
        <ScrollView id="body" scrollY>
          正文
        </ScrollView>
      </Popup>
    )
    act(() => {
      vi.runAllTimers()
    })
    act(() => {
      vi.runAllTimers()
    })
    const panel = container.querySelector(
      '.nut-popup-gesture-panel'
    ) as HTMLElement
    const surfaceId = (panel.parentElement as HTMLElement).id
    const events = scrollHandlers.get(surfaceId)!
    const finger = { identifier: 1, pageX: 120, pageY: 100 }
    const event = (scrollTop: number, id = surfaceId) => ({
      target: { id },
      detail: { scrollTop },
    })

    fireEvent.touchStart(panel, { touches: [finger] })
    act(() => {
      events.onDragStart(event(400))
      events.onScroll(event(0, 'body'))
      events.onDragEnd(event(380))
    })
    expect(onClose).not.toHaveBeenCalled()
    fireEvent.touchEnd(panel, { changedTouches: [finger] })
    expect(onClose).not.toHaveBeenCalled()

    fireEvent.touchStart(panel, { touches: [finger] })
    act(() => {
      events.onDragStart(event(400))
      events.onScroll(event(260))
    })
    fireEvent.touchEnd(panel, { changedTouches: [finger] })
    expect(onClose).not.toHaveBeenCalled()
    act(() => {
      events.onDragEnd(event(260))
    })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test.each(['50%', '70%', '80%', '90%'])(
    'keeps configured Dynamic Popup height %s when the initial rect reports the minimum height',
    (height) => {
      vi.useFakeTimers()
      ;(Taro as any).__setMockSystemInfo({
        platform: 'ios',
        windowWidth: 375,
        windowHeight: 800,
        panelRectHeight: 208,
      })
      const { panel, events } = openPanel({ style: { height } })
      expect(panel).toHaveAttribute('data-height', height)
      expect(events.scrollTo).toHaveBeenLastCalledWith({
        top: (800 * parseInt(height, 10)) / 100,
        animated: false,
      })
    }
  )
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

  test.each([
    ['h5', 'WEAPP', 'h5'],
    ['weapp', 'WEB', 'mini'],
    ['alipay', 'WEB', 'mini'],
    ['dynamic', 'DYNAMIC', 'dynamic'],
    ['jdharmony_cpp', 'HARMONYHYBRID', 'harmony'],
    ['dynamic', 'WEB', undefined],
    ['rn', 'DYNAMIC', undefined],
    ['custom', 'WEB', 'h5'],
    ['custom', 'UNKNOWN', undefined],
  ])(
    'selects the Popup adapter for build %s and host %s',
    async (build, env, host) => {
      // 编译目标在模块初始化时确定，原生宿主和未知构建目标仍需在运行时识别。
      vi.stubEnv('TARO_ENV', build)
      vi.resetModules()
      try {
        ;(Taro as any).__setMockSystemInfo({ env })
        const { popupPlatform } = await import('../popup.taro')
        const adapter = popupPlatform()
        expect(adapter?.host).toBe(host)
        expect(popupPlatform()).toBe(adapter)
      } finally {
        vi.unstubAllEnvs()
        vi.resetModules()
      }
    }
  )
})
