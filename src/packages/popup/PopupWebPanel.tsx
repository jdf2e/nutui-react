import React, { useEffect, useRef, useState } from 'react'
import { getScrollParent } from '@/utils/get-scroll-parent'
import {
  getTouchPanelLayout,
  heightConstraint,
  popupScrollTolerance,
  usePopupGestures,
} from './utils'
import type { PopupGesturePanelProps, TouchOrigin } from './utils'

function readWindow() {
  return typeof window === 'undefined'
    ? { width: 0, height: 0 }
    : { width: window.innerWidth, height: window.innerHeight }
}

function nextFrame(callback: () => void) {
  requestAnimationFrame(callback)
}

export function PopupWebPanel(
  props: PopupGesturePanelProps & { panelRef: React.RefObject<HTMLDivElement> }
) {
  const {
    visible,
    panelRef,
    header,
    options: { children: body },
  } = props
  const [viewport, setViewport] = useState(readWindow)
  useEffect(() => {
    if (!visible) return
    const resize = () => setViewport(readWindow())
    resize()
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [visible])

  const gesture = usePopupGestures(props, {
    ...viewport,
    ratio: 1,
    length: (px) => `${px}px`,
    browser: true,
    nextTick: nextFrame,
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
    panelRef,
    mounted,
    vertical,
    moveTouch
  )
  const watchContent =
    watchPanel &&
    typeof ResizeObserver === 'undefined' &&
    heightConstraint(panel.height, full, 1) == null
  const autoChildren = watchContent && body
  const autoHeader = watchContent && header
  useEffect(() => {
    if (!measuring && !watchPanel) return
    const observer = measureWebPanel(panelRef, measuring, updateDock)
    return () => observer?.disconnect()
  }, [panelRef, measuring, watchPanel, updateDock, autoChildren, autoHeader])

  if (!mounted) return null
  const layout = getTouchPanelLayout(gesture, visible)
  const { top, onClick } = props.options
  return (
    <>
      {top && layout.top && (
        <div className="nut-popup-gesture-top" style={layout.top}>
          {top}
        </div>
      )}
      <div
        className="nut-popup-gesture-surface"
        style={layout.surface}
        onTouchStart={stopTouch}
        onTouchMove={stopTouch}
        onTouchEnd={stopTouch}
        onTouchCancel={stopTouch}
      >
        <div
          role="dialog"
          aria-label={props.ariaLabel}
          className={`${props.className} nut-popup-gesture-panel`}
          style={layout.panel}
          onClick={onClick}
          ref={panelRef}
          onTouchStart={(event) =>
            gesture.startTouch(event, (side) => ({
              ...origin(event.target as Node, side),
              hasScrolledBody,
            }))
          }
          onTouchEnd={(event) => gesture.endTouch(event)}
          onTouchCancel={() => gesture.cancelTouch()}
        >
          <div className="nut-popup-gesture-content">
            {header && <div className="nut-popup-gesture-header">{header}</div>}
            <div className="nut-popup-gesture-body">{body}</div>
          </div>
        </div>
      </div>
    </>
  )
}

function stopTouch(event: { stopPropagation: () => void }) {
  event.stopPropagation()
}

// Portal 可能位于应用根节点之外，直接测量已挂载的面板。
function measureWebPanel(
  root: Root,
  measuring: boolean,
  update: (height: number) => void
) {
  const panel = root.current
  const read = () => update(panel?.getBoundingClientRect().height ?? 0)
  if (!measuring && panel && typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(read)
    observer.observe(panel)
    return observer
  }
  read()
}

type Root = React.RefObject<HTMLDivElement>
function usePopupWebPan(
  panel: Root,
  mounted: boolean,
  vertical: boolean,
  move: (event: TouchEvent) => void
) {
  const [scrolled] = useState(() => new Set<Element>())
  function origin(source: Node, inSwipeArea: boolean): TouchOrigin {
    if (!vertical && !inSwipeArea) return {}
    const root = panel.current
    const target =
      source.nodeType === 1 ? (source as Element) : source.parentElement
    const node = getScrollParent(target, root)
    const scroll = node && node !== root && 'scrollTop' in node ? node : null
    // 列表内的纵滑由列表位置决定，只有侧滑候选才需要再检查横向控件。
    let horizontal = false
    for (
      let el = target;
      el && el !== root && (inSwipeArea || !scroll);
      el = el.parentElement
    ) {
      if (
        el.matches('.nut-swiper-canmove-horizontal') ||
        (el.scrollWidth > el.clientWidth &&
          /^(auto|scroll|overlay)$/.test(window.getComputedStyle(el).overflowX))
      ) {
        horizontal = true
        break
      }
    }
    if (!scroll) return { horizontal }
    return {
      horizontal,
      body: {
        top: scroll.scrollTop,
        remaining: scroll.scrollHeight - scroll.clientHeight - scroll.scrollTop,
        forward: true,
        backward: true,
      },
    }
  }
  // React 委托监听可能是 passive，面板接管时需允许阻止默认滚动。
  const moveRef = useRef(move)
  moveRef.current = move
  useEffect(() => {
    if (!mounted) return
    const node = panel.current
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
    const root = panel.current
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
