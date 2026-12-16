import React, { useMemo, useState } from 'react'
import Taro from '@tarojs/taro'
import { ScrollView } from '@tarojs/components'
import type { ITouchEvent } from '@tarojs/components'
import classNames from 'classnames'
import type { PopupPosition } from '@/types'
import type {
  BodyPosition,
  ScrollEvent,
  TouchOrigin,
  TouchNode,
} from './popup-gesture.taro'
import { touchTag, isHorizontal } from './popup-gesture.taro'
import {
  bubbleTouch,
  hitsHorizontalChild,
  nativeScrollHeight,
} from './popup-harmony.taro'

// 仅 Dynamic 贴边面板需要按宿主安全区避开状态栏。
export function useDynamicEdge<
  T extends { safeTop: number; height: number; length: (px: number) => string },
>(autoEdge: boolean, readViewport: () => T) {
  const [resizedEdge, setResizedEdge] = useState<T>()
  Taro.useResize?.(() => {
    setResizedEdge(autoEdge ? readViewport() : undefined)
  })
  // 退场时仍需保留安全区偏移，避免面板在动画结束前跳到屏幕顶端。
  const edge = useMemo(
    () => (autoEdge ? (resizedEdge ?? readViewport()) : null),
    [autoEdge, resizedEdge, readViewport]
  )
  const edgeTop = edge?.safeTop ? edge.length(edge.safeTop) : undefined
  const edgeMaxHeight = edge?.safeTop
    ? edge.length(edge.height - edge.safeTop)
    : undefined

  return { edgeTop, edgeMaxHeight }
}

// 百分比高度的正文只能占用标题下方的剩余空间。
export function hasDynamicScrollLayout(
  children: React.ReactNode,
  height: React.CSSProperties['height'],
  position: PopupPosition
) {
  return (
    React.isValidElement<{ scrollY?: boolean }>(children) &&
    children.type === ScrollView &&
    children.props.scrollY &&
    height !== 'auto' &&
    (height != null || position !== 'top')
  )
}

export type ScrollHandle = {
  readonly scrollTop?: number
  scrollTo: (options: { top: number; animated: boolean }) => void
}
// Taro 的标准类型未覆盖 Dynamic ScrollView v2 的扩展事件。
export type NativeSurfaceProps = {
  ref?: (node: unknown) => void
  scrollTop?: number
  scrollWithAnimation?: boolean
  scrollY: boolean
  bounces: boolean
  showScrollbar: boolean
  version: 'v2'
  passthroughMode: 'blank-only'
  scrollInertia?: boolean
  onScroll?: (event: ScrollEvent) => void
  onDragStart: (event: ScrollEvent) => void
  onDragEnd: (event: ScrollEvent) => void
  onScrollEnd: (event: ScrollEvent) => void
}
export type BodyScrollProps = {
  children?: React.ReactNode
  bounces?: boolean
  scrollY?: boolean
  scrollX?: boolean
  className?: string
  nestedScroll?: boolean
  scrollTop?: number
  onScroll?: (event: ScrollEvent) => void
  scrollForward?: string
  scrollBackward?: string
  onTouchStart?: (event: ITouchEvent) => void
  onTouchMove?: (event: ITouchEvent) => void
  onTouchEnd?: (event: ITouchEvent) => void
  onTouchCancel?: (event: ITouchEvent) => void
}
type BodyState = { top?: number; scrollHeight?: number; start?: BodyPosition }
export type BodyRegistry = {
  nodes: WeakMap<object, BodyState>
  tops: Map<string, number>
}
type BodyScrollOptions = {
  platform: string
  locked: boolean
  closeOnSwipeRight: boolean
  positions?: BodyRegistry & { paths: Set<string> }
}

// Dynamic 与鸿蒙共用宿主嵌套滚动。保留列表原生惯性及业务回调。
export function wrapNativeScroll(
  child: React.ReactElement<BodyScrollProps>,
  path: string,
  { platform, locked, closeOnSwipeRight, positions }: BodyScrollOptions
) {
  const props = child.props
  const attrs: BodyScrollProps = {}
  if (platform === 'ios') attrs.bounces = false
  if (props.scrollX) return React.cloneElement(child, attrs)

  // 禁用滚动时保持纵向布局，避免正文变窄。
  attrs.className = classNames('nut-popup-gesture-scroll', props.className)
  attrs.scrollY = !locked
  const nested = props.nestedScroll && positions
  if (platform === 'harmony' && (closeOnSwipeRight || nested)) {
    attrs.onTouchStart = props.onTouchStart || bubbleTouch
    attrs.onTouchMove = props.onTouchMove || bubbleTouch
    attrs.onTouchEnd = props.onTouchEnd || bubbleTouch
    attrs.onTouchCancel = props.onTouchCancel || bubbleTouch
  }
  if (nested) {
    const { paths, nodes, tops } = nested
    paths.add(path)
    const forward = props.scrollForward !== 'selfOnly'
    const backward = props.scrollBackward !== 'selfOnly'
    if (backward) {
      // 下拉先滚正文，反向时先把面板送回停靠点。
      attrs.bounces = false
      attrs.scrollBackward = 'selfFirst'
      attrs.scrollForward = 'parentFirst'
    }
    attrs.onScroll = (event) => {
      const { currentTarget: node, detail } = event
      const top = detail?.scrollTop
      if (node && typeof top === 'number' && Number.isFinite(top)) {
        tops.set(path, top)
        const state = nodes.get(node) || {}
        state.top = top
        state.scrollHeight = detail?.scrollHeight
        nodes.set(node, state)
      }
      props.onScroll?.(event)
    }
    attrs.onTouchStart = (event) => {
      const node = event.currentTarget as unknown as TouchNode
      const state = nodes.get(node) || {}
      const { scrollTop } = node
      const top =
        typeof scrollTop === 'number' && Number.isFinite(scrollTop)
          ? scrollTop
          : (state.top ?? props.scrollTop ?? 0)
      const height = node.clientHeight || node.offsetHeight
      // 鸿蒙首次滚动前可能读不到内容高度，不能据此断言已到底。
      const total = nativeScrollHeight(
        platform,
        node.scrollHeight,
        state.scrollHeight
      )
      const remaining =
        height && total && typeof scrollTop === 'number'
          ? total - height - scrollTop
          : undefined
      tops.set(path, top)
      state.top = top
      state.start = { top, remaining, forward, backward }
      nodes.set(node, state)
      props.onTouchStart?.(event)
    }
  }
  return React.cloneElement(child, attrs)
}

export function readTouchOrigin(
  event: ITouchEvent,
  positions: WeakMap<object, BodyState>,
  checkChildren: boolean
): TouchOrigin {
  let body: BodyPosition | undefined
  let unmanaged = false
  const target = event.target as unknown as TouchNode
  let horizontal =
    checkChildren && hitsHorizontalChild(target, event.touches[0])
  const boundary = event.currentTarget as unknown as TouchNode | undefined
  for (let node: TouchNode | undefined = target; node; node = node.parentNode) {
    if (
      node === boundary ||
      (boundary?.uid != null && node.uid === boundary.uid)
    ) {
      break
    }
    // 横向控件只占用横滑，继续查找包裹它的纵向正文。
    const tag = touchTag(node)
    if (isHorizontal(node, tag)) {
      horizontal = true
    } else if (!body && !unmanaged) {
      body = positions.get(node)?.start
      unmanaged = tag === 'scroll-view' && !body
    }
  }
  return { horizontal, unmanaged, body }
}

export function readNativeOffset(
  event: ScrollEvent,
  surfaceId: string,
  surfaceHeight: number
) {
  const { target, currentTarget } = event
  const value = event.detail?.scrollTop
  // A bubbling scroll from the business ScrollView never moves the panel.
  if (
    target &&
    ((target.id && target.id !== surfaceId) ||
      (target.uid != null &&
        currentTarget &&
        currentTarget.uid != null &&
        target.uid !== currentTarget.uid))
  ) {
    return undefined
  }
  if (value != null && Number.isFinite(value)) {
    return Math.max(0, Math.min(surfaceHeight, value))
  }
  return undefined
}
