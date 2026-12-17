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
import { harmony, td } from '@/utils/taro/platform'
import { PopupGesturePanel } from './popup-gesture-panel.taro'
import { readPopupViewport } from './popup-viewport.taro'
import { pxTransform } from '@/utils/taro/px-transform'
import { useConfig } from '@/packages/configprovider/configprovider.taro'

// 让构建工具在不支持手势的端裁掉手势模块。无法在编译时确定的环境仍由运行时判断。
const skipNative =
  process.env.TARO_ENV === 'weapp' ||
  process.env.TARO_ENV === 'alipay' ||
  process.env.TARO_ENV === 'jd' ||
  process.env.TARO_ENV === 'tt' ||
  process.env.TARO_ENV === 'swan' ||
  process.env.TARO_ENV === 'qq' ||
  process.env.TARO_ENV === 'kwai' ||
  process.env.TARO_ENV === 'lark' ||
  process.env.TARO_ENV === 'xhs' ||
  process.env.TARO_ENV === 'h5' ||
  process.env.TARO_ENV === 'rn'
const GesturePanel = skipNative ? null : PopupGesturePanel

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
  const gesturePanel =
    GesturePanel !== null &&
    position === 'bottom' &&
    !resizable &&
    !transition &&
    Boolean(closeOnSwipeRight || expandable || closeOnPullDown) &&
    (td() || harmony())
  const { locale } = useConfig()
  const transitionDuration = useMemo(() => {
    return animated ? Number(duration) : 0
  }, [animated, duration])

  const [index, setIndex] = useState(zIndex || _zIndex)
  const [innerVisible, setInnerVisible] = useState(visible)
  const [showChildren, setShowChildren] = useState(true)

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

  const nativeEdge =
    !skipNative &&
    (position === 'top' || position === 'left' || position === 'right') &&
    (td() || harmony())
  const autoEdge = nativeEdge && style?.top == null
  const isZeroTop =
    style?.top === 0 ||
    style?.top === '0' ||
    style?.top === '0px' ||
    style?.top === '0vp'
  const rightZeroTopEdge = nativeEdge && position === 'right' && isZeroTop
  const needsEdge = autoEdge || rightZeroTopEdge
  const [resizedEdge, setResizedEdge] =
    useState<ReturnType<typeof readPopupViewport>>()
  Taro.useResize?.(() => {
    setResizedEdge(needsEdge ? readPopupViewport() : undefined)
  })
  // 退场时仍需保留安全区偏移，避免面板在动画结束前跳到屏幕顶端。
  const edge = useMemo(
    () => (needsEdge ? (resizedEdge ?? readPopupViewport()) : null),
    [needsEdge, resizedEdge]
  )
  const edgeTop = edge?.safeTop ? edge.length(edge.safeTop) : undefined
  const edgeRight =
    position === 'right' && edge?.safeRight
      ? edge.length(edge.safeRight)
      : undefined
  const edgeMaxHeight =
    autoEdge && edge?.safeTop
      ? edge.length(edge.height - edge.safeTop)
      : undefined

  const popStyles = useMemo(() => {
    return {
      ...durationStyle,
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
    durationStyle,
    contentZIndex,
    minHeight,
    duoLayout.enabled,
    duoLayout.contentStyle,
    autoEdge,
    rightZeroTopEdge,
    edgeTop,
    edgeRight,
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
        [`${classPrefix}-edge-inset`]: Boolean(
          (autoEdge || rightZeroTopEdge) && edgeTop
        ),
        [`${classPrefix}-edge-right-inset`]: Boolean(edgeRight),
      },
      className
    )
  }, [
    round,
    position,
    centerBase,
    segment,
    isDuoActive,
    autoEdge,
    rightZeroTopEdge,
    edgeTop,
    edgeRight,
    className,
  ])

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
    if (destroyOnClose) {
      setShowChildren(true)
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
    destroyOnClose,
    onOpen,
    nodeRef,
    setInnerVisible,
    setIndex,
    setShowChildren,
  ])

  const close = useCallback(() => {
    if (innerVisible) {
      setInnerVisible(false)
      if (destroyOnClose && !gesturePanel) {
        setTimeout(() => {
          setShowChildren(false)
        }, transitionDuration)
      }
      onClose?.()
    }
  }, [
    innerVisible,
    destroyOnClose,
    gesturePanel,
    transitionDuration,
    onClose,
    setInnerVisible,
    setShowChildren,
  ])

  const openRef = useRef(open)
  const closeRef = useRef(close)
  openRef.current = open
  closeRef.current = close
  useEffect(() => {
    if (!visible) notifiedOpen.current = false
    visible ? openRef.current() : closeRef.current()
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

  const renderCloseIcon = useCallback(
    (standalone = false) => {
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
          onClick={handleCloseIconClick}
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
      position,
      rightZeroTopEdge,
      edgeTop,
      edgeRight,
      handleCloseIconClick,
      closeAriaLabel,
      locale.close,
      closeIcon,
    ]
  )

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
    if (closeable) {
      return renderCloseIcon(true)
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

    // A percentage-height scroll view must size against the space left
    // after the header, otherwise the header adds to the panel height.
    const scrollLayout =
      nativeEdge &&
      React.isValidElement<{ scrollY?: boolean }>(children) &&
      children.type === ScrollView &&
      children.props.scrollY &&
      popStyles.height !== 'auto' &&
      (popStyles.height != null || position !== 'top')
    return (
      <ConfigurableCSSTransition
        nodeRef={nodeRef}
        classNames={transitionName}
        mountOnEnter
        unmountOnExit={destroyOnClose}
        timeout={Number(transitionDuration)}
        in={innerVisible}
        onEntered={afterShow}
        onExited={() => {
          if (destroyOnClose) {
            setShowChildren(false)
          }
          afterClose && afterClose()
        }}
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
          {showChildren && scrollLayout && (
            <View className="nut-popup-scroll-body">{children}</View>
          )}
          {showChildren && !scrollLayout && children}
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
      return createPortal(node, container) as ReactPortal
    }
    return node
  }

  return <>{renderToContainer(portal as any, renderNode())}</>
}

Popup.displayName = 'NutPopup'
