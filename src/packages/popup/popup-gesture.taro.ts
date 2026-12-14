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
    (-delta >= settled * closeRatio ||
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
