import Taro from '@tarojs/taro'
import { harmony } from '@/utils/taro/platform'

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
    // 鸿蒙的 platform 也可能返回 ohos，统一按宿主判断。
    platform: harmony() ? 'harmony' : String(info.platform).toLowerCase(),
  }
}

export function usesDirectSurface(platform: string) {
  return platform === 'android' || platform === 'harmony'
}
