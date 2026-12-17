import { useState, useEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import type { BasePopup } from '@/types'

export type PopupGesturePanelProps = {
  options: BasePopup
  ariaLabel?: string
  header: React.ReactNode
  className: string
  style: React.CSSProperties
  visible: boolean
  duration: number
  onClose: () => void
}

type WindowSize = {
  width: number
  height: number
  ratio?: number
  length: (px: number) => string
}

export interface PopupTouchSample {
  x: number
  y: number
  time: number
}

type Finger = { identifier: number; pageX: number; pageY: number }
type Touch = {
  touches: ArrayLike<Finger>
  changedTouches: ArrayLike<Finger>
  timeStamp: number
}
type Drag = {
  id: number
  start: PopupTouchSample
  samples: PopupTouchSample[]
  from: number
  base: number
  side: boolean
  body: boolean
  up: boolean
  down: boolean
  flick: boolean
  kind?: 'side' | 'pull'
}

export interface PopupDrag {
  base: number
  settled: number
  full: number
  offset: number
  scale: number
  expandable: boolean
  expandableBounce: boolean
  closeOnPullDown: boolean
  pullSpeed?: number
}

export const popupScrollTolerance = 0.5
const popupSpeedWindow = 100
export const popupGestureSlop = 10
const closeRatio = 0.3
const flickSpeed = 500
const snapDistance = 64

// Use roughly two frames of travel. Android may duplicate, round or
// slightly reverse the last move on release, even during a steady pull.
const releaseWindow = 32

export function percentageHeight(
  value: CSSProperties['height'],
  windowHeight: number
) {
  if (typeof value === 'string' && /^\s*\d+(?:\.\d+)?%\s*$/.test(value)) {
    return (parseFloat(value) / 100) * windowHeight
  }
  return undefined
}

export function heightConstraint(
  value: CSSProperties['height'],
  windowHeight: number
) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value
  }
  if (typeof value !== 'string') {
    return undefined
  }
  const pixels = percentageHeight(value, windowHeight)
  if (pixels !== undefined) {
    return pixels
  }
  const match = /^(\d+(?:\.\d+)?)px$/.exec(value.trim())
  return match ? Number(match[1]) : undefined
}

function sample(point: Finger, time: number) {
  return { x: point.pageX, y: point.pageY, time }
}

function isPopupRightSwipe(dx: number, dy: number) {
  return dx > 0 && Math.abs(dy) <= dx * Math.tan(Math.PI / 6)
}

export function shouldClosePopupOnSwipe(
  distance: number,
  height: number,
  scale: number,
  sample: PopupTouchSample | undefined,
  release: PopupTouchSample
) {
  if (distance >= height * closeRatio) {
    return true
  }
  if (!sample) {
    return false
  }
  const dx = release.x - sample.x
  const dy = release.y - sample.y
  const elapsed = release.time - sample.time
  return (
    elapsed > 0 &&
    isPopupRightSwipe(dx, dy) &&
    (Math.hypot(dx, dy) * 1000) / elapsed >= flickSpeed * scale
  )
}

export function getPopupPullSpeed(
  samples: PopupTouchSample[],
  release: PopupTouchSample,
  scale: number
) {
  let from: PopupTouchSample | undefined
  for (let i = samples.length - 1; i >= 0; i--) {
    const point = samples[i]
    const age = release.time - point.time
    if (age < 0 || age > popupSpeedWindow) break
    // Sparse events can straddle the window. Never reuse motion before
    // a pause or a deliberate reversal.
    if (
      age > releaseWindow &&
      from &&
      release.time - from.time >= releaseWindow / 2
    )
      break
    if (point.y - release.y >= popupGestureSlop * scale) return 0
    if (age > 0) from = point
  }
  if (!from || release.y <= from.y) return 0
  return ((release.y - from.y) * 1000) / ((release.time - from.time) * scale)
}

export function settlePopupDrag({
  base,
  settled,
  full,
  offset,
  scale,
  expandable,
  expandableBounce,
  closeOnPullDown,
  pullSpeed = 0,
}: PopupDrag) {
  const delta = offset - settled
  const atFullHeight = settled >= full - popupScrollTolerance

  if (expandable && !atFullHeight && delta > popupScrollTolerance) {
    if (!expandableBounce) {
      return Math.min(full, offset)
    }
    return delta >= Math.min(snapDistance * scale, full - settled)
      ? full
      : settled
  }

  if (expandable && settled > base + popupScrollTolerance) {
    const threshold = Math.min(snapDistance * scale, settled - base)
    return -delta >= threshold ? base : settled
  }

  if (
    closeOnPullDown &&
    delta < 0 &&
    (-delta >= settled * closeRatio ||
      (-delta >= popupGestureSlop * scale && pullSpeed >= flickSpeed))
  ) {
    return 0
  }
  return settled
}

export function usePopupGestureMode(options: BasePopup, innerVisible: boolean) {
  const { visible } = options
  const enabled = !!(
    options.position === 'bottom' &&
    !options.resizable &&
    !options.transition &&
    (options.closeOnSwipeRight || options.expandable || options.closeOnPullDown)
  )
  // 退场由原面板完成。重新打开时，在 innerVisible 同步前就选好新面板。
  const last = useRef({ visible, mode: enabled })
  const opening = visible && !last.current.visible
  const mode =
    opening || (visible && innerVisible) ? enabled : last.current.mode
  useEffect(() => {
    last.current = { visible, mode }
  }, [visible, mode])
  return mode
}

export function usePopupGestures(
  { visible, style, options, duration, onClose }: PopupGesturePanelProps,
  { width, height: full, ratio = 1, length }: WindowSize,
  nextFrame: (run: () => void) => void,
  {
    time = (event) => event.timeStamp,
    height = heightConstraint,
  }: {
    time?: (event: Touch) => number
    height?: (
      value: CSSProperties['height'],
      full: number,
      ratio: number
    ) => number | undefined
  } = {}
) {
  const {
    expandable = false,
    expandableBounce = true,
    closeOnPullDown = false,
    closeOnSwipeRight,
    destroyOnClose,
  } = options
  const scale = width / 375 || 1
  const slop = popupGestureSlop * scale
  const [phase, setPhase] = useState<
    'initial' | 'hidden' | 'pending' | 'opening' | 'open' | 'closing'
  >('initial')
  const [measured, measure] = useState(0)
  const min = height(style.minHeight, full, ratio) ?? full * 0.26
  const max = height(style.maxHeight, full, ratio) ?? full
  const base = Math.min(
    full,
    measured ||
      Math.max(min, Math.min(max, height(style.height, full, ratio) ?? min))
  )
  // 未展开时由 CSS 决定初始高度。拖动期间冻结起点，不让正文重排改变结算阈值。
  const [expanded, expand] = useState<number>()
  const [dragHeight, dragTo] = useState<number>()
  const touch = useRef<Drag>()
  const atTop = useRef(false)
  const callbacks = useRef(options)
  callbacks.current = options
  const mounted =
    visible || (phase !== 'initial' && (phase !== 'hidden' || !destroyOnClose))
  const resting = expanded ?? base
  const open = phase === 'open' && visible
  const dragging = open && dragHeight != null
  const current = dragging ? dragHeight : resting

  function report(top: boolean) {
    if (top === atTop.current) return
    atTop.current = top
    callbacks.current.onReachTopChange?.(top)
  }
  useEffect(() => () => report(false), [])
  useEffect(() => {
    touch.current = undefined
    dragTo(undefined)
    if (visible) expand(undefined)
  }, [
    full,
    width,
    style.height,
    style.maxHeight,
    style.minHeight,
    expandable,
    visible,
  ])
  useEffect(() => {
    if (!visible && phase === 'initial') return
    let active = true
    let timer: ReturnType<typeof setTimeout>
    const finish = () => {
      if (!active) return
      setPhase(visible ? 'open' : 'hidden')
      if (!visible) {
        expand(undefined)
        measure(0)
      }
    }
    const run = () => {
      if (!active) return
      setPhase(visible ? 'opening' : 'closing')
      if (duration > 0) timer = setTimeout(finish, duration)
      else finish()
    }
    if (visible && duration > 0) {
      // 首帧前也已接受打开请求，此时关闭仍需完成退场。
      setPhase('pending')
      nextFrame(run)
    } else run()
    return () => {
      active = false
      clearTimeout(timer)
    }
    // 每次显隐只启动一次动画，沿用启动时的时长，结束时读取最新回调。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible])

  // 状态提交后再通知业务，避免零时长动画在 StrictMode 下重复通知。
  useEffect(() => {
    if (phase === 'open') callbacks.current.afterShow?.()
    if (phase === 'hidden') callbacks.current.afterClose?.()
  }, [phase])

  useEffect(() => {
    const top = open && expandable && current >= full - popupScrollTolerance
    if (
      top &&
      !atTop.current &&
      expanded != null &&
      dragHeight == null &&
      duration > 0
    ) {
      const timer = setTimeout(() => report(true), duration)
      return () => clearTimeout(timer)
    }
    report(top)
  }, [open, expandable, current, full, expanded, dragHeight, duration])

  function cancel() {
    touch.current = undefined
    dragTo(undefined)
  }
  useEffect(() => {
    if (touch.current) cancel()
  }, [closeOnSwipeRight, closeOnPullDown])
  function start(
    event: Touch,
    {
      body = false,
      up = !body,
      down = true,
      side = true,
      flick = true,
    }: Partial<Pick<Drag, 'body' | 'up' | 'down' | 'side' | 'flick'>> = {}
  ) {
    cancel()
    if (!open || event.touches.length !== 1) return
    const point = event.touches[0]
    const first = sample(point, time(event))
    touch.current = {
      id: point.identifier,
      start: first,
      samples: [first],
      from: resting,
      base,
      body,
      side: !!closeOnSwipeRight && side && first.x >= 0 && first.x < width / 2,
      up: up && expandable && resting < full,
      down: down && (closeOnPullDown || resting > base),
      flick,
    }
  }

  function position(drag: Drag, point: PopupTouchSample) {
    if (drag.kind === 'side')
      return Math.max(0, drag.from - Math.max(0, point.x - drag.start.x - slop))
    const lower = closeOnPullDown && drag.from === drag.base ? 0 : drag.base
    return Math.max(
      lower,
      Math.min(drag.up ? full : drag.from, drag.from + drag.start.y - point.y)
    )
  }
  function move(event: Touch) {
    const drag = touch.current
    if (!drag) return false
    if (event.touches.length !== 1) {
      cancel()
      return false
    }
    const finger = event.touches[0]
    if (finger.identifier !== drag.id) return false
    const point = sample(finger, time(event))
    const dx = point.x - drag.start.x
    const dy = point.y - drag.start.y
    if (!drag.kind) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < slop) return false
      if (drag.side && isPopupRightSwipe(dx, dy)) drag.kind = 'side'
      else if (Math.abs(dy) > Math.abs(dx) && (dy < 0 ? drag.up : drag.down))
        drag.kind = 'pull'
      else {
        touch.current = undefined
        return false
      }
    }
    const { samples } = drag
    samples.push(point)
    while (samples.length && point.time - samples[0].time > popupSpeedWindow)
      samples.shift()
    dragTo(position(drag, point))
    return true
  }

  function end(event: Touch) {
    const drag = touch.current
    if (!drag) return
    const point = Array.from(event.changedTouches || []).find(
      (p) => p.identifier === drag.id
    )
    if (!point && event.touches.length) return
    if (!open || !drag.kind || !point) return cancel()
    const release = sample(point, time(event))
    const offset = position(drag, release)
    const side = drag.kind === 'side'
    let target = drag.from
    if (side) {
      if (
        closeOnSwipeRight &&
        shouldClosePopupOnSwipe(
          drag.from - offset,
          drag.from,
          scale,
          drag.samples.find(
            (p) =>
              release.time - p.time <= popupSpeedWindow && p.time < release.time
          ),
          release
        )
      )
        target = 0
    } else {
      target = settlePopupDrag({
        base: drag.base,
        settled: drag.from,
        full,
        offset,
        scale,
        expandable,
        expandableBounce,
        closeOnPullDown,
        pullSpeed: drag.flick
          ? getPopupPullSpeed(drag.samples, release, scale)
          : 0,
      })
    }
    if (target === 0) {
      const guard = side
        ? options.onCloseOnSwipeRight
        : options.onCloseOnPullDown
      if (!guard || guard() === true) {
        // 保留最后显示的位移，直到 visible 切换后直接退场。
        touch.current = undefined
        return onClose()
      }
    } else expand(target > drag.base ? target : undefined)
    cancel()
  }
  const hidden = !visible || (phase !== 'opening' && phase !== 'open')
  const panelHeight =
    touch.current?.kind === 'side' ? resting : Math.max(base, current)
  const transition =
    !dragging && duration > 0
      ? `transform ${duration}ms ease-out, height ${duration}ms ease-out`
      : 'none'
  const panel: CSSProperties = {
    ...style,
    ...(panelHeight > base && {
      height: length(panelHeight),
      maxHeight: length(full),
    }),
    transform: `translateY(${hidden ? '100%' : length(panelHeight - current)})`,
    transition,
    ...(!visible && phase === 'hidden' && { display: 'none' }),
  }
  const accessory: CSSProperties = {
    bottom: '100%',
    transform: hidden ? 'translateY(100%)' : 'translateY(0%)',
    transition,
  }
  return {
    mounted,
    panel,
    accessory,
    measure,
    watch: visible && expanded == null && dragHeight == null,
    start,
    move,
    end,
    cancel,
    panelHeight,
    swiping: touch.current?.kind === 'side',
    pullingBody: touch.current?.kind === 'pull' && touch.current.body,
  }
}

export function observePopupWeb(
  panel: HTMLElement,
  update: (height: number) => void
) {
  const read = () => {
    const height = panel.getBoundingClientRect().height
    if (height > 0) update(height)
  }
  read()
  if (typeof ResizeObserver === 'undefined') return
  const observer = new ResizeObserver(read)
  observer.observe(panel)
  return () => observer.disconnect()
}

// 浏览器委托的 touchmove 可能为 passive。仅在面板接管时阻止滚动，保留 document 上的锁滚动监听。
export function bindPopupWeb(
  panel: HTMLElement,
  handlers: React.MutableRefObject<ReturnType<typeof usePopupGestures>>,
  horizontalSelector = '.nut-swiper-canmove-horizontal'
) {
  let scrolled: HTMLElement | undefined
  const scroll = (e: Event) => {
    scrolled = e.target as HTMLElement
  }
  function start(event: TouchEvent) {
    const origin = event.target as Node
    const target = origin instanceof Element ? origin : origin.parentElement
    if (target?.closest('.nut-popup-gesture-panel') !== panel) return
    let side = true
    let up = true
    let down = true
    for (
      let node: Element | null = target;
      node && node !== panel;
      node = node.parentElement
    ) {
      const css = window.getComputedStyle(node)
      if (
        node.matches(horizontalSelector) ||
        (/auto|scroll/.test(css.overflowX) &&
          node.scrollWidth > node.clientWidth)
      )
        side = false
      if (
        /auto|scroll/.test(css.overflowY) &&
        node.scrollHeight > node.clientHeight
      ) {
        up = up && node.scrollHeight - node.clientHeight - node.scrollTop <= 1
        down = down && node.scrollTop <= popupScrollTolerance
      }
    }
    handlers.current.start(event, {
      up,
      down,
      side,
      flick: !scrolled?.scrollTop || !panel.contains(scrolled),
    })
  }
  function move(e: TouchEvent) {
    if (!e.cancelable) handlers.current.cancel()
    else if (handlers.current.move(e)) e.preventDefault()
  }
  const end = (e: TouchEvent) => handlers.current.end(e)
  const cancel = () => handlers.current.cancel()
  panel.addEventListener('scroll', scroll, true)
  panel.addEventListener('touchstart', start)
  panel.addEventListener('touchmove', move, { passive: false, capture: true })
  panel.addEventListener('touchend', end, true)
  panel.addEventListener('touchcancel', cancel, true)
  return () => {
    panel.removeEventListener('scroll', scroll, true)
    panel.removeEventListener('touchstart', start)
    panel.removeEventListener('touchmove', move, true)
    panel.removeEventListener('touchend', end, true)
    panel.removeEventListener('touchcancel', cancel, true)
  }
}
