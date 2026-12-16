import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import * as ReactDOM from 'react-dom'
import Taro from '@tarojs/taro'
import classNames from 'classnames'
import { ScrollView, View } from '@tarojs/components'
import type { ITouchEvent, CommonEventFunction } from '@tarojs/components'
import type { PopupPosition, TaroPopupProps } from '@/types'
import { useUuid } from '@/hooks/use-uuid'
import { mapPopupScrollViews } from './popupScrollView.taro'
import type {
  PopupScrollViewProps,
  PopupScrollEvent,
} from './popupScrollView.taro'
import {
  near,
  heightConstraint,
  percentageHeight,
  popupScrollTolerance,
  popupGestureSlop,
  awaitingDirection,
  usePopupGestures,
} from './utils'
import type { BodyPosition, TouchTrack, PopupGesturePanelProps } from './utils'

export function readNativeViewport(host: 'dynamic' | 'harmony') {
  // 原生宿主还需要 platform 和 lengthScaleRatio，窗口 API 不提供这两个字段。
  const {
    windowWidth,
    windowHeight,
    platform,
    safeArea,
    lengthScaleRatio = 1,
  } = Taro.getSystemInfoSync() as ReturnType<typeof Taro.getSystemInfoSync> & {
    lengthScaleRatio?: number
  }
  const ratio =
    Number.isFinite(lengthScaleRatio) && lengthScaleRatio > 0
      ? lengthScaleRatio
      : 1
  return {
    width: windowWidth,
    height: windowHeight,
    ratio,
    safeTop:
      safeArea && safeArea.bottom > safeArea.top
        ? Math.max(0, Math.min(windowHeight, safeArea.top))
        : 0,
    length: (px: number) => `${px / ratio}vp`,
    // 部分鸿蒙宿主上报 ohos，操作系统名称只用于区分 Dynamic 两端。
    platform: host === 'harmony' ? host : String(platform).toLowerCase(),
  }
}

export function DynamicResize({
  onResize,
}: {
  onResize: (edge?: ReturnType<typeof readNativeViewport>) => void
}) {
  Taro.useResize?.(() => onResize(readNativeViewport('dynamic')))
  // 切到自定义 top 时停止监听，重新启用时不能沿用上次窗口尺寸。
  useEffect(() => () => onResize(), [onResize])
  return null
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

const stopTouch: CommonEventFunction = (event) => event.stopPropagation()
const stopTouches = {
  onTouchStart: stopTouch,
  onTouchMove: stopTouch,
  onTouchEnd: stopTouch,
  onTouchCancel: stopTouch,
}

// 原生 ScrollView 与 JS 同时接收手势，交接时同步锁定两层。部分宿主不提供 flushSync。
function commitOwnership(update: () => void) {
  if (typeof ReactDOM.flushSync === 'function') ReactDOM.flushSync(update)
  else update()
}

type PopupNativePanelProps = PopupGesturePanelProps & {
  readViewport: () => ReturnType<typeof readNativeViewport>
  options: TaroPopupProps
  mask?: React.ReactNode
  maskZIndex?: number
  onMaskClick?: (event: ITouchEvent) => void
}

function readPopupHeight(
  id: string,
  onMeasure: (height: number, hostHeight?: number, topHeight?: number) => void,
  hostId?: string,
  topId?: string
) {
  const query = Taro.createSelectorQuery()
  query.select(`#${id}`).boundingClientRect()
  if (hostId) query.select(`#${hostId}`).boundingClientRect()
  if (topId) query.select(`#${topId}`).boundingClientRect()
  query.exec(([rect, host, accessory]) =>
    onMeasure(
      Number(rect?.height),
      hostId ? host?.height : undefined,
      (hostId ? accessory : host)?.height
    )
  )
}

export function PopupNativePanel(props: PopupNativePanelProps) {
  const {
    readViewport,
    options,
    ariaLabel,
    header,
    className,
    style,
    visible,
    duration,
    mask,
    maskZIndex,
    onMaskClick,
  } = props
  const {
    children,
    top,
    destroyOnClose,
    onClick,
    expandable = false,
    closeOnPullDown = false,
    onReachTopChange,
  } = options
  const id = useUuid()
  const panelId = `nut-popup-gesture-${id}`
  const rootId = `${panelId}-root`
  const spacerId = `${panelId}-spacer`
  const surfaceId = `${panelId}-surface`

  const [viewport, setViewport] = useState<
    ReturnType<typeof readViewport> & { hostHeight?: number }
  >(readViewport)
  const { platform, length, ratio } = viewport
  const harmonyFrame = platform === 'harmony'
  const android = platform === 'android'
  const { hostHeight } = viewport
  const measureHost = harmonyFrame && hostHeight == null
  Taro.useResize?.(() => {
    setViewport(readViewport())
  })

  const direct = android || harmonyFrame
  const iosExpansion = platform === 'ios' && expandable
  const measureOnPress = harmonyFrame && expandable
  const [tops] = useState(() => new Map<string, number>())

  // iOS 限定停靠高度，鸿蒙只允许本次按住的正文向面板传递滚动。
  const [surface, setSurface] = useState<
    'paused' | { dock: number } | HarmonyHandoff
  >()
  const handoff =
    surface && surface !== 'paused' && 'path' in surface ? surface : undefined
  const [topHeight, setTopHeight] = useState(0)
  const [nativeEnd, setNativeEnd] = useState<number>()
  const scroll = useRef<NativeScrollHandle | null>(null)
  const setScroll = useCallback((node: unknown) => {
    scroll.current = node as NativeScrollHandle | null
  }, [])
  // Android、鸿蒙以 scrollTop 驱动原生回位。先同步手指松开位置，
  // 再下发停靠点，避免连续两次设置相同 scrollTop 被渲染器忽略。
  useEffect(() => {
    if (nativeEnd != null && visible) setNativeEnd(undefined)
  }, [nativeEnd, visible])

  const controller = usePopupGestures(props, {
    width: viewport.width,
    height: hostHeight ?? viewport.height,
    ratio,
    length,
    nextTick: Taro.nextTick,
    measureOnPress,
    nested: true,
    tops,
    reset(opening) {
      setSurface(undefined)
      if (opening) setNativeEnd(undefined)
    },
    claim(lock) {
      commitOwnership(() => {
        setSurface('paused')
        lock()
      })
    },
    release() {
      if (handoff) commitOwnership(() => setSurface(undefined))
      else setSurface(undefined)
    },
    driver: direct
      ? undefined
      : {
          scrollTo(top, animated = false) {
            scroll.current?.scrollTo({ top, animated })
          },
          // iOS 超时只能补定位，触顶必须按实际滚动位置确认。
          reached(target) {
            if (!iosExpansion || !near(target, full)) return true
            const position = scroll.current?.scrollTop
            return near(
              position == null ? session.offset : position * ratio,
              full
            )
          },
          timeout: duration + 80,
        },
  })
  const {
    full,
    base,
    scale,
    surfaceHeight,
    phase,
    open,
    mounted,
    vertical,
    bodyLocked,
    layoutHeight,
    expanded,
    measuring,
    watchPanel,
    updateDock,
    frame: placement,
    panel: panelStyle,
    translate,
    session,
    setMotion,
    finishMotion,
    publish,
    setBodyLock,
    cancelTouch,
  } = controller
  const {
    body,
    paths,
    origin: readOrigin,
  } = usePopupNativeScroll({
    platform,
    activePath: handoff?.path,
    children,
    closeOnSwipeRight: options.closeOnSwipeRight,
    tops,
    vertical,
    locked: bodyLocked,
  })
  // 嵌套正文共用一个原生滚动范围。Android、鸿蒙的显隐与展开仍由
  // transform 控制，原生滚动只负责从当前高度向下的往返。
  // Android 关闭旧版 ScrollView 的纵向滚动后会拉伸子节点。保持 v2 的
  // 纵向布局，只在存在嵌套列表时把直接拖动交给原生层。
  const nativeDrag = !direct || paths.size > 0
  const nativeTop = !harmonyFrame && !!top
  const bounded = !mask
  const accessory = (bounded || (android && expandable)) && top
  const topId = accessory ? `${panelId}-top` : undefined
  // 只保留当前列表的位置，已移除的列表不能阻止标题区快甩。
  useEffect(() => {
    if (destroyOnClose && phase === 'hidden') tops.clear()
    else
      tops.forEach((_, path) => {
        if (!paths.has(path)) tops.delete(path)
      })
  }, [tops, paths, destroyOnClose, phase])

  const measure = useCallback(
    (value: number) => {
      if (measureHost) {
        setViewport((prev) => ({
          ...prev,
          hostHeight:
            Number.isFinite(value) && value > 0 ? Math.min(full, value) : full,
        }))
        return
      }
      // Dynamic 首帧可能只返回默认最小高度，稳定后尊重实际布局。
      const provisional =
        measuring &&
        !harmonyFrame &&
        percentageHeight(style.height, full) != null &&
        near(
          value,
          heightConstraint(style.minHeight, full, ratio) ?? full * 0.26
        )
      updateDock(provisional ? 0 : value)
    },
    [
      measureHost,
      full,
      measuring,
      harmonyFrame,
      style.height,
      style.minHeight,
      ratio,
      updateDock,
    ]
  )
  const { height } = style

  // Dynamic onLayout 与手势坐标同单位，只有 SelectorQuery 的 vp 需要换算。
  const layoutEvents =
    !harmonyFrame && watchPanel
      ? {
          onLayout: (event: { detail: { height: number } }) =>
            measure(event.detail?.height),
        }
      : undefined
  // 固定高度仍按实际布局校准停靠点，但正文更新不会改变面板高度。
  const watchContent =
    watchPanel && heightConstraint(height, full, ratio) == null
  const autoChildren = watchContent && children
  const autoHeader = watchContent && header

  useEffect(() => {
    if (!measuring && !watchPanel) return
    let active = true
    Taro.nextTick(() => {
      if (!active) return
      const onMeasure = (
        value?: number,
        hostHeight?: number,
        accessoryHeight?: number
      ) => {
        if (!active) return
        if (topId) setTopHeight((accessoryHeight ?? 0) * ratio)
        // 鸿蒙首帧可能还未扣除导航栏。同批校验窗口，尺寸变化时放弃旧布局的读数。
        const available = Math.min(viewport.height, (hostHeight ?? 0) * ratio)
        if (harmonyFrame && available > 0 && !near(available, full)) {
          setViewport((prev) => ({ ...prev, hostHeight: available }))
          return
        }
        measure(Number(value) * ratio)
      }
      readPopupHeight(
        measureHost ? surfaceId : panelId,
        onMeasure,
        harmonyFrame && !measureHost && (!bounded || measuring)
          ? surfaceId
          : undefined,
        topId
      )
    })
    return () => {
      active = false
    }
  }, [
    measuring,
    watchPanel,
    ratio,
    full,
    viewport.height,
    harmonyFrame,
    measureHost,
    surfaceId,
    panelId,
    autoChildren,
    autoHeader,
    bounded,
    topId,
    setTopHeight,
    accessory,
    measure,
  ])

  // iOS 的原生位置就是面板高度。另两端相对停靠点计算位移。
  function panelPosition(top: number) {
    return direct ? session.settled + top - surfaceHeight : top
  }

  // 原生下拉不改变正文视口，只按面板实际位置缩减顶部安全区。
  const followInset = expanded && viewport.safeTop > 0
  const [insetReduction, setInsetReduction] = useState(0)
  useEffect(() => {
    if (!followInset) setInsetReduction(0)
  }, [followInset])

  function reportTop(position: number) {
    if (followInset) {
      setInsetReduction(Math.min(viewport.safeTop, full - position))
    }
    controller.reportTop(position)
  }

  function handleScroll(event: PopupScrollEvent) {
    const next = readNativeOffset(event, surfaceId, surfaceHeight)
    if (next === undefined) {
      return
    }
    const track = session.touch
    if (
      track &&
      track.release === undefined &&
      track.end?.stopped &&
      !near(track.end.top, next)
    ) {
      track.end = undefined
    }
    if (direct) {
      if (open && !session.motion && (!track || track.nativePull)) {
        reportTop(panelPosition(next))
      }
      return
    }
    if (track?.nativePull && !session.motion) {
      session.offset = next
      reportTop(next)
      return
    }
    if (track && track.kind === 'side') return
    if (track && !session.motion) {
      if (track.body) return
      if (open && (track.kind === 'vertical' || track.kind === 'panel')) {
        if (
          track.kind === 'vertical' &&
          track.release === undefined &&
          !near(next, track.startOffset)
        ) {
          track.kind = 'panel'
          commitOwnership(() => setBodyLock('drag'))
        }
        if (!near(next, session.offset)) session.dragging = true
      }
    }
    if (insetReduction) setInsetReduction(0)
    publish(next)
    if (session.motion && near(next, session.motion.target)) {
      finishMotion()
    }
  }

  function settleVertical() {
    const track = session.touch
    const end = track?.end
    const position = end ? panelPosition(end.top) : session.offset
    if (track?.nativePull && end) {
      if (!direct) session.offset = position
      if (session.settled - position <= popupScrollTolerance) {
        session.dragging = false
        session.touch = undefined
        return
      }
      if (direct) setNativeEnd(end.top)
    }
    controller.settleVertical(position, direct && track?.nativePull)
  }

  function handleDragStart(event: PopupScrollEvent) {
    const next = readNativeOffset(event, surfaceId, surfaceHeight)
    if (next === undefined || !open) return
    const track = session.touch
    if (track && track.nativePull) {
      if (surface === 'paused') return
    } else if (
      direct ||
      (track &&
        (track.body || track.kind === 'blocked' || track.kind === 'side'))
    ) {
      return
    }
    setMotion()
    session.dragging = true
    if (!track || !track.nativePull) publish(next)
  }

  // 松手决定速度，原生终点决定位移。两个事件可以按任意顺序到达。
  function finishTouch(track: TouchTrack) {
    const { end, release } = track
    if (!end || release === undefined) return
    if (end.stopped && track.nativePull) {
      if (release === 'cancel') return
      // Android 轻点也会派发 dragStart。只有本次触摸确实移动，才能排除上次回弹的 scrollEnd。
      const dragged =
        track.kind === 'panel' ||
        track.kind === 'body' ||
        (release && release.y - track.start.y >= popupGestureSlop * scale)
      if (!dragged) return
      // scrollEnd 也可能是手指中途停住。等本轮原生事件派发完，优先使用 dragEnd。
      Taro.nextTick(() => {
        if (session.touch === track && track.end === end) settleVertical()
      })
    } else if (release !== 'cancel' || session.dragging) {
      // 取消触摸后，只有本次原生拖动的 dragStart 和 dragEnd 能确认位移。
      settleVertical()
    }
  }

  function finishVerticalDrag(event: PopupScrollEvent, stopped = false) {
    const next = readNativeOffset(event, surfaceId, surfaceHeight)
    const track = session.touch
    if (
      next === undefined ||
      !open ||
      (track && track.end && !track.end.stopped)
    ) {
      return
    }
    if (stopped && near(next, surfaceHeight)) setInsetReduction(0)
    // iOS 吸附可能缺少最后一帧 scroll，只接受当前停靠点的结束事件。
    if (
      stopped &&
      iosExpansion &&
      !track &&
      !session.dragging &&
      near(next, full) &&
      near(session.motion?.target ?? session.settled, full)
    ) {
      publish(next)
      finishMotion()
      return
    }
    if (!track || !track.nativePull) {
      if (direct) {
        // 只校正 Android 的原生惯性。鸿蒙会在回弹中上报松手位置。
        if (
          android &&
          stopped &&
          !track &&
          !session.motion &&
          !near(next, surfaceHeight)
        ) {
          setNativeEnd(next)
        }
        return
      }
      if (!session.dragging || (track && track.body)) return
      publish(next)
    }
    if (!track) {
      settleVertical()
      return
    }
    track.end = { top: next, stopped }
    finishTouch(track)
  }

  function startTouch(event: ITouchEvent) {
    const start = controller.startTouch(event, (inSwipeArea) => {
      const origin = readOrigin(event, inSwipeArea)
      // Android 标题允许外层接管，实际归属在判向时按 dragStart 确认。
      return {
        ...origin,
        nativePull:
          nativeDrag &&
          (origin.body
            ? origin.body.backward
            : android && !origin.horizontal && !origin.unmanaged),
      }
    })
    if (!start) return
    const { track } = start
    if (measureOnPress && watchPanel) {
      readPopupHeight(panelId, (height) => {
        if (session.touch === track && awaitingDirection(track))
          updateDock(height)
      })
    }
    if (nativeDrag) {
      // iOS 的侧滑候选必须允许纵拖，正文下拉时只允许滚回起始停靠点。
      commitOwnership(() => {
        if (track.nativePull)
          setSurface(
            direct ? start.origin.body?.handoff : { dock: session.settled }
          )
        else
          setSurface(
            direct || track.kind === 'blocked' || track.body
              ? 'paused'
              : undefined
          )
      })
    }
  }

  function moveTouch(event: ITouchEvent) {
    controller.moveTouch(event)
  }

  function endTouch(event: ITouchEvent) {
    const track = controller.endTouch(event, event.timeStamp, (current) => {
      // 离手时正文仍未到顶，后续惯性产生的 scrollEnd 不能用于结算面板。
      if (handoff && handoff.readTop() > popupScrollTolerance) return false
      return (
        current.nativePull ||
        (!direct &&
          (current.kind === 'vertical' || current.kind === 'panel') &&
          !current.body)
      )
    })
    if (track) finishTouch(track)
  }

  if (!mounted) return null

  // Taro View 的触摸属性声明为通用事件，宿主实际派发触摸事件。
  const touchHandlers = {
    onTouchStart: startTouch as CommonEventFunction,
    onTouchMove: moveTouch as CommonEventFunction,
    onTouchEnd: endTouch as CommonEventFunction,
    onTouchCancel: () => {
      // Android 可能先取消子节点触摸，再派发原生 dragStart。保留本次手势等待 dragEnd。
      const track = session.touch
      if (!track || track.release !== undefined) return
      if (
        android &&
        nativeDrag &&
        !track.body &&
        track.kind === 'pull' &&
        session.offset < track.startOffset
      ) {
        // 判向后才收到原生接管通知。撤销触摸位移，等配对的 dragStart / dragEnd。
        cancelTouch(false)
        session.touch = {
          ...track,
          kind: 'panel',
          nativePull: true,
          release: 'cancel',
        }
        return
      }
      if (android && track.nativePull) {
        track.release = 'cancel'
        finishTouch(track)
        return
      }
      cancelTouch()
    },
  }
  const surfaceProps: NativeSurfaceProps = {
    ...(!direct
      ? { ref: setScroll }
      : {
          scrollTop:
            measuring || phase === 'hidden' ? 0 : (nativeEnd ?? surfaceHeight),
          scrollWithAnimation:
            phase === 'open' && duration > 0 && nativeEnd == null,
        }),
    scrollY:
      nativeDrag &&
      vertical &&
      surface !== 'paused' &&
      (!direct || closeOnPullDown || layoutHeight > base),
    bounces: false,
    showScrollbar: false,
    version: 'v2',
    passthroughMode: 'blank-only',
    scrollInertia: false,
    onScroll:
      !direct || followInset || (expandable && onReachTopChange)
        ? handleScroll
        : undefined,
    onDragStart: handleDragStart,
    onDragEnd: finishVerticalDrag,
    onScrollEnd: (event) => finishVerticalDrag(event, true),
  }
  // iOS 正文拖动时只允许滚回当前停靠点。Android 开启展开时会滚到窗口高度，
  // 从面板下方的空白中分出挂件所需空间放在上方，保持总行程与百分比基准不变。
  const travel =
    surface && surface !== 'paused' && 'dock' in surface
      ? surface.dock
      : surfaceHeight
  const panelHeight = Math.max(base, layoutHeight)
  const space = Math.max(0, travel - panelHeight)
  const topSpace = android && topId ? Math.min(topHeight, space) : 0
  const remaining = space - topSpace
  const frameHeight =
    harmonyFrame && !expanded ? base : surfaceHeight - topSpace
  const surfaceMotion =
    direct && !measureHost ? translate(frameHeight) : undefined
  const topGap = Math.max(full - layoutHeight, insetReduction)
  const paddingTop = expandable ? Math.max(0, viewport.safeTop - topGap) : 0

  // 背景和自定义遮罩要直接接收面板外的点击，只有原生滚动层需要限制命中范围。
  const hitHeight =
    bounded && !measuring
      ? Math.min(full, panelHeight + (topId ? topHeight : 0))
      : full
  const frame = mask
    ? { ...placement, position: 'absolute' as const }
    : placement
  const { width, left } = placement
  const panelContent = (
    <View
      id={panelId}
      ariaRole="dialog"
      ariaLabel={ariaLabel}
      className={`${className} nut-popup-gesture-panel`}
      style={{
        ...panelStyle,
        ...(harmonyFrame && {
          position: 'absolute' as const,
          bottom: expanded ? 'auto' : 0,
          top: expanded ? 0 : 'auto',
        }),
      }}
      {...layoutEvents}
      onClick={onClick}
      {...touchHandlers}
    >
      <View
        className="nut-popup-gesture-content"
        style={{
          paddingTop: paddingTop ? length(paddingTop) : undefined,
        }}
      >
        {header && <View className="nut-popup-gesture-header">{header}</View>}
        <View className="nut-popup-gesture-body">{body}</View>
      </View>
    </View>
  )
  const panel = (
    <ScrollView
      id={surfaceId}
      className="nut-popup-gesture-surface"
      style={{
        ...(bounded ? { position: 'absolute' as const } : frame),
        ...surfaceMotion,
        height: harmonyFrame ? '100%' : length(full),
        opacity: measuring || phase === 'hidden' ? 0 : 1,
        display: !visible && phase === 'hidden' ? 'none' : undefined,
        pointerEvents: open ? 'auto' : 'none',
      }}
      {...surfaceProps}
      {...stopTouches}
    >
      {!harmonyFrame && (!measuring || topId) && (
        <View
          id={spacerId}
          className={
            nativeTop
              ? 'nut-popup-gesture-accessory'
              : 'nut-popup-gesture-spacer'
          }
          style={{ height: length(full + topSpace) }}
        >
          {nativeTop && <View id={topId}>{top}</View>}
        </View>
      )}
      {harmonyFrame ? (
        // 鸿蒙 ScrollView 的内容区没有确定高度。让原占位区包住真实面板，
        // 仍用窗口高度解析百分比。视口缩短了多少，就从占位中减去多少，
        // 使内容高度减去视口高度始终等于原生下拉行程。
        <View
          id={spacerId}
          style={{
            position: 'relative',
            width: '100%',
            height: measureHost ? 0 : length(full),
            marginTop: measuring
              ? 0
              : length(surfaceHeight - (full - hitHeight)),
            flexShrink: 0,
          }}
        >
          {top && (
            <View
              id={topId}
              className="nut-popup-gesture-top"
              style={{ position: 'absolute', bottom: length(frameHeight) }}
            >
              {top}
            </View>
          )}
          {panelContent}
        </View>
      ) : (
        panelContent
      )}
      {!harmonyFrame && expandable && !measuring && remaining > 0 && (
        <View
          className="nut-popup-gesture-spacer"
          style={{ height: length(remaining) }}
        />
      )}
    </ScrollView>
  )

  // 保持同一父节点，切换遮罩范围时不重建面板和业务内容。
  const modal = mask
    ? {
        id: rootId,
        className: 'nut-popup-modal',
        style: {
          zIndex: maskZIndex,
          display: !visible && phase === 'hidden' ? 'none' : undefined,
          pointerEvents: visible ? ('auto' as const) : ('none' as const),
        },
        ...stopTouches,
        onClick(event: ITouchEvent) {
          const target = event.target.id
          const gap =
            session.offset < full - popupScrollTolerance &&
            (target === surfaceId || target === spacerId)
          if (open && (target === rootId || gap)) {
            onMaskClick?.(event)
          }
        },
      }
    : undefined
  const bounds = bounded
    ? {
        ...frame,
        bottom: 0,
        left: left ?? 0,
        width: width ?? '100%',
        overflow: 'hidden' as const,
        height: measuring ? '100%' : length(hitHeight),
        display: !visible && phase === 'hidden' ? 'none' : undefined,
        pointerEvents: open ? ('auto' as const) : ('none' as const),
      }
    : undefined
  return (
    <View style={bounds} {...modal}>
      {mask}
      {panel}
    </View>
  )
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

// 鸿蒙部分版本只能从滚动事件读取内容高度，单位与可视区域一致，均为 vp。
function nativeScrollHeight(
  platform: string,
  height?: number,
  eventHeight?: number
) {
  return height || (platform === 'harmony' ? eventHeight : undefined)
}

// 鸿蒙 ScrollView 按事件类型订阅后才向上冒泡，面板需要收到完整的触摸序列。
const bubbleTouch = () => {}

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

type NativeScrollHandle = {
  readonly scrollTop?: number
  scrollTo: (options: { top: number; animated: boolean }) => void
}
// Taro 的标准类型未覆盖 Dynamic ScrollView v2 的扩展事件。
type NativeSurfaceProps = {
  ref?: (node: unknown) => void
  scrollTop?: number
  scrollWithAnimation?: boolean
  scrollY: boolean
  bounces: boolean
  showScrollbar: boolean
  version: 'v2'
  passthroughMode: 'blank-only'
  scrollInertia?: boolean
  onScroll?: (event: PopupScrollEvent) => void
  onDragStart: (event: PopupScrollEvent) => void
  onDragEnd: (event: PopupScrollEvent) => void
  onScrollEnd: (event: PopupScrollEvent) => void
}
type HarmonyHandoff = { path: string; readTop: () => number }
type BodyState = {
  top?: number
  scrollHeight?: number
  start?: BodyPosition & { handoff?: HarmonyHandoff }
}
type BodyRegistry = {
  nodes: WeakMap<object, BodyState>
  tops: Map<string, number>
}
type BodyScrollOptions = {
  platform: string
  activePath?: string
  locked: boolean
  closeOnSwipeRight: boolean
  positions?: BodyRegistry & { paths: Set<string> }
}

// Dynamic 与鸿蒙共用宿主嵌套滚动。保留列表原生惯性及业务回调。
function wrapNativeScroll(
  child: React.ReactElement<PopupScrollViewProps>,
  path: string,
  {
    platform,
    activePath,
    locked,
    closeOnSwipeRight,
    positions,
  }: BodyScrollOptions
) {
  const props = child.props
  const attrs: PopupScrollViewProps = {}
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
    if (backward) attrs.bounces = false
    // 默认下拉先滚正文，反向先复位面板。鸿蒙离手后只允许正文自行滚动。
    attrs.scrollForward = props.scrollForward ?? 'parentFirst'
    attrs.scrollBackward =
      platform === 'harmony' && activePath !== path
        ? 'selfOnly'
        : (props.scrollBackward ?? 'selfFirst')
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
      const readTop = () => {
        const { scrollTop } = node
        return typeof scrollTop === 'number' && Number.isFinite(scrollTop)
          ? scrollTop
          : (state.top ?? props.scrollTop ?? 0)
      }
      const top = readTop()
      const height = node.clientHeight || node.offsetHeight
      // 鸿蒙首次滚动前可能读不到内容高度，不能据此断言已到底。
      const total = nativeScrollHeight(
        platform,
        node.scrollHeight,
        state.scrollHeight
      )
      const remaining =
        height && total && typeof node.scrollTop === 'number'
          ? total - height - node.scrollTop
          : undefined
      tops.set(path, top)
      state.top = top
      state.start = { top, remaining, forward, backward }
      if (platform === 'harmony') state.start.handoff = { path, readTop }
      nodes.set(node, state)
      props.onTouchStart?.(event)
    }
  }
  return React.cloneElement(child, attrs)
}

function readTouchOrigin(
  event: ITouchEvent,
  positions: WeakMap<object, BodyState>,
  checkChildren: boolean
) {
  let body: BodyState['start']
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

function readNativeOffset(
  event: PopupScrollEvent,
  surfaceId: string,
  surfaceHeight: number
) {
  const { target, currentTarget } = event
  const value = event.detail?.scrollTop
  // 业务列表冒泡的滚动事件不能改变面板位置。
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

function usePopupNativeScroll({
  platform,
  activePath,
  children,
  closeOnSwipeRight = false,
  locked,
  vertical,
  tops,
}: {
  platform: string
  activePath?: string
  children: React.ReactNode
  closeOnSwipeRight?: boolean
  locked: boolean
  vertical: boolean
  tops: Map<string, number>
}) {
  const [nodes] = useState(() => new WeakMap<object, BodyState>())
  const { body, paths } = useMemo(() => {
    const paths = new Set<string>()
    const positions = vertical ? { nodes, tops, paths } : undefined
    const body = mapPopupScrollViews(children, (child, path) =>
      child.props.scrollY
        ? wrapNativeScroll(child, path, {
            platform,
            activePath,
            locked,
            closeOnSwipeRight,
            positions,
          })
        : child
    )
    return { body, paths }
  }, [
    platform,
    activePath,
    children,
    locked,
    vertical,
    closeOnSwipeRight,
    tops,
    nodes,
  ])

  return {
    body,
    paths,
    origin: (event: ITouchEvent, inSwipeArea: boolean) =>
      readTouchOrigin(event, nodes, inSwipeArea && platform === 'harmony'),
  }
}
