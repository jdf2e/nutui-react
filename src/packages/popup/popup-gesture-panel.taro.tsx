import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as ReactDOM from 'react-dom'
import Taro from '@tarojs/taro'
import { ScrollView, View } from '@tarojs/components'
import type { CommonEventFunction, ITouchEvent } from '@tarojs/components'
import { readPopupViewport, usesDirectSurface } from './popup-viewport.taro'
import {
  applyBodyScrollOptions,
  readTouchOrigin,
} from './popup-gesture-body.taro'
import type {
  BodyLock,
  BodyPosition,
  BodyRegistry,
  ScrollEvent,
} from './popup-gesture-body.taro'
import { useUuid } from '@/hooks/use-uuid'
import type { TaroPopupProps } from '@/types'
import {
  getPopupPullSpeed,
  isPopupRightSwipe,
  popupScrollTolerance,
  popupGestureSlop,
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

type ScrollHandle = {
  scrollTo: (options: { top: number; animated: boolean }) => void
}
// Taro 的标准类型未覆盖 Dynamic ScrollView v2 的扩展事件。
type NativeSurfaceProps = {
  ref: (node: unknown) => void
  scrollY: boolean
  bounces: boolean
  showScrollbar: boolean
  version: 'v2'
  passthroughMode: 'blank-only'
  scrollInertia: boolean
  onScroll: (event: ScrollEvent) => void
  onDragStart: (event: ScrollEvent) => void
  onDragEnd: (event: ScrollEvent) => void
  onScrollEnd: (event: ScrollEvent) => void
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
// 切换手势归属时尽快生效，避免正文和面板同时响应。部分 Taro 渲染器没有 flushSync。
function commitOwnership(update: () => void) {
  if (typeof ReactDOM.flushSync === 'function') ReactDOM.flushSync(update)
  else update()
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

type Props = GestureProps & {
  ariaLabel?: string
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
  ariaLabel,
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
  const contentId = `${panelId}-content`
  const [viewport, setViewport] = useState(readPopupViewport)
  const [hostHeight, setHostHeight] = useState<number>()
  Taro.useResize?.(() => {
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
  const { length, platform, ratio } = viewport
  // Harmony reports a window that may include the native navigation bar.
  // Measure the fixed surface before resolving percentage heights.
  const measureHost = platform === 'harmony' && hostHeight == null
  const full = Math.max(1, hostHeight ?? viewport.height)
  const scale = viewport.width / 375 || 1
  const windowLength = (value: React.CSSProperties['height']) => {
    const pixels = percentageHeight(value, full)
    return pixels === undefined ? value : length(pixels)
  }

  const preferredHeight = percentageHeight(height, full)
  const min = minHeight === '' || minHeight == null ? '26%' : minHeight
  const minimumHeight = heightConstraint(min, full, ratio)
  const maximumHeight =
    maxHeight == null || maxHeight === 'none'
      ? full
      : heightConstraint(maxHeight, full, ratio)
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
    ratio,
    width,
    height,
    minHeight,
    maxHeight,
    left,
    right,
  ].join('|')
  const auto = !height || height === 'auto'
  const measureId = auto ? contentId : panelId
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
  const direct = usesDirectSurface(platform)
  const Surface = direct ? View : ScrollView
  // iOS 让顶部挂件随面板原生滚动，避免等 JS 回调再更新位置造成滞后。
  // 视口和占位区增加相同的高度，保持可滚动距离不变。
  const nativeTop = !direct && !!top
  const viewportHeight = nativeTop ? full : surfaceHeight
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
  const vertical = expandable || closeOnPullDown
  const { body, paths } = useMemo(() => {
    const paths = new Set<string>()
    const body = applyBodyScrollOptions(
      children,
      platform,
      bodyLock,
      vertical ? { ...bodyOffsets.current, paths } : undefined
    )
    return { body, paths }
  }, [children, platform, bodyLock, vertical])

  // 只保留当前列表的位置，已移除的列表不能阻止标题区快甩。
  useEffect(() => {
    const { tops } = bodyOffsets.current
    if (destroyOnClose && phase === 'hidden') tops.clear()
    else
      tops.forEach((_, path) => {
        if (!paths.has(path)) tops.delete(path)
      })
  }, [paths, destroyOnClose, phase])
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

  useEffect(
    () => () => {
      if (atTop.current) lifecycle.current.onReachTopChange?.(false)
    },
    []
  )

  function publish(next: number) {
    offset.current = next
    // iOS 下拉时由原生滚动带动面板。低于初始高度后保持内容尺寸不变，避免改变滚动范围。
    if (direct || expandable) {
      const height = direct ? next : Math.max(base, next)
      setVisibleHeight(height)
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
  const layoutHeight = swipeHeight ?? visibleHeight
  const measuring = visible && !measured
  // 自然内容高度独立于面板的停靠高度。展开时才让正文填满可见区域。
  const natural =
    auto &&
    (measuring || !expandable || layoutHeight <= base + popupScrollTolerance)
  const watchContent =
    natural &&
    visible &&
    phase === 'open' &&
    !bodyLocked &&
    transitionTarget === undefined
  const autoChildren = watchContent && children
  const autoHeader = watchContent && header

  useEffect(() => {
    if (!measuring && !watchContent) return
    hasMounted.current = true
    let active = true
    Taro.nextTick(() => {
      if (!active) {
        return
      }
      Taro.createSelectorQuery()
        .select(`#${measureHost ? surfaceId : measureId}`)
        .boundingClientRect()
        .exec(([rect]) => {
          if (active) {
            panelLeft.current = rect?.left ?? 0
            const measuredHeight = Number(rect?.height)
            const valid = Number.isFinite(measuredHeight) && measuredHeight > 0
            if (measureHost) {
              setHostHeight(valid ? Math.min(full, measuredHeight) : full)
              return
            }
            // Dynamic 的节点尺寸以 vp 返回，停靠点与窗口高度使用同一坐标系。
            const next =
              configuredHeight ??
              (valid
                ? Math.min(full, measuredHeight * (auto ? ratio : 1))
                : fallbackHeight)
            if (
              measuring ||
              (valid &&
                !motion.current &&
                drag.current === 'idle' &&
                !near(next, settled.current))
            ) {
              setMeasurement({ key: measurementKey, height: next })
            }
          }
        })
    })
    return () => {
      active = false
    }
  }, [
    measuring,
    watchContent,
    ratio,
    full,
    measurementKey,
    measureHost,
    surfaceId,
    measureId,
    auto,
    autoChildren,
    autoHeader,
    configuredHeight,
    fallbackHeight,
  ])

  // 展开范围变化后，原来的拖动或吸附目标可能失效。已打开的面板只复位，避免重复触发 afterShow。
  const expansionEnabled = visible && expandable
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
      if (shown.current) {
        commands.current(base, false)
      } else {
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
      }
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
  }, [visible, measured, base, expansionEnabled])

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
      commitOwnership(() => setDragLock('disabled'))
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

  const cancelTouch = useCallback(
    (animate = true) => {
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
        commands.current(settled.current, animate)
      }
    },
    [direct]
  )

  useEffect(() => {
    const kind = touch.current?.kind
    if (!closeOnSwipeRight && (kind === 'pending' || kind === 'side')) {
      cancelTouch()
    }
  }, [closeOnSwipeRight, cancelTouch])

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
      commitOwnership(() => setPauseSurface(true))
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
    if (track.canFlick || track.kind === 'side') {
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
    const slop = popupGestureSlop * scale
    if (track.kind === 'vertical' || track.kind === 'pending') {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < slop) return
      if (track.kind === 'pending' && isPopupRightSwipe(dx, dy)) {
        drag.current = 'idle'
        interruptMotion()
        track.kind = 'side'
        track.samples = [track.start, current]
        commitOwnership(() => setSwipeHeight(track.startOffset))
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
          platform === 'android' &&
          dy > 0 &&
          list &&
          list.top <= popupScrollTolerance
        commitOwnership(() =>
          setDragLock(clamp ? { range: list.path } : 'disabled')
        )
      } else if (track.kind === 'vertical') return
      else {
        // Native scrolling can start before the first JS move reaches us.
        track.kind = 'vertical'
        commitOwnership(() => setPauseSurface(false))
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
    const release = sample(point, event.timeStamp)
    if (track.kind === 'pull') {
      track.release = release
      if (direct) setDragLock('none')
      if (Number.isFinite(point.pageY)) followPull(track, point.pageY)
      setPauseSurface(false)
      settleVertical()
      return
    }
    if (!direct && track.kind === 'vertical' && !track.body) {
      track.release = release
      if (drag.current === 'ended' || drag.current === 'stopped')
        settleVertical()
      return
    }
    touch.current = undefined
    drag.current = 'idle'
    setPauseSurface(false)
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

  // Taro View 的触摸属性声明为通用事件，宿主实际派发触摸事件。
  const touchHandlers = {
    onTouchStart: startTouch as CommonEventFunction,
    onTouchMove: moveTouch as CommonEventFunction,
    onTouchEnd: endTouch as CommonEventFunction,
    onTouchCancel: () => cancelTouch(),
  }
  const nativeSurface: NativeSurfaceProps | undefined = direct
    ? undefined
    : {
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
      }
  const surfaceMotion = direct
    ? {
        transform: `translateY(${length(surfaceHeight - (transitionTarget ?? visibleHeight))})`,
        transition: `transform ${transitionTarget === undefined ? 0 : duration}ms cubic-bezier(0, 0, 0.15, 1)`,
      }
    : undefined
  const contentHeight = measuring
    ? '100%'
    : length(Math.min(surfaceHeight, Math.max(base, layoutHeight)))
  const contentMin = windowLength(min)
  const contentLimit =
    maximumHeight === full ? length(full) : windowLength(maxHeight)
  const paddingTop = expandable
    ? Math.max(0, viewport.safeTop - (full - layoutHeight))
    : 0

  const frame = {
    width,
    minWidth,
    maxWidth,
    left,
    right,
    marginLeft,
    marginRight,
    zIndex,
    position: mask ? 'absolute' : 'fixed',
    ...surfaceMotion,
  } as const
  const panel = (
    <>
      {direct && top && phase !== 'hidden' && visibleHeight > 0 && (
        <View
          className="nut-popup-gesture-top"
          style={{ ...frame, bottom: length(surfaceHeight) }}
        >
          {top}
        </View>
      )}
      <Surface
        id={surfaceId}
        className="nut-popup-gesture-surface"
        style={{
          ...frame,
          height: measureHost
            ? '100%'
            : length(measuring ? full : viewportHeight),
          opacity: measuring || phase === 'hidden' ? 0 : 1,
          display: !visible && phase === 'hidden' ? 'none' : undefined,
          pointerEvents: visible && phase === 'open' ? 'auto' : 'none',
        }}
        {...nativeSurface}
        onTouchStart={stopTouch}
        onTouchMove={stopTouch}
        onTouchEnd={stopTouch}
        onTouchCancel={stopTouch}
      >
        {!direct && !measuring && (
          <View
            id={spacerId}
            className={
              nativeTop
                ? 'nut-popup-gesture-accessory'
                : 'nut-popup-gesture-spacer'
            }
            style={{ height: length(viewportHeight) }}
          >
            {nativeTop && top}
          </View>
        )}
        <View
          id={panelId}
          ariaRole="dialog"
          ariaLabel={ariaLabel}
          className={`${className} nut-popup-gesture-panel`}
          style={{
            ...panelStyle,
            height: measuring ? windowLength(height) : length(surfaceHeight),
            minHeight: measuring ? contentMin : undefined,
            // Resolve caller constraints once, during measurement. The native
            // scroll extent must then equal the full travel of the surface.
            maxHeight: measuring ? contentLimit : length(full),
          }}
          onClick={onClick}
          {...touchHandlers}
        >
          <View
            id={contentId}
            className="nut-popup-gesture-content"
            style={{
              height: natural ? undefined : contentHeight,
              minHeight: natural ? contentMin : undefined,
              maxHeight: natural ? contentLimit : undefined,
              paddingTop: paddingTop ? length(paddingTop) : undefined,
            }}
          >
            {header && (
              <View className="nut-popup-gesture-header">{header}</View>
            )}
            <View
              className={
                natural
                  ? 'nut-popup-gesture-body'
                  : 'nut-popup-gesture-body nut-popup-scroll-body'
              }
            >
              {body}
            </View>
          </View>
        </View>
      </Surface>
    </>
  )

  // 保持同一父节点，切换遮罩范围时不重建面板和业务内容。
  const modal = mask
    ? {
        id: rootId,
        className: 'nut-popup-modal',
        style: {
          zIndex: maskZIndex,
          display: !visible && phase === 'hidden' ? 'none' : undefined,
          pointerEvents: visible ? ('auto' as const) : ('none' as const),
        },
        onTouchStart: stopTouch,
        onTouchMove: stopTouch,
        onTouchEnd: stopTouch,
        onTouchCancel: stopTouch,
        onClick(event: ITouchEvent) {
          const target = event.target.id
          const gap =
            (expandable || nativeTop) &&
            offset.current < full - popupScrollTolerance &&
            (target === surfaceId || target === spacerId)
          if (visible && phase === 'open' && (target === rootId || gap)) {
            onMaskClick?.(event)
          }
        },
      }
    : undefined
  return (
    <View {...modal}>
      {mask}
      {panel}
    </View>
  )
}
