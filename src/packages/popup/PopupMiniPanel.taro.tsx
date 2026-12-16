import React, { useEffect, useMemo, useRef, useState } from 'react'
import Taro from '@tarojs/taro'
import { ScrollView, Swiper, View } from '@tarojs/components'
import type { ITouchEvent, CommonEventFunction } from '@tarojs/components'
import classNames from 'classnames'
import {
  heightConstraint,
  getTouchPanelLayout,
  awaitingDirection,
  usePopupGestures,
} from './utils'
import type { TouchOrigin, PopupGesturePanelProps } from './utils'
import {
  mapPopupScrollViews,
  getTouchScrollProps,
} from './popupScrollView.taro'
import type { PopupScrollViewProps } from './popupScrollView.taro'
import { useUuid } from '@/hooks/use-uuid'

// 小程序冒泡时 Taro 会为每层创建事件，原始触摸时间才是同一次按下的时间。
function touchTime(event: ITouchEvent) {
  return (
    (event as ITouchEvent & { mpEvent?: { timeStamp?: number } }).mpEvent
      ?.timeStamp ?? event.timeStamp
  )
}

type ListOrigin = TouchOrigin & { selector?: string; marker?: boolean }
type Start = (event: ITouchEvent) => ListOrigin

function selectList(
  query: ReturnType<typeof Taro.createSelectorQuery>,
  selector: string
) {
  const list = query.select(selector)
  if (list.fields) list.fields({ size: true, rect: true, scrollOffset: true })
  else list.boundingClientRect()
}

type MiniScrollOptions = {
  tops: Map<string, number>
  locked: boolean
  measure: boolean
  base: number
  expandable?: boolean
  start: Start
}
const MiniScrollContext = React.createContext<MiniScrollOptions | null>(null)

// 让 React 维护列表的身份。直接复用业务 ScrollView，不增加宿主节点。
function MiniScrollView({
  child,
}: {
  child: React.ReactElement<PopupScrollViewProps>
}) {
  const { start, tops, locked, measure, base, expandable } =
    React.useContext(MiniScrollContext)!
  const { props } = child
  const selector = `nut-popup-list-${useUuid()}`
  const managed = props.scrollY && !props.scrollX
  const [needsEnd, setNeedsEnd] = useState(false)
  const afterScroll = useRef<() => void>()
  const { forward, backward, onScroll } = getTouchScrollProps(
    props,
    selector,
    tops,
    () => afterScroll.current?.()
  )
  const checkEnd = expandable && forward
  const marker = checkEnd && needsEnd
  useEffect(
    () => () => {
      tops.delete(selector)
    },
    [selector, tops, managed]
  )
  useEffect(() => {
    if (!measure || !managed) return
    let version = 0
    let timer: ReturnType<typeof setTimeout>
    function read() {
      const request = version
      const query = Taro.createSelectorQuery()
      selectList(query, `.${selector}`)
      query.exec(([rect]) => {
        if (request !== version || !rect) return
        if (Number.isFinite(rect.scrollTop)) tops.set(selector, rect.scrollTop)
        if (checkEnd) setNeedsEnd(!Number.isFinite(rect.scrollHeight))
      })
    }
    Taro.nextTick(() => {
      if (!version) read()
    })
    // 微信最后一帧 scroll 可能早于惯性终点。只校准这一个列表，旧查询不能覆盖新位置。
    afterScroll.current = () => {
      version++
      clearTimeout(timer)
      timer = setTimeout(read, 64)
    }
    return () => {
      version++
      clearTimeout(timer)
      afterScroll.current = undefined
    }
  }, [measure, managed, selector, tops, props.scrollTop, base, checkEnd])

  if (!managed) return child
  return React.cloneElement(child, {
    className: classNames(props.className, selector),
    scrollY: !locked,
    onScroll,
    children: (
      <>
        {props.children}
        {marker && <View className={`${selector}-end`} style={{ height: 0 }} />}
      </>
    ),
    onTouchStart(event) {
      const current = start(event)
      current.selector = `.${selector}`
      current.marker = marker
      current.body = {
        top: tops.get(selector) ?? props.scrollTop ?? 0,
        forward,
        backward,
      }
      props.onTouchStart?.(event)
    },
  })
}

export function PopupMiniPanel(
  props: PopupGesturePanelProps & {
    readViewport: () => {
      width: number
      height: number
      ratio: number
      length: (px: number) => string
    }
  }
) {
  const { options, header, visible, readViewport } = props
  const { children, expandable, lockScroll } = options
  const panelId = `nut-popup-gesture-${useUuid()}`
  const [viewport, setViewport] = useState(readViewport)
  Taro.useResize?.(() => setViewport(readViewport()))
  const [tops] = useState(() => new Map<string, number>())
  const gesture = usePopupGestures(props, {
    ...viewport,
    nextTick: Taro.nextTick,
    measureOnPress: true,
    tops,
  })
  const {
    session,
    full,
    base,
    vertical,
    bodyLocked: locked,
    measured,
    measuring,
    watchPanel,
    updateDock,
  } = gesture
  const measure = vertical && visible && measured
  // 业务内容改变只影响自适应面板。固定高度在初次布局和视口变化时校准。
  const watchContent =
    watchPanel && heightConstraint(props.style.height, full, 1) == null
  const autoChildren = watchContent && children
  const autoHeader = watchContent && header
  useEffect(() => {
    if (!measuring && !watchPanel) return
    let active = true
    Taro.nextTick(() => {
      if (!active) return
      const query = Taro.createSelectorQuery()
      query.select(`#${panelId}`).boundingClientRect()
      query.exec(([panel]) => {
        if (active) updateDock(Number(panel?.height))
      })
    })
    return () => {
      active = false
    }
  }, [panelId, measuring, watchPanel, updateDock, autoChildren, autoHeader])

  const touch = useMemo(createTouchOrigin, [])
  // 锁定、解锁和校准只影响列表，不重新遍历业务子树。
  const config = useMemo(
    () => ({
      tops,
      locked,
      measure,
      base,
      expandable,
      start: touch.touchOrigin,
    }),
    [tops, locked, measure, base, expandable, touch]
  )
  const content = useMemo(
    () =>
      mapPopupScrollViews(
        children,
        (child) => (
          <MiniScrollView key={child.key ?? undefined} child={child} />
        ),
        touch.markHorizontal
      ),
    [children, touch]
  )
  const body = (
    <MiniScrollContext.Provider value={config}>
      {content}
    </MiniScrollContext.Provider>
  )

  function startTouch(event: ITouchEvent) {
    const start = gesture.startTouch(
      event,
      () => touch.origin(event),
      touchTime(event)
    )
    if (!start) return
    const { track } = start
    const { selector, marker, body } = start.origin
    const checkEnd = expandable && body?.forward && selector
    if (!watchPanel && !checkEnd) return
    const query = Taro.createSelectorQuery()
    query.select(`#${panelId}`).boundingClientRect()
    if (checkEnd) {
      selectList(query, selector)
      if (marker) query.select(`${selector}-end`).boundingClientRect()
    }
    query.exec(([panel, rect, endRect]) => {
      if (session.touch !== track) return
      const height = Number(panel?.height)
      // 已经开始拖动时只修正本次关闭阈值，不能改变位移基准。
      if (watchPanel && Number.isFinite(height) && height > 0)
        track.closeHeight = Math.min(full, height)
      if (!awaitingDirection(track)) return
      if (body) {
        // 查询期间正文可能已滚动，边界仍按按下时的位置判断。
        const total =
          rect?.scrollHeight ??
          (endRect && rect
            ? endRect.bottom - rect.top + (rect.scrollTop ?? body.top)
            : undefined)
        body.remaining =
          rect && total != null ? total - rect.height - body.top : Infinity
      }
      if (track.pendingUp) gesture.followTouch(track, track.pendingUp)
      else if (watchPanel) updateDock(height)
    })
  }

  const touchHandlers = {
    onTouchStart: startTouch as CommonEventFunction,
    onTouchMove: ((event: ITouchEvent) =>
      gesture.moveTouch(event, touchTime(event))) as CommonEventFunction,
    onTouchEnd: ((event: ITouchEvent) =>
      gesture.endTouch(event, touchTime(event))) as CommonEventFunction,
    onTouchCancel: () => gesture.cancelTouch(),
  }

  if (!gesture.mounted) return null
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
        id={`${panelId}-surface`}
        catchMove={lockScroll}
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
          {...touchHandlers}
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

function createTouchOrigin() {
  let start: (ListOrigin & { time: number }) | undefined
  // 同一次冒泡分别补充横向控件和纵向列表信息，嵌套顺序不影响手势归属。
  function touchOrigin(event: ITouchEvent) {
    const time = touchTime(event)
    if (!start || start.time !== time) start = { time }
    return start
  }

  // 小程序的事件目标不含 DOM 祖先链，保留业务监听并让事件继续冒泡。
  function markHorizontal(node: React.ReactElement<PopupScrollViewProps>) {
    const { type, props } = node
    if (
      (type === ScrollView && props.scrollX) ||
      (type === Swiper && !props.vertical) ||
      (type === View &&
        ['auto', 'scroll'].includes(props.style?.overflowX ?? ''))
    ) {
      return React.cloneElement(node, {
        onTouchStart(event) {
          touchOrigin(event).horizontal = true
          props.onTouchStart?.(event)
        },
      })
    }
    return node
  }

  function origin(event: ITouchEvent): ListOrigin {
    const current = start
    start = undefined
    return current?.time === touchTime(event) ? current : {}
  }

  return { touchOrigin, markHorizontal, origin }
}
