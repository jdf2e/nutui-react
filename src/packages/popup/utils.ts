import { useState, useEffect, useCallback, useRef } from 'react'
import type { CSSProperties } from 'react'
import type { BasePopup } from '@/types'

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
  closeHeight?: number
}

export interface PopupTouchSample {
  x: number
  y: number
  time: number
}

export const popupScrollTolerance = 0.5
const popupSpeedWindow = 100
export const popupGestureSlop = 10
const closeRatio = 0.3
const flickSpeed = 500
const snapDistance = 64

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
  closeHeight = settled,
}: PopupDrag) {
  const delta = offset - settled
  const atFullHeight = settled >= full - popupScrollTolerance

  if (expandable && !atFullHeight && delta > popupScrollTolerance) {
    if (!expandableBounce) {
      return Math.min(full, offset)
    }
    return delta >= snapDistance * scale ? full : settled
  }

  if (expandable && settled > base + popupScrollTolerance) {
    // 关闭吸附后，展开距离可能不足一个阈值。此时拉回初始高度即可复位。
    const threshold = expandableBounce
      ? snapDistance * scale
      : Math.min(snapDistance * scale, settled - base)
    return -delta >= threshold ? base : settled
  }

  if (
    closeOnPullDown &&
    delta < 0 &&
    (-delta >= closeHeight * closeRatio ||
      (-delta >= popupGestureSlop * scale && pullSpeed >= flickSpeed))
  ) {
    return 0
  }
  return settled
}

// Use roughly two frames of travel. Android may duplicate, round or
// slightly reverse the last move on release, even during a steady pull.
const releaseWindow = 32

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

export type BodyPosition = {
  top: number
  remaining?: number
  forward: boolean
  backward: boolean
}
export type TouchTrack = {
  // 由原生滚动层处理下拉，以 dragEnd 的实际位移结算。
  nativePull: boolean
  unmanaged?: boolean
  body?: BodyPosition
  id: number
  // pending/vertical 仍在判向，body/panel 已交给原生滚动，side/pull 由面板跟手。
  kind: 'pending' | 'side' | 'vertical' | 'blocked' | 'pull' | 'body' | 'panel'
  start: PopupTouchSample
  startOffset: number
  closeHeight?: number
  pendingUp?: PopupTouchSample
  samples: PopupTouchSample[]
  canFlick: boolean
  // null 表示已松手但没有坐标，'cancel' 表示 Android 原生接管，仍需等待 dragEnd。
  release?: PopupTouchSample | null | 'cancel'
  end?: { top: number; stopped: boolean }
}
export const near = (a: number, b: number) =>
  Math.abs(a - b) <= popupScrollTolerance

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
  windowHeight: number,
  lengthScale: number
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
  const match = /^(\d+(?:\.\d+)?)(px|vp)$/.exec(value.trim())
  if (match) {
    return Number(match[1]) * (match[2] === 'vp' ? lengthScale : 1)
  }
  return undefined
}

// 上滑展开只认按下时的边界。原生嵌套下拉由宿主接管，不能叠加手指位移。
function isPopupOutwardDrag(
  track: TouchTrack,
  dx: number,
  dy: number,
  base: number,
  full: number,
  expandable: boolean,
  closeOnPullDown: boolean,
  allowPull: boolean
) {
  const list = track.body
  return (
    Math.abs(dx) < Math.abs(dy) &&
    (dy < 0
      ? expandable &&
        track.startOffset < full - popupScrollTolerance &&
        (!list ||
          (list.forward &&
            list.remaining !== undefined &&
            list.remaining <= 3 * popupScrollTolerance))
      : allowPull &&
        (closeOnPullDown || track.startOffset > base + popupScrollTolerance) &&
        (!list || (list.backward && list.top <= popupScrollTolerance)))
  )
}

export type TouchOrigin = {
  horizontal?: boolean
  body?: BodyPosition
  unmanaged?: boolean
}

function beginPopupTouch({
  start,
  id,
  origin,
  direct,
  nativePull,
  offset,
  settled,
  base,
  inSwipeArea,
  tops,
  closeOnPullDown,
}: {
  start: PopupTouchSample
  id: number
  origin: TouchOrigin
  direct: boolean
  nativePull: boolean
  offset: number
  settled: number
  base: number
  inSwipeArea: boolean
  tops?: Map<string, number>
  closeOnPullDown: boolean
}): TouchTrack {
  const { body: list, horizontal, unmanaged } = origin
  // 标题区没有列表祖先。按下时检查所有正文的位置，避免滚到顶部后误判快甩。
  const canFlick =
    closeOnPullDown &&
    near(settled, base) &&
    !unmanaged &&
    (list
      ? list.backward && list.top <= popupScrollTolerance
      : !horizontal &&
        (!tops ||
          Array.from(tops.values()).every(
            (top) => top <= popupScrollTolerance
          )))
  let kind: TouchTrack['kind'] = 'vertical'
  if (inSwipeArea && !horizontal) {
    kind = 'pending'
  } else if ((horizontal && !list) || (direct && unmanaged)) {
    kind = 'blocked'
  }
  return {
    nativePull:
      nativePull && (closeOnPullDown || settled > base + popupScrollTolerance),
    id,
    canFlick,
    body: list,
    unmanaged: direct && unmanaged,
    kind,
    start,
    startOffset: offset,
    samples: [start],
  }
}

// 手势与动画回调需要同步读写这些值，只有影响渲染的高度和阶段进入 React state。
type GestureSession = {
  touch?: TouchTrack
  dragging: boolean
  offset: number
  settled: number
  motion?: Motion
  atTop: boolean
  closeRequested: boolean
  shown: boolean
  hasMounted: boolean
}

type Motion = {
  target: number
  finish?: () => void
  timer?: ReturnType<typeof setTimeout>
}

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

type Point = { identifier: number; pageX: number; pageY: number }
type Touch = { touches: ArrayLike<Point>; timeStamp: number }
type Move = Touch & { cancelable?: boolean; preventDefault: () => void }

// 可滚动宿主可接管位移动画。默认使用面板自身的 transform。
type MotionDriver = {
  scrollTo: (top: number, animated?: boolean) => void
  reached: (height: number) => boolean
  timeout: number
}

type GestureHost = {
  width: number
  height: number
  ratio: number
  length: (px: number) => string
  nextTick: (callback: () => void) => void
  driver?: MotionDriver
  nested?: boolean
  browser?: boolean
  measureOnPress?: boolean
  reset?: (opening: boolean) => void
  claim?: (lock: () => void) => void
  release?: () => void
  tops?: Map<string, number>
}

export function isPopupGestureEnabled(options: BasePopup) {
  return (
    options.position === 'bottom' &&
    !options.resizable &&
    !options.transition &&
    (options.closeOnSwipeRight || options.expandable || options.closeOnPullDown)
  )
}

export function awaitingDirection(track: TouchTrack) {
  return track.kind === 'pending' || track.kind === 'vertical'
}

export function usePopupGestures(
  {
    options,
    visible,
    duration,
    onClose,
    style,
    className,
  }: PopupGesturePanelProps,
  viewport: GestureHost
) {
  const { ratio, length, driver, measureOnPress, nested } = viewport
  const direct = !driver
  const full = Math.max(1, viewport.height)
  const {
    destroyOnClose,
    expandable = false,
    expandableBounce = true,
    closeOnPullDown = false,
    closeOnSwipeRight = false,
    onCloseOnPullDown,
    onCloseOnSwipeRight,
  } = options
  const {
    width,
    minWidth,
    maxWidth,
    left,
    right,
    marginLeft,
    marginRight,
    zIndex,
    height,
    minHeight,
    maxHeight,
    ...panelStyle
  } = style
  const scale = viewport.width / 375 || 1
  const preferredHeight = percentageHeight(height, full)
  // 查询失败时仍需一个可用的停靠点。正常布局以 Panel 实测值为准。
  const minimumHeight = heightConstraint(minHeight, full, ratio) ?? full * 0.26
  const maximumHeight = heightConstraint(maxHeight, full, ratio) ?? full
  const fallbackHeight = Math.min(
    full,
    Math.max(1, minimumHeight, Math.min(preferredHeight ?? 0, maximumHeight))
  )

  const measurementKey = [
    full,
    viewport.width,
    ratio,
    className,
    width,
    height,
    minHeight,
    maxHeight,
    left,
    right,
  ].join('|')
  const [measurement, setMeasurement] = useState<{
    key: string
    height: number
  }>()
  const measured = measurement?.key === measurementKey
  const base = measured ? measurement.height : fallbackHeight
  const surfaceHeight = expandable ? full : base

  const [transitionTarget, setTransitionTarget] = useState<number>()

  const [phase, setPhase] = useState<'hidden' | 'opening' | 'open' | 'closing'>(
    'hidden'
  )
  const [visibleHeight, setVisibleHeight] = useState(0)
  const open = visible && phase === 'open'
  // 纵拖锁定正文滚动，侧滑还需要冻结布局高度。
  const [bodyLock, setBodyLock] = useState<'drag' | number>()
  const bodyLocked = bodyLock !== undefined
  const session = useRef<GestureSession>({
    dragging: false,
    offset: 0,
    settled: 0,
    atTop: false,
    closeRequested: false,
    shown: false,
    hasMounted: visible,
  }).current
  const setMotion = useCallback(
    (next?: Motion) => {
      const timer = session.motion?.timer
      if (timer != null) clearTimeout(timer)
      session.motion = next
      if (direct) setTransitionTarget(next?.target)
    },
    [direct, session]
  )
  const lifecycle = useRef(options)
  lifecycle.current = options
  const mounted =
    visible || phase !== 'hidden' || (!destroyOnClose && session.hasMounted)

  const vertical = expandable || closeOnPullDown
  useEffect(
    () => () => {
      session.touch = undefined
      if (session.atTop) lifecycle.current.onReachTopChange?.(false)
    },
    [session]
  )

  function publish(next: number) {
    session.offset = next
    // iOS 下拉时由原生滚动带动面板。低于初始高度后保持内容尺寸不变，避免改变滚动范围。
    if (direct || expandable) {
      const height = direct ? next : Math.max(base, next)
      setVisibleHeight(height)
    }
    reportTop(next)
  }

  function reportTop(next: number) {
    const nextAtTop = expandable && next >= full - popupScrollTolerance
    if (session.atTop !== nextAtTop) {
      session.atTop = nextAtTop
      lifecycle.current.onReachTopChange?.(nextAtTop)
    }
  }

  function finishMotion() {
    const active = session.motion
    if (!active) return
    setMotion()
    setBodyLock(undefined)
    active.finish?.()
  }

  function move(target: number, animate: boolean, finish?: () => void) {
    const active: Motion = { target, finish }
    setMotion(active)
    const animated = animate && duration > 0 && !near(target, session.offset)
    if (!animated) {
      driver?.scrollTo(target)
      publish(target)
      finishMotion()
      return
    }
    active.timer = setTimeout(() => {
      if (driver) driver.scrollTo(target)
      if (!driver || driver.reached(target)) publish(target)
      finishMotion()
    }, driver?.timeout ?? duration)
    driver?.scrollTo(target, true)
  }

  const commands = useRef({ move, viewport })
  commands.current = { move, viewport }
  // 向上吸附时先补齐目标高度，避免位移动画结束前底部露出空隙。
  const layoutHeight =
    typeof bodyLock === 'number'
      ? bodyLock
      : Math.max(visibleHeight, transitionTarget ?? 0)
  const measuring = visible && !measured
  // 只在离开初始停靠点向上展开时接管高度。收起、下拉和侧滑保留原始 CSS。
  const expanded =
    !measuring && expandable && layoutHeight > base + popupScrollTolerance
  const watchPanel =
    open &&
    measured &&
    !expanded &&
    !bodyLocked &&
    transitionTarget === undefined

  const updateDock = useCallback(
    (value: number) => {
      const valid = Number.isFinite(value) && value > 0
      const next = valid ? Math.min(full, value) : fallbackHeight
      if (
        measuring ||
        (valid &&
          !session.motion &&
          !session.dragging &&
          !near(next, session.settled))
      ) {
        setMeasurement({ key: measurementKey, height: next })
      }
    },
    [full, fallbackHeight, measuring, measurementKey, session]
  )

  // 展开范围变化后，原来的拖动或吸附目标可能失效。已打开的面板只复位，避免重复触发 afterShow。
  const expansionEnabled = visible && expandable
  useEffect(() => {
    let active = true
    if (visible) session.hasMounted = true
    const track = session.touch
    if (
      measureOnPress &&
      visible &&
      measured &&
      track &&
      awaitingDirection(track)
    ) {
      track.startOffset = base
    } else {
      session.touch = undefined
    }
    session.dragging = false
    session.closeRequested = false
    commands.current.viewport.reset?.(visible && measured)
    if (visible && measured) {
      setBodyLock(undefined)
      session.settled = base
      if (session.shown) {
        commands.current.move(base, false)
      } else {
        setPhase('opening')
        commands.current.viewport.nextTick(() => {
          if (active) {
            commands.current.move(base, true, () => {
              setPhase('open')
              session.shown = true
              lifecycle.current.afterShow?.()
            })
          }
        })
      }
    } else if (!visible && session.settled > 0) {
      session.shown = false
      setPhase('closing')
      commands.current.move(0, true, () => {
        session.settled = 0
        setMeasurement(undefined)
        setPhase('hidden')
        lifecycle.current.afterClose?.()
      })
    }
    return () => {
      active = false
      setMotion()
    }
  }, [
    visible,
    measured,
    base,
    expansionEnabled,
    measureOnPress,
    setMotion,
    session,
  ])

  function requestClose(reason: 'swipe' | 'pull') {
    const guard = reason === 'swipe' ? onCloseOnSwipeRight : onCloseOnPullDown
    if (!session.closeRequested && visible && (!guard || guard() === true)) {
      session.closeRequested = true
      onClose()
      return
    }
    move(session.settled, true)
  }

  function settleVertical(position = session.offset, returning = false) {
    if (!open || session.closeRequested) return
    const track = session.touch
    session.dragging = false
    session.touch = undefined
    const pullSpeed =
      track && track.canFlick && track.release && track.release !== 'cancel'
        ? getPopupPullSpeed(track.samples, track.release, scale)
        : undefined
    const target = settlePopupDrag({
      base,
      settled: session.settled,
      full,
      offset: position,
      scale,
      expandable,
      expandableBounce,
      closeOnPullDown,
      pullSpeed,
      closeHeight: track?.closeHeight,
    })
    if (target === 0) {
      requestClose('pull')
    } else if (!returning || target !== session.settled) {
      session.settled = target
      move(target, true)
    }
  }

  function sample(point: Point, time: number): PopupTouchSample {
    return { x: point.pageX, y: point.pageY, time }
  }

  const cancelTouch = useCallback(
    (animate = true) => {
      const track = session.touch
      if (!track) return
      session.touch = undefined
      session.dragging = false
      commands.current.viewport.release?.()
      if (direct) setBodyLock(undefined)
      if (
        track.kind === 'side' ||
        track.kind === 'pull' ||
        track.kind === 'panel' ||
        !near(session.offset, session.settled)
      ) {
        commands.current.move(session.settled, animate)
      }
    },
    [direct, session]
  )

  useEffect(() => {
    const kind = session.touch?.kind
    if (!closeOnSwipeRight && (kind === 'pending' || kind === 'side')) {
      cancelTouch()
    }
  }, [closeOnSwipeRight, cancelTouch, session])

  function startTouch<
    Origin extends TouchOrigin & {
      nativePull?: boolean
      hasScrolledBody?: () => boolean
    },
  >(
    event: Touch,
    readOrigin: (side: boolean) => Origin,
    time = event.timeStamp
  ) {
    if (event.touches.length > 1) {
      cancelTouch()
      return
    }
    if (!open || session.closeRequested || event.touches.length !== 1) {
      return
    }
    if (direct && session.motion) {
      publish(session.motion.target)
      finishMotion()
    }
    const previous = session.touch
    if (previous && previous.release === undefined) {
      // 新触点取代未结束的拖动，避免旧回弹动画打断 Android 的下一笔手势。
      cancelTouch(!direct)
    } else if (previous?.nativePull) {
      session.dragging = false
    } else if (session.dragging) {
      settleVertical()
    }
    if (session.closeRequested) {
      return
    }
    if (bodyLocked && !session.motion) {
      setBodyLock(undefined)
    }
    const point = event.touches[0]
    const start = sample(point, time)
    const inSwipeArea =
      closeOnSwipeRight && start.x >= 0 && start.x < viewport.width / 2
    const origin = readOrigin(inSwipeArea)
    const track = beginPopupTouch({
      start,
      id: point.identifier,
      origin,
      direct,
      nativePull: !!origin.nativePull,
      offset: session.offset,
      settled: session.settled,
      base,
      inSwipeArea,
      tops: viewport.tops,
      closeOnPullDown,
    })
    session.touch = track
    if (track.canFlick && !track.body && origin.hasScrolledBody?.())
      track.canFlick = false
    return { track, origin }
  }

  function follow(target: number) {
    if (!near(target, session.offset)) {
      driver?.scrollTo(target)
      publish(target)
    }
  }

  function followPull(track: TouchTrack, pageY: number) {
    const lower = closeOnPullDown ? 0 : base
    const next = track.startOffset - (pageY - track.start.y)
    follow(Math.max(lower, Math.min(surfaceHeight, next)))
  }

  function moveTouch(event: Move, time = event.timeStamp) {
    const track = session.touch
    if (!track) return
    if (event.touches.length !== 1) {
      cancelTouch()
      return
    }
    const point = event.touches[0]
    if (point.identifier !== track.id) return
    if (track.release !== undefined || track.kind === 'blocked') return
    if (track.end?.stopped) track.end = undefined
    const current = sample(point, time)
    if (track.canFlick || track.kind === 'side') {
      track.samples.push(current)
      while (
        track.samples.length > 1 &&
        current.time - track.samples[0].time > popupSpeedWindow
      ) {
        track.samples.shift()
      }
    }
    if (
      awaitingDirection(track) ||
      track.kind === 'pull' ||
      track.kind === 'side'
    )
      followTouch(track, current, event)
  }

  function followTouch(
    track: TouchTrack,
    current: PopupTouchSample,
    event?: Move
  ) {
    const dx = current.x - track.start.x
    const dy = current.y - track.start.y
    const slop = popupGestureSlop * scale
    if (awaitingDirection(track)) {
      if (track.pendingUp && dy > -slop) {
        track.kind = 'body'
        return
      }
      if (Math.max(Math.abs(dx), Math.abs(dy)) < slop) return
      if (viewport.browser && event?.cancelable === false) {
        track.kind = 'body'
        return
      }
      const side = track.kind === 'pending' && isPopupRightSwipe(dx, dy)
      if (side) {
        track.samples = [track.start, current]
      } else if (track.unmanaged) {
        track.kind = 'blocked'
        return
      } else if (track.body || direct) {
        // 小程序首个 move 可能先于查询返回。正文仍可滚动，确认起点到底后才接管上滑。
        if (
          !nested &&
          expandable &&
          track.body?.forward &&
          track.body.remaining == null &&
          dy < -Math.abs(dx)
        ) {
          track.kind = 'vertical'
          track.pendingUp = current
          return
        }
        track.pendingUp = undefined
        if (
          !isPopupOutwardDrag(
            track,
            dx,
            dy,
            base,
            full,
            expandable,
            closeOnPullDown,
            // 嵌套正文始终交给原生层。标题只有在原生拖动已开始时才让出下拉。
            track.body ? !nested : !track.nativePull || !session.dragging
          )
        ) {
          track.kind = track.nativePull && !track.body ? 'panel' : 'body'
          return
        }
      } else if (track.kind === 'vertical') return
      else {
        // 原生滚动可能先于 JS 收到首个 move。
        track.kind = 'vertical'
        if (
          !session.motion &&
          !session.dragging &&
          !near(session.offset, track.startOffset)
        ) {
          session.dragging = true
        }
        return
      }
      setMotion()
      track.nativePull = false
      track.end = undefined
      track.kind = side ? 'side' : 'pull'
      session.dragging = !side
      const lock = () => setBodyLock(side ? track.startOffset : 'drag')
      if (viewport.claim) viewport.claim(lock)
      else lock()
    }
    if (viewport.browser && event?.cancelable) event.preventDefault()
    if (track.kind === 'pull') {
      followPull(track, current.y)
      return
    }
    follow(Math.max(0, session.settled - Math.max(0, dx - slop)))
  }

  function endTouch(
    event: Touch & { changedTouches: ArrayLike<Point> },
    time?: number,
    defer?: (track: TouchTrack) => boolean
  ) {
    const track = session.touch
    if (!track || track.release !== undefined) return
    const point = Array.from(event.changedTouches).find(
      (item) => item.identifier === track.id
    )
    if (!point && event.touches?.length) return
    const release = point ? sample(point, time ?? event.timeStamp) : null
    viewport.release?.()
    if (defer?.(track)) {
      track.release = release
      return track
    }
    if (!release) {
      cancelTouch()
      return
    }
    if (track.kind === 'pull') {
      track.release = release
      if (direct) setBodyLock(undefined)
      if (Number.isFinite(release.y)) followPull(track, release.y)
      settleVertical()
      return
    }
    session.touch = undefined
    session.dragging = false
    if (track.kind === 'side') {
      const recent = track.samples.find(
        ({ time }) =>
          release.time > time && release.time - time <= popupSpeedWindow
      )
      const distance = Math.max(
        0,
        release.x - track.start.x - popupGestureSlop * scale
      )
      if (
        closeOnSwipeRight &&
        shouldClosePopupOnSwipe(
          distance,
          track.closeHeight ?? session.settled,
          scale,
          recent,
          release
        )
      ) {
        requestClose('swipe')
      } else {
        move(session.settled, true)
      }
    } else if (
      track.kind === 'pending' &&
      !session.motion &&
      !near(session.offset, session.settled)
    ) {
      move(session.settled, true)
    }
  }

  const frame: React.CSSProperties = {
    width,
    minWidth,
    maxWidth,
    left,
    right,
    marginLeft,
    marginRight,
    zIndex,
    position: 'fixed',
  }
  const panel: React.CSSProperties = {
    ...panelStyle,
    height: expanded ? length(layoutHeight) : height,
    minHeight: minHeight === '' ? undefined : minHeight,
    maxHeight: expanded ? length(full) : maxHeight,
  }
  function translate(frameHeight: number) {
    return {
      transform: `translateY(${length(frameHeight - (transitionTarget ?? visibleHeight))})`,
      transition: `transform ${transitionTarget === undefined ? 0 : duration}ms cubic-bezier(0, 0, 0.15, 1)`,
    }
  }
  return {
    full,
    base,
    scale,
    surfaceHeight,
    phase,
    visibleHeight,
    open,
    mounted,
    vertical,
    bodyLocked,
    layoutHeight,
    expanded,
    measuring,
    measured,
    watchPanel,
    updateDock,
    frame,
    panel,
    translate,
    session,
    setMotion,
    finishMotion,
    publish,
    reportTop,
    setBodyLock,
    settleVertical,
    startTouch,
    moveTouch,
    followTouch,
    endTouch,
    cancelTouch,
  }
}

// H5 和小程序共用位移与命中区域。收起时面板贴底，空白区域让遮罩接收点击。
export function getTouchPanelLayout(
  gesture: ReturnType<typeof usePopupGestures>,
  visible: boolean
): { top?: CSSProperties; surface: CSSProperties; panel: CSSProperties } {
  const {
    frame,
    panel,
    phase,
    visibleHeight,
    open,
    full,
    base,
    expanded,
    measuring,
  } = gesture
  const height = expanded ? full : base
  const motion = gesture.translate(height)
  return {
    top:
      phase !== 'hidden' && visibleHeight > 0
        ? { ...frame, ...motion, bottom: `${height}px` }
        : undefined,
    surface: {
      ...frame,
      ...motion,
      height: `${full}px`,
      justifyContent: expanded ? undefined : 'flex-end',
      opacity: measuring || phase === 'hidden' ? 0 : 1,
      display: !visible && phase === 'hidden' ? 'none' : undefined,
      pointerEvents: open && expanded ? 'auto' : 'none',
    },
    panel: {
      ...(open && !expanded && { pointerEvents: 'auto' }),
      ...panel,
    },
  }
}
