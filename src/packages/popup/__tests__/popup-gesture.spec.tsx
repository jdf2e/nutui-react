import {
  getPopupReleaseSpeed,
  settlePopupDrag,
  shouldClosePopupOnSwipe,
} from '../utils'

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
  test('keeps the 30% threshold without a downward flick', () => {
    expect(settlePopupDrag({ ...halfScreen, offset: 280 })).toBe(0)
    expect(settlePopupDrag({ ...halfScreen, offset: 380 })).toBe(400)
    expect(settlePopupDrag({ ...halfScreen, offset: 281 })).toBe(400)
  })

  test('uses downward release speed, ignoring earlier fast motion and horizontal travel', () => {
    const at = (y: number, time: number) => ({ x: 0, y, time })
    const getPopupPullSpeed = getPopupReleaseSpeed.bind(null, 'pull')
    const moves = [at(0, 0), at(60, 20)]
    expect(getPopupPullSpeed(moves, at(70, 40), 1)).toBe(500)
    expect(getPopupPullSpeed(moves, { ...at(69, 40), x: 100 }, 1)).toBe(450)
    expect(getPopupPullSpeed(moves, at(70, 40), 2)).toBe(250)
    expect(getPopupPullSpeed(moves, at(50, 30), 1)).toBe(0)
    expect(getPopupPullSpeed(moves, at(60, 25), 1)).toBe(2400)
    expect(getPopupPullSpeed(moves, at(60, 180), 1)).toBe(0)
    expect(getPopupPullSpeed([at(60, 20)], at(90, 20), 1)).toBe(0)
    expect(
      getPopupPullSpeed([at(0, 0), at(60, 20), at(60, 40)], at(60, 60), 1)
    ).toBe(0)
  })

  test('a flick cannot bypass the close switch or collapse and close in one gesture', () => {
    const flick = { ...halfScreen, offset: 370, pullSpeed: 500 }
    expect(settlePopupDrag(flick)).toBe(0)
    expect(settlePopupDrag({ ...flick, closeOnPullDown: false })).toBe(400)
    expect(settlePopupDrag({ ...flick, settled: 800, offset: 720 })).toBe(400)
    expect(settlePopupDrag({ ...flick, settled: 800, offset: 780 })).toBe(800)
  })

  test('allows a small unsnapped expansion to return to base without closing', () => {
    const drag = { ...halfScreen, settled: 430, expandableBounce: false }
    expect(settlePopupDrag({ ...drag, offset: 401 })).toBe(430)
    expect(
      settlePopupDrag({ ...drag, offset: 400, closeOnPullDown: false })
    ).toBe(400)
    expect(settlePopupDrag({ ...drag, offset: 200, pullSpeed: 800 })).toBe(400)
  })

  test('uses the remaining travel when the endpoint is closer than 64px', () => {
    expect(settlePopupDrag({ ...halfScreen, full: 450, offset: 449 })).toBe(400)
    expect(settlePopupDrag({ ...halfScreen, full: 450, offset: 450 })).toBe(450)
    expect(settlePopupDrag({ ...halfScreen, settled: 450, offset: 400 })).toBe(
      400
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
    const samples = [
      { x: 0, y: 0, time: 0 },
      { x: 52, y: 0, time: 90 },
    ]
    expect(shouldClosePopupOnSwipe(119, 400, 1, samples, release)).toBe(true)
    expect(shouldClosePopupOnSwipe(119, 400, 2, samples, release)).toBe(false)
    expect(
      shouldClosePopupOnSwipe(119, 400, 1, samples, { ...release, y: 50 })
    ).toBe(false)
    expect(shouldClosePopupOnSwipe(119, 400, 1, [], release)).toBe(false)
    expect(shouldClosePopupOnSwipe(120, 400, 1, [], release)).toBe(true)
  })
})
