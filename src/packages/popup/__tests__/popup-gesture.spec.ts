import { settlePopupDrag, shouldClosePopupOnSwipe } from '../popup-gesture.taro'

const halfScreen = {
  base: 400,
  settled: 400,
  full: 800,
  scale: 1,
  expandable: true,
  expandableBounce: true,
  closeOnPullDown: true,
}

describe('Popup gesture thresholds', () => {
  test('closes on 30% downward distance only', () => {
    expect(settlePopupDrag({ ...halfScreen, offset: 280 })).toBe(0)
    expect(settlePopupDrag({ ...halfScreen, offset: 380 })).toBe(400)
    expect(settlePopupDrag({ ...halfScreen, offset: 281 })).toBe(400)
  })

  test('does not snap at an endpoint before the threshold', () => {
    expect(settlePopupDrag({ ...halfScreen, full: 450, offset: 450 })).toBe(400)
    expect(settlePopupDrag({ ...halfScreen, settled: 450, offset: 400 })).toBe(
      450
    )
  })

  test('returns an expanded panel to its base before allowing pull-down to close', () => {
    expect(settlePopupDrag({ ...halfScreen, settled: 800, offset: 350 })).toBe(
      400
    )
    expect(settlePopupDrag({ ...halfScreen, settled: 800, offset: 737 })).toBe(
      800
    )
  })

  test('snaps after 64 design pixels and retains the offset when snapping is disabled', () => {
    expect(settlePopupDrag({ ...halfScreen, offset: 463 })).toBe(400)
    expect(settlePopupDrag({ ...halfScreen, offset: 464 })).toBe(800)
    expect(
      settlePopupDrag({
        ...halfScreen,
        offset: 464,
        expandableBounce: false,
      })
    ).toBe(464)
  })

  test('accepts a short fast right swipe only when the release direction is horizontal enough', () => {
    const release = { x: 54, y: 0, time: 100 }
    expect(
      shouldClosePopupOnSwipe(119, 400, 1, { x: 0, y: 0, time: 0 }, release)
    ).toBe(true)
    expect(
      shouldClosePopupOnSwipe(
        119,
        400,
        1,
        { x: 0, y: 0, time: 0 },
        { ...release, y: 50 }
      )
    ).toBe(false)
    expect(shouldClosePopupOnSwipe(120, 400, 1, undefined, release)).toBe(true)
  })
})
