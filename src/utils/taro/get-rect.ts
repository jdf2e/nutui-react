import { createSelectorQuery } from '@tarojs/taro'
import { MiniLru } from '@/utils/lru'
import { getRect } from '@/utils/get-rect'

const lru = new MiniLru(10)

const isBrowserEnv = () => typeof document !== 'undefined' && !!document.scripts

const createScopedSelectorQuery = (scope?: any) => {
  const query = createSelectorQuery()
  return scope ? query.in(scope) : query
}

export interface Rect {
  dataset: Record<string, any>
  id: string
  top: number
  right: number
  bottom: number
  left: number
  width: number
  height: number
}

export function makeRect(width: number, height: number) {
  return {
    top: 0,
    left: 0,
    right: width,
    bottom: height,
    width,
    height,
  } as Rect
}

const querySelectorRect = (
  selector: string,
  scope?: any,
  onRect?: (rect: Rect) => void
): Promise<Rect> =>
  new Promise((resolve) => {
    createScopedSelectorQuery(scope)
      // https://taro.jd.com/docs/reference/config/page/
      .select(selector)
      .boundingClientRect()
      .exec(([rects] = []) => {
        if (rects && onRect) {
          onRect(rects)
        }
        resolve(rects || makeRect(0, 0))
      })
  })

export const getRectInMultiPlatform = async (
  element: any,
  harmonyId = ''
): Promise<Rect> => {
  if (element) {
    if (isBrowserEnv()) {
      return Promise.resolve(getRect(element))
    }
    if (lru.has(element)) {
      return Promise.resolve(lru.get(element) as Rect)
    }
    // 小程序下的逻辑
    return querySelectorRect(
      `#${harmonyId || element.uid}`,
      element?._scope,
      (rect) => {
        lru.set(element, rect)
      }
    )
  }
  if (!isBrowserEnv() && harmonyId) {
    return querySelectorRect(`#${harmonyId}`)
  }
  return Promise.resolve(makeRect(0, 0))
}

// 获取元素位置，不走缓存
export const getRectInMultiPlatformWithoutCache = async (
  element: any,
  harmonyId = ''
): Promise<Rect> => {
  if (element) {
    if (isBrowserEnv()) {
      return Promise.resolve(getRect(element))
    }
    return querySelectorRect(`#${harmonyId || element.uid}`, element?._scope)
  }
  if (!isBrowserEnv() && harmonyId) {
    return querySelectorRect(`#${harmonyId}`)
  }
  return Promise.resolve(makeRect(0, 0))
}
