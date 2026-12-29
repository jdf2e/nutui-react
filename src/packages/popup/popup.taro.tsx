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
  isPopupAtTop,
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
  // onLayout 与触摸坐标同单位，只有 SelectorQuery 的 vp 需要换算。
  layout: (measure: (height: number) => void) => ({
    onLayout: (event: { detail: { height: number } }) =>
      measure(event.detail.height),
  }),
}

// 构建时裁剪无关平台，未知构建目标仍按宿主选择。
const isH5Build = process.env.TARO_ENV === 'h5'
const isRNBuild = process.env.TARO_ENV === 'rn'
const isMiniBuild =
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
const isHarmonyBuild =
  process.env.TARO_ENV === 'jdharmony_cpp' ||
  process.env.TARO_ENV === 'jdharmony' ||
  process.env.TARO_ENV === 'harmony' ||
  process.env.TARO_ENV === 'harmony-hybrid'
const isNativeBuild = process.env.TARO_ENV === 'dynamic' || isHarmonyBuild
const unknownBuild = !isH5Build && !isRNBuild && !isMiniBuild && !isNativeBuild
const deviceAdapter = isNativeBuild || unknownBuild ? device : undefined
const webAdapter = isH5Build || unknownBuild ? browser : undefined

export function popupPlatform(): PopupPlatform | undefined {
  if (isH5Build) return 'h5'
  if (isRNBuild) return
  if (isMiniBuild) return 'mini'
  const env = Taro.getEnv().toLowerCase()
  if (env === 'dynamic') return 'dynamic'
  if (/^(harmony|harmonyhybrid|jdharmony)$/.test(env)) return 'harmony'
  if (unknownBuild) return fallbackPlatform(env)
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
    platform,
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
    android: platform === 'android',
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

function scrolls(node: HTMLElement, axis: 'X' | 'Y') {
  return (
    /^scroll-?view$/i.test(node.tagName) &&
    String(
      node.getAttribute(`scroll${axis}`) ||
        node.getAttribute(axis === 'Y' ? 'scroll-y' : 'scroll-x')
    ) === 'true'
  )
}

// 横向商品条可能嵌在纵向列表里，两个方向分别沿触摸路径判断。
function touchedScrollViews(
  body: HTMLElement | null,
  target: HTMLElement | null
) {
  let vertical: HTMLElement | undefined
  let horizontal = false
  let node = target
  while (node && node !== body) {
    if (!vertical && scrolls(node, 'Y')) vertical = node
    if (scrolls(node, 'X')) horizontal = true
    if (vertical && horizontal) break
    node = node.parentNode as HTMLElement | null
  }
  return { vertical, horizontal }
}

function verticalLists(body: HTMLElement | null, limit = Infinity) {
  const lists = new Set<HTMLElement>()
  const stack = body ? [body] : []
  while (stack.length) {
    const node = stack.pop()!
    if (scrolls(node, 'Y')) {
      lists.add(node)
      if (lists.size === limit) break
    }
    const children = node.childNodes ?? []
    for (let i = 0; i < children.length; i++)
      stack.push(children[i] as HTMLElement)
  }
  return lists
}

// 小程序节点没有实时 scrollTop。按节点缓存滚动位置，移除或替换时解除监听。
function createMiniScrollTracker() {
  type Entry = {
    top: number
    onScroll: EventListener
    timer?: ReturnType<typeof setTimeout>
  }
  const cache = new Map<HTMLElement, Entry>()
  return (body: HTMLElement | null, touched?: HTMLElement) => {
    const lists = verticalLists(body)
    cache.forEach(({ onScroll, timer }, node) => {
      if (lists.has(node)) return
      clearTimeout(timer)
      node.removeEventListener('scroll', onScroll)
      cache.delete(node)
    })
    lists.forEach((node) => {
      if (cache.has(node)) return
      const entry: Entry = {
        top: Number(node.getAttribute('scrollTop') || 0),
        onScroll(event) {
          const { scrollTop, deltaY } = (event as CustomEvent).detail
          entry.top = scrollTop
          // 微信惯性回顶可能漏掉最后一次 scroll。仅向顶部滚动且未报到顶时，停滚后校准一次。
          if (process.env.TARO_ENV !== 'weapp') return
          clearTimeout(entry.timer)
          entry.timer = undefined
          if (!(deltaY > 0 && scrollTop > popupScrollTolerance)) return
          const id = (event.target as HTMLElement).id
          const timer = setTimeout(() => {
            const query = Taro.createSelectorQuery()
            query.select(`#${id}`).scrollOffset()
            query.exec(([rect]) => {
              if (entry.timer === timer && rect) entry.top = rect.scrollTop
            })
          }, 80)
          entry.timer = timer
        },
      }
      cache.set(node, entry)
      node.addEventListener('scroll', entry.onScroll)
    })
    return touched && cache.get(touched)?.top
  }
}

// Dynamic 节点支持布尔属性。只对已经开启纵滚的列表调用，恢复时也写入布尔值。
function pauseVerticalScroll(node: HTMLElement) {
  const list = node as HTMLElement & {
    setAttribute(name: string, value: boolean): void
  }
  const key =
    String(list.getAttribute('scrollY')) === 'true' ? 'scrollY' : 'scroll-y'
  // Dynamic 节点不一定提供 classList，沿用业务节点的属性名和原有样式。
  const attr = list.getAttribute('className') != null ? 'className' : 'class'
  const original = list.getAttribute(attr) || ''
  list.setAttribute(attr, classNames('nut-popup-gesture-scroll', original))
  list.setAttribute(key, false)
  return () => {
    list.setAttribute(key, true)
    list.setAttribute(attr, original)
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
  const { platform, panelRef, options, visible, header, className, style } =
    props
  const { children, top } = options
  const id = `nut-popup-gesture-${useUuid()}`
  const dynamic = deviceAdapter && platform === 'dynamic'
  const native = dynamic || platform === 'harmony' ? deviceAdapter : undefined
  const mini = isMiniBuild || (unknownBuild && platform === 'mini')
  const web = platform === 'h5' && webAdapter
  // 原生构建需完全移除 readWindow 对 getWindowInfo 的引用。
  const read = isNativeBuild ? readNativeViewport : (native?.read ?? readWindow)
  const [viewport, setViewport] = useState(read)
  Taro.useResize?.(() => setViewport(read()))
  const { ratio, height: full, safeTop, length } = viewport
  const touchedList = useRef<HTMLElement>()
  const android = dynamic && 'android' in viewport && viewport.android
  const gesture = usePopupGestures(
    props,
    viewport,
    nextTick,
    taroGesture,
    android
      ? () => {
          const list = touchedList.current
          return list && pauseVerticalScroll(list)
        }
      : undefined
  )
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
  const pauseScroll = dynamic && !android && gesture.swiping
  const bodyRef = useRef<HTMLElement>(null)
  const syncMini = useMemo(
    () => (mini ? createMiniScrollTracker() : undefined),
    [mini]
  )
  useEffect(() => {
    syncMini?.(bodyRef.current)
  }, [syncMini, mounted, children])
  useEffect(
    () => () => {
      syncMini?.(null)
    },
    [syncMini]
  )

  useEffect(() => {
    if (pauseScroll && touchedList.current)
      return pauseVerticalScroll(touchedList.current)
  }, [pauseScroll])

  if (!mounted) return null
  const events: React.ComponentProps<typeof View> = {}
  let bodyStart: CommonEventFunction | undefined
  if (native || mini) {
    events.onTouchStart = (e) => {
      touchedList.current = undefined
      start(e as ITouchEvent)
    }
    events.onTouchMove = (e) => move(e as ITouchEvent)
    events.onTouchEnd = (e) => end(e as ITouchEvent)
    events.onTouchCancel = cancel

    bodyStart = (e) => {
      const body = bodyRef.current
      const target = e.target as HTMLElement
      // 小程序的 target 只提供节点信息，需用 Taro 分配的 id 找回节点。
      const hit =
        mini && target.id && !target.parentNode
          ? document.getElementById(target.id)
          : target
      const { vertical, horizontal } = touchedScrollViews(body, hit)
      let list = vertical
      // 鸿蒙未绑定触摸事件时 target 可能是正文，只有一个纵向列表才可沿用旧判断。
      if ((isHarmonyBuild || unknownBuild) && platform === 'harmony' && !list) {
        const lists = verticalLists(body, 2)
        if (lists.size === 1) list = lists.values().next().value
      }
      touchedList.current = list
      // 子组件可能独立挂载列表，按下时同步一次，移动中不再查找。
      const top = syncMini ? syncMini(body, list) : list?.scrollTop
      start(e as ITouchEvent, {
        up: false,
        down: (top ?? 0) <= popupScrollTolerance,
        side: !horizontal,
      })
    }
  }
  return (
    <View
      id={id}
      ref={panelRef}
      className={`${className} nut-popup-gesture-panel`}
      style={{ ...panel, ...(padding > 0 && { paddingTop: length(padding) }) }}
      onClick={options.onClick}
      catchMove={mini && options.lockScroll}
      {...(dynamic && auto && watch && deviceAdapter.layout(measure))}
    >
      {top && (
        <View className="nut-popup-bottom-top" style={accessory} {...events}>
          {top}
        </View>
      )}
      {header && (
        <View className="nut-popup-gesture-header" {...events}>
          {header}
        </View>
      )}
      <View
        ref={native || mini ? bodyRef : undefined}
        className="nut-popup-gesture-body"
        {...events}
        onTouchStart={bodyStart}
      >
        {children}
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
    deviceAdapter && (adapter === 'dynamic' || adapter === 'harmony')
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
  const hasTitle = Boolean(title) || title === 0
  const hasHeader = Boolean(left || hasTitle || description)
  const edgePosition =
    position === 'top' || position === 'left' || position === 'right'
  const topInsetEdge = native && edgePosition && isPopupAtTop(style?.top)
  const [edge, setEdge] = useState<ReturnType<typeof readNativeViewport>>()
  // 退场时保留安全区，避免动画结束前跳到屏幕顶端。
  const inset =
    topInsetEdge && deviceAdapter ? (edge ?? deviceAdapter.read()) : null
  const edgeTop = inset?.safeTop ? inset.length(inset.safeTop) : undefined
  const edgeRight =
    topInsetEdge && position === 'right' && inset?.safeRight
      ? inset.length(inset.safeRight)
      : undefined

  // 独立关闭按钮绝对定位，不会为正文留出安全区。
  const bodyInset =
    edgeTop &&
    !hasHeader &&
    children != null &&
    style?.padding == null &&
    style?.paddingTop == null
      ? edgeTop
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
      ...(bodyInset && { paddingTop: bodyInset }),
      ...style,
    }
  }, [
    transitionDuration,
    contentZIndex,
    minHeight,
    duoLayout.enabled,
    duoLayout.contentStyle,
    bodyInset,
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
      [`${classPrefix}-body-inset`]:
        (isH5Build || (unknownBuild && adapter === 'h5')) &&
        position === 'top' &&
        !hasHeader &&
        isPopupAtTop(style?.top),
      [`${classPrefix}-center-full`]:
        position === 'center' && centerBase === 'full',
      [`${classPrefix}-center-segment-right`]:
        position === 'center' && segment === 'right',
      [`${classPrefix}-duo`]: isDuoActive,
      [`${classPrefix}-edge-inset`]: Boolean(topInsetEdge && edgeTop),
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
      if (standalone && topInsetEdge) {
        if (edgeTop && closeIconPosition.startsWith('top-')) {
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
      topInsetEdge,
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
    if (hasHeader) {
      const headerStyle: React.CSSProperties = {}
      if (topInsetEdge) {
        if (edgeTop) {
          headerStyle.marginTop = edgeTop
        }
        if (edgeRight) {
          headerStyle.marginRight = edgeRight
        }
      }
      const hasHeaderStyle = Object.keys(headerStyle).length > 0
      return (
        <View
          className={`${classPrefix}-title`}
          style={hasHeaderStyle ? headerStyle : undefined}
        >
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
  }, [
    left,
    title,
    hasTitle,
    hasHeader,
    description,
    position,
    topInsetEdge,
    edgeTop,
    edgeRight,
    renderCloseIcon,
  ])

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

  const renderPop = () => {
    if (gesturePlatform) {
      return (
        <GesturePanel
          platform={gesturePlatform}
          panelRef={nodeRef}
          options={options}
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
      native &&
      edgePosition &&
      deviceAdapter?.scrollLayout(children, popStyles.height, position)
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
      {topInsetEdge && deviceAdapter && (
        <deviceAdapter.Resize onResize={setEdge} />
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
