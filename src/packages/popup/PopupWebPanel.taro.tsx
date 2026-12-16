import React, { useMemo, useRef, useState, useEffect } from 'react'
import { View } from '@tarojs/components'
import type { ITouchEvent } from '@tarojs/components'
import Taro from '@tarojs/taro'
import classNames from 'classnames'
import { useUuid } from '@/hooks/use-uuid'
import { useLockScrollTaro } from '@/hooks/taro/use-lock-scoll'
import { getScrollParent } from '@/utils/get-scroll-parent'
import {
  getTouchPanelLayout,
  heightConstraint,
  popupScrollTolerance,
  usePopupGestures,
} from './utils'
import type { PopupGesturePanelProps, TouchOrigin } from './utils'
import {
  mapPopupScrollViews,
  getTouchScrollProps,
} from './popupScrollView.taro'

export function PopupWebPanel(
  props: PopupGesturePanelProps & {
    readViewport: () => { width: number; height: number }
  }
) {
  const { visible, options, readViewport, header } = props
  const { children, lockScroll } = options
  const [viewport, setViewport] = useState(readViewport)
  Taro.useResize?.(() => setViewport(readViewport()))
  const panelId = `nut-popup-gesture-${useUuid()}`
  const [tops] = useState(() => new Map<string, number>())
  const selector = `${panelId}-list`
  const panelRef = useLockScrollTaro(visible && !!lockScroll)
  const { body, paths } = useMemo(() => {
    const paths = new Set<string>()
    const body = mapPopupScrollViews(children, (child, path) => {
      const props = child.props
      if (!props.scrollY || props.scrollX) return child
      paths.add(path)
      const { forward, backward, onScroll } = getTouchScrollProps(
        props,
        path,
        tops
      )
      // H5 的 React ScrollView 不透传 touchstart，使用实际滚动节点上的标记读取方向限制。
      const className = classNames(
        props.className,
        selector,
        !forward && 'nut-popup-no-expand',
        !backward && 'nut-popup-no-pull'
      )
      return React.cloneElement(child, { className, onScroll })
    })
    return { body, paths }
  }, [children, selector, tops])

  useEffect(() => {
    tops.forEach((_, path) => {
      if (!paths.has(path)) tops.delete(path)
    })
  }, [tops, paths])

  const nextTick = Taro.nextTick
  const gesture = usePopupGestures(props, {
    ...viewport,
    ratio: 1,
    length: (px) => `${px}px`,
    browser: true,
    nextTick,
    tops,
  })
  const {
    mounted,
    vertical,
    moveTouch,
    measuring,
    watchPanel,
    updateDock,
    panel,
    full,
  } = gesture
  const { origin, hasScrolledBody } = usePopupWebPan(
    panelId,
    mounted,
    vertical,
    moveTouch,
    selector
  )
  const watchContent =
    watchPanel &&
    typeof ResizeObserver === 'undefined' &&
    heightConstraint(panel.height, full, 1) == null
  useEffect(() => {
    if (!mounted) tops.clear()
  }, [mounted, tops])
  const autoChildren = watchContent && body
  const autoHeader = watchContent && header
  useEffect(() => {
    if (!measuring && !watchPanel) return
    let active = true
    let observer: ResizeObserver | undefined
    const measure = () => {
      if (active) observer = measureWebPanel(panelId, measuring, updateDock)
    }
    // Taro View 需要等待宿主完成渲染。
    nextTick(measure)
    return () => {
      active = false
      observer?.disconnect()
    }
  }, [
    panelId,
    nextTick,
    measuring,
    watchPanel,
    updateDock,
    autoChildren,
    autoHeader,
  ])

  if (!mounted) return null
  const layout = getTouchPanelLayout(gesture, visible)
  const { top, onClick } = props.options
  return (
    <>
      {top && layout.top && (
        <View className="nut-popup-gesture-top" style={layout.top}>
          {top}
        </View>
      )}
      <View
        className="nut-popup-gesture-surface"
        style={layout.surface}
        onTouchStart={stopTouch}
        onTouchMove={stopTouch}
        onTouchEnd={stopTouch}
        onTouchCancel={stopTouch}
      >
        <View
          id={panelId}
          ariaRole="dialog"
          ariaLabel={props.ariaLabel}
          className={`${props.className} nut-popup-gesture-panel`}
          style={layout.panel}
          onClick={onClick}
          ref={panelRef}
          onTouchStart={(event) =>
            gesture.startTouch(event as ITouchEvent, (side) => ({
              ...origin(event.target as unknown as Node, side),
              hasScrolledBody,
            }))
          }
          onTouchEnd={(event) => gesture.endTouch(event as ITouchEvent)}
          onTouchCancel={() => gesture.cancelTouch()}
        >
          <View className="nut-popup-gesture-content">
            {header && (
              <View className="nut-popup-gesture-header">{header}</View>
            )}
            <View className="nut-popup-gesture-body">{body}</View>
          </View>
        </View>
      </View>
    </>
  )
}

function stopTouch(event: { stopPropagation: () => void }) {
  event.stopPropagation()
}

// Portal 可能位于应用根节点之外，直接测量已挂载的面板。
function measureWebPanel(
  root: string,
  measuring: boolean,
  update: (height: number) => void
) {
  const panel = document.getElementById(root)
  const read = () => update(panel?.getBoundingClientRect().height ?? 0)
  if (!measuring && panel && typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(read)
    observer.observe(panel)
    return observer
  }
  read()
}

function usePopupWebPan(
  panel: string,
  mounted: boolean,
  vertical: boolean,
  move: (event: TouchEvent) => void,
  selector: string
) {
  const [scrolled] = useState(() => new Set<Element>())
  function origin(source: Node, inSwipeArea: boolean): TouchOrigin {
    if (!vertical && !inSwipeArea) return {}
    const root = document.getElementById(panel)
    const target =
      source.nodeType === 1 ? (source as Element) : source.parentElement
    const list = target?.closest(`.${selector}`)
    const node = getScrollParent(target, root)
    const scroll = node && node !== root && 'scrollTop' in node ? node : null
    // 列表内的纵滑由列表位置决定，只有侧滑候选才需要再检查横向控件。
    let horizontal = false
    for (
      let el = target;
      el && el !== root && (inSwipeArea || (!list && !scroll));
      el = el.parentElement
    ) {
      if (
        el.matches(
          '.taro-scroll-view__scroll-x, taro-swiper-core, .swiper-container-wrapper'
        ) ||
        (el.scrollWidth > el.clientWidth &&
          /^(auto|scroll|overlay)$/.test(window.getComputedStyle(el).overflowX))
      ) {
        horizontal = true
        break
      }
    }
    if (!scroll && !list) return { horizontal }
    return {
      horizontal,
      body: {
        top: scroll?.scrollTop ?? 0,
        remaining: scroll
          ? scroll.scrollHeight - scroll.clientHeight - scroll.scrollTop
          : 0,
        forward: !list?.classList.contains('nut-popup-no-expand'),
        backward: !list?.classList.contains('nut-popup-no-pull'),
      },
    }
  }
  // H5 ScrollView 会阻止 touchmove 冒泡，且 React 委托监听可能是 passive。
  const moveRef = useRef(move)
  moveRef.current = move
  useEffect(() => {
    if (!mounted) return
    const node = document.getElementById(panel)
    if (!node) return
    const move = (event: TouchEvent) => moveRef.current(event)
    const scroll = (event: Event) => {
      const target = event.target as Element
      if (target.scrollTop > popupScrollTolerance) scrolled.add(target)
      else scrolled.delete(target)
    }
    node.addEventListener('touchmove', move, { passive: false, capture: true })
    node.addEventListener('scroll', scroll, true)
    return () => {
      node.removeEventListener('touchmove', move, true)
      node.removeEventListener('scroll', scroll, true)
      scrolled.clear()
    }
  }, [mounted, panel, scrolled])

  // 标题起手时，普通 DOM 滚动容器不在触点的祖先链上。
  function hasScrolledBody() {
    if (!scrolled.size) return false
    const root = document.getElementById(panel)
    scrolled.forEach((node) => {
      if (
        !root?.contains(node) ||
        node.scrollTop <= popupScrollTolerance ||
        getScrollParent(node, root) !== node
      )
        scrolled.delete(node)
    })
    return scrolled.size > 0
  }

  return { origin, hasScrolledBody }
}
