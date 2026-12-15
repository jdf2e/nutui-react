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
  ref?: (node: unknown) => void
  scrollTop?: number
  scrollWithAnimation?: boolean
  scrollY: boolean
  bounces: boolean
  showScrollbar: boolean
  version: 'v2'
  passthroughMode: 'blank-only'
  scrollInertia?: boolean
  onScroll?: (event: ScrollEvent) => void
  onDragStart: (event: ScrollEvent) => void
  onDragEnd: (event: ScrollEvent) => void
  onScrollEnd: (event: ScrollEvent) => void
}
type TouchTrack = {
  nested: boolean
  unmanaged?: boolean
  body?: BodyPosition
  id: number
  kind: 'pending' | 'side' | 'vertical' | 'blocked' | 'pull'
  owner?: 'body' | 'panel'
  start: PopupTouchSample
  startOffset: number
  samples: PopupTouchSample[]
  canFlick: boolean
  // null 表示已松手但没有坐标，'cancel' 表示 Android 原生接管，仍需等待 dragEnd。
  release?: PopupTouchSample | null | 'cancel'
  end?: { top: number; stopped: boolean }
}
// 切换手势归属时尽快生效，避免正文和面板同时响应。部分 Taro 渲染器没有 flushSync。
function commitOwnership(update: () => void) {
  if (typeof ReactDOM.flushSync === 'function') ReactDOM.flushSync(update)
  else update()
}

const stopTouch: CommonEventFunction = (event) => event.stopPropagation()
const stopTouches = {
  onTouchStart: stopTouch,
  onTouchMove: stopTouch,
  onTouchEnd: stopTouch,
  onTouchCancel: stopTouch,
}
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
  const direct = usesDirectSurface(platform)
  const android = platform === 'android'
  const [transitionTarget, setTransitionTarget] = useState<number>()

  const [phase, setPhase] = useState<'hidden' | 'opening' | 'open' | 'closing'>(
    'hidden'
  )
  const [visibleHeight, setVisibleHeight] = useState(0)
  const open = visible && phase === 'open'
  // 原生面板可自由滚动、暂停，或限定在按下时的停靠高度。
  const [surface, setSurface] = useState<'paused' | { dock: number }>()
  // 纵拖锁定正文滚动，侧滑还需要冻结布局高度。
  const [bodyLock, setBodyLock] = useState<'drag' | { height: number }>()
  const bodyLocked = !!bodyLock
  const touch = useRef<TouchTrack>()

  const dragging = useRef(false)
  const bodyOffsets = useRef<BodyRegistry>({
    nodes: new WeakMap(),
    tops: new Map(),
  })
  const vertical = expandable || closeOnPullDown
  const { body, paths } = useMemo(() => {
    const paths = new Set<string>()
    const body = applyBodyScrollOptions(children, {
      platform,
      locked: bodyLocked,
      closeOnSwipeRight,
      positions: vertical ? { ...bodyOffsets.current, paths } : undefined,
    })
    return { body, paths }
  }, [children, platform, bodyLocked, closeOnSwipeRight, vertical])

  // 嵌套正文共用一个原生滚动范围。Android、鸿蒙的显隐与展开仍由
  // transform 控制，原生滚动只负责从当前高度向下的往返。
  const native = !direct || paths.size > 0
  const nativeTop = native && !!top
  const viewportHeight = nativeTop ? full : surfaceHeight
  const [nativeEnd, setNativeEnd] = useState<number>()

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
  const atTop = useRef(false)
  const closeRequested = useRef(false)
  const motion = useRef<{
    target: number
    finish?: () => void
    timer?: ReturnType<typeof setTimeout>
  }>()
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
    reportTop(next)
  }

  function reportTop(next: number) {
    const nextAtTop = expandable && next >= full - popupScrollTolerance
    if (atTop.current !== nextAtTop) {
      atTop.current = nextAtTop
      lifecycle.current.onReachTopChange?.(nextAtTop)
    }
  }

  function clearMotion() {
    const active = motion.current
    if (active && active.timer !== undefined) clearTimeout(active.timer)
    motion.current = undefined
  }

  function interruptMotion() {
    clearMotion()
    setTransitionTarget(undefined)
  }

  function finishMotion() {
    const active = motion.current
    if (!active) return
    interruptMotion()
    setBodyLock(undefined)
    active.finish?.()
  }

  function scrollTo(top: number, animated = false) {
    scroll.current?.scrollTo({ top, animated })
  }

  function move(target: number, animate: boolean, finish?: () => void) {
    clearMotion()
    motion.current = { target, finish }
    const animated = animate && duration > 0 && !near(target, offset.current)
    if (!animated) {
      if (!direct) scrollTo(target)
      publish(target)
      finishMotion()
      return
    }
    if (direct) setTransitionTarget(target)
    // iOS 通常由原生滚动结束动画，缺少末帧时再校正到目标位置。
    motion.current.timer = setTimeout(
      () => {
        if (!direct) scrollTo(target)
        publish(target)
        finishMotion()
      },
      direct ? duration : duration + 80
    )
    if (!direct) scrollTo(target, true)
  }

  const commands = useRef(move)
  commands.current = move
  const shown = useRef(false)
  const hasMounted = useRef(visible)
  const layoutHeight =
    bodyLock && bodyLock !== 'drag' ? bodyLock.height : visibleHeight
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
                !dragging.current &&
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
    dragging.current = false
    closeRequested.current = false
    setSurface(undefined)
    if (visible && measured) {
      setNativeEnd(undefined)
      setBodyLock(undefined)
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
      touch.current = undefined
      clearMotion()
    }
  }, [visible, measured, base, expansionEnabled])

  function readOffset(event: ScrollEvent) {
    const { target, currentTarget } = event
    const value = event.detail?.scrollTop
    // A bubbling scroll from the business ScrollView never moves the panel.
    if (
      target &&
      ((target.id && target.id !== surfaceId) ||
        (target.uid != null &&
          currentTarget &&
          currentTarget.uid != null &&
          target.uid !== currentTarget.uid))
    ) {
      return undefined
    }
    if (value != null && Number.isFinite(value)) {
      return Math.max(0, Math.min(surfaceHeight, value))
    }
    return undefined
  }

  // Android、鸿蒙以 scrollTop 驱动原生回位。先同步手指松开位置，
  // 再下发停靠点，避免连续两次设置相同 scrollTop 被渲染器忽略。
  useEffect(() => {
    if (nativeEnd != null && visible) setNativeEnd(undefined)
  }, [nativeEnd, visible])

  // iOS 的原生位置就是面板高度。另两端相对停靠点计算位移。
  function panelPosition(top: number) {
    return direct ? settled.current + top - surfaceHeight : top
  }

  function handleScroll(event: ScrollEvent) {
    const next = readOffset(event)
    if (next === undefined) {
      return
    }
    const track = touch.current
    if (
      track &&
      track.release === undefined &&
      track.end?.stopped &&
      !near(track.end.top, next)
    ) {
      track.end = undefined
    }
    // 嵌套下拉期间只报告触顶变化，保持正文视口尺寸不变。
    if (direct) {
      if (open && !motion.current && (!track || track.nested)) {
        reportTop(panelPosition(next))
      }
      return
    }
    if (track?.nested && !motion.current) {
      offset.current = next
      reportTop(next)
      return
    }
    if (track && track.kind === 'side') return
    if (track && !motion.current) {
      if (track.body) return
      if (open && track.kind === 'vertical') {
        if (
          !track.owner &&
          track.release === undefined &&
          !near(next, track.startOffset)
        ) {
          track.owner = 'panel'
          commitOwnership(() => setBodyLock('drag'))
        }
        if (!near(next, offset.current)) dragging.current = true
      }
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
    if (!open || closeRequested.current) return
    const track = touch.current
    dragging.current = false
    touch.current = undefined
    const end = track && track.end
    const nested = track && track.nested
    const position = end ? panelPosition(end.top) : offset.current
    if (nested && end) {
      if (!direct) offset.current = position
      if (settled.current - position <= popupScrollTolerance) return
      if (direct) setNativeEnd(end.top)
    }
    const pullSpeed =
      track && track.canFlick && track.release && track.release !== 'cancel'
        ? getPopupPullSpeed(track.samples, track.release, scale)
        : undefined
    const target = settlePopupDrag({
      base,
      settled: settled.current,
      full,
      offset: position,
      scale,
      expandable,
      expandableBounce,
      closeOnPullDown,
      pullSpeed,
    })
    if (target === 0) {
      requestClose('pull')
    } else if (!direct || !nested || target !== settled.current) {
      settled.current = target
      move(target, true)
    }
  }

  function handleDragStart(event: ScrollEvent) {
    const next = readOffset(event)
    if (next === undefined || !open) return
    const track = touch.current
    if (track && track.nested) {
      if (surface === 'paused') return
    } else if (
      direct ||
      (track &&
        (track.body || track.kind === 'blocked' || track.kind === 'side'))
    ) {
      return
    }
    interruptMotion()
    dragging.current = true
    if (!track || !track.nested) publish(next)
  }

  // 松手决定速度，原生终点决定位移。两个事件可以按任意顺序到达。
  function finishTouch(track: TouchTrack) {
    const { end, release } = track
    if (!end || release === undefined) return
    if (end.stopped && track.nested) {
      // 回弹的 scrollEnd 可能落在下一次轻点中，只有本次发生拖动才能采信。
      if (release === 'cancel') return
      const dragged =
        dragging.current ||
        track.owner ||
        (release && release.y - track.start.y >= popupGestureSlop * scale)
      if (!dragged) return
      // scrollEnd 也可能是手指中途停住。等本轮原生事件派发完，优先使用 dragEnd。
      Taro.nextTick(() => {
        if (touch.current === track && track.end === end) settleVertical()
      })
    } else {
      settleVertical()
    }
  }

  function finishVerticalDrag(event: ScrollEvent, stopped = false) {
    const next = readOffset(event)
    const track = touch.current
    if (
      next === undefined ||
      !open ||
      (track && track.end && !track.end.stopped)
    ) {
      return
    }
    if (!track || !track.nested) {
      if (direct) {
        // 只校正 Android 的原生惯性。鸿蒙会在回弹中上报松手位置。
        if (
          android &&
          stopped &&
          !track &&
          !motion.current &&
          !near(next, surfaceHeight)
        ) {
          setNativeEnd(next)
        }
        return
      }
      if (!dragging.current || (track && track.body)) return
      publish(next)
    }
    if (!track) {
      settleVertical()
      return
    }
    track.end = { top: next, stopped }
    finishTouch(track)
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
      dragging.current = false
      setSurface(undefined)
      if (direct) setBodyLock(undefined)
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
    if (!open || closeRequested.current || event.touches.length !== 1) {
      return
    }
    if (direct && motion.current) {
      publish(motion.current.target)
      finishMotion()
    }
    const previous = touch.current
    if (previous && previous.release === undefined) {
      // A fresh pointer supersedes an unfinished drag. Do not start a
      // return animation underneath the new Android gesture.
      cancelTouch(!direct)
    } else if (previous?.nested) {
      dragging.current = false
    } else if (dragging.current) {
      settleVertical()
    }
    if (closeRequested.current) {
      return
    }
    if (bodyLocked && !motion.current) {
      setBodyLock(undefined)
    }
    const point = event.touches[0]
    const start = sample(point, event.timeStamp)
    const inSwipeArea =
      closeOnSwipeRight && start.x >= 0 && start.x < viewport.width / 2
    const {
      body: list,
      horizontal,
      unmanaged,
    } = readTouchOrigin(
      event,
      bodyOffsets.current.nodes,
      inSwipeArea && platform === 'harmony'
    )
    // A header drag has no scroll-view ancestor. Snapshot the body before
    // movement so reaching the top mid-gesture never enables a flick.
    const canFlick =
      closeOnPullDown &&
      near(settled.current, base) &&
      !unmanaged &&
      (list
        ? list.backward && list.top <= popupScrollTolerance
        : !horizontal &&
          Array.from(bodyOffsets.current.tops.values()).every(
            (top) => top <= popupScrollTolerance
          ))
    let kind: TouchTrack['kind'] = 'vertical'
    if (inSwipeArea && !horizontal) {
      kind = 'pending'
    } else if ((horizontal && !list) || (direct && unmanaged)) {
      kind = 'blocked'
    }
    const transfer = !!(
      list?.backward &&
      (closeOnPullDown || settled.current > base + popupScrollTolerance)
    )
    touch.current = {
      nested: transfer,
      id: point.identifier,
      canFlick,
      body: list,
      unmanaged: direct && unmanaged,
      kind,
      start,
      startOffset: offset.current,
      samples: [start],
    }
    if (native) {
      // iOS 本身就用外层滚动控制高度。在正文拖动期间把上限收至当前
      // 停靠点，反向优先复位，余量交给正文，不提前展开。
      const pause = !transfer && (direct || kind !== 'vertical' || !!list)
      commitOwnership(() => {
        if (pause) setSurface('paused')
        else
          setSurface(
            !direct && transfer ? { dock: settled.current } : undefined
          )
      })
    }
  }

  function follow(target: number) {
    if (!near(target, offset.current)) {
      scrollTo(target)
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
    if (track.release !== undefined || track.kind === 'blocked') return
    if (track.end?.stopped) track.end = undefined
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
    if (track.owner) return
    const dx = current.x - track.start.x
    const dy = current.y - track.start.y
    const slop = popupGestureSlop * scale
    if (track.kind === 'vertical' || track.kind === 'pending') {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < slop) return
      const side = track.kind === 'pending' && isPopupRightSwipe(dx, dy)
      if (side) {
        track.samples = [track.start, current]
      } else if (track.unmanaged) {
        track.kind = 'blocked'
        return
      } else if (track.body || direct) {
        // 从正文底部重新起手才允许展开，下拉和反向回位由原生嵌套滚动处理。
        const canExpand =
          expandable && track.startOffset < full - popupScrollTolerance
        const canLower =
          !track.body &&
          (closeOnPullDown || track.startOffset > base + popupScrollTolerance)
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
            : canLower
        if (!outward || Math.abs(dx) >= Math.abs(dy)) {
          track.owner = 'body'
          track.kind = 'vertical'
          return
        }
      } else if (track.kind === 'vertical') return
      else {
        // Native scrolling can start before the first JS move reaches us.
        track.kind = 'vertical'
        commitOwnership(() => setSurface(undefined))
        if (
          !motion.current &&
          !dragging.current &&
          !near(offset.current, track.startOffset)
        ) {
          dragging.current = true
        }
        return
      }
      interruptMotion()
      track.nested = false
      track.end = undefined
      track.kind = side ? 'side' : 'pull'
      dragging.current = !side
      commitOwnership(() => {
        setSurface('paused')
        setBodyLock(side ? { height: track.startOffset } : 'drag')
      })
    }
    if (track.kind === 'pull') {
      followPull(track, point.pageY)
      return
    }
    follow(Math.max(0, settled.current - Math.max(0, dx - slop)))
  }

  function endTouch(event: ITouchEvent) {
    const track = touch.current
    if (!track || track.release !== undefined) return
    const point = event.changedTouches.find(
      (item) => item.identifier === track.id
    )
    if (!point && event.touches?.length) return
    const release = point ? sample(point, event.timeStamp) : null
    if (track.nested || (!direct && track.kind === 'vertical' && !track.body)) {
      track.release = release
      setSurface(undefined)
      finishTouch(track)
      return
    }
    if (!release) {
      cancelTouch()
      return
    }
    setSurface(undefined)
    if (track.kind === 'pull') {
      track.release = release
      if (direct) setBodyLock(undefined)
      if (Number.isFinite(release.y)) followPull(track, release.y)
      settleVertical()
      return
    }
    touch.current = undefined
    dragging.current = false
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
    onTouchCancel: () => {
      // 原生接管不是松手，不能把中途的 scrollEnd 当成终点。
      const track = touch.current
      if (!track || track.release !== undefined) return
      if (android && track.nested && (dragging.current || track.end)) {
        track.release = 'cancel'
        finishTouch(track)
        return
      }
      cancelTouch()
    },
  }
  const nativeSurface = !native
    ? { scrollY: false }
    : ({
        ...(!direct
          ? { ref: setScroll }
          : {
              scrollTop:
                measuring || phase === 'hidden'
                  ? 0
                  : (nativeEnd ?? surfaceHeight),
              scrollWithAnimation:
                phase === 'open' && duration > 0 && nativeEnd == null,
            }),
        scrollY:
          vertical &&
          surface !== 'paused' &&
          (!direct || closeOnPullDown || layoutHeight > base),
        bounces: false,
        showScrollbar: false,
        version: 'v2',
        passthroughMode: 'blank-only',
        scrollInertia: android ? undefined : false,
        onScroll:
          !direct || (expandable && onReachTopChange)
            ? handleScroll
            : undefined,
        onDragStart: handleDragStart,
        onDragEnd: finishVerticalDrag,
        onScrollEnd: handleScrollEnd,
      } satisfies NativeSurfaceProps)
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
      {!native && top && phase !== 'hidden' && visibleHeight > 0 && (
        <View
          className="nut-popup-gesture-top"
          style={{ ...frame, bottom: length(surfaceHeight) }}
        >
          {top}
        </View>
      )}
      <ScrollView
        id={surfaceId}
        className="nut-popup-gesture-surface"
        style={{
          ...frame,
          height: measureHost
            ? '100%'
            : length(measuring ? full : viewportHeight),
          opacity: measuring || phase === 'hidden' ? 0 : 1,
          display: !visible && phase === 'hidden' ? 'none' : undefined,
          pointerEvents: open ? 'auto' : 'none',
        }}
        {...nativeSurface}
        {...stopTouches}
      >
        {native && !measuring && (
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
            height: measuring
              ? windowLength(height)
              : length(
                  surface && surface !== 'paused' ? surface.dock : surfaceHeight
                ),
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
      </ScrollView>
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
        ...stopTouches,
        onClick(event: ITouchEvent) {
          const target = event.target.id
          const gap =
            (expandable || nativeTop) &&
            offset.current < full - popupScrollTolerance &&
            (target === surfaceId || target === spacerId)
          if (open && (target === rootId || gap)) {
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
