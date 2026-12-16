import React, {
  FunctionComponent,
  useState,
  useEffect,
  ReactElement,
  ReactPortal,
  useRef,
  useMemo,
  useCallback,
} from 'react'
import Taro, { nextTick } from '@tarojs/taro'
import * as ReactDOM from 'react-dom'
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
import { useUuid } from '@/hooks/use-uuid'
import { harmony, td } from '@/utils/taro/platform'
import { getScrollParent } from '@/utils/get-scroll-parent'
import {
  readNativeOffset,
  readTouchOrigin,
  wrapNativeScroll,
  hasDynamicScrollLayout,
  useDynamicEdge,
} from './popup-dynamic.taro'
import type {
  BodyRegistry,
  BodyScrollProps,
  NativeSurfaceProps,
  ScrollHandle,
} from './popup-dynamic.taro'
import { nativePopupPlatform, useHarmonySurface } from './popup-harmony.taro'
import {
  beginPopupTouch,
  near,
  heightConstraint,
  percentageHeight,
  isPopupOutwardDrag,
  getPopupPullSpeed,
  isPopupRightSwipe,
  popupScrollTolerance,
  popupGestureSlop,
  popupSpeedWindow,
  settlePopupDrag,
  shouldClosePopupOnSwipe,
} from './popup-gesture.taro'
import type {
  PopupTouchSample,
  ScrollEvent,
  TouchTrack,
  TouchOrigin,
} from './popup-gesture.taro'
import { pxTransform } from '@/utils/taro/px-transform'
import { useConfig } from '@/packages/configprovider/configprovider.taro'

type PopupTouchPlatform = 'h5' | 'mini'

// 保留编译期常量，方便业务构建去掉不适用的端逻辑。
const popupMiniBuild =
  process.env.TARO_ENV === 'weapp' ||
  process.env.TARO_ENV === 'alipay' ||
  process.env.TARO_ENV === 'jd' ||
  process.env.TARO_ENV === 'tt' ||
  process.env.TARO_ENV === 'swan' ||
  process.env.TARO_ENV === 'qq' ||
  process.env.TARO_ENV === 'kwai' ||
  process.env.TARO_ENV === 'lark' ||
  process.env.TARO_ENV === 'xhs'

const popupTouchBuild = popupMiniBuild || process.env.TARO_ENV === 'h5'
const popupNativeBuild =
  process.env.TARO_ENV === 'dynamic' ||
  process.env.TARO_ENV === 'jdharmony_cpp' ||
  process.env.TARO_ENV === 'jdharmony' ||
  process.env.TARO_ENV === 'harmony' ||
  process.env.TARO_ENV === 'harmony-hybrid'

function getPopupTouchPlatform(): PopupTouchPlatform | undefined {
  if (popupNativeBuild) return
  if (popupMiniBuild) return 'mini'
  if (process.env.TARO_ENV === 'h5') return 'h5'
  // 未注入编译目标的组件库消费者也可以按运行时识别。
  const env = Taro.getEnv().toLowerCase()
  if (env === 'web' || env === 'h5') return 'h5'
  if (/^(mini|weapp|alipay|jd|swan|tt|qq|kwai|lark|xhs)$/.test(env))
    return 'mini'
}

function readPopupViewport(touchPlatform?: PopupTouchPlatform) {
  const info = Taro.getSystemInfoSync() as ReturnType<
    typeof Taro.getSystemInfoSync
  > & { lengthScaleRatio?: number }
  const { safeArea, windowHeight, lengthScaleRatio = 1 } = info
  const ratio =
    !touchPlatform && Number.isFinite(lengthScaleRatio) && lengthScaleRatio > 0
      ? lengthScaleRatio
      : 1
  return {
    width: info.windowWidth,
    height: windowHeight,
    // H5 和小程序按可用窗口布局，屏幕状态栏坐标不能直接作为窗口内边距。
    safeTop:
      !touchPlatform && safeArea && safeArea.bottom > safeArea.top
        ? Math.max(0, Math.min(windowHeight, safeArea.top))
        : 0,
    ratio,
    length: (px: number) => (touchPlatform ? `${px}px` : `${px / ratio}vp`),
    platform: touchPlatform ?? nativePopupPlatform(info.platform),
  }
}

function usesDirectSurface(platform: string) {
  return (
    platform === 'android' ||
    platform === 'harmony' ||
    platform === 'h5' ||
    platform === 'mini'
  )
}

// 非原生端保留标准关闭图标和布局，RN 继续走原有弹层。
const skipNative = popupTouchBuild || process.env.TARO_ENV === 'rn'
const GesturePanel = process.env.TARO_ENV === 'rn' ? null : PopupGesturePanel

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

export const Popup: FunctionComponent<
  Partial<TaroPopupProps> &
    Omit<
      React.HTMLAttributes<HTMLDivElement>,
      'onClick' | 'title' | 'onTouchStart' | 'onTouchMove' | 'onTouchEnd'
    >
> = (props) => {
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
    closeOnSwipeRight,
    onCloseOnSwipeRight,
    expandable,
    onReachTopChange,
    expandableBounce,
    closeOnPullDown,
    onCloseOnPullDown,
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
  } = { ...defaultProps, ...props }
  const gesturesEnabled =
    GesturePanel !== null &&
    position === 'bottom' &&
    !resizable &&
    !transition &&
    Boolean(closeOnSwipeRight || expandable || closeOnPullDown)
  const touchPlatform = gesturesEnabled ? getPopupTouchPlatform() : undefined
  const gesturePanel =
    gesturesEnabled && (touchPlatform !== undefined || td() || harmony())
  const { locale } = useConfig()
  const transitionDuration = useMemo(() => {
    return animated ? Number(duration) : 0
  }, [animated, duration])

  const [index, setIndex] = useState(zIndex || _zIndex)
  const [innerVisible, setInnerVisible] = useState(visible)

  const nodeRef = useLockScrollTaro(
    innerVisible && lockScroll && !gesturePanel
  ) as React.MutableRefObject<any>
  const topNodeRef = useRef<HTMLDivElement | null>(null)
  const rootRect = useRef<any>(null)
  const touchStartRef = useRef(0)
  const touchMoveDistanceRef = useRef(0)
  const heightRef = useRef(0)
  const defaultHeightRef = useRef(0)
  const isTouching = useRef(false)

  const classPrefix = 'nut-popup'

  const transitionName = useMemo(() => {
    return transition || `${classPrefix}-slide-${position}`
  }, [transition, position])

  const overlayStyles = useMemo(() => {
    return { ...overlayStyle, ...overlayProps?.style }
  }, [overlayStyle, overlayProps?.style])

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

  const contentZIndex = useMemo(() => {
    return (Number(index) || _zIndex) + 1
  }, [index])

  const durationMs = Number(transitionDuration)
  const durationStyle = useMemo(() => {
    return Number.isFinite(durationMs) &&
      durationMs >= 0 &&
      durationMs !== defaultOverlayProps.duration
      ? ({
          '--nutui-popup-animation-duration': `${durationMs}ms`,
        } as React.CSSProperties)
      : {}
  }, [durationMs])

  const dynamicEdge =
    !skipNative &&
    (position === 'top' || position === 'left' || position === 'right') &&
    td()
  const { edgeTop, edgeMaxHeight } = useDynamicEdge(
    dynamicEdge && style?.top == null,
    readPopupViewport
  )

  const popStyles = useMemo(() => {
    return {
      ...durationStyle,
      zIndex: contentZIndex,
      minHeight,
      ...(duoLayout.enabled ? duoLayout.contentStyle : {}),
      ...(edgeTop
        ? {
            top: edgeTop,
            maxHeight: edgeMaxHeight,
            ...(position === 'top' ? { paddingTop: 0 } : {}),
          }
        : {}),
      ...style,
    }
  }, [
    durationStyle,
    contentZIndex,
    minHeight,
    duoLayout.enabled,
    duoLayout.contentStyle,
    edgeTop,
    edgeMaxHeight,
    position,
    style,
  ])

  const isHalfOpenLandscape = duoLayout.enabled && duoLayout.hingeX !== null

  const isDuoActive =
    position === 'bottom' || position === 'top'
      ? duoLayout.enabled
      : isHalfOpenLandscape

  const popClassName = useMemo(() => {
    return classNames(
      classPrefix,
      {
        [`${classPrefix}-round`]: round || position === 'bottom',
        [`${classPrefix}-${position}`]: true,
        [`${classPrefix}-center-full`]:
          position === 'center' && centerBase === 'full',
        [`${classPrefix}-center-segment-right`]:
          position === 'center' && segment === 'right',
        [`${classPrefix}-duo`]: isDuoActive,
      },
      className
    )
  }, [round, position, centerBase, segment, isDuoActive, className])

  const [popupHeight, setPopupHeight] = useState('')
  const [topBottom, setTopBottom] = useState('')

  const getPopupHeight = useCallback(async () => {
    const rect = await getRectInMultiPlatformWithoutCache(nodeRef.current)
    const height = nodeRef.current?.offsetHeight || rect?.height
    setTopBottom(pxTransform(height))
  }, [nodeRef])

  const notifiedOpen = useRef(false)
  const open = useCallback(() => {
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
    if (!gesturePanel || !notifiedOpen.current) {
      notifiedOpen.current = true
      onOpen?.()
    }
  }, [
    gesturePanel,
    innerVisible,
    position,
    resizable,
    onOpen,
    nodeRef,
    setInnerVisible,
    setIndex,
  ])

  const close = useCallback(() => {
    if (innerVisible) {
      setInnerVisible(false)
      onClose?.()
    }
  }, [innerVisible, onClose])

  // 保持传给动画组件的回调稳定，避免重新渲染中断动画和退场卸载。
  const lifecycle = { open, close, afterShow, afterClose }
  const lifecycleRef = useRef(lifecycle)
  lifecycleRef.current = lifecycle
  const handleEntered = useCallback(
    () => lifecycleRef.current.afterShow?.(),
    []
  )
  const handleExited = useCallback(
    () => lifecycleRef.current.afterClose?.(),
    []
  )

  useEffect(() => {
    if (!visible) notifiedOpen.current = false
    visible ? lifecycleRef.current.open() : lifecycleRef.current.close()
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

  const handleCloseIconClick = useCallback(
    (e: ITouchEvent) => {
      onCloseIconClick(e) && close()
    },
    [onCloseIconClick, close]
  )

  const renderCloseIcon = useCallback(() => {
    if (!closeable) return null
    // Dynamic iOS 上曾出现 SVG 图标能点击却看不见的情况，Dynamic 和鸿蒙统一用文本叉号。
    const defaultIcon =
      !skipNative && (td() || harmony()) ? (
        <Text className={`${classPrefix}-title-dismiss`}>×</Text>
      ) : (
        <Close {...({ 'aria-hidden': true } as any)} />
      )
    const closeClasses = classNames(
      `${classPrefix}-title-right`,
      `${classPrefix}-title-right-${closeIconPosition}`
    )
    return (
      <View
        className={closeClasses}
        onClick={handleCloseIconClick}
        ariaRole="button"
        ariaLabel={closeAriaLabel || locale.close}
      >
        {React.isValidElement(closeIcon) ? closeIcon : defaultIcon}
      </View>
    )
  }, [
    closeable,
    closeIconPosition,
    handleCloseIconClick,
    closeAriaLabel,
    locale.close,
    closeIcon,
  ])

  const renderTop = useCallback(() => {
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
          {position === 'bottom' && (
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
    if (closeable) {
      return renderCloseIcon()
    }
  }, [left, title, description, position, closeable, renderCloseIcon])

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

  // 自定义遮罩可能只覆盖部分区域，全屏容器会拦截遮罩外的点击。
  const modal =
    gesturePanel &&
    !touchPlatform &&
    overlay &&
    overlayProps?.visible !== false &&
    !overlayClassName &&
    !overlayProps?.className &&
    !(duoLayout.enabled && duoOverlayScope === 'base') &&
    Object.keys(overlayStyles).length === 0
  const mask = overlay ? (
    <Overlay
      {...overlayProps}
      zIndex={index}
      style={{
        ...(modal
          ? { position: 'absolute' as const, pointerEvents: 'auto' as const }
          : {}),
        ...overlayStyles,
        ...(duoLayout.enabled && duoOverlayScope === 'base'
          ? duoLayout.baseMaskStyle
          : {}),
      }}
      className={overlayClassName}
      visible={innerVisible}
      closeOnOverlayClick={closeOnOverlayClick}
      lockScroll={lockScroll && !modal}
      duration={transitionDuration}
      onClick={handleOverlayClick}
    />
  ) : null

  const dialogLabel =
    ariaLabel || (typeof title === 'string' ? title : undefined)
  const renderPop = () => {
    if (gesturePanel && GesturePanel) {
      return (
        <GesturePanel
          touchPlatform={touchPlatform}
          lockScroll={lockScroll}
          ariaLabel={dialogLabel}
          visible={Boolean(innerVisible)}
          className={popClassName}
          style={popStyles}
          duration={transitionDuration}
          destroyOnClose={destroyOnClose}
          onClose={close}
          afterShow={afterShow}
          afterClose={afterClose}
          onClick={onClick}
          mask={modal ? mask : undefined}
          maskZIndex={index}
          onMaskClick={closeOnOverlayClick ? handleOverlayClick : undefined}
          header={header}
          top={top}
          closeOnSwipeRight={closeOnSwipeRight}
          onCloseOnSwipeRight={onCloseOnSwipeRight}
          expandable={expandable}
          onReachTopChange={onReachTopChange}
          expandableBounce={expandableBounce}
          closeOnPullDown={closeOnPullDown}
          onCloseOnPullDown={onCloseOnPullDown}
        >
          {children}
        </GesturePanel>
      )
    }

    const scrollLayout =
      dynamicEdge &&
      hasDynamicScrollLayout(children, popStyles.height, position)
    return (
      <ConfigurableCSSTransition
        nodeRef={nodeRef}
        classNames={transitionName}
        mountOnEnter
        unmountOnExit={destroyOnClose}
        timeout={Number(transitionDuration)}
        in={innerVisible}
        onEntered={handleEntered}
        onExited={handleExited}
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
          {renderTop()}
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

  const renderNode = () => {
    return (
      <>
        {!modal && mask}
        {renderPop()}
      </>
    )
  }

  const resolveContainer = (getContainer: any) =>
    (typeof getContainer === 'function' ? getContainer() : getContainer) ||
    document.body

  const renderToContainer = (getContainer: any, node: ReactElement) => {
    if (getContainer) {
      const container = resolveContainer(getContainer)
      return ReactDOM.createPortal(node, container) as ReactPortal
    }
    return node
  }

  return <>{renderToContainer(portal as any, renderNode())}</>
}

Popup.displayName = 'NutPopup'

// 各端共享同一个面板与手势生命周期。
type GestureProps = Pick<
  TaroPopupProps,
  | 'closeOnSwipeRight'
  | 'onCloseOnSwipeRight'
  | 'expandable'
  | 'onReachTopChange'
  | 'expandableBounce'
  | 'closeOnPullDown'
  | 'onCloseOnPullDown'
>

// 切换手势归属时尽快生效，避免正文和面板同时响应。部分 Taro 渲染器没有 flushSync。
function commitOwnership(update: () => void) {
  if (typeof ReactDOM.flushSync === 'function') ReactDOM.flushSync(update)
  else update()
}

const stopTouch: CommonEventFunction = (event) => event.stopPropagation()
const stopTouches = {
  onTouchStart: stopTouch,
  onTouchMove: stopTouch,
  onTouchEnd: stopTouch,
  onTouchCancel: stopTouch,
}

type GesturePanelProps = GestureProps & {
  touchPlatform?: PopupTouchPlatform
  lockScroll?: boolean
  ariaLabel?: string
  children: React.ReactNode
  header: React.ReactNode
  top: React.ReactNode
  className: string
  style: React.CSSProperties
  visible: boolean
  duration: number
  destroyOnClose: boolean
  onClose: () => void
  afterShow?: () => void
  afterClose?: () => void
  mask?: React.ReactNode
  maskZIndex?: number
  onMaskClick?: (event: ITouchEvent) => void
  onClick?: (event: ITouchEvent) => void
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

function awaitingDirection(track: TouchTrack) {
  return !track.owner && (track.kind === 'pending' || track.kind === 'vertical')
}

function PopupGesturePanel({
  touchPlatform,
  lockScroll,
  ariaLabel,
  children,
  header,
  top,
  className,
  style,
  visible,
  duration,
  destroyOnClose,
  onClose,
  afterShow,
  afterClose,
  onClick,
  mask,
  maskZIndex,
  onMaskClick,
  expandable = false,
  expandableBounce = true,
  closeOnPullDown = false,
  closeOnSwipeRight = false,
  onCloseOnPullDown,
  onCloseOnSwipeRight,
  onReachTopChange,
}: GesturePanelProps) {
  const id = useUuid()
  const panelId = `nut-popup-gesture-${id}`
  const rootId = `${panelId}-root`
  const spacerId = `${panelId}-spacer`
  const surfaceId = `${panelId}-surface`
  const web =
    process.env.TARO_ENV === 'h5' ||
    (!popupNativeBuild && !popupMiniBuild && touchPlatform === 'h5')
  const panelRef = useLockScrollTaro(web && visible && !!lockScroll)
  const [viewport, setViewport] = useState(() =>
    readPopupViewport(touchPlatform)
  )
  const { measureHost, full, setHostHeight } = useHarmonySurface(
    viewport.platform,
    viewport.height
  )
  Taro.useResize?.(() => {
    setHostHeight(undefined)
    setViewport(readPopupViewport(touchPlatform))
  })

  const {
    width,
    minWidth,
    maxWidth,
    left,
    right,
    marginLeft,
    marginRight,
    zIndex,
    height,
    minHeight,
    maxHeight,
    ...panelStyle
  } = style
  const { length, platform, ratio } = viewport
  const scale = viewport.width / 375 || 1
  const preferredHeight = percentageHeight(height, full)
  // 查询失败时仍需一个可用的停靠点。正常布局以 Panel 实测值为准。
  const minimumHeight = heightConstraint(minHeight, full, ratio) ?? full * 0.26
  const maximumHeight = heightConstraint(maxHeight, full, ratio) ?? full
  const fallbackHeight = Math.min(
    full,
    Math.max(1, minimumHeight, Math.min(preferredHeight ?? 0, maximumHeight))
  )

  const measurementKey = [
    full,
    viewport.width,
    ratio,
    className,
    width,
    height,
    minHeight,
    maxHeight,
    left,
    right,
  ].join('|')
  const [measurement, setMeasurement] = useState<{
    key: string
    height: number
  }>()
  const measured = !measureHost && measurement?.key === measurementKey
  const base = measured ? measurement.height : fallbackHeight
  const surfaceHeight = expandable ? full : base
  const iosExpansion = platform === 'ios' && expandable
  // H5 和小程序只使用 View 位移。Android、鸿蒙另有原生嵌套滚动层。
  const direct = popupTouchBuild || usesDirectSurface(platform)
  const Surface = touchPlatform ? View : ScrollView
  const android = platform === 'android'
  const harmonyFrame = platform === 'harmony'
  const measureOnPress =
    touchPlatform === 'mini' || (harmonyFrame && expandable)
  const [transitionTarget, setTransitionTarget] = useState<number>()

  const [phase, setPhase] = useState<'hidden' | 'opening' | 'open' | 'closing'>(
    'hidden'
  )
  const [visibleHeight, setVisibleHeight] = useState(0)
  const open = visible && phase === 'open'
  // 原生面板可自由滚动、暂停，或限定在按下时的停靠高度。
  const [surface, setSurface] = useState<'paused' | { dock: number }>()
  // 纵拖锁定正文滚动，侧滑还需要冻结布局高度。
  const [bodyLock, setBodyLock] = useState<'drag' | { height: number }>()
  const bodyLocked = !!bodyLock
  const touch = useRef<TouchTrack>()

  const dragging = useRef(false)
  const bodyOffsets = useRef<BodyRegistry>({
    nodes: new WeakMap(),
    tops: new Map(),
  })
  // 只有小程序需要随展开开关增删列表末端标记，H5 保留已滚动的正文节点。
  const measureListEnd = touchPlatform === 'mini' && expandable
  const touchBody = useMemo(
    () =>
      !popupNativeBuild && touchPlatform
        ? createPopupTouchBody(
            web,
            panelId,
            bodyOffsets.current.tops,
            measureListEnd
          )
        : undefined,
    [web, touchPlatform, panelId, measureListEnd]
  )
  const vertical = expandable || closeOnPullDown
  // H5 通过原生事件取消滚动，不必在手势开始和结束时重建列表属性。
  const locked = !web && bodyLocked
  const { body, paths } = useMemo(() => {
    const paths = new Set<string>()
    const positions = vertical ? { ...bodyOffsets.current, paths } : undefined
    const body = mapBodyScroll(children, (child, path) => {
      if (touchBody) {
        if (child.props.scrollY && !child.props.scrollX) paths.add(path)
        return touchBody.wrap(child, path, locked)
      }
      if (popupTouchBuild || !child.props.scrollY) return child
      return wrapNativeScroll(child, path, {
        platform,
        locked,
        closeOnSwipeRight,
        positions,
      })
    })
    return { body, paths }
  }, [children, platform, locked, closeOnSwipeRight, vertical, touchBody])

  useEffect(() => {
    if (
      vertical &&
      visible &&
      measured &&
      !bodyLocked &&
      transitionTarget === undefined
    ) {
      return touchBody?.measure(paths)
    }
  }, [
    vertical,
    visible,
    measured,
    bodyLocked,
    transitionTarget,
    touchBody,
    paths,
    base,
  ])

  // 嵌套正文共用一个原生滚动范围。Android、鸿蒙的显隐与展开仍由
  // transform 控制，原生滚动只负责从当前高度向下的往返。
  // Android 关闭旧版 ScrollView 的纵向滚动后会拉伸子节点。保持 v2 的
  // 纵向布局，只在存在嵌套列表时把直接拖动交给原生层。
  const native = !popupTouchBuild && !touchPlatform
  const nativeDrag = native && (!direct || paths.size > 0)
  const dynamicSurface = native && !harmonyFrame
  const nativeTop = dynamicSurface && !!top
  const bounded = native && !mask
  const accessory = (bounded || (android && expandable)) && top
  const topId = accessory ? `${panelId}-top` : undefined
  const [topHeight, setTopHeight] = useState(0)
  const [nativeEnd, setNativeEnd] = useState<number>()

  // 只保留当前列表的位置，已移除的列表不能阻止标题区快甩。
  useEffect(() => {
    const { tops } = bodyOffsets.current
    if (destroyOnClose && phase === 'hidden') tops.clear()
    else
      tops.forEach((_, path) => {
        if (!paths.has(path)) tops.delete(path)
      })
  }, [paths, destroyOnClose, phase])
  const scroll = useRef<ScrollHandle | null>(null)
  const setScroll = useCallback((node: unknown) => {
    scroll.current = node as ScrollHandle | null
  }, [])
  const offset = useRef(0)
  const settled = useRef(0)
  const atTop = useRef(false)
  const closeRequested = useRef(false)
  const motion = useRef<{
    target: number
    finish?: () => void
    timer?: ReturnType<typeof setTimeout>
  }>()
  const lifecycle = useRef({ afterShow, afterClose, onReachTopChange })
  lifecycle.current = { afterShow, afterClose, onReachTopChange }

  useEffect(
    () => () => {
      touch.current = undefined
      if (atTop.current) lifecycle.current.onReachTopChange?.(false)
    },
    []
  )

  function publish(next: number) {
    offset.current = next
    // iOS 下拉时由原生滚动带动面板。低于初始高度后保持内容尺寸不变，避免改变滚动范围。
    if (direct || expandable) {
      const height = direct ? next : Math.max(base, next)
      setVisibleHeight(height)
    }
    reportTop(next)
  }

  function reportTop(next: number) {
    const nextAtTop = expandable && next >= full - popupScrollTolerance
    if (atTop.current !== nextAtTop) {
      atTop.current = nextAtTop
      lifecycle.current.onReachTopChange?.(nextAtTop)
    }
  }

  function clearMotion() {
    const active = motion.current
    if (active && active.timer !== undefined) clearTimeout(active.timer)
    motion.current = undefined
  }

  function interruptMotion() {
    clearMotion()
    setTransitionTarget(undefined)
  }

  function finishMotion() {
    const active = motion.current
    if (!active) return
    interruptMotion()
    setBodyLock(undefined)
    active.finish?.()
  }

  function scrollTo(top: number, animated = false) {
    scroll.current?.scrollTo({ top, animated })
  }

  function move(target: number, animate: boolean, finish?: () => void) {
    clearMotion()
    motion.current = { target, finish }
    const animated = animate && duration > 0 && !near(target, offset.current)
    if (!animated) {
      if (!direct) scrollTo(target)
      publish(target)
      finishMotion()
      return
    }
    if (direct) setTransitionTarget(target)
    motion.current.timer = setTimeout(
      () => {
        // iOS 的 scrollTo 异步生效。超时只补定位，触顶由实际位置确认。
        if (!direct) scrollTo(target)
        const checkTop = iosExpansion && near(target, full)
        // iOS 节点的 scrollTop 使用 vp，滚动事件和目标高度已是窗口坐标。
        const top = checkTop ? scroll.current?.scrollTop : undefined
        const position = top == null ? offset.current : top * ratio
        if (!checkTop || near(position, full)) publish(target)
        finishMotion()
      },
      direct ? duration : duration + 80
    )
    if (!direct) scrollTo(target, true)
  }

  const commands = useRef(move)
  commands.current = move
  const shown = useRef(false)
  const hasMounted = useRef(visible)
  // 向上吸附时先补齐目标高度，避免位移动画结束前底部露出空隙。
  const layoutHeight =
    bodyLock && bodyLock !== 'drag'
      ? bodyLock.height
      : Math.max(visibleHeight, transitionTarget ?? 0)
  const measuring = visible && !measured
  // 只在离开初始停靠点向上展开时接管高度。收起、下拉和侧滑保留原始 CSS。
  const expanded =
    !measuring && expandable && layoutHeight > base + popupScrollTolerance
  const watchPanel =
    open &&
    measured &&
    !expanded &&
    !bodyLocked &&
    transitionTarget === undefined
  // Dynamic 首帧可能只返回默认最小高度。稳定后即使等于最小高度也尊重实测值。
  const checkMinimum = measuring && dynamicSurface && preferredHeight != null
  const updateDock = useCallback(
    (value: number) => {
      const valid = Number.isFinite(value) && value > 0
      if (measureHost) {
        setHostHeight(valid ? Math.min(full, value) : full)
        return
      }
      const next =
        valid && !(checkMinimum && near(value, minimumHeight))
          ? Math.min(full, value)
          : fallbackHeight
      if (
        measuring ||
        (valid &&
          !motion.current &&
          !dragging.current &&
          !near(next, settled.current))
      ) {
        setMeasurement({ key: measurementKey, height: next })
      }
    },
    [
      measureHost,
      setHostHeight,
      full,
      checkMinimum,
      minimumHeight,
      fallbackHeight,
      measuring,
      measurementKey,
    ]
  )

  // Dynamic onLayout 与手势坐标同单位，只有 SelectorQuery 的 vp 需要换算。
  const layoutEvents =
    dynamicSurface && watchPanel
      ? {
          onLayout: (event: { detail: { height: number } }) =>
            updateDock(event.detail?.height),
        }
      : undefined
  const observe = web && typeof ResizeObserver !== 'undefined'
  const autoChildren = !observe && watchPanel && children
  const autoHeader = !observe && watchPanel && header

  useEffect(() => {
    if (!measuring && !watchPanel) return
    hasMounted.current = true
    let active = true
    let observer: ResizeObserver | undefined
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
        if (available > 0 && !near(available, full)) {
          setHostHeight(available)
          return
        }
        updateDock(Number(value) * ratio)
      }
      // H5 的 SelectorQuery 无法查到页面之外的 portal。
      if (web) {
        const panel = document.getElementById(panelId)
        const read = () => onMeasure(panel?.getBoundingClientRect().height)
        if (!measuring && panel && observe) {
          observer = new ResizeObserver(read)
          observer.observe(panel)
        } else read()
      } else {
        readPopupHeight(
          measureHost ? surfaceId : panelId,
          onMeasure,
          harmonyFrame && !measureHost && (!bounded || measuring)
            ? surfaceId
            : undefined,
          topId
        )
      }
    })
    return () => {
      active = false
      observer?.disconnect()
    }
  }, [
    measuring,
    watchPanel,
    web,
    observe,
    ratio,
    full,
    viewport.height,
    setHostHeight,
    harmonyFrame,
    measureHost,
    surfaceId,
    panelId,
    autoChildren,
    autoHeader,
    bounded,
    topId,
    accessory,
    updateDock,
  ])

  // 展开范围变化后，原来的拖动或吸附目标可能失效。已打开的面板只复位，避免重复触发 afterShow。
  const expansionEnabled = visible && expandable
  useEffect(() => {
    let active = true
    const track = touch.current
    if (
      measureOnPress &&
      visible &&
      measured &&
      track &&
      awaitingDirection(track)
    ) {
      track.startOffset = base
    } else {
      touch.current = undefined
    }
    setTransitionTarget(undefined)
    dragging.current = false
    closeRequested.current = false
    setSurface(undefined)
    if (visible && measured) {
      setNativeEnd(undefined)
      setBodyLock(undefined)
      settled.current = base
      if (shown.current) {
        commands.current(base, false)
      } else {
        setPhase('opening')
        Taro.nextTick(() => {
          if (active) {
            commands.current(base, true, () => {
              setPhase('open')
              if (!shown.current) {
                shown.current = true
                lifecycle.current.afterShow?.()
              }
            })
          }
        })
      }
    } else if (!visible && settled.current > 0) {
      shown.current = false
      setPhase('closing')
      commands.current(0, true, () => {
        settled.current = 0
        setMeasurement(undefined)
        setPhase('hidden')
        lifecycle.current.afterClose?.()
      })
    }
    return () => {
      active = false
      clearMotion()
    }
  }, [visible, measured, base, expansionEnabled, measureOnPress])

  // Android、鸿蒙以 scrollTop 驱动原生回位。先同步手指松开位置，
  // 再下发停靠点，避免连续两次设置相同 scrollTop 被渲染器忽略。
  useEffect(() => {
    if (nativeEnd != null && visible) setNativeEnd(undefined)
  }, [nativeEnd, visible])

  // iOS 的原生位置就是面板高度。另两端相对停靠点计算位移。
  function panelPosition(top: number) {
    return direct ? settled.current + top - surfaceHeight : top
  }

  function handleScroll(event: ScrollEvent) {
    const next = readNativeOffset(event, surfaceId, surfaceHeight)
    if (next === undefined) {
      return
    }
    const track = touch.current
    if (
      track &&
      track.release === undefined &&
      track.end?.stopped &&
      !near(track.end.top, next)
    ) {
      track.end = undefined
    }
    // 嵌套下拉期间只报告触顶变化，保持正文视口尺寸不变。
    if (direct) {
      if (open && !motion.current && (!track || track.nativePull)) {
        reportTop(panelPosition(next))
      }
      return
    }
    if (track?.nativePull && !motion.current) {
      offset.current = next
      reportTop(next)
      return
    }
    if (track && track.kind === 'side') return
    if (track && !motion.current) {
      if (track.body) return
      if (open && track.kind === 'vertical') {
        if (
          !track.owner &&
          track.release === undefined &&
          !near(next, track.startOffset)
        ) {
          track.owner = 'panel'
          commitOwnership(() => setBodyLock('drag'))
        }
        if (!near(next, offset.current)) dragging.current = true
      }
    }
    publish(next)
    if (motion.current && near(next, motion.current.target)) {
      finishMotion()
    }
  }

  function requestClose(reason: 'swipe' | 'pull') {
    const guard = reason === 'swipe' ? onCloseOnSwipeRight : onCloseOnPullDown
    if (!closeRequested.current && visible && (!guard || guard() === true)) {
      closeRequested.current = true
      onClose()
      return
    }
    move(settled.current, true)
  }

  function settleVertical() {
    if (!open || closeRequested.current) return
    const track = touch.current
    dragging.current = false
    touch.current = undefined
    const end = track && track.end
    const nativePull = track && track.nativePull
    const position = end ? panelPosition(end.top) : offset.current
    if (nativePull && end) {
      if (!direct) offset.current = position
      if (settled.current - position <= popupScrollTolerance) return
      if (direct) setNativeEnd(end.top)
    }
    const pullSpeed =
      track && track.canFlick && track.release && track.release !== 'cancel'
        ? getPopupPullSpeed(track.samples, track.release, scale)
        : undefined
    const target = settlePopupDrag({
      base,
      settled: settled.current,
      full,
      offset: position,
      scale,
      expandable,
      expandableBounce,
      closeOnPullDown,
      pullSpeed,
      closeHeight: track?.closeHeight,
    })
    if (target === 0) {
      requestClose('pull')
    } else if (!direct || !nativePull || target !== settled.current) {
      settled.current = target
      move(target, true)
    }
  }

  function handleDragStart(event: ScrollEvent) {
    const next = readNativeOffset(event, surfaceId, surfaceHeight)
    if (next === undefined || !open) return
    const track = touch.current
    if (track && track.nativePull) {
      if (surface === 'paused') return
    } else if (
      direct ||
      (track &&
        (track.body || track.kind === 'blocked' || track.kind === 'side'))
    ) {
      return
    }
    interruptMotion()
    dragging.current = true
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
        track.owner ||
        (release && release.y - track.start.y >= popupGestureSlop * scale)
      if (!dragged) return
      // scrollEnd 也可能是手指中途停住。等本轮原生事件派发完，优先使用 dragEnd。
      Taro.nextTick(() => {
        if (touch.current === track && track.end === end) settleVertical()
      })
    } else if (release !== 'cancel' || dragging.current) {
      // 取消触摸后，只有本次原生拖动的 dragStart 和 dragEnd 能确认位移。
      settleVertical()
    }
  }

  function finishVerticalDrag(event: ScrollEvent, stopped = false) {
    const next = readNativeOffset(event, surfaceId, surfaceHeight)
    const track = touch.current
    if (
      next === undefined ||
      !open ||
      (track && track.end && !track.end.stopped)
    ) {
      return
    }
    // iOS 吸附可能缺少最后一帧 scroll，只接受当前停靠点的结束事件。
    if (
      stopped &&
      iosExpansion &&
      !track &&
      !dragging.current &&
      near(next, full) &&
      near(motion.current?.target ?? settled.current, full)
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
          !motion.current &&
          !near(next, surfaceHeight)
        ) {
          setNativeEnd(next)
        }
        return
      }
      if (!dragging.current || (track && track.body)) return
      publish(next)
    }
    if (!track) {
      settleVertical()
      return
    }
    track.end = { top: next, stopped }
    finishTouch(track)
  }

  function handleScrollEnd(event: ScrollEvent) {
    finishVerticalDrag(event, true)
  }

  function sample(
    point: ITouchEvent['touches'][number],
    event: ITouchEvent
  ): PopupTouchSample {
    const time = touchPlatform === 'mini' ? touchTime(event) : event.timeStamp
    return { x: point.pageX, y: point.pageY, time }
  }

  const cancelTouch = useCallback(
    (animate = true) => {
      const track = touch.current
      if (!track) return
      touch.current = undefined
      dragging.current = false
      setSurface(undefined)
      if (direct) setBodyLock(undefined)
      if (
        track.kind === 'side' ||
        track.kind === 'pull' ||
        track.owner === 'panel' ||
        !near(offset.current, settled.current)
      ) {
        commands.current(settled.current, animate)
      }
    },
    [direct]
  )

  useEffect(() => {
    const kind = touch.current?.kind
    if (!closeOnSwipeRight && (kind === 'pending' || kind === 'side')) {
      cancelTouch()
    }
  }, [closeOnSwipeRight, cancelTouch])

  function startTouch(event: ITouchEvent) {
    if (event.touches.length > 1) {
      cancelTouch()
      return
    }
    if (!open || closeRequested.current || event.touches.length !== 1) {
      return
    }
    if (direct && motion.current) {
      publish(motion.current.target)
      finishMotion()
    }
    const previous = touch.current
    if (previous && previous.release === undefined) {
      // A fresh pointer supersedes an unfinished drag. Do not start a
      // return animation underneath the new Android gesture.
      cancelTouch(!direct)
    } else if (previous?.nativePull) {
      dragging.current = false
    } else if (dragging.current) {
      settleVertical()
    }
    if (closeRequested.current) {
      return
    }
    if (bodyLocked && !motion.current) {
      setBodyLock(undefined)
    }
    const point = event.touches[0]
    const start = sample(point, event)
    const inSwipeArea =
      closeOnSwipeRight && start.x >= 0 && start.x < viewport.width / 2
    const origin =
      touchBody?.origin(event) ??
      (popupTouchBuild
        ? {}
        : readTouchOrigin(
            event,
            bodyOffsets.current.nodes,
            inSwipeArea && platform === 'harmony'
          ))
    const track = beginPopupTouch({
      start,
      id: point.identifier,
      origin,
      direct,
      // Android 的外层 ScrollView 也会接管标题下拉，不能再用 JS 同时移动面板。
      nativePull:
        nativeDrag &&
        (origin.body
          ? origin.body.backward
          : android && !origin.horizontal && !origin.unmanaged),
      offset: offset.current,
      settled: settled.current,
      base,
      inSwipeArea,
      tops: bodyOffsets.current.tops,
      closeOnPullDown,
    })
    touch.current = track
    if (track.canFlick && !track.body && touchBody?.hasScrolledBody()) {
      track.canFlick = false
    }
    // 按下时校准独立更新的内容。手势归属确定后不再改变起点。
    if (
      measureOnPress &&
      (watchPanel || (touchBody && expandable && track.body?.forward))
    ) {
      const apply = (value: number, remaining?: number) => {
        if (touch.current !== track) return
        // 拖动已经开始时只校准关闭阈值，不改变位移基准或手势归属。
        if (touchBody && watchPanel && Number.isFinite(value) && value > 0)
          track.closeHeight = Math.min(full, value)
        if (!awaitingDirection(track)) return
        if (track.body && remaining != null) track.body.remaining = remaining
        if (track.pendingUp) {
          followTouch(track, track.pendingUp)
          return
        }
        if (watchPanel) updateDock(value)
      }
      if (touchBody) touchBody.measurePress(paths, origin, apply)
      else readPopupHeight(panelId, apply)
    }
    if (nativeDrag) {
      commitOwnership(() => {
        if (track.nativePull) {
          // iOS 正文拖动时限制上限，反向滑动时先复位，再滚正文。
          setSurface(direct ? undefined : { dock: settled.current })
        } else if (direct || track.kind === 'blocked' || track.body) {
          setSurface('paused')
        } else {
          // 左半屏只是侧滑候选。按下时暂停 iOS 原生滚动会丢失整次纵拖。
          setSurface(undefined)
        }
      })
    }
  }

  function follow(target: number) {
    if (!near(target, offset.current)) {
      scrollTo(target)
      publish(target)
    }
  }

  function followPull(track: TouchTrack, pageY: number) {
    const lower = closeOnPullDown ? 0 : base
    const next = track.startOffset - (pageY - track.start.y)
    follow(Math.max(lower, Math.min(surfaceHeight, next)))
  }

  function moveTouch(event: ITouchEvent & { cancelable?: boolean }) {
    const track = touch.current
    if (!track) return
    if (event.touches.length !== 1) {
      cancelTouch()
      return
    }
    const point = event.touches[0]
    if (point.identifier !== track.id) return
    if (track.release !== undefined || track.kind === 'blocked') return
    if (track.end?.stopped) track.end = undefined
    const current = sample(point, event)
    if (track.canFlick || track.kind === 'side') {
      track.samples.push(current)
      while (
        track.samples.length > 1 &&
        current.time - track.samples[0].time > popupSpeedWindow
      ) {
        track.samples.shift()
      }
    }
    if (!track.owner) followTouch(track, current, event)
  }

  function followTouch(
    track: TouchTrack,
    current: PopupTouchSample,
    event?: ITouchEvent & { cancelable?: boolean }
  ) {
    const dx = current.x - track.start.x
    const dy = current.y - track.start.y
    const slop = popupGestureSlop * scale
    if (track.kind === 'vertical' || track.kind === 'pending') {
      if (track.pendingUp && dy > -slop) {
        track.owner = 'body'
        return
      }
      if (Math.max(Math.abs(dx), Math.abs(dy)) < slop) return
      if (web && event?.cancelable === false) {
        track.owner = 'body'
        return
      }
      const side = track.kind === 'pending' && isPopupRightSwipe(dx, dy)
      if (side) {
        track.samples = [track.start, current]
      } else if (track.unmanaged) {
        track.kind = 'blocked'
        return
      } else if (track.body || direct) {
        // 小程序首个 move 可能先于查询返回。正文仍可滚动，确认起点到底后才接管上滑。
        if (
          touchPlatform === 'mini' &&
          expandable &&
          track.body?.forward &&
          track.body.remaining == null &&
          dy < -Math.abs(dx)
        ) {
          track.kind = 'vertical'
          track.pendingUp = current
          return
        }
        track.pendingUp = undefined
        if (
          !isPopupOutwardDrag(
            track,
            dx,
            dy,
            base,
            full,
            expandable,
            closeOnPullDown,
            !!touchPlatform
          )
        ) {
          track.owner = track.nativePull && !track.body ? 'panel' : 'body'
          track.kind = 'vertical'
          return
        }
      } else if (track.kind === 'vertical') return
      else {
        // Native scrolling can start before the first JS move reaches us.
        track.kind = 'vertical'
        if (
          !motion.current &&
          !dragging.current &&
          !near(offset.current, track.startOffset)
        ) {
          dragging.current = true
        }
        return
      }
      interruptMotion()
      track.nativePull = false
      track.end = undefined
      track.kind = side ? 'side' : 'pull'
      dragging.current = !side
      commitOwnership(() => {
        setSurface('paused')
        setBodyLock(side ? { height: track.startOffset } : 'drag')
      })
    }
    if (web && event?.cancelable) event.preventDefault()
    if (track.kind === 'pull') {
      followPull(track, current.y)
      return
    }
    follow(Math.max(0, settled.current - Math.max(0, dx - slop)))
  }

  function endTouch(event: ITouchEvent) {
    const track = touch.current
    if (!track || track.release !== undefined) return
    const point = Array.from(event.changedTouches).find(
      (item) => item.identifier === track.id
    )
    if (!point && event.touches?.length) return
    const release = point ? sample(point, event) : null
    if (
      track.nativePull ||
      (!direct && track.kind === 'vertical' && !track.body)
    ) {
      track.release = release
      setSurface(undefined)
      finishTouch(track)
      return
    }
    if (!release) {
      cancelTouch()
      return
    }
    setSurface(undefined)
    if (track.kind === 'pull') {
      track.release = release
      if (direct) setBodyLock(undefined)
      if (Number.isFinite(release.y)) followPull(track, release.y)
      settleVertical()
      return
    }
    touch.current = undefined
    dragging.current = false
    if (track.kind === 'side') {
      const recent = track.samples.find(
        ({ time }) =>
          release.time > time && release.time - time <= popupSpeedWindow
      )
      const distance = Math.max(
        0,
        release.x - track.start.x - popupGestureSlop * scale
      )
      if (
        closeOnSwipeRight &&
        shouldClosePopupOnSwipe(
          distance,
          track.closeHeight ?? settled.current,
          scale,
          recent,
          release
        )
      ) {
        requestClose('swipe')
      } else {
        move(settled.current, true)
      }
    } else if (
      track.kind === 'pending' &&
      !motion.current &&
      !near(offset.current, settled.current)
    ) {
      move(settled.current, true)
    }
  }

  // H5 ScrollView 会阻止 touchmove 冒泡，且 React 委托监听可能是 passive。
  const moveRef = useRef(moveTouch)
  moveRef.current = moveTouch
  const mounted =
    visible || phase !== 'hidden' || (!destroyOnClose && hasMounted.current)
  useEffect(() => {
    if (web && mounted) return touchBody?.listen?.(moveRef)
  }, [web, mounted, touchBody])

  if (!mounted) return null

  // Taro View 的触摸属性声明为通用事件，宿主实际派发触摸事件。
  const touchHandlers = {
    onTouchStart: startTouch as CommonEventFunction,
    onTouchMove: web ? undefined : (moveTouch as CommonEventFunction),
    onTouchEnd: endTouch as CommonEventFunction,
    onTouchCancel: () => {
      // Android 可能先取消子节点触摸，再派发原生 dragStart。保留本次手势等待 dragEnd。
      const track = touch.current
      if (!track || track.release !== undefined) return
      if (android && track.nativePull) {
        track.release = 'cancel'
        finishTouch(track)
        return
      }
      cancelTouch()
    },
  }
  const surfaceProps = !native
    ? {
        ...(touchPlatform === 'mini' && { catchMove: lockScroll }),
      }
    : ({
        ...(!direct
          ? { ref: setScroll }
          : {
              scrollTop:
                measuring || phase === 'hidden'
                  ? 0
                  : (nativeEnd ?? surfaceHeight),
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
          !direct || (expandable && onReachTopChange)
            ? handleScroll
            : undefined,
        onDragStart: handleDragStart,
        onDragEnd: finishVerticalDrag,
        onScrollEnd: handleScrollEnd,
      } satisfies NativeSurfaceProps)
  // H5 和小程序收起时由 Flex 贴底，子组件独立更新也不会改变底边位置。
  const alignBottom = !!touchPlatform && !expanded
  // iOS 正文拖动时只允许滚回当前停靠点。Android 开启展开时会滚到窗口高度，
  // 从面板下方的空白中分出挂件所需空间放在上方，保持总行程与百分比基准不变。
  const travel = surface && surface !== 'paused' ? surface.dock : surfaceHeight
  const panelHeight = Math.max(base, layoutHeight)
  const space = Math.max(0, travel - panelHeight)
  const topSpace = android && topId ? Math.min(topHeight, space) : 0
  const remaining = space - topSpace
  const frameHeight =
    !dynamicSurface && !expanded ? base : surfaceHeight - topSpace
  const surfaceMotion =
    direct && !measureHost
      ? {
          transform: `translateY(${length(frameHeight - (transitionTarget ?? visibleHeight))})`,
          transition: `transform ${transitionTarget === undefined ? 0 : duration}ms cubic-bezier(0, 0, 0.15, 1)`,
        }
      : undefined
  const paddingTop = expandable
    ? Math.max(0, viewport.safeTop - (full - layoutHeight))
    : 0

  // 背景和自定义遮罩要直接接收面板外的点击，只有原生滚动层需要限制命中范围。
  const hitHeight =
    bounded && !measuring
      ? Math.min(full, panelHeight + (topId ? topHeight : 0))
      : full
  const frame = {
    width,
    minWidth,
    maxWidth,
    left,
    right,
    marginLeft,
    marginRight,
    zIndex,
    position: mask ? 'absolute' : 'fixed',
  } as const
  const panelContent = (
    <View
      id={panelId}
      ref={web ? panelRef : undefined}
      ariaRole="dialog"
      ariaLabel={ariaLabel}
      className={`${className} nut-popup-gesture-panel`}
      style={{
        ...(alignBottom && open && { pointerEvents: 'auto' }),
        ...panelStyle,
        ...(harmonyFrame && {
          position: 'absolute' as const,
          bottom: expanded ? 'auto' : 0,
          top: expanded ? 0 : 'auto',
        }),
        height: expanded ? length(layoutHeight) : height,
        minHeight: minHeight === '' ? undefined : minHeight,
        maxHeight: expanded ? length(full) : maxHeight,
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
    <>
      {!native && top && phase !== 'hidden' && visibleHeight > 0 && (
        <View
          className="nut-popup-gesture-top"
          style={{ ...frame, ...surfaceMotion, bottom: length(frameHeight) }}
        >
          {top}
        </View>
      )}
      <Surface
        id={surfaceId}
        className="nut-popup-gesture-surface"
        style={{
          ...(bounded ? { position: 'absolute' as const } : frame),
          ...surfaceMotion,
          height: harmonyFrame ? '100%' : length(full),
          justifyContent: alignBottom ? 'flex-end' : undefined,
          opacity: measuring || phase === 'hidden' ? 0 : 1,
          display: !visible && phase === 'hidden' ? 'none' : undefined,
          pointerEvents: open && !alignBottom ? 'auto' : 'none',
        }}
        {...surfaceProps}
        {...stopTouches}
      >
        {dynamicSurface && (!measuring || topId) && (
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
        {dynamicSurface && expandable && !measuring && remaining > 0 && (
          <View
            className="nut-popup-gesture-spacer"
            style={{ height: length(remaining) }}
          />
        )}
      </Surface>
    </>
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
            native &&
            offset.current < full - popupScrollTolerance &&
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

// 仅遍历 View 和 Fragment，业务组件内部的滚动容器由业务管理。
function mapBodyScroll(
  children: React.ReactNode,
  wrap: (
    child: React.ReactElement<BodyScrollProps>,
    path: string
  ) => React.ReactNode,
  parent = ''
): React.ReactNode {
  return React.Children.map(children, (child, index) => {
    if (!React.isValidElement<BodyScrollProps>(child)) return child
    const path = `${parent}/${child.key == null ? index : `$${child.key}`}`
    if (child.type === ScrollView) return wrap(child, path)
    if (
      (child.type === React.Fragment || child.type === View) &&
      child.props.children
    ) {
      return React.cloneElement(
        child,
        {},
        mapBodyScroll(child.props.children, wrap, path)
      )
    }
    return child
  })
}

// H5 和小程序的滚动交接
// 小程序冒泡时 Taro 会为每层创建事件，原始触摸时间才是同一次按下的时间。
function touchTime(event: ITouchEvent) {
  return (
    (event as ITouchEvent & { mpEvent?: { timeStamp?: number } }).mpEvent
      ?.timeStamp ?? event.timeStamp
  )
}

function createPopupTouchBody(
  web: boolean,
  panelId: string,
  tops: Map<string, number>,
  measureListEnd: boolean
) {
  const selector = `${panelId}-list`
  const scrolled = web ? new Set<Element>() : undefined
  let start: (TouchOrigin & { time: number; path?: string }) | undefined
  let syncAfterScroll: (() => void) | undefined

  function wrap(
    child: React.ReactElement<BodyScrollProps>,
    path: string,
    locked: boolean
  ) {
    const props = child.props
    if (!props.scrollY && !props.scrollX) return child
    const vertical = props.scrollY && !props.scrollX
    const forward =
      props.nestedScroll !== false && props.scrollForward !== 'selfOnly'
    const backward =
      props.nestedScroll !== false && props.scrollBackward !== 'selfOnly'
    // H5 的 React ScrollView 不透传 touchstart，使用实际滚动节点上的标记读取方向限制。
    const className = classNames(
      props.className,
      selector,
      web && !vertical && 'nut-popup-horizontal',
      web && !forward && 'nut-popup-no-expand',
      web && !backward && 'nut-popup-no-pull'
    )
    function onScroll(event: ScrollEvent) {
      const { scrollTop } = event.detail ?? {}
      if (typeof scrollTop === 'number') tops.set(path, scrollTop)
      syncAfterScroll?.()
      props.onScroll?.(event)
    }
    if (web)
      return React.cloneElement(child, {
        className,
        ...(vertical && { onScroll }),
      })

    return React.cloneElement(child, {
      ...(vertical && {
        className,
        scrollY: !locked,
        onScroll,
        // 部分小程序只返回 scrollTop。用列表末端的位置识别从未滚动过的短正文。
        ...(measureListEnd && {
          children: (
            <>
              {props.children}
              <View className={`${selector}-end`} style={{ height: 0 }} />
            </>
          ),
        }),
      }),
      onTouchStart(event) {
        const time = touchTime(event)
        if (!vertical) start = { time, horizontal: true }
        else {
          const top = tops.get(path) ?? props.scrollTop ?? 0
          start = { time, path, body: { top, forward, backward } }
        }
        props.onTouchStart?.(event)
      },
    })
  }

  function origin(event: ITouchEvent): TouchOrigin & { path?: string } {
    if (!web) {
      const current = start
      start = undefined
      return current?.time === touchTime(event) ? current : {}
    }
    const root = document.getElementById(panelId)
    const target = event.target as unknown as Element
    const list = target.closest(`.${selector}`)
    if (list?.classList.contains('nut-popup-horizontal'))
      return { horizontal: true }
    const node = getScrollParent(target, root)
    const scroll = node && node !== root && 'scrollTop' in node ? node : null
    if (!scroll && !list) return {}
    return {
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

  function listen(
    moveRef: React.MutableRefObject<(event: ITouchEvent) => void>
  ) {
    const node = document.getElementById(panelId)
    if (!node || !scrolled) return
    const move = (event: TouchEvent) =>
      moveRef.current(event as unknown as ITouchEvent)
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
  }

  // 标题起手时，普通 DOM 滚动容器不在触点的祖先链上。
  function hasScrolledBody() {
    if (!scrolled?.size) return false
    const root = document.getElementById(panelId)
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

  function selectLists(
    query: ReturnType<typeof Taro.createSelectorQuery>,
    withEnd = false
  ) {
    const lists = query.selectAll(`.${selector}`)
    if (lists.fields)
      lists.fields({ size: true, rect: true, scrollOffset: true })
    else lists.boundingClientRect()
    if (withEnd) query.selectAll(`.${selector}-end`).boundingClientRect()
  }

  function measurePress(
    paths: Set<string>,
    { path, body }: TouchOrigin & { path?: string },
    apply: (height: number, remaining?: number) => void
  ) {
    const query = Taro.createSelectorQuery()
    query.select(`#${panelId}`).boundingClientRect()
    const index =
      measureListEnd && body?.forward && path
        ? Array.from(paths).indexOf(path)
        : -1
    if (index >= 0) selectLists(query, true)
    query.exec(([panel, rects, ends]) => {
      const rect = rects?.[index]
      const end = ends?.[index]?.bottom
      // 查询返回时列表可能已滚动，只更新内容尺寸，保留按下时的位置。
      const total =
        rect?.scrollHeight ??
        (end != null && rect && body
          ? end - rect.top + (rect.scrollTop ?? body.top)
          : undefined)
      apply(
        Number(panel?.height),
        rect && body && total != null
          ? total - rect.height - body.top
          : Infinity
      )
    })
  }

  function measure(paths: Set<string>) {
    if (web || !paths.size) return
    let version = 0
    let timer: ReturnType<typeof setTimeout>
    function read() {
      const request = version
      const query = Taro.createSelectorQuery()
      selectLists(query)
      query.exec(([rects]) => {
        if (request !== version || !Array.isArray(rects)) return
        Array.from(paths).forEach((path, index) => {
          const rect = rects[index]
          if (!rect) return
          if (Number.isFinite(rect.scrollTop)) tops.set(path, rect.scrollTop)
        })
      })
    }
    Taro.nextTick(() => {
      if (!version) read()
    })
    // 微信的最后一次 scroll 可能早于惯性滚动终点。静止后批量校准一次，
    // 不修改本次触摸的起点快照，更新期间到达的旧查询结果也不能覆盖新位置。
    syncAfterScroll = () => {
      version++
      clearTimeout(timer)
      timer = setTimeout(read, 64)
    }
    return () => {
      version++
      clearTimeout(timer)
      syncAfterScroll = undefined
    }
  }

  return {
    wrap,
    origin,
    measure,
    measurePress,
    hasScrolledBody,
    listen: web ? listen : undefined,
  }
}
