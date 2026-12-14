import {
  resolveDuoOverlayLayout,
  resolveDuoSplitScreenMetrics,
  shouldAnimateDuoLayout,
  type SystemInfo,
} from '../duo-overlay-layout'

const makeInfo = (info: Partial<SystemInfo>): SystemInfo =>
  ({
    windowWidth: 867,
    windowHeight: 669,
    screenWidth: 951,
    screenHeight: 669,
    foldState: 'fullyOpen',
    deviceOrientation: 'landscape',
    ...info,
  }) as SystemInfo

describe('Duo split-screen metrics', () => {
  test.each(['left', 'right'] as const)(
    'does not shrink a wide %s split window to half the physical screen',
    (splitSide) => {
      const info = makeInfo({ windowWidth: 634 })
      const metrics = resolveDuoSplitScreenMetrics(info, { splitSide })

      expect(metrics.isSplit).toBe(true)
      expect(metrics.splitScreenWidth).toBe(634)
    }
  )

  test('converts dp to CSS px exactly once for a left split window', () => {
    const info = makeInfo({
      windowWidth: 466,
      lengthScaleRatio: 0.929,
      splitSide: 'left',
    })
    const layout = resolveDuoOverlayLayout(info, 'center', {
      navigationBarHidden: true,
      splitSide: 'left',
    })

    expect(layout.windowRect.width).toBeCloseTo(466 / 0.929)
    expect(layout.baseRect.width).toBeCloseTo(466 / 0.929)
    expect(layout.popupStyle.left).toBe('50%')
  })

  test('uses raw dp when expanding a full-screen sidebar layout', () => {
    const info = makeInfo({
      windowWidth: 900,
      lengthScaleRatio: 0.929,
    })
    const layout = resolveDuoOverlayLayout(info, 'center', {
      navigationBarHidden: true,
    })

    expect(layout.windowRect.width).toBeCloseTo(951 / 0.929)
    expect(layout.baseRect.width).toBeCloseTo(951 / 0.929)
  })
})

describe('Duo layout animation boundaries', () => {
  const flat = makeInfo({})
  const bent = makeInfo({ foldState: 'halfOpen' })

  test('does not interpolate position none from an empty style', () => {
    const from = resolveDuoOverlayLayout(flat, 'none')
    const to = resolveDuoOverlayLayout(bent, 'none')

    expect(from.popupStyle).toEqual({})
    expect(to.popupStyle.width).toBe(475)
    expect(shouldAnimateDuoLayout(from, to)).toBe(false)
  })

  test('keeps animation between numeric center coordinates', () => {
    const from = resolveDuoOverlayLayout(flat, 'center')
    const to = resolveDuoOverlayLayout(bent, 'center')

    expect(from.popupStyle.left).toBe(433.5)
    expect(to.popupStyle.left).toBe(237.5)
    expect(shouldAnimateDuoLayout(from, to)).toBe(true)
  })
})
