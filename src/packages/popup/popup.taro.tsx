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
import { Text, View } from '@tarojs/components'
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
import { isPopupGestureEnabled } from './utils'
import {
  DynamicResize,
  hasDynamicScrollLayout,
  readNativeViewport,
  PopupNativePanel,
} from './PopupNativePanel.taro'
import { PopupWebPanel } from './PopupWebPanel.taro'
import { PopupMiniPanel } from './PopupMiniPanel.taro'

// H5 和小程序的状态栏不属于可用窗口。
function readWindow(platform: 'h5' | 'mini') {
  const { windowWidth, windowHeight } = getWindowInfo()
  return {
    width: windowWidth,
    height: windowHeight,
    ratio: 1,
    safeTop: 0,
    length: (px: number) => `${px}px`,
    platform,
  }
}

const web = {
  host: 'h5',
  Panel: PopupWebPanel,
  readViewport: () => readWindow('h5'),
} as const
const mini = {
  host: 'mini',
  Panel: PopupMiniPanel,
  readViewport: () => readWindow('mini'),
} as const
const dynamic = {
  host: 'dynamic',
  Panel: PopupNativePanel,
  readViewport: () => readNativeViewport('dynamic'),
  DynamicResize,
  hasDynamicScrollLayout,
} as const
const harmony = {
  host: 'harmony',
  Panel: PopupNativePanel,
  readViewport: () => readNativeViewport('harmony'),
} as const

// 原生包以实际宿主为准，未识别的宿主沿用普通 Popup。
function nativePlatform(env: string) {
  if (env === 'dynamic') return dynamic
  if (/^(harmony|harmonyhybrid|jdharmony)$/.test(env)) return harmony
}

function runtimePlatform() {
  const env = Taro.getEnv().toLowerCase()
  if (env === 'web' || env === 'h5') return web
  if (/^(mini|weapp|alipay|jd|swan|tt|qq|kwai|lark|xhs)$/.test(env)) return mini
  return nativePlatform(env)
}

type PopupPlatform = NonNullable<ReturnType<typeof runtimePlatform>>

// 直接比较编译常量，避免业务构建器沿中间变量推导平台。未注入目标时才根据宿主选择。
export let popupPlatform: () => PopupPlatform | undefined
let supportsNative = false
if (process.env.TARO_ENV === 'h5') {
  popupPlatform = () => web
} else if (
  process.env.TARO_ENV === 'weapp' ||
  process.env.TARO_ENV === 'alipay' ||
  process.env.TARO_ENV === 'jd' ||
  process.env.TARO_ENV === 'tt' ||
  process.env.TARO_ENV === 'swan' ||
  process.env.TARO_ENV === 'qq' ||
  process.env.TARO_ENV === 'kwai' ||
  process.env.TARO_ENV === 'lark' ||
  process.env.TARO_ENV === 'xhs'
) {
  popupPlatform = () => mini
} else if (process.env.TARO_ENV === 'rn') {
  popupPlatform = () => undefined
} else {
  supportsNative = true
  if (
    process.env.TARO_ENV === 'dynamic' ||
    process.env.TARO_ENV === 'jdharmony_cpp' ||
    process.env.TARO_ENV === 'jdharmony' ||
    process.env.TARO_ENV === 'harmony' ||
    process.env.TARO_ENV === 'harmony-hybrid'
  ) {
    popupPlatform = () => nativePlatform(Taro.getEnv().toLowerCase())
  } else {
    popupPlatform = runtimePlatform
  }
}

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
    supportsNative &&
    (adapter?.host === 'dynamic' || adapter?.host === 'harmony')
  const gesturePlatform = isPopupGestureEnabled(options) ? adapter : undefined
  const { locale } = useConfig()
  const transitionDuration = animated ? Number(duration) : 0

  const [index, setIndex] = useState(zIndex || _zIndex)
  const [innerVisible, setInnerVisible] = useState(visible)

  const nodeRef = useLockScrollTaro(
    innerVisible && lockScroll && !gesturePlatform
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
    supportsNative &&
    adapter?.host === 'dynamic' &&
    (position === 'top' || position === 'left' || position === 'right')
  const autoEdge = dynamicEdge && style?.top == null
  const [edge, setEdge] = useState<ReturnType<PopupPlatform['readViewport']>>()
  const popStyles = useMemo(() => {
    // 退场时保留安全区，避免动画结束前跳到屏幕顶端。
    const inset = autoEdge && (edge ?? adapter.readViewport())
    return {
      ...(Number.isFinite(transitionDuration) &&
        transitionDuration >= 0 &&
        transitionDuration !== defaultOverlayProps.duration && {
          '--nutui-popup-animation-duration': `${transitionDuration}ms`,
        }),
      zIndex: contentZIndex,
      minHeight,
      ...(duoLayout.enabled ? duoLayout.contentStyle : {}),
      ...(inset && inset.safeTop
        ? {
            top: inset.length(inset.safeTop),
            maxHeight: inset.length(inset.height - inset.safeTop),
            ...(position === 'top' ? { paddingTop: 0 } : {}),
          }
        : {}),
      ...style,
    }
  }, [
    transitionDuration,
    autoEdge,
    adapter,
    edge,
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

  const closeButton = useMemo(() => {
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
    return (
      <View
        className={closeClasses}
        onClick={(event) => {
          if (onCloseIconClick(event)) close()
        }}
        ariaRole="button"
        ariaLabel={closeAriaLabel || locale.close}
      >
        {React.isValidElement(closeIcon) ? closeIcon : defaultIcon}
      </View>
    )
  }, [
    closeable,
    closeIconPosition,
    native,
    onCloseIconClick,
    close,
    closeAriaLabel,
    locale.close,
    closeIcon,
  ])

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
          {closeButton}
        </View>
      )
    }
    return closeButton
  }, [left, title, description, position, closeButton])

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
    !!gesturePlatform &&
    native &&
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
    if (gesturePlatform) {
      return (
        <gesturePlatform.Panel
          key={gesturePlatform.host}
          options={options}
          ariaLabel={dialogLabel}
          visible={!!innerVisible}
          className={popClassName}
          style={popStyles}
          duration={transitionDuration}
          onClose={close}
          header={header}
          readViewport={gesturePlatform.readViewport}
          mask={modal ? mask : undefined}
          maskZIndex={index}
          onMaskClick={closeOnOverlayClick ? handleOverlayClick : undefined}
        />
      )
    }

    const scrollLayout =
      dynamicEdge &&
      adapter.hasDynamicScrollLayout(children, popStyles.height, position)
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
      {autoEdge && <adapter.DynamicResize onResize={setEdge} />}
      {!modal && mask}
      {renderPop()}
    </>
  )
  if (!portal) return node
  const container = typeof portal === 'function' ? portal() : portal
  return createPortal(node, container || document.body)
}

Popup.displayName = 'NutPopup'
