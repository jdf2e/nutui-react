import type { CSSProperties } from 'react'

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
export const popupSpeedWindow = 100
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

export function isPopupRightSwipe(dx: number, dy: number) {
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

export type TouchNode = {
  uid?: string | number
  tagName?: string
  nodeName?: string
  props?: { scrollX?: boolean }
  getAttribute?: (name: string) => unknown
  querySelectorAll?: (selector: string) => ArrayLike<TouchNode>
  getBoundingClientRect?: () => DOMRect
  scrollTop?: number
  scrollHeight?: number
  clientHeight?: number
  offsetHeight?: number
  parentNode?: TouchNode
}

export function touchTag(node: TouchNode) {
  return (node.tagName || node.nodeName || '').toLowerCase()
}

export function isHorizontal(node: TouchNode, tag = touchTag(node)) {
  if (tag === 'swiper') return true
  if (tag !== 'scrollview' && tag !== 'scroll-view') return false
  // Dynamic 的 getAttribute 返回字符串，鸿蒙返回布尔值。
  const scrollX = node.props?.scrollX ?? node.getAttribute?.('scrollX')
  return scrollX === true || scrollX === 'true'
}

export type ScrollEvent = {
  target?: { id?: string; uid?: string | number }
  currentTarget?: { id?: string; uid?: string | number }
  detail?: { scrollTop?: number; scrollHeight?: number }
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
  kind: 'pending' | 'side' | 'vertical' | 'blocked' | 'pull'
  owner?: 'body' | 'panel'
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
export function isPopupOutwardDrag(
  track: TouchTrack,
  dx: number,
  dy: number,
  base: number,
  full: number,
  expandable: boolean,
  closeOnPullDown: boolean,
  touchPlatform: boolean
) {
  const list = track.body
  return (
    !track.unmanaged &&
    Math.abs(dx) < Math.abs(dy) &&
    (dy < 0
      ? expandable &&
        track.startOffset < full - popupScrollTolerance &&
        (!list ||
          (list.forward &&
            list.remaining !== undefined &&
            list.remaining <= 3 * popupScrollTolerance))
      : !track.nativePull &&
        (closeOnPullDown || track.startOffset > base + popupScrollTolerance) &&
        (!list ||
          (touchPlatform && list.backward && list.top <= popupScrollTolerance)))
  )
}

export type TouchOrigin = {
  horizontal?: boolean
  body?: BodyPosition
  unmanaged?: boolean
}

export function beginPopupTouch({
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
  tops: Map<string, number>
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
        Array.from(tops.values()).every((top) => top <= popupScrollTolerance))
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
