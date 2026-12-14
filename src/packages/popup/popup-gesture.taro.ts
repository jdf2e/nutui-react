export interface PopupDrag {
  base: number
  settled: number
  full: number
  offset: number
  scale: number
  expandable: boolean
  expandableBounce: boolean
  closeOnPullDown: boolean
}

export interface PopupTouchSample {
  x: number
  y: number
  time: number
}

export const popupScrollTolerance = 0.5
export const popupSpeedWindow = 100
export const popupSideSlop = 10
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
    return -delta >= snapDistance * scale ? base : settled
  }

  if (closeOnPullDown && -delta >= settled * closeRatio) {
    return 0
  }
  return settled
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
