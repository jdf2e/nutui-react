import React, {
  FunctionComponent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'
import {
  createSelectorQuery,
  getEnv,
  getSystemInfo,
  PageScrollObject,
  pageScrollTo,
  usePageScroll,
} from '@tarojs/taro'
import { ITouchEvent, View } from '@tarojs/components'
import classNames from 'classnames'
import { Top } from '@nutui/icons-react-taro'
import { ComponentDefaults } from '@/utils/typings'
import HoverButton from '@/packages/hoverbutton/index.taro'
import { TaroBackTopProps } from '@/types'

const defaultProps = {
  ...ComponentDefaults,
  target: '',
  threshold: 200,
  zIndex: 900,
  duration: 1000,
} as TaroBackTopProps

const hasScrollableArea = (el: HTMLElement | null): el is HTMLElement => {
  if (!el || typeof el.scrollTo !== 'function') return false
  const hasVerticalOverflow = el.scrollHeight > el.clientHeight
  if (!hasVerticalOverflow && el.scrollTop <= 0) return false
  if (typeof window === 'undefined' || !window.getComputedStyle) {
    return true
  }
  const { overflowY } = window.getComputedStyle(el)
  return (
    el.scrollTop > 0 ||
    overflowY === 'auto' ||
    overflowY === 'scroll' ||
    overflowY === 'overlay'
  )
}

export const BackTop: FunctionComponent<
  Partial<TaroBackTopProps> &
    Omit<React.HTMLAttributes<HTMLDivElement>, 'onClick'>
> = (props) => {
  const {
    children,
    target,
    threshold,
    zIndex,
    className,
    duration,
    icon,
    style,
    scrollRes,
    onClick,
  } = {
    ...defaultProps,
    ...props,
  }
  const classPrefix = 'nut-backtop'
  const [backTop, setBackTop] = useState(false)
  const cls = classNames(
    classPrefix,
    {
      [`${classPrefix}-show`]: backTop,
    },
    className
  )
  const systemInfo = useRef({})
  useEffect(() => {
    getSystemInfo().then((res) => {
      systemInfo.current = res
    })
  }, [])

  const onScroll = useCallback(
    (res: PageScrollObject) => {
      const { scrollTop = 0 } = res
      setBackTop(scrollTop >= threshold)
    },
    [threshold]
  )

  // 监听用户滑动页面事件
  usePageScroll(onScroll)

  useEffect(() => {
    if (!scrollRes) return
    onScroll(scrollRes)
  }, [onScroll, scrollRes])

  // 返回顶部点击事件
  const goTop = useCallback(
    (e: ITouchEvent) => {
      onClick?.(e)
      const scrollDuration = duration > 0 ? duration : 0
      const scrollPage = () => {
        pageScrollTo({ scrollTop: 0, duration: scrollDuration })
      }

      if (!target) {
        scrollPage()
        return
      }

      if (getEnv() === 'WEB') {
        const targetId = target.startsWith('#') ? target.slice(1) : target
        const el =
          typeof document !== 'undefined'
            ? document.getElementById(targetId)
            : null
        if (hasScrollableArea(el)) {
          el.scrollTo({
            top: 0,
            behavior: scrollDuration > 0 ? 'smooth' : 'instant',
          })
          return
        }
        scrollPage()
        return
      }

      createSelectorQuery()
        .select(target.startsWith('#') ? target : `#${target}`)
        .node()
        .exec((res) => {
          const node = res?.[0]?.node
          if (node?.scrollTo) {
            node.scrollTo({
              top: 0,
              duration: scrollDuration,
              animated: scrollDuration > 0,
            })
          } else {
            scrollPage()
          }
        })
    },
    [duration, onClick, target]
  )

  return (
    <HoverButton
      className={cls}
      style={{ zIndex, ...style }}
      icon={!children && (icon || <Top />)}
      onClick={(e) => {
        goTop(e)
      }}
    >
      {children && (
        <View
          className="nut-hoverbutton-item-container"
          onClick={(e) => {
            goTop(e)
          }}
        >
          {children}
        </View>
      )}
    </HoverButton>
  )
}

BackTop.displayName = 'NutBackTop'
