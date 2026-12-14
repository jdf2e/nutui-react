import React, { FunctionComponent, useEffect, useRef } from 'react'
import classNames from 'classnames'
import { Text, View } from '@tarojs/components'
import { Failure, Loading, Success, Tips } from '@nutui/icons-react-taro'

import {
  customEvents,
  useCustomEvent,
  useCustomEventsPath,
  useParams,
} from '@/hooks/taro/use-custom-event'
import { usePropsValue } from '@/hooks/use-props-value'
import { useTheme } from '@/hooks/taro/use-theme'
import { useRtl } from '@/packages/configprovider/index.taro'
import { harmony, td } from '@/utils/taro/platform'
import { mergeProps } from '@/utils/merge-props'
import { renderIconWithColor } from '@/utils/theme'
import { useLockScrollTaro } from '@/hooks/taro/use-lock-scoll'
import { TaroToastProps } from '@/types'

const defaultProps: TaroToastProps = {
  id: '',
  duration: 2, // 时长,duration为0则一直展示
  position: 'middle',
  title: '',
  size: 'base', // 设置字体大小，默认base,可选large\small\base
  icon: null,
  content: '',
  contentClassName: '',
  contentStyle: {},
  className: '',
  style: {},
  hasOverlay: true,
  overlayStyle: {},
  overlayClassName: '',
  closeOnOverlayClick: false,
  lockScroll: false,
  visible: false,
  wordBreak: 'break-all',
  zIndex: 1300,
  onClose: () => {},
  onClick: () => {},
}

export const Toast: FunctionComponent<
  Partial<TaroToastProps> &
    Omit<React.HTMLAttributes<HTMLDivElement>, 'content'>
> & {
  show: typeof show
  hide: typeof hide
} = (props) => {
  const {
    params: {
      id,
      position,
      contentStyle,
      icon,
      content,
      duration,
      title,
      hasOverlay = true,
      overlayStyle,
      overlayClassName,
      closeOnOverlayClick,
      lockScroll,
      contentClassName,
      visible,
      size,
      className,
      style,
      wordBreak,
      zIndex = 1300,
      onClose,
      onClick,
    },
    setParams,
  } = useParams(mergeProps(defaultProps, props))
  const classPrefix = 'nut-toast'
  const timer = useRef(-1)
  const rtl = useRtl()
  const theme = useTheme()

  const [innerVisible, setInnerVisible] = usePropsValue({
    value: visible,
    defaultValue: undefined,
    finalValue: false,
    onChange: (v: boolean) => {
      !v && onClose?.()
    },
  })
  const lockScrollRef = useLockScrollTaro(Boolean(innerVisible && lockScroll))
  useEffect(() => {
    if (innerVisible) {
      autoClose()
    }
  }, [innerVisible, duration])

  useCustomEvent(
    id as string,
    ({ status, options }: { status: boolean; options: any }) => {
      if (status) {
        options.visible = true
        setParams(options)
        show()
      } else {
        setParams({ visible: false } as any)
        hide()
      }
    }
  )
  const clearTimer = () => {
    if (timer.current) {
      clearTimeout(timer.current)
      timer.current = -1
    }
  }
  const show = () => {
    setInnerVisible(true)
  }
  const hide = () => {
    clearTimer()
    setInnerVisible(false)
  }
  const autoClose = () => {
    clearTimer()
    if (duration) {
      timer.current = window.setTimeout(() => {
        setParams({ visible: false } as any)
        hide()
      }, duration * 1000)
    }
  }

  const clickCover = () => {
    if (closeOnOverlayClick) {
      hide()
    }
  }

  const renderIcon = () => {
    let iconNode = icon
    if (typeof icon === 'string') {
      iconNode = {
        success: <Success color={theme.whiteColor} />,
        fail: <Failure color={theme.whiteColor} />,
        warn: <Tips color={theme.whiteColor} />,
        loading: (
          <Loading color={theme.whiteColor} className="nut-icon-loading" />
        ),
      }[icon]
    } else if (
      React.isValidElement(icon) &&
      !(icon.props as any)?.style?.color
    ) {
      iconNode = renderIconWithColor(icon, theme.whiteColor)
    }
    return (
      iconNode && (
        <View className={`${classPrefix}-icon-wrapper`}>{iconNode}</View>
      )
    )
  }

  const classes = classNames({
    'nut-toast-has-icon': icon,
    'nut-toast-rtl': rtl,
  })

  const styles =
    harmony() || td()
      ? { left: '50%', transform: 'translate(-50%, -50%)' }
      : null

  return (
    <>
      {innerVisible && (
        <View
          ref={lockScrollRef}
          className={`${classPrefix}-wrapper`}
          style={{ zIndex }}
          catchMove={lockScroll}
        >
          {hasOverlay && (
            <View
              className={classNames(`${classPrefix}-overlay`, overlayClassName)}
              style={{ ...style, ...overlayStyle }}
              catchMove={lockScroll}
              onClick={() => {
                clickCover()
              }}
            />
          )}
          <View className={classNames(classPrefix, classes, className)} id={id}>
            <View
              className={classNames(
                `${classPrefix}-inner`,
                `${classPrefix}-${position}`,
                contentClassName,
                `${classPrefix}-inner-${size}`,
                `${classPrefix}-inner-${wordBreak}`,
                {
                  [`${classPrefix}-inner-descrption`]: content,
                }
              )}
              style={{ ...styles, ...contentStyle }}
              ariaRole="alert"
              ariaLabel={(title ?? '') + (content ?? '')}
              onClick={onClick}
            >
              {renderIcon()}
              {title && <Text className={`${classPrefix}-title`}>{title}</Text>}
              {content &&
                (td() ? (
                  <Text className={`${classPrefix}-text`}>{content}</Text>
                ) : (
                  <View className={`${classPrefix}-text`}>{content}</View>
                ))}
            </View>
          </View>
        </View>
      )}
    </>
  )
}

export interface ToastOptions
  extends Partial<Omit<TaroToastProps, 'visible'>> {}

export function show(selector: string, options: ToastOptions) {
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const path = useCustomEventsPath(selector)
  customEvents.trigger(path, { status: true, options })
}

export function hide(selector: string) {
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const path = useCustomEventsPath(selector)
  customEvents.trigger(path, { status: false })
}

Toast.displayName = 'NutToast'
Toast.show = show
Toast.hide = hide
