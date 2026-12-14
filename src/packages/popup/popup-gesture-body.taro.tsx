import React from 'react'
import classNames from 'classnames'
import { ScrollView, View } from '@tarojs/components'
import type { ITouchEvent } from '@tarojs/components'
import { usesDirectSurface } from './popup-viewport.taro'

export type ScrollEvent = {
  target?: { id?: string; uid?: string | number }
  currentTarget?: { id?: string; uid?: string | number }
  detail?: { scrollTop?: number; scrollHeight?: number }
}
type BodyScrollProps = {
  nestedScroll?: boolean
  scrollTop?: number
  onScroll?: (event: ScrollEvent) => void
  scrollForward?: string
  scrollBackward?: string
  onTouchStart?: (event: ITouchEvent) => void
}
export type BodyLock = 'none' | 'disabled' | { range: string }
export type BodyPosition = {
  path: string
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
  scrollTop?: number
  scrollHeight?: number
  clientHeight?: number
  offsetHeight?: number
  parentNode?: TouchNode
}

// 只遍历原生容器和 Fragment，业务组件内部的滚动交给它自己处理。
export function applyBodyScrollOptions(
  children: React.ReactNode,
  platform: string,
  lock: BodyLock,
  positions?: BodyRegistry & { paths: Set<string> },
  parent = ''
): React.ReactNode {
  return React.Children.map(children, (child, index) => {
    if (
      !React.isValidElement<
        BodyScrollProps & {
          children?: React.ReactNode
          bounces?: boolean
          scrollY?: boolean
          scrollX?: boolean
          className?: string
        }
      >(child)
    ) {
      return child
    }
    const path = `${parent}/${child.key == null ? index : `$${child.key}`}`
    if (child.type === ScrollView && child.props.scrollY) {
      // 关闭 scrollY 后，容器可能丢失默认的纵向布局，用样式固定排列方向，避免正文变窄。
      const vertical = !child.props.scrollX
      const clamp = typeof lock === 'object' && lock.range === path
      if (vertical && child.props.nestedScroll) positions?.paths.add(path)
      return React.cloneElement(child, {
        ...(platform === 'ios' ? { bounces: false } : {}),
        ...(vertical
          ? {
              className: classNames(
                'nut-popup-gesture-scroll',
                child.props.className
              ),
              scrollY: lock !== 'disabled',
              ...(positions &&
                child.props.nestedScroll && {
                  ...(usesDirectSurface(platform) && { nestedScroll: false }),
                  // Android 在边缘回弹或切换 scrollY 后可能取消下一次触摸。
                  // 从顶部下拉时只限制内容高度，保留原生滚动和惯性。
                  ...(platform === 'android' &&
                    child.props.scrollBackward !== 'selfOnly' && {
                      bounces: false,
                      children: (
                        <View
                          style={{
                            flexShrink: 0,
                            height: clamp ? '100%' : undefined,
                            overflow: clamp ? 'hidden' : undefined,
                          }}
                        >
                          {child.props.children}
                        </View>
                      ),
                    }),
                  onScroll(event: ScrollEvent) {
                    const node = event.currentTarget
                    const top = event.detail?.scrollTop
                    if (
                      node &&
                      typeof top === 'number' &&
                      Number.isFinite(top)
                    ) {
                      positions.tops.set(path, top)
                      positions.nodes.set(node, {
                        ...positions.nodes.get(node),
                        top,
                        scrollHeight: event.detail?.scrollHeight,
                      })
                    }
                    child.props.onScroll?.(event)
                  },
                  onTouchStart(event: ITouchEvent) {
                    const node = event.currentTarget as unknown as TouchNode
                    const { scrollTop } = node
                    const height = node.clientHeight || node.offsetHeight
                    const state = positions.nodes.get(node)
                    // 首次滚动前可能读不到内容高度。判断能否下拉只需要按下时的滚动位置。
                    const top =
                      typeof scrollTop === 'number' &&
                      Number.isFinite(scrollTop)
                        ? scrollTop
                        : (state?.top ?? child.props.scrollTop ?? 0)
                    // 鸿蒙需从滚动事件获取内容高度，滚动距离和可视高度都以 vp 为单位。
                    const scrollHeight =
                      node.scrollHeight ||
                      (platform === 'harmony' ? state?.scrollHeight : undefined)
                    const remaining =
                      height && scrollHeight && typeof scrollTop === 'number'
                        ? scrollHeight - height - scrollTop
                        : undefined
                    positions.tops.set(path, top)
                    positions.nodes.set(node, {
                      scrollHeight: state?.scrollHeight,
                      top,
                      start: {
                        path,
                        top,
                        remaining,
                        forward: child.props.scrollForward !== 'selfOnly',
                        backward: child.props.scrollBackward !== 'selfOnly',
                      },
                    })
                    child.props.onTouchStart?.(event)
                  },
                }),
            }
          : {}),
      })
    }
    if (
      (child.type === React.Fragment || child.type === View) &&
      child.props.children
    ) {
      return React.cloneElement(
        child,
        {},
        applyBodyScrollOptions(
          child.props.children,
          platform,
          lock,
          positions,
          path
        )
      )
    }
    return child
  })
}

export function readTouchOrigin(
  event: ITouchEvent,
  positions: WeakMap<object, BodyState>
) {
  let body: BodyPosition | undefined
  const boundary = event.currentTarget as unknown as TouchNode | undefined
  for (
    let node = event.target as unknown as TouchNode | undefined;
    node;
    node = node.parentNode
  ) {
    if (
      node === boundary ||
      (boundary?.uid != null && node.uid === boundary.uid)
    ) {
      break
    }
    const tag = (node.tagName || node.nodeName || '').toLowerCase()
    if (tag === 'swiper' || (tag === 'scroll-view' && node.props?.scrollX)) {
      return { horizontal: true }
    }
    // 没有记录起点的滚动容器自行处理拖动，避免面板抢走手势。
    const start = positions.get(node)?.start
    if (tag === 'scroll-view' && !start && !body) {
      return { unmanaged: true }
    }
    body ??= start
  }
  return { horizontal: false, body }
}
