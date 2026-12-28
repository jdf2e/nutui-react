import React from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import '@testing-library/jest-dom'
import { Popup } from '../popup'

const sheet = {
  visible: true,
  position: 'bottom',
  animated: false,
  title: 'Title',
  style: { height: '50%' },
} as const

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('innerWidth', 375)
  vi.stubGlobal('innerHeight', 800)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function finish() {
  act(() => vi.runAllTimers())
}

function start(target: Node, pageX = 25, pageY = 550) {
  const point = (x: number, y: number) => ({
    identifier: 1,
    pageX: x,
    pageY: y,
    clientX: x,
    clientY: y,
  })
  fireEvent.touchStart(target, { touches: [point(pageX, pageY)] })
  return {
    move: (x: number, y: number) =>
      fireEvent.touchMove(target, { touches: [point(x, y)], cancelable: true }),
    end: (x: number, y: number) =>
      fireEvent.touchEnd(target, {
        touches: [],
        changedTouches: [point(x, y)],
      }),
  }
}

test.each([false, true])(
  'keeps the original web dialog and close button (gestures=%s)',
  (closeOnPullDown) => {
    render(
      <Popup
        {...sheet}
        closeOnPullDown={closeOnPullDown}
        closeable
        closeAriaLabel="Close"
      />
    )
    expect(screen.getByRole('dialog')).not.toHaveAttribute('aria-label')
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument()
  }
)

test('keeps the gesture exit duration until afterClose', () => {
  const afterClose = vi.fn()
  const popup = (visible: boolean, duration: number) => (
    <Popup
      {...sheet}
      animated
      closeOnPullDown
      visible={visible}
      duration={duration}
      afterClose={afterClose}
    />
  )
  const { rerender } = render(popup(true, 300))
  finish()
  const panel = screen.getByRole('dialog')
  rerender(popup(false, 200))
  act(() => vi.advanceTimersByTime(100))
  rerender(popup(false, 600))
  expect(panel.style.transition).toContain('200ms')
  expect(afterClose).not.toHaveBeenCalled()
  act(() => vi.advanceTimersByTime(100))
  expect(afterClose).toHaveBeenCalledTimes(1)
})

test.each([
  {},
  { closeOnPullDown: true, position: 'top' as const },
  { closeOnSwipeRight: true, transition: 'custom' },
  { expandable: true, resizable: true },
  { expandableBounce: false, onReachTopChange: vi.fn() },
])('keeps the original panel and transition for %o', (options) => {
  render(<Popup {...sheet} {...options} />)
  expect(screen.getByRole('dialog')).not.toHaveClass('nut-popup-gesture-panel')
})

test('swipe respects horizontal content, the starting half and cancel', () => {
  const onClose = vi.fn()
  render(
    <Popup {...sheet} closeOnSwipeRight onClose={onClose}>
      <div style={{ overflowX: 'auto' }}>carousel</div>
    </Popup>
  )
  finish()
  const carousel = screen.getByText('carousel')
  Object.defineProperty(carousel, 'scrollWidth', { value: 1000 })
  const list = start(carousel)
  expect(list.move(200, 550)).toBe(true)
  list.end(200, 550)
  const title = screen.getByText('Title')
  const right = start(title, 210)
  right.move(360, 550)
  right.end(360, 550)
  const canceled = start(title)
  expect(canceled.move(200, 550)).toBe(false)
  fireEvent.touchCancel(title)
  expect(onClose).not.toHaveBeenCalled()
  const side = start(title)
  side.move(200, 550)
  side.end(200, 550)
  expect(onClose).toHaveBeenCalledTimes(1)
})

test('touches on text respect the horizontal list and allow a title swipe', () => {
  const onClose = vi.fn()
  render(
    <Popup {...sheet} closeOnSwipeRight onClose={onClose}>
      <div style={{ overflowX: 'auto' }}>carousel</div>
    </Popup>
  )
  finish()
  const carousel = screen.getByText('carousel')
  Object.defineProperty(carousel, 'scrollWidth', { value: 1000 })
  const list = start(carousel.firstChild!)
  expect(list.move(200, 550)).toBe(true)
  list.end(200, 550)
  expect(onClose).not.toHaveBeenCalled()

  const title = start(screen.getByText('Title').firstChild!)
  expect(title.move(200, 550)).toBe(false)
  title.end(200, 550)
  expect(onClose).toHaveBeenCalledTimes(1)
})

test('a long list keeps ownership until release, then expands and collapses before closing', () => {
  const onClose = vi.fn()
  const reach = vi.fn()
  render(
    <Popup
      {...sheet}
      portal={document.body}
      expandable
      closeOnPullDown
      onReachTopChange={reach}
      onClose={onClose}
    >
      <div style={{ overflowY: 'auto' }}>long list</div>
    </Popup>
  )
  finish()
  const list = screen.getByText('long list')
  Object.defineProperties(list, {
    clientHeight: { value: 350 },
    scrollHeight: { value: 950 },
  })
  list.scrollTop = 200
  const scroll = start(list)
  list.scrollTop = 600
  expect(scroll.move(25, 300)).toBe(true)
  scroll.end(25, 300)
  fireEvent.scroll(list)
  expect(reach).not.toHaveBeenCalled()
  const up = start(list)
  expect(up.move(25, 450)).toBe(false)
  up.end(25, 450)
  expect(reach.mock.calls).toEqual([[true]])
  expect(screen.getByRole('dialog')).toHaveStyle({ height: '800px' })
  list.scrollTop = 0
  fireEvent.scroll(list)
  const down = start(list)
  down.move(25, 750)
  down.end(25, 750)
  expect(reach.mock.calls).toEqual([[true], [false]])
  expect(onClose).not.toHaveBeenCalled()
  const close = start(list)
  close.move(25, 680)
  close.end(25, 680)
  expect(onClose).toHaveBeenCalledTimes(1)
})

test('free expansion stays at release height and resets when closed externally', () => {
  const options = {
    ...sheet,
    expandable: true,
    expandableBounce: false,
    destroyOnClose: true,
  }
  const { rerender } = render(<Popup {...options}>content</Popup>)
  finish()
  const drag = start(screen.getByText('Title'))
  drag.move(25, 450)
  drag.end(25, 450)
  expect(screen.getByRole('dialog')).toHaveStyle({ height: '500px' })
  rerender(
    <Popup {...options} visible={false}>
      content
    </Popup>
  )
  expect(screen.queryByText('content')).toBeNull()
  rerender(<Popup {...options}>content</Popup>)
  finish()
  expect(screen.getByRole('dialog')).toHaveStyle({ height: '50%' })
})

test.each([false, undefined, true])(
  'gesture guards returning %s do not intercept mask or icon',
  (allow) => {
    const onClose = vi.fn()
    const afterClose = vi.fn()
    const pull = vi.fn(() => allow)
    const swipe = vi.fn(() => allow)
    const { container } = render(
      <Popup
        {...sheet}
        closeable
        closeOnPullDown
        closeOnSwipeRight
        onCloseOnPullDown={pull}
        onCloseOnSwipeRight={swipe}
        onClose={onClose}
        afterClose={afterClose}
      />
    )
    finish()
    const title = screen.getByText('Title')
    const down = start(title)
    down.move(25, 700)
    down.end(25, 700)
    expect(pull).toHaveBeenCalledTimes(1)
    if (!allow) {
      const side = start(title)
      side.move(200, 550)
      side.end(200, 550)
      expect(swipe).toHaveBeenCalledTimes(1)
      expect(onClose).not.toHaveBeenCalled()
      fireEvent.click(
        allow === false
          ? screen.getByRole('button')
          : container.querySelector('.nut-overlay')!
      )
    }
    finish()
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(afterClose).toHaveBeenCalledTimes(1)
  }
)

test('keeps document scroll lock and handles a list that stops move bubbling', () => {
  const onClose = vi.fn()
  const { unmount } = render(
    <Popup {...sheet} lockScroll closeOnSwipeRight onClose={onClose}>
      <div>list</div>
    </Popup>
  )
  finish()
  expect(document.body).toHaveClass('nut-overflow-hidden')
  const list = screen.getByText('list')
  list.addEventListener('touchmove', (e) => e.stopPropagation())
  const finger = start(list)
  expect(finger.move(185, 551)).toBe(false)
  finger.end(185, 551)
  expect(onClose).toHaveBeenCalledTimes(1)
  unmount()
  expect(document.body).not.toHaveClass('nut-overflow-hidden')
})
