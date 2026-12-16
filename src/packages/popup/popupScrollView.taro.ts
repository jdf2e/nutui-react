import React from 'react'
import { ScrollView, View } from '@tarojs/components'
import type { ITouchEvent } from '@tarojs/components'

export type PopupScrollEvent = {
  target?: { id?: string; uid?: string | number }
  currentTarget?: { id?: string; uid?: string | number }
  detail?: { scrollTop?: number; scrollHeight?: number }
}

export type PopupScrollViewProps = {
  children?: React.ReactNode
  bounces?: boolean
  scrollY?: boolean
  scrollX?: boolean
  className?: string
  nestedScroll?: boolean
  scrollTop?: number
  onScroll?: (event: PopupScrollEvent) => void
  scrollForward?: string
  scrollBackward?: string
  onTouchStart?: (event: ITouchEvent) => void
  onTouchMove?: (event: ITouchEvent) => void
  onTouchEnd?: (event: ITouchEvent) => void
  onTouchCancel?: (event: ITouchEvent) => void
  vertical?: boolean
  style?: React.CSSProperties
}

// H5 和小程序用同一套方向限制和滚动位置记录，均保留业务监听。
export function getTouchScrollProps(
  props: PopupScrollViewProps,
  path: string,
  tops: Map<string, number>,
  sync?: () => void
) {
  return {
    forward: props.nestedScroll !== false && props.scrollForward !== 'selfOnly',
    backward:
      props.nestedScroll !== false && props.scrollBackward !== 'selfOnly',
    onScroll(event: PopupScrollEvent) {
      const { scrollTop } = event.detail ?? {}
      if (typeof scrollTop === 'number') tops.set(path, scrollTop)
      sync?.()
      props.onScroll?.(event)
    },
  }
}

type List = React.ReactElement<PopupScrollViewProps>
type Visit = (child: List, path: string) => React.ReactNode

// 只接管首层纵向列表。小程序还需在同一遍历中标记横向控件，保留嵌套的纵向列表。
export function mapPopupScrollViews(
  children: React.ReactNode,
  wrap: Visit,
  mark?: (child: List) => List
) {
  function visit(
    child: React.ReactNode,
    path: string,
    insideList: boolean,
    horizontal: boolean,
    index = 0
  ): React.ReactNode {
    // 数组始终使用同一套 React key 规则，不能在原数组和 Children.map 的结果间切换。
    if (Array.isArray(child)) {
      return React.Children.map(child, (node, i) =>
        visit(node, path, insideList, horizontal, i)
      )
    }
    if (!React.isValidElement<PopupScrollViewProps>(child)) return child
    // 小程序使用列表自己的选择器。其他端只在需要追踪列表位置时构造路径。
    if (!mark) {
      const key = child.key == null ? index : `$${child.key}`
      path = `${path}/${key}`
    }
    const { type, props } = child
    const list = type === ScrollView
    if (list && !mark) return wrap(child, path)
    let next = mark && !horizontal ? mark(child) : child
    // 横向祖先已负责标记，子节点仍需保持相同的 key。
    const marked = horizontal || next !== child
    if ((list || type === View || type === React.Fragment) && props.children) {
      const nested = visit(props.children, path, insideList || list, marked)
      if (nested !== props.children)
        next = React.cloneElement(next, { children: nested })
    }
    return list && !insideList ? wrap(next, path) : next
  }
  return visit(children, '', false, false)
}
