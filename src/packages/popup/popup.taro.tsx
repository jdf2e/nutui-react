import React, {
  FunctionComponent,
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
} from 'react'
import Taro, { nextTick } from '@tarojs/taro'
import { createPortal } from 'react-dom'
import classNames from 'classnames'
import { Close } from '@nutui/icons-react-taro'
import { ScrollView, Text, View } from '@tarojs/components'
import type { ITouchEvent, CommonEventFunction } from '@tarojs/components'
import ConfigurableCSSTransition from '@/utils/taro/ConfigurableCSSTransition'
import { useDuoLayout } from '@/hooks/taro/use-duo-layout'
import { resolveDuoMaskColor } from '@/utils/taro/duo-dialog-appearance'
import { getRectInMultiPlatformWithoutCache } from '@/utils/taro/get-rect'
import { defaultOverlayProps } from '@/packages/overlay/overlay.taro'
import Overlay from '@/packages/overlay/index.taro'
import { useLockScrollTaro } from '@/hooks/taro/use-lock-scoll'
import { TaroPopupProps } from '@/types'
import { pxTransform } from '@/utils/taro/px-transform'
import { useConfig } from '@/packages/configprovider/configprovider.taro'
import { getWindowInfo } from '@/utils/taro/get-system-info'
import { useUuid } from '@/hooks/use-uuid'
import type { PopupPosition } from '@/types'
import {
  usePopupGestureMode,
  usePopupGestures,
  bindPopupWeb,
  observePopupWeb,
  heightConstraint,
  popupScrollTolerance,
} from './utils'
import type { PopupGesturePanelProps } from './utils'

const defaultProps: TaroPopupProps = {
  ...defaultOverlayProps,
  position: 'center',
  transition: '',
  overlayStyle: {},
  overlayClassName: '',
  closeable: false,
  closeIconPosition: 'top-right',
  closeIcon: 'close',
  destroyOnClose: false,
  portal: null,
  overlay: true,
  round: false,
  resizable: false,
  minHeight: '',
  onOpen: () => {},
  onClose: () => {},
  onOverlayClick: () => true,
  onCloseIconClick: () => true,
  onTouchStart: () => {},
  onTouchMove: () => {},
  onTouchEnd: () => {},
  overlayProps: {},
  animated: true,
  centerBase: 'safeArea',
  duoOverlayScope: 'window',
}

// 默认1000，参看variables
const _zIndex = 1100

type PopupPlatform = 'dynamic' | 'harmony' | 'mini' | 'h5'

const browser = {
  bind(id: string, handlers: Parameters<typeof bindPopupWeb>[1]) {
    const node = document.getElementById(id)
    if (node)
      return bindPopupWeb(
        node,
        handlers,
        '.nut-swiper-canmove-horizontal, taro-swiper-core, .taro-scroll-view__scroll-x'
      )
  },
  observe(id: string, measure: (height: number) => void) {
    const node = document.getElementById(id)
    if (node) return observePopupWeb(node, measure)
  },
}

const device = {
  read: readNativeViewport,
  Resize: DynamicResize,
  scrollLayout: hasDynamicScrollLayout,
  bubble: harmonyTouchEvents,
  // onLayout 与触摸坐标同单位，只有 SelectorQuery 的 vp 需要换算。
  layout: (measure: (height: number) => void) => ({
    onLayout: (event: { detail: { height: number } }) =>
      measure(event.detail.height),
  }),
}

// 显式比较构建常量，便于打包器移除无关平台。未识别的构建目标仍按宿主选择。
function selectAdapters() {
  let selected
  if (process.env.TARO_ENV === 'h5') selected = { browser }
  else if (process.env.TARO_ENV === 'rn') selected = {}
  else if (
    process.env.TARO_ENV === 'mini' ||
    process.env.TARO_ENV === 'weapp' ||
    process.env.TARO_ENV === 'alipay' ||
    process.env.TARO_ENV === 'jd' ||
    process.env.TARO_ENV === 'swan' ||
    process.env.TARO_ENV === 'tt' ||
    process.env.TARO_ENV === 'qq' ||
    process.env.TARO_ENV === 'kwai' ||
    process.env.TARO_ENV === 'lark' ||
    process.env.TARO_ENV === 'xhs'
  )
    selected = { mini: true }
  else if (
    process.env.TARO_ENV === 'dynamic' ||
    process.env.TARO_ENV === 'jdharmony_cpp' ||
    process.env.TARO_ENV === 'jdharmony' ||
    process.env.TARO_ENV === 'harmony' ||
    process.env.TARO_ENV === 'harmony-hybrid'
  )
    selected = { device }
  else selected = { browser, device, fallback: fallbackPlatform }
  return selected
}
const adapters = selectAdapters()

export function popupPlatform(): PopupPlatform | undefined {
  if (process.env.TARO_ENV === 'h5') return 'h5'
  if (process.env.TARO_ENV === 'rn') return
  if (adapters.mini) return 'mini'
  const env = Taro.getEnv().toLowerCase()
  if (env === 'dynamic') return 'dynamic'
  if (/^(harmony|harmonyhybrid|jdharmony)$/.test(env)) return 'harmony'
  return adapters.fallback?.(env)
}

function fallbackPlatform(env: string): PopupPlatform | undefined {
  if (env === 'h5' || env === 'web') return 'h5'
  if (/^(mini|weapp|alipay|jd|swan|tt|qq|kwai|lark|xhs)$/.test(env))
    return 'mini'
}

// H5 和小程序的状态栏不属于可用窗口。
function readWindow() {
  const { windowWidth, windowHeight } = getWindowInfo()
  return {
    width: windowWidth,
    height: windowHeight,
    ratio: 1,
    safeTop: 0,
    length: (px: number) => `${px}px`,
  }
}

function readNativeViewport() {
  // 原生宿主的手势坐标和布局 vp 通过 lengthScaleRatio 换算。
  const {
    windowWidth,
    windowHeight,
    safeArea,
    statusBarHeight,
    lengthScaleRatio = 1,
  } = Taro.getSystemInfoSync() as ReturnType<typeof Taro.getSystemInfoSync> & {
    lengthScaleRatio?: number
  }
  const ratio =
    Number.isFinite(lengthScaleRatio) && lengthScaleRatio > 0
      ? lengthScaleRatio
      : 1
  const hasValidSafeArea = Boolean(safeArea && safeArea.bottom > safeArea.top)
  let safeTop = 0
  if (hasValidSafeArea) {
    safeTop = Math.max(0, Math.min(windowHeight, safeArea!.top))
  } else if (
    typeof statusBarHeight === 'number' &&
    Number.isFinite(statusBarHeight) &&
    statusBarHeight > 0
  ) {
    safeTop = Math.max(0, Math.min(windowHeight, statusBarHeight))
  }
  const safeRight =
    safeArea &&
    typeof safeArea.left === 'number' &&
    typeof safeArea.right === 'number' &&
    safeArea.right > safeArea.left &&
    typeof windowWidth === 'number' &&
    windowWidth > 0
      ? Math.max(0, Math.min(windowWidth, windowWidth - safeArea.right))
      : 0
  return {
    width: windowWidth,
    height: windowHeight,
    ratio,
    safeTop,
    safeRight,
    length: (px: number) => `${px / ratio}vp`,
  }
}

function DynamicResize({
  onResize,
}: {
  onResize: (edge?: ReturnType<typeof readNativeViewport>) => void
}) {
  Taro.useResize?.(() => onResize(readNativeViewport()))
  // 切到自定义 top 时停止监听，重新启用时不能沿用上次窗口尺寸。
  useEffect(() => () => onResize(), [onResize])
  return null
}

// 百分比高度的正文只能占用标题下方的剩余空间。
function hasDynamicScrollLayout(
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

// 鸿蒙 ScrollView 注册触摸监听后才会向父节点冒泡。
function bubbleTouch() {}

function harmonyTouchEvents(props: React.ComponentProps<typeof ScrollView>) {
  return {
    onTouchStart: props.onTouchStart || bubbleTouch,
    onTouchMove: props.onTouchMove || bubbleTouch,
    onTouchEnd: props.onTouchEnd || bubbleTouch,
    onTouchCancel: props.onTouchCancel || bubbleTouch,
  }
}

const taroGesture = {
  time: (event: { timeStamp: number; mpEvent?: { timeStamp?: number } }) =>
    event.mpEvent?.timeStamp ?? event.timeStamp,
  height(value: React.CSSProperties['height'], full: number, ratio: number) {
    const vp =
      typeof value === 'string' && /^(\d+(?:\.\d+)?)vp$/.exec(value.trim())
    return vp ? Number(vp[1]) * ratio : heightConstraint(value, full)
  },
}

function GesturePanel(
  props: PopupGesturePanelProps & {
    platform: PopupPlatform
    panelRef: React.MutableRefObject<any>
  }
) {
  const {
    platform,
    panelRef,
    options,
    visible,
    header,
    className,
    ariaLabel,
    style,
  } = props
  const {
    children,
    top,
    title,
    description,
    left,
    expandable,
    closeOnPullDown,
  } = options
  const id = `nut-popup-gesture-${useUuid()}`
  const dynamic = adapters.device && platform === 'dynamic'
  const harmony = adapters.device && platform === 'harmony'
  const web = platform === 'h5' && adapters.browser
  const read = dynamic || harmony ? adapters.device.read : readWindow
  const [viewport, setViewport] = useState(read)
  Taro.useResize?.(() => setViewport(read()))
  const { ratio, height: full, safeTop, length } = viewport
  const gesture = usePopupGestures(props, viewport, nextTick, taroGesture)
  const {
    mounted,
    panel,
    accessory,
    measure,
    watch,
    panelHeight,
    start,
    move,
    end,
    cancel,
  } = gesture
  const handlers = useRef(gesture)
  handlers.current = gesture
  const scrollTop = useRef<number>()
  const scrollTimer = useRef<ReturnType<typeof setTimeout>>()
  useEffect(() => {
    if (!visible) return
    setViewport(read())
    if (web) return web.bind(id, handlers)
  }, [visible, web, id, read])

  const auto = taroGesture.height(style.height, full, ratio) == null
  const content = auto && children
  const heading = auto && header
  useEffect(() => {
    if (!watch) return
    if (web) return web.observe(id, measure)
    // Dynamic 首帧的百分比布局尚未完成。尺寸明确时直接按窗口和样式求值。
    if (
      dynamic &&
      !auto &&
      !options.className &&
      typeof style.height === 'string' &&
      style.height.endsWith('%')
    ) {
      measure(0)
      return
    }
    let active = true
    nextTick(() => {
      if (!active) return
      const query = Taro.createSelectorQuery()
      query.select(`#${id}`).boundingClientRect()
      query.exec(([rect]) => {
        if (!active || !rect?.height) return
        measure(rect.height * ratio)
      })
    })
    return () => {
      active = false
    }
  }, [
    watch,
    web,
    id,
    ratio,
    full,
    dynamic,
    style.height,
    style.maxHeight,
    style.minHeight,
    className,
    auto,
    options.className,
    content,
    heading,
    measure,
  ])

  const padding = Math.max(0, safeTop + panelHeight - full)
  const handle =
    !left &&
    !description &&
    !title &&
    title !== 0 &&
    (expandable || closeOnPullDown)
  // 只观察直接子列表。正文惯性不会触发面板移动。
  const list =
    process.env.TARO_ENV !== 'h5' &&
    mounted &&
    !web &&
    React.isValidElement<React.ComponentProps<typeof ScrollView>>(children) &&
    children.type === ScrollView &&
    children.props.scrollY
      ? children
      : null
  const listKey = list?.key
  useEffect(() => {
    return () => {
      clearTimeout(scrollTimer.current)
      scrollTimer.current = undefined
      scrollTop.current = undefined
    }
  }, [listKey])
  if (!mounted) return null
  let events: React.ComponentProps<typeof View> = {}
  let bodyStart: CommonEventFunction | undefined
  let body = children
  if (process.env.TARO_ENV !== 'h5' && !web) {
    // 只在按下时读取，列表滚到顶部或惯性结束不会改变本次手势归属。
    const atBodyTop = () =>
      (scrollTop.current ?? Number(list?.props.scrollTop ?? 0)) <=
      popupScrollTolerance
    events = {
      onTouchStart: (e) => start(e as ITouchEvent, { flick: atBodyTop() }),
      onTouchMove: (e) => move(e as ITouchEvent),
      onTouchEnd: (e) => end(e as ITouchEvent),
      onTouchCancel: cancel,
    }
    bodyStart = (event) => {
      event.stopPropagation()
      const e = event as ITouchEvent
      let down = atBodyTop()
      let node = e.target as unknown as HTMLElement | null
      while (node && node.id !== id) {
        if (
          /swiper/i.test(node.tagName) ||
          String(node.getAttribute?.('scrollX')) === 'true'
        ) {
          cancel()
          return
        }
        // 未监听的嵌套列表自己处理纵滑。
        if (!list && String(node.getAttribute?.('scrollY')) === 'true')
          down = false
        node = node.parentElement || (node.parentNode as HTMLElement)
      }
      start(e, { body: true, down })
    }
    if (list)
      body = React.cloneElement(list, {
        ...(harmony && adapters.device.bubble(list.props)),
        // 判向前保留原生滚动。Dynamic 侧滑引起的面板平移也可能被列表当成纵滑。
        ...((gesture.pullingBody || (dynamic && gesture.swiping)) && {
          scrollY: false,
          className: classNames(
            'nut-popup-gesture-scroll',
            list.props.className
          ),
        }),
        onScroll: (e) => {
          scrollTop.current = e.detail.scrollTop
          // 微信可能省略回顶的最后一帧。滚动停稳后只校准当前列表，供下次按下使用。
          if (process.env.TARO_ENV === 'weapp') {
            clearTimeout(scrollTimer.current)
            scrollTimer.current = undefined
            if (!atBodyTop()) {
              const target = e.currentTarget.id
              const timer = setTimeout(() => {
                const query = Taro.createSelectorQuery()
                query.select(`#${target}`).scrollOffset()
                query.exec(([rect]) => {
                  if (scrollTimer.current === timer && rect)
                    scrollTop.current = rect.scrollTop
                })
              }, 64)
              scrollTimer.current = timer
            }
          }
          list.props.onScroll?.(e)
        },
      })
  }
  return (
    <View
      id={id}
      ref={panelRef}
      ariaRole="dialog"
      ariaLabel={ariaLabel}
      className={`${className} nut-popup-gesture-panel`}
      style={{ ...panel, ...(padding > 0 && { paddingTop: length(padding) }) }}
      onClick={options.onClick}
      catchMove={platform === 'mini' && options.lockScroll}
      {...(dynamic && auto && watch && adapters.device.layout(measure))}
      {...events}
    >
      {top && (
        <View className="nut-popup-bottom-top" style={accessory}>
          {top}
        </View>
      )}
      <View className="nut-popup-gesture-header">
        {handle && (
          <View className="nut-popup-grip">
            <View className="nut-popup-grip-bar" />
          </View>
        )}
        {header}
      </View>
      <View className="nut-popup-gesture-body" onTouchStart={bodyStart}>
        {body}
      </View>
    </View>
  )
}

export const Popup: FunctionComponent<
  Partial<TaroPopupProps> &
    Omit<
      React.HTMLAttributes<HTMLDivElement>,
      'onClick' | 'title' | 'onTouchStart' | 'onTouchMove' | 'onTouchEnd'
    >
> = (props) => {
  const options = { ...defaultProps, ...props }
  const {
    children,
    visible,
    overlay,
    closeOnOverlayClick,
    overlayStyle,
    overlayClassName,
    zIndex,
    lockScroll,
    duration,
    closeable,
    closeIconPosition,
    closeIcon,
    left,
    title,
    top,
    description,
    style,
    transition,
    round,
    position,
    className,
    destroyOnClose,
    portal,
    centerBase,
    segment,
    duoOverlayScope,
    ariaLabel,
    resizable,
    minHeight,
    onOpen,
    onClose,
    onOverlayClick,
    onCloseIconClick,
    afterShow,
    afterClose,
    onClick,
    onTouchStart,
    onTouchMove,
    onTouchEnd,
    closeAriaLabel,
    overlayProps,
    animated,
  } = options
  const adapter = popupPlatform()
  const native =
    adapters.device && (adapter === 'dynamic' || adapter === 'harmony')
  const { locale } = useConfig()
  const transitionDuration = animated ? Number(duration) : 0

  const [index, setIndex] = useState(zIndex || _zIndex)
  const [innerVisible, setInnerVisible] = useState(visible)
  const gesturePlatform = usePopupGestureMode(options, innerVisible)
    ? adapter
    : undefined

  const nodeRef = useLockScrollTaro(
    innerVisible && lockScroll
  ) as React.MutableRefObject<any>
  const topNodeRef = useRef<HTMLDivElement | null>(null)
  const rootRect = useRef<any>(null)
  const touchStartRef = useRef(0)
  const touchMoveDistanceRef = useRef(0)
  const heightRef = useRef(0)
  const defaultHeightRef = useRef(0)
  const isTouching = useRef(false)

  const classPrefix = 'nut-popup'

  const transitionName = transition || `${classPrefix}-slide-${position}`

  const overlayStyles = { ...overlayStyle, ...overlayProps?.style }

  const duoPopupKind =
    position === 'center' ||
    position === 'bottom' ||
    position === 'top' ||
    position === 'none'
      ? position
      : null
  const duoLayout = useDuoLayout(
    innerVisible && duoPopupKind != null,
    duoPopupKind ?? 'center',
    {
      overlayScope: duoOverlayScope,
      splitSide: (props as any).splitSide,
      segment,
      centerBase,
    },
    {
      // 仅在蒙层铺满整窗时屏蔽导航栏；base 蒙层只盖内容区
      enabled: !!overlay && duoOverlayScope !== 'base',
      color: resolveDuoMaskColor(
        (overlayStyle as any)?.backgroundColor,
        (props as any).theme
      ),
    }
  )

  const contentZIndex = (Number(index) || _zIndex) + 1
  const dynamicEdge =
    adapters.device &&
    adapter === 'dynamic' &&
    (position === 'top' || position === 'left' || position === 'right')
  const harmonyRightEdge =
    adapters.device && adapter === 'harmony' && position === 'right'
  const nativeEdge = Boolean(dynamicEdge || harmonyRightEdge)
  const autoEdge = nativeEdge && style?.top == null
  const isZeroTop =
    style?.top === 0 ||
    style?.top === '0' ||
    style?.top === '0px' ||
    style?.top === '0vp'
  const rightZeroTopEdge = nativeEdge && position === 'right' && isZeroTop
  const needsEdge = Boolean(autoEdge || rightZeroTopEdge)
  const [edge, setEdge] = useState<ReturnType<typeof readNativeViewport>>()
  // 退场时保留安全区，避免动画结束前跳到屏幕顶端。
  const inset =
    needsEdge && adapters.device ? (edge ?? adapters.device.read()) : null
  const edgeTop = inset?.safeTop ? inset.length(inset.safeTop) : undefined
  const edgeRight =
    position === 'right' && inset?.safeRight
      ? inset.length(inset.safeRight)
      : undefined
  const edgeMaxHeight =
    autoEdge && inset?.safeTop
      ? inset.length(inset.height - inset.safeTop)
      : undefined

  const popStyles = useMemo(() => {
    return {
      ...(Number.isFinite(transitionDuration) &&
        transitionDuration >= 0 &&
        transitionDuration !== defaultOverlayProps.duration && {
          '--nutui-popup-animation-duration': `${transitionDuration}ms`,
        }),
      zIndex: contentZIndex,
      minHeight,
      ...(duoLayout.enabled ? duoLayout.contentStyle : {}),
      ...(autoEdge && edgeTop
        ? {
            top: edgeTop,
            maxHeight: edgeMaxHeight,
            ...(position === 'top' || position === 'right'
              ? { paddingTop: 0 }
              : {}),
          }
        : {}),
      ...(rightZeroTopEdge && edgeTop ? { paddingTop: edgeTop } : {}),
      ...(edgeRight ? { paddingRight: edgeRight } : {}),
      ...style,
    }
  }, [
    transitionDuration,
    autoEdge,
    rightZeroTopEdge,
    edgeTop,
    edgeRight,
    edgeMaxHeight,
    contentZIndex,
    minHeight,
    duoLayout.enabled,
    duoLayout.contentStyle,
    position,
    style,
  ])

  const isHalfOpenLandscape = duoLayout.enabled && duoLayout.hingeX !== null

  const isDuoActive =
    position === 'bottom' || position === 'top'
      ? duoLayout.enabled
      : isHalfOpenLandscape

  const popClassName = classNames(
    classPrefix,
    {
      [`${classPrefix}-round`]: round || position === 'bottom',
      [`${classPrefix}-${position}`]: true,
      [`${classPrefix}-center-full`]:
        position === 'center' && centerBase === 'full',
      [`${classPrefix}-center-segment-right`]:
        position === 'center' && segment === 'right',
      [`${classPrefix}-duo`]: isDuoActive,
      [`${classPrefix}-edge-inset`]: Boolean(needsEdge && edgeTop),
      [`${classPrefix}-edge-right-inset`]: Boolean(edgeRight),
    },
    className
  )

  const [popupHeight, setPopupHeight] = useState('')
  const [topBottom, setTopBottom] = useState('')

  const getPopupHeight = useCallback(async () => {
    const rect = await getRectInMultiPlatformWithoutCache(nodeRef.current)
    const height = nodeRef.current?.offsetHeight || rect?.height
    setTopBottom(pxTransform(height))
  }, [nodeRef])

  const notifiedOpen = useRef(false)
  // 只在受控 visible 切换时同步。业务回调变化不会重新打开已关闭的弹层。
  const close = useCallback(() => {
    if (innerVisible) {
      setInnerVisible(false)
      onClose?.()
    }
  }, [innerVisible, onClose])
  const syncVisibility = useRef<() => void>()
  syncVisibility.current = () => {
    if (!visible) {
      notifiedOpen.current = false
      close()
      return
    }
    if (!innerVisible) {
      // 当高度改变后，再次打开时，将高度置为初始高度
      if (
        position === 'bottom' &&
        resizable &&
        nodeRef.current &&
        heightRef.current
      ) {
        setPopupHeight(pxTransform(defaultHeightRef.current))
      }
      setInnerVisible(true)
      setIndex((prev) => prev + 1)
    }
    if (!gesturePlatform || !notifiedOpen.current) {
      notifiedOpen.current = true
      onOpen?.()
    }
  }
  useEffect(() => {
    syncVisibility.current?.()
  }, [visible])

  useEffect(() => {
    if (innerVisible && topNodeRef.current && nodeRef.current) {
      nextTick(() => {
        nextTick(() => {
          getPopupHeight()
        })
      })
    }
  }, [innerVisible, getPopupHeight, nodeRef])

  const handleOverlayClick = useCallback(
    (e: ITouchEvent) => {
      e.stopPropagation()
      if (closeOnOverlayClick && onOverlayClick(e)) {
        close()
      }
    },
    [closeOnOverlayClick, onOverlayClick, close]
  )

  const renderCloseIcon = useCallback(
    (standalone = false) => {
      if (!closeable) return null
      // Dynamic iOS 上曾出现 SVG 图标能点击却看不见的情况，Dynamic 和鸿蒙统一用文本叉号。
      const defaultIcon = native ? (
        <Text className={`${classPrefix}-title-dismiss`}>×</Text>
      ) : (
        <Close {...({ 'aria-hidden': true } as any)} />
      )
      const closeClasses = classNames(
        `${classPrefix}-title-right`,
        `${classPrefix}-title-right-${closeIconPosition}`
      )
      const closeStyle: React.CSSProperties = {}
      if (standalone && position === 'right') {
        if (
          rightZeroTopEdge &&
          edgeTop &&
          closeIconPosition.startsWith('top-')
        ) {
          closeStyle.marginTop = edgeTop
        }
        if (edgeRight && closeIconPosition.endsWith('-right')) {
          closeStyle.marginRight = edgeRight
        }
      }
      const hasCloseStyle = Object.keys(closeStyle).length > 0
      return (
        <View
          className={closeClasses}
          style={hasCloseStyle ? closeStyle : undefined}
          onClick={(event) => {
            if (onCloseIconClick(event)) close()
          }}
          ariaRole="button"
          ariaLabel={closeAriaLabel || locale.close}
        >
          {React.isValidElement(closeIcon) ? closeIcon : defaultIcon}
        </View>
      )
    },
    [
      closeable,
      closeIconPosition,
      native,
      position,
      rightZeroTopEdge,
      edgeTop,
      edgeRight,
      onCloseIconClick,
      close,
      closeAriaLabel,
      locale.close,
      closeIcon,
    ]
  )

  const accessory = useMemo(() => {
    if (!top) return null
    return (
      <View
        className={`${classPrefix}-bottom-top`}
        ref={topNodeRef}
        style={{ bottom: topBottom }}
      >
        {top}
      </View>
    )
  }, [top, topBottom])

  const header = useMemo(() => {
    const hasTitle = Boolean(title) || title === 0
    if (left || hasTitle || description) {
      return (
        <View className={`${classPrefix}-title`}>
          {(position === 'bottom' || position === 'right') && (
            <>
              {left && (
                <View className={`${classPrefix}-title-left`}>{left}</View>
              )}
              {(hasTitle || description) && (
                <View className={`${classPrefix}-title-wrapper`}>
                  {hasTitle && (
                    <View className={`${classPrefix}-title-title`}>
                      {title}
                    </View>
                  )}
                  {description && (
                    <View
                      className={`${classPrefix}-title-description ${hasTitle ? `${classPrefix}-title-description-gap` : ''}`}
                    >
                      {description}
                    </View>
                  )}
                </View>
              )}
            </>
          )}
          {renderCloseIcon()}
        </View>
      )
    }
    return renderCloseIcon(true)
  }, [left, title, description, position, renderCloseIcon])

  const handleTouchStart: CommonEventFunction = useCallback(
    async (event) => {
      if (position !== 'bottom' || !resizable || !nodeRef.current) return
      const e = event as ITouchEvent
      // 开始touch，记录下touch的pageY，用以判断是向上滑动还是向下滑动
      touchStartRef.current = e.touches[0].pageY
      // 标记开始滑动
      isTouching.current = true
      // 标记当前popup的高度
      const rect = await getRectInMultiPlatformWithoutCache(nodeRef.current)
      rootRect.current = rect
      heightRef.current =
        nodeRef.current?.offsetHeight || rootRect.current?.height || 0
      if (!defaultHeightRef.current)
        defaultHeightRef.current = heightRef.current
      onTouchStart?.(heightRef.current, e)
    },
    [position, resizable, onTouchStart, nodeRef]
  )

  const handleTouchMove: CommonEventFunction = useCallback(
    (event) => {
      if (
        position !== 'bottom' ||
        !resizable ||
        !nodeRef.current ||
        !rootRect.current
      )
        return

      const e = event as ITouchEvent
      e.stopPropagation()

      // 计算位移：move过程中，当前的pageY 与 start值比较
      touchMoveDistanceRef.current = e.touches[0].pageY - touchStartRef.current

      const handleMove = () => {
        const min =
          typeof minHeight === 'number'
            ? minHeight
            : parseInt(String(minHeight || 0), 10) || 0
        const currentHeight = Math.max(
          min,
          heightRef.current - touchMoveDistanceRef.current
        )
        setPopupHeight(pxTransform(currentHeight))
        if (touchMoveDistanceRef.current > 0 && isTouching.current) {
          // 向下滑动
          onTouchMove?.(currentHeight, e, 'down')
        } else {
          // 向上滑动
          onTouchMove?.(currentHeight, e, 'up')
        }
      }
      requestAnimationFrame(handleMove)
    },
    [position, resizable, minHeight, onTouchMove, nodeRef]
  )

  const handleTouchEnd: CommonEventFunction = useCallback(
    (event) => {
      if (
        position !== 'bottom' ||
        !resizable ||
        !nodeRef.current ||
        !rootRect.current
      )
        return
      const e = event as ITouchEvent
      isTouching.current = false
      const min =
        typeof minHeight === 'number'
          ? minHeight
          : parseInt(String(minHeight || 0), 10) || 0
      const currentHeight = Math.max(
        min,
        heightRef.current - touchMoveDistanceRef.current
      )
      onTouchEnd?.(currentHeight, e)
    },
    [position, resizable, minHeight, onTouchEnd, nodeRef]
  )

  const mask = overlay ? (
    <Overlay
      {...overlayProps}
      zIndex={index}
      style={{
        ...overlayStyles,
        ...(duoLayout.enabled && duoOverlayScope === 'base'
          ? duoLayout.baseMaskStyle
          : {}),
      }}
      className={overlayClassName}
      visible={innerVisible}
      closeOnOverlayClick={closeOnOverlayClick}
      lockScroll={lockScroll}
      duration={transitionDuration}
      onClick={handleOverlayClick}
    />
  ) : null

  const dialogLabel =
    ariaLabel || (typeof title === 'string' ? title : undefined)
  const renderPop = () => {
    if (gesturePlatform) {
      return (
        <GesturePanel
          platform={gesturePlatform}
          panelRef={nodeRef}
          options={options}
          ariaLabel={dialogLabel}
          visible={!!innerVisible}
          className={popClassName}
          style={popStyles}
          duration={transitionDuration}
          onClose={close}
          header={header}
        />
      )
    }

    const scrollLayout = Boolean(
      nativeEdge &&
        adapters.device?.scrollLayout(children, popStyles.height, position)
    )
    return (
      <ConfigurableCSSTransition
        nodeRef={nodeRef}
        classNames={transitionName}
        mountOnEnter
        unmountOnExit={destroyOnClose}
        timeout={transitionDuration}
        in={innerVisible}
        onEntered={afterShow}
        onExited={afterClose}
      >
        <View
          ref={nodeRef}
          style={{
            ...popStyles,
            ...(popupHeight ? { height: popupHeight } : {}),
          }}
          className={classNames(popClassName, {
            'nut-popup-scroll-layout': scrollLayout,
          })}
          onClick={onClick}
          catchMove={lockScroll}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
          ariaRole="dialog"
          ariaLabel={dialogLabel}
        >
          {accessory}
          {header}
          {scrollLayout ? (
            <View className="nut-popup-scroll-body">{children}</View>
          ) : (
            children
          )}
        </View>
      </ConfigurableCSSTransition>
    )
  }

  const node = (
    <>
      {needsEdge && adapters.device && (
        <adapters.device.Resize onResize={setEdge} />
      )}
      {mask}
      {renderPop()}
    </>
  )
  if (!portal) return node
  const container = typeof portal === 'function' ? portal() : portal
  return createPortal(node, container || document.body)
}

Popup.displayName = 'NutPopup'
