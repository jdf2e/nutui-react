import type { ITouchEvent } from '@tarojs/components'
import { useState } from 'react'
import { harmony } from '@/utils/taro/platform'
import { isHorizontal } from './popup-gesture.taro'
import type { TouchNode } from './popup-gesture.taro'

// 部分鸿蒙宿主的 platform 为 ohos，优先使用 Taro 宿主标识。
export function nativePopupPlatform(platform: string) {
  return harmony() ? 'harmony' : String(platform).toLowerCase()
}

// 鸿蒙的窗口高度可能包含导航栏，先测量固定面板的可用高度，再计算百分比。
export function useHarmonySurface(platform: string, windowHeight: number) {
  const [hostHeight, setHostHeight] = useState<number>()
  const measureHost = platform === 'harmony' && hostHeight == null
  const full = Math.max(1, hostHeight ?? windowHeight)
  return { measureHost, full, setHostHeight }
}

// 鸿蒙部分版本只能从滚动事件读取内容高度，单位与可视区域一致，均为 vp。
export function nativeScrollHeight(
  platform: string,
  height?: number,
  eventHeight?: number
) {
  return height || (platform === 'harmony' ? eventHeight : undefined)
}

// 鸿蒙 ScrollView 按事件类型订阅后才向上冒泡，面板需要收到完整的触摸序列。
export const bubbleTouch = () => {}

// 鸿蒙可能把 touchstart 发给订阅事件的外层列表。client 坐标相对该节点，
// 只在起手时查它内部的横向区域，避免把同一列表里的普通行也排除掉。
export function hitsHorizontalChild(
  target: TouchNode,
  point: ITouchEvent['touches'][number]
) {
  const nodes = target.querySelectorAll?.('[scrollX],swiper')
  if (!nodes?.length) return false
  const rect = target.getBoundingClientRect?.()
  if (!rect) return false
  const x = rect.left + point.clientX
  const y = rect.top + point.clientY
  return Array.from(nodes).some((node) => {
    if (!isHorizontal(node)) return false
    const bounds = node.getBoundingClientRect?.()
    return (
      bounds &&
      x >= bounds.left &&
      x < bounds.right &&
      y >= bounds.top &&
      y < bounds.bottom
    )
  })
}
