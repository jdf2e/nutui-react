import React from 'react'
import classNames from 'classnames'
import { ScrollView, View } from '@tarojs/components'
import type { ITouchEvent } from '@tarojs/components'

export type ScrollEvent = {
  target?: { id?: string; uid?: string | number }
  currentTarget?: { id?: string; uid?: string | number }
  detail?: { scrollTop?: number; scrollHeight?: number }
}
type BodyScrollProps = {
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
export type BodyPosition = {
  top: number
  remaining?: number
  forward: boolean
  backward: boolean
}
type BodyState = { top?: number; scrollHeight?: number; start?: BodyPosition }
export type BodyRegistry = {
  nodes: WeakMap<object, BodyState>
  tops: Map<string, number>
}
type TouchNode = {
  uid?: string | number
  tagName?: string
  nodeName?: string
  props?: { scrollX?: boolean }
  getAttribute?: (name: string) => unknown
  querySelectorAll?: (selector: string) => ArrayLike<TouchNode>
  getBoundingClientRect?: () => DOMRect
  scrollTop?: number
  scrollHeight?: number
  clientHeight?: number
  offsetHeight?: number
  parentNode?: TouchNode
}

type BodyScrollOptions = {
  platform: string
  locked: boolean
  closeOnSwipeRight: boolean
  positions?: BodyRegistry & { paths: Set<string> }
}

// 鸿蒙 ScrollView 按事件类型订阅后才向上冒泡，面板需要收到完整的触摸序列。
const bubbleTouch = () => {}

// 只遍历原生容器和 Fragment，业务组件内部的滚动交给它自己处理。
export function applyBodyScrollOptions(
  children: React.ReactNode,
  options: BodyScrollOptions,
  parent = ''
): React.ReactNode {
  const { platform, locked, closeOnSwipeRight, positions } = options
  return React.Children.map(children, (child, index) => {
    if (!React.isValidElement<BodyScrollProps>(child)) return child
    const props = child.props
    const path = `${parent}/${child.key == null ? index : `$${child.key}`}`
    if (child.type === ScrollView && props.scrollY) {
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
          const total =
            node.scrollHeight || (platform === 'harmony' && state.scrollHeight)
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
    if (
      (child.type === React.Fragment || child.type === View) &&
      props.children
    ) {
      return React.cloneElement(
        child,
        {},
        applyBodyScrollOptions(props.children, options, path)
      )
    }
    return child
  })
}

function touchTag(node: TouchNode) {
  return (node.tagName || node.nodeName || '').toLowerCase()
}

function isHorizontal(node: TouchNode, tag = touchTag(node)) {
  if (tag === 'swiper') return true
  if (tag !== 'scrollview' && tag !== 'scroll-view') return false
  // Dynamic 的 getAttribute 返回字符串，鸿蒙返回布尔值。
  const scrollX = node.props?.scrollX ?? node.getAttribute?.('scrollX')
  return scrollX === true || scrollX === 'true'
}

// 鸿蒙可能把 touchstart 发给订阅事件的外层列表。client 坐标相对该节点，
// 只在起手时查它内部的横向区域，避免把同一列表里的普通行也排除掉。
function hitsHorizontalChild(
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

export function readTouchOrigin(
  event: ITouchEvent,
  positions: WeakMap<object, BodyState>,
  checkChildren: boolean
) {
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
