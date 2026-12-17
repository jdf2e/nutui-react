import Taro from '@tarojs/taro'
import { harmony } from '@/utils/taro/platform'

export function readPopupViewport() {
  const info = Taro.getSystemInfoSync() as ReturnType<
    typeof Taro.getSystemInfoSync
  > & { lengthScaleRatio?: number }
  const {
    safeArea,
    statusBarHeight,
    windowWidth,
    windowHeight,
    lengthScaleRatio = 1,
  } = info
  const ratio =
    Number.isFinite(lengthScaleRatio) && lengthScaleRatio > 0
      ? lengthScaleRatio
      : 1
  const hasValidSafeArea = Boolean(safeArea && safeArea.bottom > safeArea.top)
  let safeTop = 0
  if (hasValidSafeArea) {
    safeTop = Math.max(0, Math.min(windowHeight, safeArea!.top))
  } else if (
    typeof statusBarHeight === 'number' &&
    Number.isFinite(statusBarHeight) &&
    statusBarHeight > 0
  ) {
    safeTop = Math.max(0, Math.min(windowHeight, statusBarHeight))
  }
  const safeRight =
    safeArea &&
    typeof safeArea.left === 'number' &&
    typeof safeArea.right === 'number' &&
    safeArea.right > safeArea.left &&
    typeof windowWidth === 'number' &&
    windowWidth > 0
      ? Math.max(0, Math.min(windowWidth, windowWidth - safeArea.right))
      : 0
  return {
    width: windowWidth,
    height: windowHeight,
    safeTop,
    safeRight,
    ratio,
    length: (px: number) => `${px / ratio}vp`,
    // 鸿蒙的 platform 也可能返回 ohos，统一按宿主判断。
    platform: harmony() ? 'harmony' : String(info.platform).toLowerCase(),
  }
}

export function usesDirectSurface(platform: string) {
  return platform === 'android' || platform === 'harmony'
}
