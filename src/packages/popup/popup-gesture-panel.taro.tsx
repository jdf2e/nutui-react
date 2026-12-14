import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import classNames from 'classnames'
import Taro from '@tarojs/taro'
import { ScrollView, View } from '@tarojs/components'
import type { CommonEventFunction, ITouchEvent } from '@tarojs/components'
import { useUuid } from '@/hooks/use-uuid'
import type { TaroPopupProps } from '@/types'
import {
  getPopupPullSpeed,
  isPopupRightSwipe,
  popupScrollTolerance,
  popupSideSlop,
  popupSpeedWindow,
  settlePopupDrag,
  shouldClosePopupOnSwipe,
} from './popup-gesture.taro'
import type { PopupTouchSample } from './popup-gesture.taro'

type GestureProps = Pick<
  TaroPopupProps,
  | 'closeOnSwipeRight'
  | 'onCloseOnSwipeRight'
  | 'expandable'
  | 'onReachTopChange'
  | 'expandableBounce'
  | 'closeOnPullDown'
  | 'onCloseOnPullDown'
>

type ScrollEvent = {
  target?: { id?: string; uid?: string | number }
  currentTarget?: { id?: string; uid?: string | number }
  detail?: { scrollTop?: number; scrollHeight?: number }
}
type ScrollHandle = {
  scrollTo: (options: { top: number; animated: boolean }) => void
}
type BodyScrollProps = {
  nestedScroll?: boolean
  scrollTop?: number
  onScroll?: (event: ScrollEvent) => void
  scrollForward?: string
  scrollBackward?: string
  onTouchStart?: (event: ITouchEvent) => void
}
type BodyLock = 'none' | 'disabled' | { range: string }
type BodyPosition = {
  path: string
  top: number
  remaining?: number
  forward: boolean
  backward: boolean
}
type BodyState = { top?: number; scrollHeight?: number; start?: BodyPosition }
type BodyRegistry = {
  nodes: WeakMap<object, BodyState>
  tops: Map<string, number>
}
type TouchTrack = {
  unmanaged?: boolean
  body?: BodyPosition
  id: number
  kind: 'pending' | 'side' | 'vertical' | 'blocked' | 'pull'
  owner?: 'body' | 'panel'
  start: PopupTouchSample
  startOffset: number
  samples: PopupTouchSample[]
  canFlick: boolean
  release?: PopupTouchSample
}
type TouchNode = {
  uid?: string | number
  tagName?: string
  nodeName?: string
  props?: { scrollX?: boolean }
  scrollTop?: number
  scrollHeight?: number
  clientHeight?: number
  offsetHeight?: number
  parentNode?: TouchNode
}

const stopTouch: CommonEventFunction = (event) => event.stopPropagation()
const near = (a: number, b: number) => Math.abs(a - b) <= popupScrollTolerance

function percentageHeight(
  value: React.CSSProperties['height'],
  windowHeight: number
) {
  if (typeof value === 'string' && /^\s*\d+(?:\.\d+)?%\s*$/.test(value)) {
    return (parseFloat(value) / 100) * windowHeight
  }
  return undefined
}

function heightConstraint(
  value: React.CSSProperties['height'],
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

export function readPopupViewport() {
  const info = Taro.getSystemInfoSync() as ReturnType<
    typeof Taro.getSystemInfoSync
  > & { lengthScaleRatio?: number }
  const { safeArea, windowHeight, lengthScaleRatio = 1 } = info
  const ratio =
    Number.isFinite(lengthScaleRatio) && lengthScaleRatio > 0
      ? lengthScaleRatio
      : 1
  return {
    width: info.windowWidth,
    height: windowHeight,
    safeTop:
      safeArea && safeArea.bottom > safeArea.top
        ? Math.max(0, Math.min(windowHeight, safeArea.top))
        : 0,
    ratio,
    length: (px: number) => `${px / ratio}vp`,
    platform: String(info.platform).toLowerCase(),
  }
}

function usesDirectSurface(platform: string) {
  return platform === 'android' || platform === 'harmony'
}

// Only inspect native wrappers. Business components keep control of their own ScrollViews.
function applyBodyScrollOptions(
  children: React.ReactNode,
  platform: string,
  lock: BodyLock,
  positions?: BodyRegistry,
  parent = ''
): React.ReactNode {
  return React.Children.map(children, (child, index) => {
    if (
      !React.isValidElement<
        BodyScrollProps & {
          children?: React.ReactNode
          bounces?: boolean
          scrollY?: boolean
          scrollX?: boolean
          className?: string
        }
      >(child)
    ) {
      return child
    }
    const path = `${parent}/${index}`
    if (child.type === ScrollView && child.props.scrollY) {
      // Keep the layout axis explicit even when scrollY no longer supplies
      // the native vertical default. Never replace the scroll node or its ref.
      const vertical = !child.props.scrollX
      const clamp = typeof lock === 'object' && lock.range === path
      return React.cloneElement(child, {
        ...(platform === 'ios' ? { bounces: false } : {}),
        ...(vertical
          ? {
              className: classNames(
                'nut-popup-gesture-scroll',
                child.props.className
              ),
              scrollY: lock !== 'disabled',
              ...(positions &&
                child.props.nestedScroll && {
                  ...(usesDirectSurface(platform) && { nestedScroll: false }),
                  // Android can cancel the next touch while an edge effect
                  // settles or when scrollY changes. Preserve the native list
                  // and limit its range only during a pull from the top.
                  ...(platform === 'android' &&
                    child.props.scrollBackward !== 'selfOnly' && {
                      bounces: false,
                      children: (
                        <View
                          style={{
                            flexShrink: 0,
                            height: clamp ? '100%' : undefined,
                            overflow: clamp ? 'hidden' : undefined,
                          }}
                        >
                          {child.props.children}
                        </View>
                      ),
                    }),
                  onScroll(event: ScrollEvent) {
                    const node = event.currentTarget
                    const top = event.detail?.scrollTop
                    if (
                      node &&
                      typeof top === 'number' &&
                      Number.isFinite(top)
                    ) {
                      positions.tops.set(path, top)
                      positions.nodes.set(node, {
                        ...positions.nodes.get(node),
                        top,
                        scrollHeight: event.detail?.scrollHeight,
                      })
                    }
                    child.props.onScroll?.(event)
                  },
                  onTouchStart(event: ITouchEvent) {
                    const node = event.currentTarget as unknown as TouchNode
                    const { scrollTop } = node
                    const height = node.clientHeight || node.offsetHeight
                    const state = positions.nodes.get(node)
                    // Pull-down needs only the initial offset. Native layout
                    // dimensions may be unavailable until the first scroll.
                    const top =
                      typeof scrollTop === 'number' &&
                      Number.isFinite(scrollTop)
                        ? scrollTop
                        : (state?.top ?? child.props.scrollTop ?? 0)
                    // Harmony exposes content height on the scroll event only.
                    // Its offset and the node's clientHeight are both in vp.
                    const scrollHeight =
                      node.scrollHeight ||
                      (platform === 'harmony' ? state?.scrollHeight : undefined)
                    const remaining =
                      height && scrollHeight && typeof scrollTop === 'number'
                        ? scrollHeight - height - scrollTop
                        : undefined
                    positions.tops.set(path, top)
                    positions.nodes.set(node, {
                      scrollHeight: state?.scrollHeight,
                      top,
                      start: {
                        path,
                        top,
                        remaining,
                        forward: child.props.scrollForward !== 'selfOnly',
                        backward: child.props.scrollBackward !== 'selfOnly',
                      },
                    })
                    child.props.onTouchStart?.(event)
                  },
                }),
            }
          : {}),
      })
    }
    if (
      (child.type === React.Fragment || child.type === View) &&
      child.props.children
    ) {
      return React.cloneElement(
        child,
        {},
        applyBodyScrollOptions(
          child.props.children,
          platform,
          lock,
          positions,
          path
        )
      )
    }
    return child
  })
}

function readTouchOrigin(
  event: ITouchEvent,
  positions: WeakMap<object, BodyState>
) {
  let body: TouchTrack['body']
  const boundary = event.currentTarget as unknown as TouchNode | undefined
  for (
    let node = event.target as unknown as TouchNode | undefined;
    node;
    node = node.parentNode
  ) {
    if (
      node === boundary ||
      (boundary?.uid != null && node.uid === boundary.uid)
    ) {
      break
    }
    const tag = (node.tagName || node.nodeName || '').toLowerCase()
    if (tag === 'swiper' || (tag === 'scroll-view' && node.props?.scrollX)) {
      return { horizontal: true }
    }
    // Leave scroll views outside the managed body in control of their drags.
    const start = positions.get(node)?.start
    if (tag === 'scroll-view' && !start && !body) {
      return { unmanaged: true }
    }
    body ??= start
  }
  return { horizontal: false, body }
}

type Props = GestureProps & {
  children: React.ReactNode
  header: React.ReactNode
  top: React.ReactNode
  className: string
  style: React.CSSProperties
  visible: boolean
  duration: number
  destroyOnClose: boolean
  onClose: () => void
  afterShow?: () => void
  afterClose?: () => void
  mask?: React.ReactNode
  maskZIndex?: number
  onMaskClick?: (event: ITouchEvent) => void
  onClick?: (event: ITouchEvent) => void
}

export function PopupGesturePanel({
  children,
  header,
  top,
  className,
  style,
  visible,
  duration,
  destroyOnClose,
  onClose,
  afterShow,
  afterClose,
  onClick,
  mask,
  maskZIndex,
  onMaskClick,
  expandable = false,
  expandableBounce = true,
  closeOnPullDown = false,
  closeOnSwipeRight = false,
  onCloseOnPullDown,
  onCloseOnSwipeRight,
  onReachTopChange,
}: Props) {
  const id = useUuid()
  const panelId = `nut-popup-gesture-${id}`
  const rootId = `${panelId}-root`
  const spacerId = `${panelId}-spacer`
  const surfaceId = `${panelId}-surface`
  const [viewport, setViewport] = useState(readPopupViewport)
  const [hostHeight, setHostHeight] = useState<number>()
  Taro.useResize(() => {
    setHostHeight(undefined)
    setViewport(readPopupViewport())
  })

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
  // Harmony reports a window that may include the native navigation bar.
  // Measure the fixed surface before resolving percentage heights.
  const measureHost = viewport.platform === 'harmony' && hostHeight == null
  const full = Math.max(1, hostHeight ?? viewport.height)
  const scale = viewport.width / 375 || 1
  const { length } = viewport
  const windowLength = (value: React.CSSProperties['height']) => {
    const pixels = percentageHeight(value, full)
    return pixels === undefined ? value : length(pixels)
  }

  const preferredHeight = percentageHeight(height, full)
  const min = minHeight === '' || minHeight == null ? '26%' : minHeight
  const minimumHeight = heightConstraint(min, full, viewport.ratio)
  const maximumHeight =
    maxHeight == null || maxHeight === 'none'
      ? full
      : heightConstraint(maxHeight, full, viewport.ratio)
  const configuredHeight =
    preferredHeight !== undefined &&
    minimumHeight !== undefined &&
    maximumHeight !== undefined
      ? Math.min(
          full,
          Math.max(1, minimumHeight, Math.min(preferredHeight, maximumHeight))
        )
      : undefined
  const fallbackHeight = Math.min(
    full,
    Math.max(1, minimumHeight ?? full * 0.26, preferredHeight ?? 0)
  )

  const measurementKey = [
    full,
    viewport.width,
    viewport.ratio,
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
  const measured = !measureHost && measurement?.key === measurementKey
  const base = measured
    ? measurement.height
    : (configuredHeight ?? fallbackHeight)
  const surfaceHeight = expandable ? full : base
  // Android and Harmony use a translated View so only the body can initiate native
  // scrolling. The panel never needs to acquire an in-flight native drag.
  const direct = usesDirectSurface(viewport.platform)
  const Surface = direct ? View : ScrollView
  const [transitionTarget, setTransitionTarget] = useState<number>()

  const [phase, setPhase] = useState<'hidden' | 'opening' | 'open' | 'closing'>(
    'hidden'
  )
  const [visibleHeight, setVisibleHeight] = useState(0)
  const [pauseSurface, setPauseSurface] = useState(false)
  // During a side swipe only the panel position changes. Keep the inner
  // viewport, safe-area inset and scroll range fixed through the animation.
  const [swipeHeight, setSwipeHeight] = useState<number>()
  const [dragLock, setDragLock] = useState<BodyLock>('none')
  const bodyLock = swipeHeight === undefined ? dragLock : 'disabled'
  const bodyLocked = bodyLock !== 'none'
  const touch = useRef<TouchTrack>()

  // On iOS the page's edge-back request can arrive before the first
  // touchmove. Reserve only a live Popup edge candidate or confirmed swipe.
  useEffect(() => {
    if (!visible || !closeOnSwipeRight || viewport.platform !== 'ios') return
    const host = Taro as typeof Taro & {
      onNavigateBack?: (listener: () => boolean) => void
      offNavigateBack?: (listener: () => boolean) => void
    }
    if (!host.onNavigateBack || !host.offNavigateBack) return
    const interceptEdge = () => {
      const kind = touch.current?.kind
      return kind === 'pending' || kind === 'side'
    }
    host.onNavigateBack(interceptEdge)
    return () => host.offNavigateBack?.(interceptEdge)
  }, [visible, closeOnSwipeRight, viewport.platform])

  const drag = useRef<'idle' | 'dragging' | 'stopped' | 'ended'>('idle')
  const bodyOffsets = useRef<BodyRegistry>({
    nodes: new WeakMap(),
    tops: new Map(),
  })
  useEffect(() => {
    if (destroyOnClose && phase === 'hidden') bodyOffsets.current.tops.clear()
  }, [destroyOnClose, phase])
  const vertical = expandable || closeOnPullDown
  const body = useMemo(
    () =>
      applyBodyScrollOptions(
        children,
        viewport.platform,
        bodyLock,
        vertical ? bodyOffsets.current : undefined
      ),
    [children, viewport.platform, bodyLock, vertical]
  )
  const scroll = useRef<ScrollHandle | null>(null)
  const setScroll = useCallback((node: unknown) => {
    scroll.current = node as ScrollHandle | null
  }, [])
  const offset = useRef(0)
  const settled = useRef(0)
  const panelLeft = useRef(0)
  const atTop = useRef(false)
  const closeRequested = useRef(false)
  const motionTimer = useRef<ReturnType<typeof setTimeout>>()
  const motion = useRef<{ target: number; finish?: () => void }>()
  const lifecycle = useRef({ afterShow, afterClose, onReachTopChange })
  lifecycle.current = { afterShow, afterClose, onReachTopChange }

  // Temporary Popup Demo trace. Sample moves without triggering React renders.
  const writeTrace = (
    globalThis as typeof globalThis & {
      __nutPopupDemoTrace?: (line: string) => void
    }
  ).__nutPopupDemoTrace
  const nativeProbe = useRef({ events: 0, accepted: 0, top: -1 })
  const probe = useRef({ moves: 0, lastY: 0, lastOffset: 0 })
  function trace(label: string, event?: ITouchEvent) {
    const t = touch.current
    const point = event?.changedTouches?.[0] ?? event?.touches?.[0]
    const input = event
      ? ` id=${point?.identifier} xy=${point?.pageX},${point?.pageY} client=${point?.clientX},${point?.clientY} n=${event.touches?.length}/${event.changedTouches?.length} ts=${event.timeStamp}`
      : ''
    writeTrace?.(
      `panel ${label}${input} track=${t?.id ?? '-'}/${t?.kind ?? '-'}/${t?.owner ?? '-'} drag=${drag.current} offset=${offset.current} settled=${settled.current} motion=${motion.current?.target ?? '-'} close=${+closeRequested.current}`
    )
  }
  useEffect(() => {
    writeTrace?.(
      `panel commit phase=${phase} platform=${viewport.platform} ratio=${viewport.ratio} scale=${scale} visible=${+visible} direct=${+direct} base=${base} locked=${+bodyLocked} panelDragging=${+(dragLock !== 'none')} swipe=${swipeHeight ?? '-'} pause=${+pauseSurface} transition=${transitionTarget ?? '-'} offset=${offset.current}`
    )
  }, [
    writeTrace,
    viewport,
    scale,
    phase,
    visible,
    direct,
    base,
    bodyLocked,
    dragLock,
    swipeHeight,
    pauseSurface,
    transitionTarget,
  ])

  function traceTouch(
    label: string,
    event: ITouchEvent,
    handle: (e: ITouchEvent) => void
  ) {
    if (!writeTrace) return handle(event)
    const stats = probe.current
    if (label === 'move') {
      const before = touch.current?.kind
      const owner = touch.current?.owner
      handle(event)
      stats.moves += 1
      stats.lastY = event.touches[0]?.pageY
      stats.lastOffset = offset.current
      if (
        stats.moves === 1 ||
        before !== touch.current?.kind ||
        owner !== touch.current?.owner
      ) {
        trace(`move#${stats.moves}`, event)
      }
      return
    }
    const native = nativeProbe.current
    trace(
      `${label} moves=${stats.moves} lastY=${stats.lastY} lastOffset=${stats.lastOffset} nativeEvents=${native.events} accepted=${native.accepted} nativeTop=${native.top}`,
      event
    )
    if (label === 'start') {
      probe.current = { moves: 0, lastY: 0, lastOffset: 0 }
      nativeProbe.current = { events: 0, accepted: 0, top: -1 }
    }
    handle(event)
    const t = touch.current
    trace(
      label === 'start'
        ? `started initialLock=${+bodyLocked} origin=${JSON.stringify(t?.body) ?? '-'} unmanaged=${t?.unmanaged} startOffset=${t?.startOffset}`
        : `after-${label}`
    )
  }

  function publish(next: number) {
    offset.current = next
    if (direct || expandable || top) {
      setVisibleHeight(next)
    }
    const nextAtTop = expandable && next >= full - popupScrollTolerance
    if (atTop.current !== nextAtTop) {
      atTop.current = nextAtTop
      lifecycle.current.onReachTopChange?.(nextAtTop)
    }
  }

  function cancelMotionTimer() {
    if (motionTimer.current !== undefined) {
      clearTimeout(motionTimer.current)
      motionTimer.current = undefined
    }
  }

  function finishMotion() {
    trace('finishMotion')
    const active = motion.current
    if (active) {
      cancelMotionTimer()
      motion.current = undefined
      setTransitionTarget(undefined)
      setDragLock('none')
      setSwipeHeight(undefined)
      active.finish?.()
    }
  }

  function move(target: number, animate: boolean, finish?: () => void) {
    cancelMotionTimer()
    trace(`moveTo=${target} animate=${+animate}`)
    motion.current = { target, finish }
    const animated = animate && duration > 0 && !near(target, offset.current)
    if (direct && animated) {
      setTransitionTarget(target)
      motionTimer.current = setTimeout(() => {
        publish(target)
        finishMotion()
      }, duration)
      return
    }
    scroll.current?.scrollTo({ top: target, animated })
    if (!animated) {
      publish(target)
      finishMotion()
    } else {
      // Some Dynamic versions omit the final scroll event.
      motionTimer.current = setTimeout(() => {
        scroll.current?.scrollTo({ top: target, animated: false })
        publish(target)
        finishMotion()
      }, duration + 80)
    }
  }

  const commands = useRef(move)
  commands.current = move
  const shown = useRef(false)
  const hasMounted = useRef(visible)

  useEffect(() => {
    if (!visible) {
      return
    }
    hasMounted.current = true
    let active = true
    Taro.nextTick(() => {
      if (!active) {
        return
      }
      Taro.createSelectorQuery()
        .select(`#${measureHost ? surfaceId : panelId}`)
        .boundingClientRect()
        .exec(([rect]) => {
          if (active) {
            panelLeft.current = rect?.left ?? 0
            const measuredHeight = Number(rect?.height)
            if (measureHost) {
              setHostHeight(
                Number.isFinite(measuredHeight) && measuredHeight > 0
                  ? Math.min(full, measuredHeight)
                  : full
              )
              return
            }
            const layoutHeight =
              Number.isFinite(measuredHeight) && measuredHeight > 0
                ? Math.min(full, measuredHeight)
                : fallbackHeight
            // Percentage heights are relative to the window. The native rect may
            // still describe the previous, smaller scroll surface in this tick.
            setMeasurement({
              key: measurementKey,
              height: configuredHeight ?? layoutHeight,
            })
          }
        })
    })
    return () => {
      active = false
    }
  }, [
    visible,
    full,
    measurementKey,
    measureHost,
    surfaceId,
    panelId,
    configuredHeight,
    fallbackHeight,
  ])

  useEffect(() => {
    let active = true
    touch.current = undefined
    setTransitionTarget(undefined)
    drag.current = 'idle'
    closeRequested.current = false
    setPauseSurface(false)
    if (visible && measured) {
      setDragLock('none')
      setSwipeHeight(undefined)
      settled.current = base
      setPhase('opening')
      Taro.nextTick(() => {
        if (active) {
          commands.current(base, true, () => {
            setPhase('open')
            if (!shown.current) {
              shown.current = true
              lifecycle.current.afterShow?.()
            }
          })
        }
      })
    } else if (!visible && settled.current > 0) {
      shown.current = false
      setPhase('closing')
      commands.current(0, true, () => {
        settled.current = 0
        setMeasurement(undefined)
        setPhase('hidden')
        lifecycle.current.afterClose?.()
      })
    }
    return () => {
      active = false
      cancelMotionTimer()
      motion.current = undefined
    }
  }, [visible, measured, base])

  function readOffset(event: ScrollEvent) {
    const { target, currentTarget } = event
    const value = event.detail?.scrollTop
    // A bubbling scroll from the business ScrollView never moves the panel.
    if (
      (target?.id && target.id !== surfaceId) ||
      (target?.uid != null &&
        currentTarget?.uid != null &&
        target.uid !== currentTarget.uid)
    ) {
      return undefined
    }
    if (typeof value === 'number' && Number.isFinite(value)) {
      return Math.max(0, Math.min(surfaceHeight, value))
    }
    return undefined
  }

  function handleScroll(event: ScrollEvent) {
    const next = readOffset(event)
    if (writeTrace) {
      const native = nativeProbe.current
      native.events += 1
      if (next !== undefined) {
        native.accepted += 1
        native.top = next
      }
      if (native.events === 1) {
        trace(`surface first raw=${event.detail?.scrollTop} next=${next}`)
      }
    }
    if (next === undefined) {
      return
    }
    const track = touch.current
    // Only native panel drags and animations consume native scroll feedback.
    if (track?.kind === 'side' || (track?.body && !motion.current)) return
    if (
      track?.kind === 'vertical' &&
      !track.owner &&
      !track.release &&
      !motion.current &&
      !near(next, track.startOffset)
    ) {
      track.owner = 'panel'
      flushSync(() => setDragLock('disabled'))
    }
    if (
      phase === 'open' &&
      visible &&
      !motion.current &&
      (drag.current === 'idle' || drag.current === 'stopped') &&
      track?.kind === 'vertical' &&
      !near(next, offset.current)
    ) {
      drag.current = 'dragging'
    }
    publish(next)
    if (motion.current && near(next, motion.current.target)) {
      finishMotion()
    }
  }

  function requestClose(reason: 'swipe' | 'pull') {
    const guard = reason === 'swipe' ? onCloseOnSwipeRight : onCloseOnPullDown
    if (!closeRequested.current && visible && (!guard || guard() === true)) {
      closeRequested.current = true
      onClose()
      return
    }
    move(settled.current, true)
  }

  function settleVertical() {
    if (
      phase !== 'open' ||
      !visible ||
      drag.current === 'idle' ||
      closeRequested.current
    ) {
      return
    }
    drag.current = 'idle'
    const track = touch.current
    touch.current = undefined
    const pullSpeed =
      track?.canFlick && track.release
        ? getPopupPullSpeed(track.samples, track.release, scale)
        : undefined
    const target = settlePopupDrag({
      base,
      settled: settled.current,
      full,
      offset: offset.current,
      scale,
      expandable,
      expandableBounce,
      closeOnPullDown,
      pullSpeed,
    })
    trace(`settle=${target} pullSpeed=${pullSpeed ?? '-'}`)
    if (target === 0) {
      requestClose('pull')
    } else {
      settled.current = target
      move(target, true)
    }
  }

  // A tap must not interrupt an in-flight snap. Only a confirmed drag owns motion.
  function interruptMotion() {
    cancelMotionTimer()
    motion.current = undefined
    setTransitionTarget(undefined)
  }

  function handleDragStart(event: ScrollEvent) {
    const next = readOffset(event)
    if (writeTrace) {
      trace(
        `surface handleDragStart raw=${event.detail?.scrollTop} next=${next}`
      )
    }
    if (
      phase === 'open' &&
      visible &&
      next !== undefined &&
      !touch.current?.body &&
      touch.current?.kind !== 'blocked' &&
      touch.current?.kind !== 'side'
    ) {
      interruptMotion()
      drag.current = 'dragging'
      publish(next)
    }
  }

  function finishVerticalDrag(event: ScrollEvent, stopped = false) {
    const next = readOffset(event)
    if (writeTrace) {
      trace(
        `surface finishVerticalDrag raw=${event.detail?.scrollTop} next=${next}`
      )
    }
    if (
      drag.current === 'idle' ||
      drag.current === 'ended' ||
      touch.current?.body ||
      next === undefined
    ) {
      return
    }
    publish(next)
    // A scroll stop can precede touchEnd and dragEnd. Further movement
    // invalidates this provisional endpoint while the finger is still down.
    drag.current = stopped ? 'stopped' : 'ended'
    // The native drag and JS touch can finish in either order.
    if (!touch.current || touch.current.release) {
      settleVertical()
    }
  }

  function handleScrollEnd(event: ScrollEvent) {
    finishVerticalDrag(event, true)
  }

  function sample(
    point: ITouchEvent['touches'][number],
    time: number
  ): PopupTouchSample {
    return { x: point.pageX, y: point.pageY, time }
  }

  function cancelTouch(animate = true) {
    trace(`cancelTouch animate=${+animate}`)
    const track = touch.current
    if (!track) return
    touch.current = undefined
    drag.current = 'idle'
    setPauseSurface(false)
    if (direct) setDragLock('none')
    if (
      track.kind === 'side' ||
      track.kind === 'pull' ||
      track.owner === 'panel' ||
      !near(offset.current, settled.current)
    ) {
      move(settled.current, animate)
    }
  }

  function startTouch(event: ITouchEvent) {
    if (event.touches.length > 1) {
      cancelTouch()
      return
    }
    if (
      phase !== 'open' ||
      !visible ||
      closeRequested.current ||
      event.touches.length !== 1
    ) {
      return
    }
    if (direct && motion.current) {
      publish(motion.current.target)
      finishMotion()
    }
    if (touch.current && !touch.current.release) {
      // A fresh pointer supersedes an unfinished drag. Do not start a
      // return animation underneath the new Android gesture.
      cancelTouch(!direct)
    } else if (drag.current !== 'idle') {
      settleVertical()
    }
    if (closeRequested.current) {
      return
    }
    if (bodyLocked && !motion.current) {
      setDragLock('none')
      setSwipeHeight(undefined)
    }
    const point = event.touches[0]
    const start = sample(point, event.timeStamp)
    const fromLeft = start.x - panelLeft.current
    const origin = readTouchOrigin(event, bodyOffsets.current.nodes)
    // A header drag has no scroll-view ancestor. Snapshot the body before
    // movement so reaching the top mid-gesture never enables a flick.
    const canFlick =
      closeOnPullDown &&
      near(settled.current, base) &&
      !origin.unmanaged &&
      !origin.horizontal &&
      (origin.body
        ? origin.body.backward && origin.body.top <= popupScrollTolerance
        : Array.from(bodyOffsets.current.tops.values()).every(
            (top) => top <= popupScrollTolerance
          ))
    let kind: TouchTrack['kind'] = 'vertical'
    if (closeOnSwipeRight && fromLeft >= 0 && fromLeft < 44 * scale) {
      kind = 'pending'
    } else if (origin.horizontal || (direct && origin.unmanaged)) {
      kind = 'blocked'
    }
    touch.current = {
      id: point.identifier,
      canFlick,
      body: origin.body,
      unmanaged: direct && (origin.unmanaged || origin.horizontal),
      kind,
      start,
      startOffset: offset.current,
      samples: [start],
    }
    // Nested lists never transfer a native drag mid-touch. A fresh drag
    // from a boundary drives the same surface as a side swipe.
    if (!direct && (kind !== 'vertical' || origin.body)) {
      flushSync(() => setPauseSurface(true))
    }
  }

  function follow(target: number) {
    if (!near(target, offset.current)) {
      scroll.current?.scrollTo({ top: target, animated: false })
      publish(target)
    }
  }

  function followPull(track: TouchTrack, pageY: number) {
    const lower = closeOnPullDown ? 0 : base
    const next = track.startOffset - (pageY - track.start.y)
    follow(Math.max(lower, Math.min(surfaceHeight, next)))
  }

  function moveTouch(event: ITouchEvent) {
    const track = touch.current
    if (!track) return
    if (event.touches.length !== 1) {
      cancelTouch()
      return
    }
    const point = event.touches[0]
    if (point.identifier !== track.id) return
    if (track.owner === 'body' || track.kind === 'blocked') return
    const current = sample(point, event.timeStamp)
    if (track.canFlick && track.kind !== 'side') {
      track.samples.push(current)
      while (
        track.samples.length > 1 &&
        current.time - track.samples[0].time > popupSpeedWindow
      ) {
        track.samples.shift()
      }
    }
    if (track.owner === 'panel') return
    const dx = current.x - track.start.x
    const dy = current.y - track.start.y
    const slop = popupSideSlop * scale
    if (track.kind === 'vertical' || track.kind === 'pending') {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < slop) return
      if (track.kind === 'pending' && isPopupRightSwipe(dx, dy)) {
        drag.current = 'idle'
        interruptMotion()
        track.kind = 'side'
        track.samples = [track.start]
        flushSync(() => setSwipeHeight(track.startOffset))
      } else if (track.unmanaged) {
        track.kind = 'blocked'
        return
      } else if (track.body || direct) {
        // Native overscroll can change scrollTop before direction locks.
        // Only the touch-start position decides whether this drag can exit.
        const canExpand =
          expandable && track.startOffset < full - popupScrollTolerance
        const canLower =
          closeOnPullDown || track.startOffset > base + popupScrollTolerance
        // The lower edge combines three independently rounded layout values.
        const bottomTolerance = 3 * popupScrollTolerance
        const list = track.body
        const outward =
          dy < 0
            ? canExpand &&
              (!list ||
                (list.forward &&
                  list.remaining !== undefined &&
                  list.remaining <= bottomTolerance))
            : canLower &&
              (!list || (list.backward && list.top <= popupScrollTolerance))
        if (!outward || Math.abs(dx) >= Math.abs(dy)) {
          track.owner = 'body'
          track.kind = 'vertical'
          return
        }
        interruptMotion()
        track.kind = 'pull'
        drag.current = 'dragging'
        const clamp =
          viewport.platform === 'android' &&
          dy > 0 &&
          list &&
          list.top <= popupScrollTolerance
        flushSync(() => setDragLock(clamp ? { range: list.path } : 'disabled'))
      } else if (track.kind === 'vertical') return
      else {
        // Native scrolling can start before the first JS move reaches us.
        track.kind = 'vertical'
        flushSync(() => setPauseSurface(false))
        if (
          !motion.current &&
          drag.current === 'idle' &&
          !near(offset.current, track.startOffset)
        ) {
          drag.current = 'dragging'
        }
        return
      }
    }
    if (track.kind === 'pull') {
      followPull(track, point.pageY)
      return
    }
    follow(Math.max(0, settled.current - Math.max(0, dx - slop)))
    track.samples.push(current)
    track.samples = track.samples.filter(
      ({ time }) => current.time - time <= popupSpeedWindow
    )
  }

  function endTouch(event: ITouchEvent) {
    const track = touch.current
    const point = event.changedTouches.find(
      (item) => item.identifier === track?.id
    )
    if (!track) return
    if (!point) {
      if (direct && !event.touches?.length) cancelTouch()
      return
    }
    if (track.kind === 'pull') {
      track.release = sample(point, event.timeStamp)
      if (direct) setDragLock('none')
      if (Number.isFinite(point.pageY)) followPull(track, point.pageY)
      setPauseSurface(false)
      settleVertical()
      return
    }
    if (!direct && track.kind === 'vertical' && !track.body) {
      track.release = sample(point, event.timeStamp)
      if (drag.current === 'ended' || drag.current === 'stopped')
        settleVertical()
      return
    }
    touch.current = undefined
    drag.current = 'idle'
    setPauseSurface(false)
    if (track.kind === 'side') {
      const release = sample(point, event.timeStamp)
      const recent = track.samples.find(
        ({ time }) =>
          release.time > time && release.time - time <= popupSpeedWindow
      )
      const distance = Math.max(
        0,
        release.x - track.start.x - popupSideSlop * scale
      )
      if (
        shouldClosePopupOnSwipe(
          distance,
          settled.current,
          scale,
          recent,
          release
        )
      ) {
        requestClose('swipe')
      } else {
        move(settled.current, true)
      }
    } else if (
      track.kind === 'pending' &&
      !motion.current &&
      !near(offset.current, settled.current)
    ) {
      move(settled.current, true)
    }
  }

  if (
    !visible &&
    phase === 'hidden' &&
    (destroyOnClose || !hasMounted.current)
  ) {
    return null
  }

  const touchHandlers: Record<
    'onTouchStart' | 'onTouchMove' | 'onTouchEnd' | 'onTouchCancel',
    CommonEventFunction
  > = {
    onTouchStart: (event) =>
      traceTouch('start', event as ITouchEvent, startTouch),
    onTouchMove: (event) => traceTouch('move', event as ITouchEvent, moveTouch),
    onTouchEnd: (event) => traceTouch('end', event as ITouchEvent, endTouch),
    onTouchCancel: (event) =>
      traceTouch('cancel', event as ITouchEvent, () => cancelTouch()),
  }
  const measuring = visible && !measured
  const surfaceMotion = direct
    ? {
        transform: `translateY(${length(surfaceHeight - (transitionTarget ?? visibleHeight))})`,
        transition: `transform ${transitionTarget === undefined ? 0 : duration}ms cubic-bezier(0, 0, 0.15, 1)`,
      }
    : undefined
  const layoutHeight = swipeHeight ?? visibleHeight
  const contentHeight = Math.min(full, Math.max(base, layoutHeight))
  const paddingTop = expandable
    ? Math.max(0, viewport.safeTop - (viewport.height - layoutHeight))
    : 0

  const panel = (
    <>
      {top && phase !== 'hidden' && visibleHeight > 0 && (
        <View
          className="nut-popup-gesture-top"
          style={{
            width,
            minWidth,
            maxWidth,
            left,
            right,
            marginLeft,
            marginRight,
            zIndex,
            bottom: length(direct ? surfaceHeight : visibleHeight),
            ...surfaceMotion,
            position: mask ? 'absolute' : 'fixed',
          }}
        >
          {top}
        </View>
      )}
      <Surface
        id={surfaceId}
        className="nut-popup-gesture-surface"
        style={{
          width,
          minWidth,
          maxWidth,
          left,
          right,
          marginLeft,
          marginRight,
          zIndex,
          position: mask ? 'absolute' : 'fixed',
          height: measureHost
            ? '100%'
            : length(measuring ? full : surfaceHeight),
          ...surfaceMotion,
          opacity: measuring || phase === 'hidden' ? 0 : 1,
          display: !visible && phase === 'hidden' ? 'none' : undefined,
          pointerEvents: visible && phase === 'open' ? 'auto' : 'none',
        }}
        {...(!direct && {
          ref: setScroll,
          scrollY: vertical && !pauseSurface,
          bounces: false,
          showScrollbar: false,
          version: 'v2',
          passthroughMode: 'blank-only',
          scrollInertia: false,
          onScroll: handleScroll,
          onDragStart: handleDragStart,
          onDragEnd: finishVerticalDrag,
          onScrollEnd: handleScrollEnd,
        })}
        onTouchStart={stopTouch}
        onTouchMove={stopTouch}
        onTouchEnd={stopTouch}
        onTouchCancel={stopTouch}
      >
        {!direct && !measuring && (
          <View
            id={spacerId}
            className="nut-popup-gesture-spacer"
            style={{ height: length(surfaceHeight) }}
          />
        )}
        <View
          id={panelId}
          className={`${className} nut-popup-gesture-panel`}
          style={{
            ...panelStyle,
            height: measuring ? windowLength(height) : length(surfaceHeight),
            minHeight: measuring ? windowLength(min) : undefined,
            // Resolve caller constraints once, during measurement. The native
            // scroll extent must then equal the full travel of the surface.
            maxHeight: measuring ? windowLength(maxHeight) : length(full),
          }}
          onClick={(event) => onClick?.(event as ITouchEvent)}
          {...touchHandlers}
        >
          <View
            className="nut-popup-gesture-content"
            style={
              measuring
                ? { height: height && height !== 'auto' ? '100%' : undefined }
                : {
                    height: length(contentHeight),
                    paddingTop: paddingTop ? length(paddingTop) : undefined,
                  }
            }
          >
            {header && (
              <View className="nut-popup-gesture-header">{header}</View>
            )}
            <View
              className={
                measuring && (!height || height === 'auto')
                  ? undefined
                  : 'nut-popup-gesture-body'
              }
            >
              {body}
            </View>
          </View>
        </View>
      </Surface>
    </>
  )

  if (!mask) return panel

  // A single fixed host keeps both the mask and the absolute scroll surface
  // in the same native hit-test tree. Content taps retain their own target.
  return (
    <View
      id={rootId}
      className="nut-popup-modal"
      style={{
        zIndex: maskZIndex,
        display: !visible && phase === 'hidden' ? 'none' : undefined,
        pointerEvents: visible ? 'auto' : 'none',
      }}
      onTouchStart={stopTouch}
      onTouchMove={stopTouch}
      onTouchEnd={stopTouch}
      onTouchCancel={stopTouch}
      onClick={(event) => {
        const target = event.target.id
        const gap =
          expandable &&
          offset.current < full - popupScrollTolerance &&
          (target === surfaceId || target === spacerId)
        if (visible && phase === 'open' && (target === rootId || gap)) {
          onMaskClick?.(event as ITouchEvent)
        }
      }}
    >
      {mask}
      {panel}
    </View>
  )
}
