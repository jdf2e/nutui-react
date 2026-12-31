/* eslint-disable global-require, @typescript-eslint/no-var-requires */
import * as React from 'react'
import { render, act, createEvent, fireEvent } from '@testing-library/react'
import '@testing-library/jest-dom'
import Taro from '@tarojs/taro'
import { ScrollView, View } from '@tarojs/components'
import { Popup } from '../popup.taro'
import { Popup as WebPopup } from '../popup'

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
      let selector: string
      const query = {
        select: (value: string) => {
          selector = value
          return query
        },
        boundingClientRect: () => query,
        exec: (callback: (rects: unknown[]) => void) => {
          const node = document.querySelector(selector)
          const height =
            systemInfo.rectHeight?.(node) ?? systemInfo.panelRectHeight ?? 400
          const send = () => callback([{ height }])
          if (systemInfo.pressDelay) setTimeout(send, systemInfo.pressDelay)
          else send()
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
          'data-padding-right': props.style?.paddingRight,
          'data-margin-top': props.style?.marginTop,
          'data-margin-right': props.style?.marginRight,
          'data-height': props.style?.height,
        },
        children
      )
    }
  )
  MockView.displayName = 'MockView'
  const scrollHandlers = new Map<string, Record<string, (event: any) => void>>()
  const MockScroll = ({
    children,
    id,
    className,
    scrollY,
    style,
    ...handlers
  }: any) => {
    if (id) scrollHandlers.set(id, handlers)
    return React.createElement(
      'scroll-view',
      {
        id,
        class: className,
        style,
        scrolly: String(!!scrollY),
        scrollx: String(!!handlers.scrollX),
        'data-scroll-y': String(scrollY),
        onClick: handlers.onClick,
        onTouchStart: handlers.onTouchStart,
        onTouchMove: handlers.onTouchMove,
      },
      children
    )
  }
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

  describe.each(['ios', 'android', 'harmony', 'weapp', 'h5'])(
    '%s accessibility',
    (platform) => {
      test.each([false, true])(
        'keeps labels on individual controls (gestures=%s)',
        (closeOnPullDown) => {
          ;(Taro as any).__setMockSystemInfo({
            platform,
            env: platform === 'h5' ? 'WEB' : undefined,
          })
          const { container, getByRole } = render(
            <Popup
              visible
              position="bottom"
              title="配送"
              ariaLabel="配送地址"
              closeable
              closeAriaLabel="关闭配送"
              closeOnPullDown={closeOnPullDown}
              animated={false}
            >
              <View ariaRole="button" ariaLabel="选择地址" />
            </Popup>
          )
          const panel = container.querySelector('.nut-popup')!
          expect(panel).not.toHaveAttribute('role')
          expect(panel).not.toHaveAttribute('aria-label')
          expect(
            panel.querySelector('.nut-popup-title-title')
          ).not.toHaveAttribute('aria-label')
          expect(getByRole('button', { name: '选择地址' })).toBeInTheDocument()
          expect(getByRole('button', { name: '关闭配送' })).toBeInTheDocument()
        }
      )
    }
  )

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

  describe.each([
    ['React', WebPopup],
    ['Taro', Popup],
  ] as const)('%s gesture lifecycle', (_, Sheet) => {
    test('H5 allows flicks outside a scrolled list and inside it at the top', () => {
      vi.useFakeTimers()
      ;(Taro as any).__setMockSystemInfo({ env: 'WEB' })
      const guard = vi.fn(() => false)
      const onClose = vi.fn()
      const { container } = render(
        <Sheet
          visible
          position="bottom"
          title="配送"
          style={{ height: '400px' }}
          animated={false}
          closeOnPullDown
          onCloseOnPullDown={guard}
          onClose={onClose}
        >
          <div style={{ overflowY: 'auto' }}>列表</div>
        </Sheet>
      )
      act(() => vi.runAllTimers())
      const body = container.querySelector('.nut-popup-gesture-body')!
      const list = body.firstElementChild!
      Object.defineProperty(list, 'scrollHeight', { value: 800 })
      scrollList(list, 100)
      drag(list, 150)
      expect(guard).not.toHaveBeenCalled()

      drag(body, 60, 0, 20)
      expect(guard).toHaveBeenCalledTimes(1)
      drag(container.querySelector('.nut-popup-title-title')!, 60, 0, 20)
      expect(guard).toHaveBeenCalledTimes(2)
      expect(onClose).not.toHaveBeenCalled()
      guard.mockReturnValue(true)
      scrollList(list, 0)
      drag(list, 60, 0, 20)
      expect(onClose).toHaveBeenCalledTimes(1)
    })

    test('H5 stops a reversed upward drag at the starting height', () => {
      vi.useFakeTimers()
      ;(Taro as any).__setMockSystemInfo({ env: 'WEB' })
      const onClose = vi.fn()
      const { container } = render(
        <Sheet
          visible
          position="bottom"
          style={{ height: '400px' }}
          animated={false}
          expandable
          closeOnPullDown
          onClose={onClose}
        >
          <div style={{ overflowY: 'auto' }}>列表</div>
        </Sheet>
      )
      act(() => vi.runAllTimers())
      const panel = container.querySelector<HTMLElement>(
        '.nut-popup-gesture-panel'
      )!
      const list = panel.querySelector(
        '.nut-popup-gesture-body'
      )!.firstElementChild!
      Object.defineProperties(list, {
        clientHeight: { value: 400 },
        scrollHeight: { value: 800 },
      })
      scrollList(list, 400)
      for (const distance of [60, 150]) {
        pullEvent(list, 'touchStart', 0, 100)
        pullEvent(list, 'touchMove', -80, 200)
        expect(panel.style.height).toBe('480px')
        pullEvent(list, 'touchMove', distance, 220)
        expect(panel.style.transform).toBe('translateY(0px)')
        pullEvent(list, 'touchEnd', distance, 225)
        expect(panel.style.height).toBe('400px')
        expect(onClose).not.toHaveBeenCalled()
      }
    })

    function setup(visible = true) {
      vi.useFakeTimers()
      const onClose = vi.fn()
      const afterClose = vi.fn()
      const afterShow = vi.fn()
      const sheet = (open: boolean, gestures = true) => (
        <Sheet
          visible={open}
          position="bottom"
          closeOnPullDown={gestures}
          duration={200}
          destroyOnClose
          onClose={onClose}
          afterShow={afterShow}
          afterClose={afterClose}
        >
          正文
        </Sheet>
      )
      const { container, rerender } = render(sheet(visible))
      const update = (open: boolean, gestures = true) =>
        rerender(sheet(open, gestures))
      const advance = (ms = 300) => act(() => vi.advanceTimersByTime(ms))
      return { container, update, advance, onClose, afterClose, afterShow }
    }

    test.each([0, 50])(
      'finishes the original exit when gestures are disabled after %i ms',
      (delay) => {
        const { container, update, advance, afterClose, afterShow } = setup()
        advance()
        const panel = container.querySelector('.nut-popup-gesture-panel')
        expect(panel).toBeInTheDocument()
        if (delay) {
          update(false)
          advance(delay)
        }
        update(false, false)
        advance(199 - delay)
        expect(container.querySelector('.nut-popup')).toBe(panel)
        expect(afterClose).not.toHaveBeenCalled()
        advance(1)
        expect(afterClose).toHaveBeenCalledTimes(1)
        expect(container.querySelector('.nut-popup')).toBeNull()
        update(true, false)
        advance()
        expect(container.querySelector('.nut-popup')).not.toHaveClass(
          'nut-popup-gesture-panel'
        )
        expect(afterShow).toHaveBeenCalledTimes(2)
      }
    )

    test.each([true, false])(
      'closes before the first frame (initially visible %s)',
      (initial) => {
        const { update, advance, onClose, afterClose, afterShow } =
          setup(initial)
        if (!initial) {
          advance()
          expect(afterClose).not.toHaveBeenCalled()
          update(true)
        }
        update(false)
        advance()
        expect(onClose).toHaveBeenCalledTimes(1)
        expect(afterShow).not.toHaveBeenCalled()
        expect(afterClose).toHaveBeenCalledTimes(1)
      }
    )

    test('keeps the exit after a mask click until the parent updates visible', () => {
      const { container, update, advance, onClose, afterClose } = setup()
      advance()
      fireEvent.click(container.querySelector('.nut-overlay')!)
      update(true, false)
      advance()
      expect(onClose).toHaveBeenCalledTimes(1)
      expect(afterClose).toHaveBeenCalledTimes(1)
      update(false, false)
      advance()
      expect(afterClose).toHaveBeenCalledTimes(1)
    })

    test('reopening cancels the old exit even after a mode change', () => {
      const { update, advance, afterClose, afterShow } = setup()
      advance()
      update(false)
      advance(50)
      update(false, false)
      update(true)
      advance()
      expect(afterClose).not.toHaveBeenCalled()
      expect(afterShow).toHaveBeenCalledTimes(2)
    })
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
    return { ...view, panel, onClose, update }
  }

  function openTouchPanel(
    props: Partial<React.ComponentProps<typeof Popup>> = {}
  ) {
    return openPanel({ style: { height: '50%' }, ...props })
  }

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

  function scrollList(list: Element, scrollTop: number) {
    list.scrollTop = scrollTop
    fireEvent(list, new CustomEvent('scroll', { detail: { scrollTop } }))
  }

  function drag(target: Element, y: number, dx = 0, ms = 400) {
    pullEvent(target, 'touchStart', 0, 100, 20)
    pullEvent(target, 'touchMove', y, 100 + ms, 20 + dx)
    pullEvent(target, 'touchEnd', y, 100 + ms + 5, 20 + dx)
  }

  test('reports leaving the top when the last gesture is disabled', () => {
    const onReachTopChange = vi.fn()
    const { panel, update } = openPanel(
      {
        title: '标题',
        expandable: true,
        closeOnPullDown: false,
        onReachTopChange,
      },
      'android'
    )
    const header = panel.querySelector('.nut-popup-title')!
    pullEvent(header, 'touchStart', 0, 0)
    pullEvent(header, 'touchMove', -100, 120)
    pullEvent(header, 'touchEnd', -100, 140)
    update({ expandable: false })
    expect(onReachTopChange.mock.calls).toEqual([[true], [false]])
  })

  test('cancels an active swipe when disabled', () => {
    const { panel, update, onClose } = openPanel(
      { closeOnSwipeRight: true },
      'android'
    )
    const body = panel.querySelector('#body')!
    pullEvent(body, 'touchStart', 0, 0, 15)
    pullEvent(body, 'touchMove', 0, 120, 180)
    expect(panel.style.transform).toBe('translateY(155vp)')
    update({ closeOnSwipeRight: false })
    expect(panel.style.transform).toBe('translateY(0vp)')
    expect(panel.querySelector('#body')).toHaveAttribute(
      'data-scroll-y',
      'true'
    )
    pullEvent(body, 'touchEnd', 0, 140, 180)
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

  test('only starts Android gestures on the body or header, not the panel', () => {
    const { panel, onClose } = openPanel(
      { title: '配送', closeOnSwipeRight: true },
      'android'
    )
    const list = panel.querySelector('#body')!
    list.scrollTop = 32.67
    drag(panel, 150)
    expect(onClose).not.toHaveBeenCalled()
    pullEvent(list, 'touchStart', 0, 100)
    pullEvent(list, 'touchMove', 150, 400)
    expect(panel.style.transform).toBe('translateY(0vp)')
    pullEvent(list, 'touchEnd', 150, 500)
    expect(onClose).not.toHaveBeenCalled()
    drag(panel.querySelector('.nut-popup-gesture-header')!, 150)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test.each(['ios', 'android', 'harmony', 'weapp'])(
    '%s discovers lists mounted and replaced inside a stable child',
    (platform) => {
      if (platform === 'weapp')
        (Taro as any).__setMockSystemInfo({ env: 'WEAPP' })
      if (platform === 'harmony')
        (Taro as any).__setMockSystemInfo({ env: 'HARMONY' })
      const { panel, update, onClose } = openPanel(
        { closeOnSwipeRight: true },
        platform
      )
      let load: (value: number) => void
      function Content() {
        const [version, setVersion] = React.useState(0)
        load = setVersion
        return version ? <ScrollView key={version} scrollY scrollX /> : null
      }
      update({}, <Content />)
      for (const version of [1, 2]) {
        act(() => load(version))
        const list = panel.querySelector('scroll-view')!
        if (platform === 'weapp') {
          list.setAttribute('scrollTop', '100')
          list.setAttribute('scrollLeft', '100')
        } else {
          list.scrollTop = 100
          list.scrollLeft = 100
        }
        drag(list, 150)
        drag(list, 0, 180)
        expect(onClose).not.toHaveBeenCalled()
        scrollList(list, 0)
      }
      drag(panel.querySelector('scroll-view')!, 150)
      expect(onClose).toHaveBeenCalledTimes(1)
    }
  )

  test('allows the first pull on a late mini list without scroll events', () => {
    const { panel, update, onClose } = openPanel({}, 'weapp')
    let load: () => void
    function Content() {
      const [ready, setReady] = React.useState(false)
      load = () => setReady(true)
      return ready ? <ScrollView scrollY>短列表</ScrollView> : null
    }
    update({}, <Content />)
    act(() => load())
    drag(panel.querySelector('scroll-view')!, 150)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test('keeps the nested scroll position across reopen until the list is replaced', () => {
    const { panel, update, onClose } = openPanel({}, 'ios')
    const Content = () => (
      <View>
        <ScrollView scrollY />
      </View>
    )
    update({}, <Content />)
    const body = panel.querySelector('.nut-popup-gesture-body')!
    const list = body.querySelector('scroll-view')!
    scrollList(list, 75)
    update({ visible: false }, <Content />)
    update({ visible: true }, <Content />)
    onClose.mockClear()
    drag(list, 150)
    expect(onClose).not.toHaveBeenCalled()
    update({}, <Content key="new" />)
    scrollList(list, 90)
    drag(body.querySelector('scroll-view')!, 150)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test('allows an accessory flick while the list is scrolled', () => {
    const { panel, onClose } = openPanel({ top: '挂件' }, 'android')
    scrollList(panel.querySelector('#body')!, 100)
    drag(panel.querySelector('.nut-popup-bottom-top')!, 30, 0, 30)
    expect(onClose).toHaveBeenCalledTimes(1)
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
    'covers status bar with %s panel and offsets close button in scaled units',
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
      expect(panel).not.toHaveAttribute('data-top')
      expect(panel).not.toHaveAttribute('data-max-height')
      expect(panel).toHaveClass('nut-popup-edge-inset')
      expect(panel).toHaveAttribute('data-padding-top', '40vp')
      expect(panel.querySelector('.nut-popup-title-right')).toHaveAttribute(
        'data-margin-top',
        '40vp'
      )
      expect(
        container.querySelector('.nut-popup-scroll-body')
      ).toBeInTheDocument()
    }
  )

  test.each(['DYNAMIC', 'HARMONY', 'WEB', 'WEAPP'])(
    '%s only installs an inset listener on automatic native edges',
    (env) => {
      const taro = Taro as any
      taro.__setMockSystemInfo({ env, safeArea: { top: 36, bottom: 600 } })
      const custom = (
        <Popup visible position="left" closeable style={{ top: '12px' }} />
      )
      const { rerender, container } = render(custom)
      const before = taro.__resizeCount()
      rerender(<Popup visible position="left" closeable />)
      const nativeHost = env === 'DYNAMIC' || env === 'HARMONY'
      expect(taro.__resizeCount()).toBe(before + Number(nativeHost))
      act(() => taro.__triggerResize())
      rerender(custom)
      expect(taro.__resizeCount()).toBe(before)
      if (nativeHost) {
        taro.__setMockSystemInfo({ safeArea: { top: 48, bottom: 600 } })
        rerender(<Popup visible position="left" closeable />)
        expect(container.querySelector('.nut-popup')).not.toHaveAttribute(
          'data-top'
        )
        expect(
          container.querySelector('.nut-popup-title-right')
        ).toHaveAttribute('data-margin-top', '48vp')
      }
    }
  )

  test('respects custom padding on a headerless edge panel', () => {
    ;(Taro as any).__setMockSystemInfo({
      env: 'DYNAMIC',
      safeArea: { top: 50, bottom: 780 },
    })
    const { container, rerender } = render(
      <Popup visible position="top" style={{ paddingTop: 0 }}>
        正文
      </Popup>
    )
    const panel = container.querySelector('.nut-popup')
    expect(panel).toHaveAttribute('data-padding-top', '0')
    rerender(
      <Popup visible position="top" style={{ padding: '8px' }}>
        正文
      </Popup>
    )
    expect(panel).not.toHaveAttribute('data-padding-top')
  })

  test('updates the edge inset on window resize', () => {
    const taro = Taro as any
    taro.__setMockSystemInfo({
      platform: 'ios',
      windowHeight: 800,
      safeArea: { top: 50, bottom: 780 },
    })
    const { container } = render(<Popup visible position="left" closeable />)
    const panel = container.querySelector('.nut-popup')!
    const closeBtn = panel.querySelector('.nut-popup-title-right')!
    expect(panel).not.toHaveAttribute('data-top')
    expect(panel).not.toHaveAttribute('data-max-height')
    expect(closeBtn).toHaveAttribute('data-margin-top', '50vp')
    taro.__setMockSystemInfo({
      windowHeight: 400,
      safeArea: { top: 20, bottom: 380 },
    })
    act(() => taro.__triggerResize())
    expect(panel).not.toHaveAttribute('data-top')
    expect(panel).not.toHaveAttribute('data-max-height')
    expect(closeBtn).toHaveAttribute('data-margin-top', '20vp')
  })

  test('keeps edge placement during exit and respects an explicit top', () => {
    ;(Taro as any).__setMockSystemInfo({
      platform: 'ios',
      windowHeight: 800,
      safeArea: { top: 50, bottom: 780 },
    })
    const { container, rerender } = render(
      <Popup visible position="top" closeable>
        正文
      </Popup>
    )
    rerender(
      <Popup visible={false} position="top" closeable>
        正文
      </Popup>
    )
    expect(container.querySelector('.nut-popup')).toHaveAttribute(
      'data-top',
      '0px'
    )
    expect(container.querySelector('.nut-popup-title-right')).toHaveAttribute(
      'data-margin-top',
      '50vp'
    )
    rerender(
      <Popup visible position="top" closeable style={{ top: '12px' }}>
        正文
      </Popup>
    )
    expect(container.querySelector('.nut-popup')).toHaveAttribute(
      'data-top',
      '12px'
    )
    expect(
      container.querySelector('.nut-popup-title-right')
    ).not.toHaveAttribute('data-margin-top')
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
      expect(container.querySelector('.nut-popup-gesture-panel')).toBeNull()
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
      expect(container.querySelector('.nut-popup-gesture-panel')).toBeNull()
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
    expect(container.querySelector('.nut-popup-gesture-panel')).toBeNull()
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

  test.each([true, false])(
    'StrictMode and dock changes notify exactly once per opening (animated %s)',
    (animated) => {
      vi.useFakeTimers()
      ;(Taro as any).__setMockSystemInfo({ env: 'WEAPP' })
      const onOpen = vi.fn()
      const afterShow = vi.fn()
      const popup = (visible: boolean, height: string) => (
        <React.StrictMode>
          <Popup
            visible={visible}
            animated={animated}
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
    }
  )

  test('keeps a business field mounted when toggling expansion and horizontal scroll', () => {
    const { panel, update } = openPanel({ closeOnSwipeRight: true }, 'weapp')
    const form = (enabled: boolean) => (
      <>
        <input defaultValue="draft" />
        <ScrollView scrollX={enabled} id="row">
          row
        </ScrollView>
      </>
    )
    update({}, form(false))
    const field = panel.querySelector('input')!
    field.value = 'edited'
    update({ expandable: true }, form(true))
    expect(panel.querySelector('input')).toBe(field)
    expect(field.value).toBe('edited')
  })

  test('uses the actual class cap for a percentage height', () => {
    ;(Taro as any).__setMockSystemInfo({ panelRectHeight: 300 })
    const { panel, onClose } = openPanel(
      { className: 'cap', style: { height: '80%' } },
      'android'
    )
    const body = panel.querySelector('#body')!
    drag(body, 89)
    expect(onClose).not.toHaveBeenCalled()
    drag(body, 90)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test('a rejected swipe keeps the whole expanded panel at the top', () => {
    const guard = vi.fn(() => false)
    const { panel, onClose } = openPanel(
      {
        title: '标题',
        expandable: true,
        closeOnSwipeRight: true,
        onCloseOnSwipeRight: guard,
      },
      'android'
    )
    const header = panel.querySelector('.nut-popup-title')!
    drag(header, -120)
    pullEvent(header, 'touchStart', 0, 100, 20)
    pullEvent(header, 'touchMove', -12, 400, 280)
    expect(panel.dataset.height).toBe('800vp')
    expect(panel.style.transform).toBe('translateY(250vp)')
    pullEvent(header, 'touchEnd', -12, 550, 280)
    expect(panel.style.transform).toBe('translateY(0vp)')
    expect(panel.dataset.height).toBe('800vp')
    expect(guard).toHaveBeenCalledTimes(1)
    expect(onClose).not.toHaveBeenCalled()
  })

  test('leaves iOS back navigation to the host', () => {
    const host = Taro as any
    host.onNavigateBack = vi.fn()
    host.offNavigateBack = vi.fn()
    try {
      const { panel, unmount } = openPanel({ closeOnSwipeRight: true })
      const body = panel.querySelector('#body')!
      pullEvent(body, 'touchStart', 0, 0, 15)
      pullEvent(body, 'touchMove', 0, 120, 160)
      pullEvent(body, 'touchEnd', 0, 140, 160)
      unmount()
      expect(host.onNavigateBack).not.toHaveBeenCalled()
      expect(host.offNavigateBack).not.toHaveBeenCalled()
    } finally {
      delete host.onNavigateBack
      delete host.offNavigateBack
    }
  })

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
      const { panel, onClose } = openTouchPanel({
        closeOnPullDown: false,
        closeOnSwipeRight: true,
        onCloseOnSwipeRight: guard,
      })
      expect(panel).toHaveAttribute('data-height', '50%')
      const body = panel.querySelector('#body')!
      for (const allowed of [false, true]) {
        pullEvent(body, 'touchStart', 0, 100, 15)
        const move = pullEvent(body, 'touchMove', -5, 300, 180)
        expect(panel.style.transform).toBe('translateY(155px)')
        if (env === 'WEB') expect(move.defaultPrevented).toBe(true)
        else expect(body).toHaveAttribute('data-scroll-y', 'true')
        pullEvent(body, 'touchEnd', -5, 400, 180)
        expect(onClose).toHaveBeenCalledTimes(Number(allowed))
      }
      expect(guard).toHaveBeenCalledTimes(2)
    }
  )

  test.each([
    ['small final movement', 79.5, 192],
    ['duplicate coordinates', 80, 196],
    ['duplicate timestamp', 79, 200],
    ['release jitter', 82, 196],
  ] as const)('uses the final drag trajectory despite %s', (_, y, time) => {
    const { panel, onClose } = openPanel({}, 'android')
    const body = panel.querySelector('#body')!
    pullEvent(body, 'touchStart', 0, 100)
    pullEvent(body, 'touchMove', 48, 160)
    pullEvent(body, 'touchMove', 64, 180)
    pullEvent(body, 'touchMove', 80, 190)
    pullEvent(body, 'touchMove', y, time)
    pullEvent(body, 'touchEnd', 80, 200)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test('a left-edge pull respects a rejected flick and does not reuse its speed', () => {
    const guard = vi.fn(() => false)
    const { panel, onClose } = openPanel(
      {
        closeOnSwipeRight: true,
        onCloseOnPullDown: guard,
      },
      'android'
    )
    const body = panel.querySelector('#body')!
    pullEvent(body, 'touchStart', 0, 100, 15)
    pullEvent(body, 'touchMove', 30, 130, 15)
    pullEvent(body, 'touchEnd', 30, 135, 15)
    expect(guard).toHaveBeenCalledTimes(1)
    pullEvent(body, 'touchStart', 0, 200)
    pullEvent(body, 'touchMove', 30, 230)
    pullEvent(body, 'touchEnd', 30, 450)
    expect(guard).toHaveBeenCalledTimes(1)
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
      const body = panel.querySelector('#body')!
      fireEvent.touchStart(body, { touches: [finger] })
      fireEvent.touchMove(body, {
        touches: [{ ...finger, pageX: pageX === 20 ? 40 : pageX, pageY: 70 }],
      })
      fireEvent.touchMove(body, { touches: [{ ...finger, pageX: 260 }] })
      fireEvent.touchEnd(body, { changedTouches: [{ ...finger, pageX: 260 }] })
    }
    expect(guard).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  describe.each(['DYNAMIC', 'HARMONY', 'WEB', 'WEAPP'])(
    '%s touch panel',
    (env) => {
      beforeEach(() => {
        ;(Taro as any).__setMockSystemInfo({ env })
      })
      test.each(['50%', '70%', '80%', '90%', '95%'])(
        'expands from %s, collapses then closes',
        (height) => {
          const base = 8 * parseFloat(height)
          ;(Taro as any).__setMockSystemInfo({ panelRectHeight: base })
          const reach = vi.fn()
          const { panel, onClose } = openPanel({
            expandable: true,
            style: { height },
            title: '标题',
            onReachTopChange: reach,
          })
          const header = panel.querySelector('.nut-popup-title')!
          drag(header, -100)
          expect(panel).toHaveAttribute(
            'data-height',
            env === 'WEB' || env === 'WEAPP' ? '800px' : '800vp'
          )
          drag(header, -100)
          expect(reach.mock.calls).toEqual([[true]])
          drag(header, 300)
          expect(panel).toHaveAttribute('data-height', height)
          expect(reach.mock.calls).toEqual([[true], [false]])
          expect(onClose).not.toHaveBeenCalled()
          drag(header, Math.ceil(base * 0.3))
          expect(onClose).toHaveBeenCalledTimes(1)
        }
      )
      test('keeps a custom header flush with the top and allows pulling down', () => {
        const { panel, update, onClose } = openTouchPanel()
        update({}, <View id="custom-header">优惠</View>)
        expect(panel.firstElementChild).toHaveClass('nut-popup-gesture-body')
        drag(panel.querySelector('#custom-header')!, 140)
        expect(onClose).toHaveBeenCalledTimes(1)
      })
      test('free height, cancel, leave top and disable expansion', () => {
        const { panel, update, onClose } = openTouchPanel({
          expandable: true,
          expandableBounce: false,
          title: '标题',
        })
        const header = panel.querySelector('.nut-popup-title')!
        drag(header, -70)
        expect(panel.dataset.height).toMatch(/^470(vp|px)$/)
        pullEvent(header, 'touchStart', 0, 100)
        pullEvent(header, 'touchMove', 200, 600)
        fireEvent.touchCancel(header)
        expect(panel.dataset.height).toMatch(/^470(vp|px)$/)
        update({ expandable: false })
        expect(panel.dataset.height).toBe('50%')
        expect(onClose).not.toHaveBeenCalled()
      })
      test.each([true, false, undefined])(
        'runs a pull guard once (%s) and lets the mask close',
        (result) => {
          const guard = vi.fn(() => result)
          const { panel, onClose, container } = openTouchPanel({
            onCloseOnPullDown: guard,
          })
          const body = panel.querySelector('#body')!
          drag(body, 119)
          expect(guard).not.toHaveBeenCalled()
          drag(body, 120)
          pullEvent(body, 'touchEnd', 120, 600)
          expect(guard).toHaveBeenCalledTimes(1)
          expect(onClose).toHaveBeenCalledTimes(Number(!!result))
          if (!result) fireEvent.click(container.querySelector('.nut-overlay')!)
          expect(onClose).toHaveBeenCalledTimes(1)
        }
      )
      test('keeps the accessory in the moving panel, cancels without closing', () => {
        const { panel, onClose } = openTouchPanel({ top: <View>挂件</View> })
        const top = panel.querySelector('.nut-popup-bottom-top')!
        expect(top).toHaveTextContent('挂件')
        scrollList(panel.querySelector('#body')!, 100)
        pullEvent(top, 'touchStart', 0, 20)
        pullEvent(top, 'touchMove', 160, 300)
        expect(panel.style.transform).toMatch(/160(vp|px)/)
        fireEvent.touchCancel(top)
        expect(panel.style.transform).toMatch(/\(0(vp|px)/)
        expect(onClose).not.toHaveBeenCalled()
      })
      test('swipe, reopen with preserved content and pull by the header', () => {
        const { panel, onClose, update } = openTouchPanel({
          closeOnSwipeRight: true,
          title: 'title',
        })
        const list = panel.querySelector('#body')!
        drag(list, 0, 50)
        expect(onClose).not.toHaveBeenCalled()
        drag(list, 0, 150)
        expect(onClose).toHaveBeenCalledTimes(1)
        update({ visible: false })
        expect(panel).toHaveStyle({ display: 'none' })
        update({ visible: true })
        expect(panel.querySelector('#body')).toBe(list)
        drag(panel.querySelector('.nut-popup-title')!, 150)
        expect(onClose).toHaveBeenCalledTimes(2)
      })
    }
  )
  describe.each(['android', 'ios', 'harmony', 'weapp'])(
    '%s body pull',
    (platform) => {
      test('takes a first downward drag at the top, releases on cancel and allows another pull', () => {
        const { panel, onClose } = openPanel({}, platform)
        const list = panel.querySelector('#body')!
        pullEvent(list, 'touchStart', 0, 0)
        expect(list).toHaveAttribute('data-scroll-y', 'true')
        pullEvent(list, 'touchMove', 80, 400)
        expect(panel.style.transform).toMatch(/80(vp|px)/)
        expect(list).toHaveAttribute('data-scroll-y', 'true')
        fireEvent.touchCancel(list)
        expect(list).toHaveAttribute('data-scroll-y', 'true')
        drag(list, 90)
        expect(onClose).not.toHaveBeenCalled()
        drag(list, 130)
        expect(onClose).toHaveBeenCalledTimes(1)
      })

      test('keeps an upward start and a mid-list start with the list until release', () => {
        const { panel, onClose } = openPanel({ expandable: true }, platform)
        const list = panel.querySelector('#body')!
        const scroll = (scrollTop: number) => scrollList(list, scrollTop)
        pullEvent(list, 'touchStart', 0, 0)
        pullEvent(list, 'touchMove', -100, 200)
        expect(list).toHaveAttribute('data-scroll-y', 'true')
        expect(panel.dataset.height).toBeUndefined()
        pullEvent(list, 'touchEnd', -100, 220)
        scroll(60)
        pullEvent(list, 'touchStart', 0, 300)
        scroll(0)
        pullEvent(list, 'touchMove', 200, 600)
        expect(panel.style.transform).toMatch(/\(0(vp|px)/)
        pullEvent(list, 'touchEnd', 200, 700)
        expect(onClose).not.toHaveBeenCalled()
        drag(list, 140)
        expect(onClose).toHaveBeenCalledTimes(1)
      })

      test('allows collapse from the body even when dismissal is disabled', () => {
        const { panel, onClose } = openPanel(
          { title: '标题', expandable: true, closeOnPullDown: false },
          platform
        )
        const list = panel.querySelector('#body')!
        drag(panel.querySelector('.nut-popup-title')!, -120)
        scrollList(list, 120)
        drag(list, 250)
        expect(panel.dataset.height).toMatch(/^800(vp|px)$/)
        scrollList(list, 0)
        drag(list, 250)
        expect(panel.dataset.height).toBeUndefined()
        drag(list, 250)
        expect(onClose).not.toHaveBeenCalled()
      })
    }
  )
  test('weapp waits for a scroll event at the top before allowing a pull', () => {
    const { panel, onClose } = openPanel({}, 'weapp')
    const list = panel.querySelector('#body')!
    scrollList(list, 27)
    list.scrollTop = 0
    act(() => vi.runAllTimers())
    drag(list, 150)
    expect(onClose).not.toHaveBeenCalled()

    scrollList(list, 0)
    drag(list, 150)
    expect(onClose).toHaveBeenCalledTimes(1)
  })
  test('weapp reconciles a missing final scroll event without overwriting newer offsets', () => {
    vi.stubEnv('TARO_ENV', 'weapp')
    const { panel, onClose, unmount } = openPanel({}, 'weapp')
    const list = panel.querySelector('#body')!
    const select = vi.fn()
    const exec = vi.fn()
    const query = vi.spyOn(Taro, 'createSelectorQuery').mockReturnValue({
      select: select.mockReturnValue({ scrollOffset: vi.fn() }),
      exec,
    } as any)
    const towardTop = (scrollTop: number) =>
      fireEvent(
        list,
        new CustomEvent('scroll', { detail: { scrollTop, deltaY: 50 } })
      )
    try {
      towardTop(220)
      towardTop(120)
      act(() => vi.runAllTimers())
      expect(select).toHaveBeenCalledWith('#body')
      expect(exec).toHaveBeenCalledTimes(1)
      scrollList(list, 200)
      exec.mock.calls[0][0]([{ scrollTop: 0 }])
      drag(list, 150)
      expect(onClose).not.toHaveBeenCalled()
      towardTop(80)
      act(() => vi.runAllTimers())
      exec.mock.calls[1][0]([{ scrollTop: 0 }])
      drag(list, 150)
      expect(onClose).toHaveBeenCalledTimes(1)
      towardTop(50)
      unmount()
      act(() => vi.runAllTimers())
      expect(exec).toHaveBeenCalledTimes(2)
    } finally {
      query.mockRestore()
      vi.unstubAllEnvs()
    }
  })

  test.each(['WEAPP', 'ALIPAY', 'JD'])(
    '%s uses scroll events from nested lists and releases replaced nodes',
    (env) => {
      ;(Taro as any).__setMockSystemInfo({ env })
      const { panel, update, onClose } = openPanel({ closeOnSwipeRight: true })
      const Content = () => (
        <View>
          <ScrollView scrollY id="list">
            <ScrollView scrollX id="row" />
          </ScrollView>
        </View>
      )
      update({}, <Content />)
      const list = panel.querySelector('#list')!
      const row = panel.querySelector('#row')!
      const body = panel.querySelector('.nut-popup-gesture-body')!
      const scroll = (node: Element, detail: object) =>
        fireEvent(node, new CustomEvent('scroll', { detail }))
      scroll(list, { scrollTop: 65, scrollLeft: 0 })
      scroll(row, { scrollTop: 0, scrollLeft: 34 })
      update({}, <Content />)
      drag(row, 150)
      drag(row, 0, 180)
      scroll(row, { scrollLeft: 0 })
      drag(row, 0, 180)
      expect(onClose).not.toHaveBeenCalled()
      pullEvent(body, 'touchStart', 0, 0, 20)
      pullEvent(body, 'touchMove', 0, 300, 180)
      expect(panel.style.transform).toBe('translateY(150px)')
      fireEvent.touchCancel(body)
      const remove = vi.spyOn(list, 'removeEventListener')
      update({}, <Content key="new" />)
      expect(remove).toHaveBeenCalledWith('scroll', expect.any(Function))
      scroll(list, { scrollTop: 80 })
      drag(panel.querySelector('#list')!, 150)
      expect(onClose).toHaveBeenCalledTimes(1)
    }
  )
  test('plain body can pull down but reversing it cannot expand the panel', () => {
    const { panel, update, onClose } = openPanel(
      { expandable: true },
      'android'
    )
    update({}, 'short')
    const body = panel.querySelector('.nut-popup-gesture-body')!
    pullEvent(body, 'touchStart', 0, 0)
    pullEvent(body, 'touchMove', 32, 200)
    pullEvent(body, 'touchMove', -140, 500)
    pullEvent(body, 'touchEnd', -140, 530)
    expect(panel.dataset.height).toBeUndefined()
    drag(body, 130)
    expect(onClose).toHaveBeenCalledTimes(1)
  })
  test.each(['android', 'ios', 'harmony', 'weapp'])(
    '%s allows a header flick but keeps a mid-list pull with the list',
    (platform) => {
      const { panel, onClose } = openPanel({ title: 'title' }, platform)
      const header = panel.querySelector('.nut-popup-title')!
      const list = panel.querySelector('#body')!
      scrollList(list, 100)
      drag(list, 300)
      expect(list).toHaveAttribute('data-scroll-y', 'true')
      expect(onClose).not.toHaveBeenCalled()
      drag(header, 30, 0, 30)
      expect(onClose).toHaveBeenCalledTimes(1)
    }
  )
  test.each([false, true])('mask respects click permission %s', (allow) => {
    const { container, onClose } = openPanel({ onOverlayClick: () => allow })
    fireEvent.click(container.querySelector('.nut-overlay')!)
    expect(onClose).toHaveBeenCalledTimes(Number(allow))
  })
  test('preserves custom mask bounds', () => {
    const { container } = openPanel({ overlayStyle: { top: '40%' } })
    expect(container.querySelector('.nut-overlay')).toHaveStyle({ top: '40%' })
    expect(container.querySelector('.nut-popup-modal')).toBeNull()
  })
  test('uses the actual capped height on relayout and never queries list nodes', () => {
    let height = 320
    const rectHeight = vi.fn((node: Element) => (node ? height : 0))
    ;(Taro as any).__setMockSystemInfo({ rectHeight })
    const { panel, update, onClose } = openPanel({ className: 'discount' })
    const body = panel.querySelector('.nut-popup-gesture-body')!
    drag(body, 95)
    expect(onClose).not.toHaveBeenCalled()
    height = 300
    update({}, 'short')
    act(() => vi.runAllTimers())
    drag(body, 95)
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(rectHeight.mock.calls.every((args) => args[0] === panel)).toBe(true)
  })
  test.each([false, true])(
    'pauses Dynamic scrollY during a swipe (nested: %s)',
    (nested) => {
      const { panel, onClose, update } = openPanel(
        { closeOnSwipeRight: true },
        'android'
      )
      const body = <ScrollView id="body" scrollY className="business" />
      const content = nested ? <View>{body}</View> : body
      update({}, content)
      const list = panel.querySelector('#body')!
      const write = vi.spyOn(list, 'setAttribute')
      const initial = panel.style.transform
      pullEvent(list, 'touchStart', 0, 0, 20)
      expect(list).toHaveAttribute('scrolly', 'true')
      pullEvent(list, 'touchMove', 5, 200, 170)
      expect(write).toHaveBeenCalledWith('scrollY', false)
      expect(panel.style.transform).not.toBe(initial)
      expect(list).toHaveClass('business')
      expect(list).toHaveAttribute('scrolly', 'false')
      expect(list).toHaveClass('nut-popup-gesture-scroll')
      fireEvent.touchCancel(list)
      expect(write).toHaveBeenCalledWith('scrollY', true)
      write.mockClear()
      expect(list).not.toHaveClass('nut-popup-gesture-scroll')
      expect(list).toHaveAttribute('scrolly', 'true')
      expect(onClose).not.toHaveBeenCalled()
      pullEvent(list, 'touchStart', 0, 300, 20)
      pullEvent(list, 'touchMove', 0, 500, 180)
      pullEvent(list, 'touchEnd', 0, 505, 180)
      expect(onClose).toHaveBeenCalledTimes(1)
      expect(list).toHaveAttribute('scrolly', 'true')
      expect(write).toHaveBeenCalledWith('scrollY', true)
      update({ visible: false }, content)
      update({ visible: true }, content)
      expect(list).toHaveClass('business')
      expect(panel.querySelector('#body')).toBe(list)
      expect(list).toHaveAttribute('scrolly', 'true')
      expect(list).not.toHaveClass('nut-popup-gesture-scroll')
    }
  )

  describe.each(['ios', 'android', 'harmony', 'weapp'])(
    '%s scroll targets',
    (platform) => {
      test('checks the touched column at press time, including inside a horizontal row', () => {
        const onCloseOnPullDown = vi.fn(() => false)
        const { panel, update } = openPanel({ onCloseOnPullDown }, platform)
        update(
          {},
          <>
            <ScrollView scrollY id="left" />
            <ScrollView scrollY id="right">
              <ScrollView scrollX>
                <View id="item" />
              </ScrollView>
            </ScrollView>
          </>
        )
        const left = panel.querySelector('#left')!
        const right = panel.querySelector('#right')!
        scrollList(right, 80)
        drag(right, 150)
        drag(panel.querySelector('#item')!, 150)
        expect(onCloseOnPullDown).not.toHaveBeenCalled()
        drag(left, 150)
        expect(onCloseOnPullDown).toHaveBeenCalledTimes(1)
        scrollList(left, 50)
        scrollList(right, 0)
        drag(left, 150)
        expect(onCloseOnPullDown).toHaveBeenCalledTimes(1)
        drag(right, 150)
        expect(onCloseOnPullDown).toHaveBeenCalledTimes(2)
      })

      test('reserves each horizontal list even at its left edge and allows swiping outside', () => {
        const { panel, update, onClose } = openPanel(
          { closeOnSwipeRight: true },
          platform
        )
        update(
          {},
          <ScrollView scrollY id="list">
            <ScrollView scrollX id="first" />
            <ScrollView scrollX>
              <View id="item" />
            </ScrollView>
          </ScrollView>
        )
        drag(panel.querySelector('#first')!, 0, 180)
        drag(panel.querySelector('#item')!, 0, 180)
        expect(onClose).not.toHaveBeenCalled()
        panel.querySelector('#first')!.scrollLeft = 60
        drag(panel.querySelector('#list')!, 0, 180)
        expect(onClose).toHaveBeenCalledTimes(1)
      })
    }
  )

  test.each(['ios', 'android'])(
    '%s pauses only the touched list and clears the target on header press',
    (platform) => {
      const { panel, update } = openPanel(
        { closeOnSwipeRight: true, title: '标题' },
        platform
      )
      update(
        {},
        <>
          <ScrollView scrollY id="left" />
          <ScrollView scrollY id="right" />
        </>
      )
      const left = panel.querySelector('#left')!
      const right = panel.querySelector('#right')!
      const header = panel.querySelector('.nut-popup-gesture-header')!
      for (const target of [right, header]) {
        pullEvent(target, 'touchStart', 0, 0, 20)
        pullEvent(target, 'touchMove', 0, 200, 170)
        expect(left).toHaveAttribute('scrolly', 'true')
        expect(right).toHaveAttribute('scrolly', String(target !== right))
        fireEvent.touchCancel(target)
        expect(right).toHaveAttribute('scrolly', 'true')
      }
    }
  )

  test('Harmony falls back only to a single vertical list when the target is the body', () => {
    const { panel, update, onClose } = openPanel({}, 'harmony')
    const body = panel.querySelector('.nut-popup-gesture-body')!
    scrollList(panel.querySelector('#body')!, 70)
    drag(body, 150)
    expect(onClose).not.toHaveBeenCalled()
    update(
      {},
      <>
        <ScrollView scrollY id="left" />
        <ScrollView scrollY />
      </>
    )
    scrollList(panel.querySelector('#left')!, 70)
    drag(body, 150)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test('preserves horizontal scroll and business touch handlers on Harmony', () => {
    const { panel, update, onClose } = openPanel(
      { closeOnSwipeRight: true },
      'harmony'
    )
    const onTouchStart = vi.fn()
    update(
      {},
      <ScrollView scrollY id="list" onTouchStart={onTouchStart}>
        <ScrollView scrollX id="row">
          row
        </ScrollView>
      </ScrollView>
    )
    expect(scrollHandlers.get('list')!.onTouchMove).toBeUndefined()
    const row = panel.querySelector('#row')!
    row.scrollLeft = 20
    drag(row, 0, 180)
    expect(onTouchStart).toHaveBeenCalledTimes(1)
    expect(onClose).not.toHaveBeenCalled()
    row.scrollLeft = 0
    drag(row, 0, 180)
    expect(onClose).not.toHaveBeenCalled()
    drag(panel.querySelector('#list')!, 0, 180)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test('uses Dynamic layout for changes in auto content without converting layout height twice', () => {
    ;(Taro as any).__setMockSystemInfo({ lengthScaleRatio: 2 })
    const { panel, onClose } = openPanel(
      { style: { height: 'auto' } },
      'android'
    )
    act(() => layoutHandlers.get(panel.id)!({ detail: { height: 300 } }))
    const body = panel.querySelector('#body')!
    drag(body, 89)
    expect(onClose).not.toHaveBeenCalled()
    drag(body, 90)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test('ignores the previous mini measurement after a resize', () => {
    const { panel, update, onClose } = openPanel(
      { style: { height: '50%' } },
      'weapp'
    )
    ;(Taro as any).__setMockSystemInfo({
      pressDelay: 100,
      panelRectHeight: 640,
    })
    update({ style: { height: '80%' } })
    act(() => vi.advanceTimersByTime(1))
    ;(Taro as any).__setMockSystemInfo({ pressDelay: 0, panelRectHeight: 320 })
    update({ style: { height: '40%' } })
    act(() => vi.runAllTimers())
    drag(panel.querySelector('#body')!, 96)
    expect(onClose).toHaveBeenCalledTimes(1)
  })
  test('opening and closing use one transition for panel and accessory', () => {
    const { panel, update } = openPanel({
      top: 'top',
      animated: true,
      duration: 180,
    })
    const top = panel.querySelector<HTMLElement>('.nut-popup-bottom-top')!
    expect(top.style.transition).toContain('180ms')
    expect(top.style.transition).toBe(panel.style.transition)
    update({ visible: false })
    expect(top.style.transform).toBe('translateY(100%)')
    expect(panel.style.transform).toBe('translateY(100%)')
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

  test.each(['top', 'bottom'] as const)(
    'fills the unfolded Duo in portrait and restores the %s cap on rotation',
    (position) => {
      vi.useFakeTimers()
      const taro = Taro as any
      const portrait = {
        platform: 'ios',
        foldState: 'fullyOpen',
        deviceOrientation: 'portrait',
        screenWidth: 669,
        windowWidth: 669,
        windowHeight: 951,
        lengthScaleRatio: 669 / 720,
      }
      taro.__setMockSystemInfo(portrait)
      const { container } = render(<Popup visible position={position} />)
      const panel = container.querySelector<HTMLElement>('.nut-popup')!
      expect(parseFloat(panel.style.width)).toBeCloseTo(720)
      expect(parseFloat(panel.style.maxWidth)).toBeCloseTo(720)
      expect(panel.style.left).toBe('0px')

      taro.__setMockSystemInfo({
        deviceOrientation: 'landscape',
        screenWidth: 933,
        windowWidth: 933,
        windowHeight: 669,
        lengthScaleRatio: 1,
      })
      act(() => taro.__triggerResize())
      act(() => vi.advanceTimersByTime(300))
      expect(panel.style.width).toBe('653px')
      expect(panel.style.left).toBe('140px')

      taro.__setMockSystemInfo(portrait)
      act(() => taro.__triggerResize())
      act(() => vi.advanceTimersByTime(300))
      expect(parseFloat(panel.style.width)).toBeCloseTo(720)
      expect(panel.style.left).toBe('0px')
    }
  )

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

  test('should render title, left, description and close icon when position is right', () => {
    const { container } = render(
      <Popup
        visible
        position="right"
        title="右侧弹层"
        left="返回"
        description="描述"
        closeable
      />
    )
    const titleBar = container.querySelector('.nut-popup-title') as HTMLElement
    expect(titleBar).toBeInTheDocument()
    expect(titleBar.querySelector('.nut-popup-title-title')).toHaveTextContent(
      '右侧弹层'
    )
    expect(titleBar.querySelector('.nut-popup-title-left')).toHaveTextContent(
      '返回'
    )
    expect(
      titleBar.querySelector('.nut-popup-title-description')
    ).toHaveTextContent('描述')
    expect(titleBar.querySelector('.nut-popup-title-right')).toBeInTheDocument()

    const { container: zeroTitleContainer } = render(
      <Popup visible position="right" title={0} />
    )
    expect(
      zeroTitleContainer.querySelector('.nut-popup-title-title')
    ).toHaveTextContent('0')
  })

  test.each(['ios', 'android', 'harmony'] as const)(
    'covers status bar with right popup panel and offsets only title or standalone close button on %s',
    (platform) => {
      ;(Taro as any).__setMockSystemInfo({
        platform,
        windowHeight: 800,
        windowWidth: 375,
        lengthScaleRatio: 1.25,
        safeArea: { top: 50, bottom: 780 },
      })
      const { container: withTitleContainer } = render(
        <Popup
          visible
          position="right"
          title="右侧标题"
          style={{ height: '100%' }}
          closeable
        >
          <ScrollView scrollY>正文</ScrollView>
        </Popup>
      )
      const panelWithTitle = withTitleContainer.querySelector(
        '.nut-popup-right'
      ) as HTMLElement
      expect(panelWithTitle).not.toHaveAttribute('data-top')
      expect(panelWithTitle).not.toHaveAttribute('data-max-height')
      expect(panelWithTitle).not.toHaveAttribute('data-padding-top')
      expect(panelWithTitle).toHaveClass('nut-popup-edge-inset')
      const titleBar = panelWithTitle.querySelector(
        '.nut-popup-title'
      ) as HTMLElement
      expect(titleBar).toHaveAttribute('data-margin-top', '40vp')
      expect(
        titleBar.querySelector('.nut-popup-title-title')
      ).toHaveTextContent('右侧标题')
      expect(
        titleBar.querySelector('.nut-popup-title-right')
      ).not.toHaveAttribute('data-margin-top')
      expect(
        panelWithTitle.querySelector('.nut-popup-scroll-body')
      ).toBeInTheDocument()

      const { container: standaloneContainer } = render(
        <Popup visible position="right" closeable />
      )
      const panelStandalone = standaloneContainer.querySelector(
        '.nut-popup-right'
      ) as HTMLElement
      expect(panelStandalone).not.toHaveAttribute('data-top')
      expect(panelStandalone).not.toHaveAttribute('data-padding-top')
      expect(panelStandalone).toHaveClass('nut-popup-edge-inset')
      const standaloneClose = panelStandalone.querySelector(
        '.nut-popup-title-right'
      ) as HTMLElement
      expect(standaloneClose.parentElement).toBe(panelStandalone)
      expect(standaloneClose).toHaveAttribute('data-margin-top', '40vp')
    }
  )

  test.each(['ios', 'harmony'] as const)(
    'falls back to statusBarHeight for right popup title on %s when safeArea is absent',
    (platform) => {
      ;(Taro as any).__setMockSystemInfo({
        platform,
        windowHeight: 800,
        windowWidth: 375,
        lengthScaleRatio: 1,
        safeArea: undefined,
        statusBarHeight: 44,
      })
      const { container } = render(
        <Popup visible position="right" title="右侧标题" closeable />
      )
      const panel = container.querySelector('.nut-popup-right') as HTMLElement
      expect(panel).not.toHaveAttribute('data-top')
      expect(panel.querySelector('.nut-popup-title')).toHaveAttribute(
        'data-margin-top',
        '44vp'
      )
    }
  )

  test('does not fall back to statusBarHeight when safeArea.top is 0', () => {
    ;(Taro as any).__setMockSystemInfo({
      platform: 'ios',
      windowHeight: 800,
      windowWidth: 375,
      lengthScaleRatio: 1,
      safeArea: { top: 0, bottom: 780 },
      statusBarHeight: 44,
    })
    const { container } = render(
      <Popup visible position="right" title="右侧标题" closeable />
    )
    const panel = container.querySelector('.nut-popup-right') as HTMLElement
    expect(panel).not.toHaveAttribute('data-top')
    expect(panel).not.toHaveClass('nut-popup-edge-inset')
    expect(panel.querySelector('.nut-popup-title')).not.toHaveAttribute(
      'data-margin-top'
    )
  })

  test.each(['ios', 'harmony'] as const)(
    'keeps top inset on title or close button when right popup sets style.top to 0 on %s, and skips it for non-zero top',
    (platform) => {
      ;(Taro as any).__setMockSystemInfo({
        platform,
        windowHeight: 800,
        windowWidth: 375,
        lengthScaleRatio: 1,
        safeArea: { top: 50, bottom: 780 },
      })
      const { container: withTitleContainer } = render(
        <Popup
          visible
          position="right"
          title="右侧标题"
          closeable
          style={{ top: 0 }}
        />
      )
      const panelWithTitle = withTitleContainer.querySelector(
        '.nut-popup-right'
      ) as HTMLElement
      expect(panelWithTitle).toHaveAttribute('data-top', '0')
      expect(panelWithTitle).not.toHaveAttribute('data-padding-top')
      expect(panelWithTitle).toHaveClass('nut-popup-edge-inset')
      expect(panelWithTitle.querySelector('.nut-popup-title')).toHaveAttribute(
        'data-margin-top',
        '50vp'
      )

      const { container: standaloneContainer } = render(
        <Popup visible position="right" closeable style={{ top: 0 }} />
      )
      const panelStandalone = standaloneContainer.querySelector(
        '.nut-popup-right'
      ) as HTMLElement
      const standaloneClose = panelStandalone.querySelector(
        '.nut-popup-title-right'
      ) as HTMLElement
      expect(standaloneClose.parentElement).toBe(panelStandalone)
      expect(standaloneClose).toHaveAttribute('data-margin-top', '50vp')

      const { container: nonZeroTopContainer } = render(
        <Popup
          visible
          position="right"
          title="右侧标题"
          closeable
          style={{ top: '100px' }}
        />
      )
      const panelNonZeroTop = nonZeroTopContainer.querySelector(
        '.nut-popup-right'
      ) as HTMLElement
      expect(panelNonZeroTop).toHaveAttribute('data-top', '100px')
      expect(
        panelNonZeroTop.querySelector('.nut-popup-title')
      ).not.toHaveAttribute('data-margin-top')
    }
  )

  test.each(['ios', 'harmony'] as const)(
    'avoids right safe area on title and standalone close button without padding right popup panel on %s',
    (platform) => {
      ;(Taro as any).__setMockSystemInfo({
        platform,
        windowWidth: 867,
        windowHeight: 669,
        lengthScaleRatio: 1,
        safeArea: { top: 44, bottom: 650, left: 0, right: 830 },
      })
      const { container: withTitleContainer } = render(
        <Popup visible position="right" title="右侧标题" closeable />
      )
      const panelWithTitle = withTitleContainer.querySelector(
        '.nut-popup-right'
      ) as HTMLElement
      expect(panelWithTitle).not.toHaveAttribute('data-padding-right')
      expect(panelWithTitle).toHaveClass('nut-popup-edge-right-inset')
      const titleBar = panelWithTitle.querySelector(
        '.nut-popup-title'
      ) as HTMLElement
      expect(titleBar).toHaveAttribute('data-margin-top', '44vp')
      expect(titleBar).toHaveAttribute('data-margin-right', '37vp')

      const { container: standaloneContainer } = render(
        <Popup visible position="right" closeable />
      )
      const panelStandalone = standaloneContainer.querySelector(
        '.nut-popup-right'
      ) as HTMLElement
      expect(panelStandalone).not.toHaveAttribute('data-padding-right')
      expect(panelStandalone).toHaveClass('nut-popup-edge-right-inset')
      const standaloneClose = panelStandalone.querySelector(
        '.nut-popup-title-right'
      ) as HTMLElement
      expect(standaloneClose.parentElement).toBe(panelStandalone)
      expect(standaloneClose).toHaveAttribute('data-margin-top', '44vp')
      expect(standaloneClose).toHaveAttribute('data-margin-right', '37vp')
    }
  )

  test.each(['ios', 'harmony'] as const)(
    'updates right popup title inset on window resize on %s',
    (platform) => {
      const taro = Taro as any
      taro.__setMockSystemInfo({
        platform,
        windowHeight: 800,
        windowWidth: 375,
        lengthScaleRatio: 1,
        safeArea: { top: 50, bottom: 780 },
      })
      const { container } = render(
        <Popup visible position="right" title="右侧标题" closeable />
      )
      const titleBar = container.querySelector(
        '.nut-popup-title'
      ) as HTMLElement
      expect(titleBar).toHaveAttribute('data-margin-top', '50vp')
      taro.__setMockSystemInfo({
        windowHeight: 400,
        safeArea: { top: 24, bottom: 380 },
      })
      act(() => taro.__triggerResize())
      expect(titleBar).toHaveAttribute('data-margin-top', '24vp')
    }
  )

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
        expect(adapter).toBe(host)
        expect(popupPlatform()).toBe(adapter)
      } finally {
        vi.unstubAllEnvs()
        vi.resetModules()
      }
    }
  )
})
