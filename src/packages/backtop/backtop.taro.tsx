import React, {
  FunctionComponent,
  useCallback,
  useEffect,
  useState,
} from 'react'
import {
  createSelectorQuery,
  getEnv,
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

const classPrefix = 'nut-backtop'

/**
 * 滚动到顶部：
 * - 未传 target：页面级滚动（WebView 页面滚动 / H5 window）
 * - WEB：滚动 target 对应 DOM（不可滚动时回退页面滚动）
 * - 小程序（WebView / Skyline）：通过 ScrollViewContext 滚动，需 ScrollView 开启 enhanced
 */
const scrollToTop = (target: string, duration: number) => {
  const scrollPage = () => pageScrollTo({ scrollTop: 0, duration })
  if (!target) {
    scrollPage()
    return
  }
  const id = target.replace(/^#/, '')

  if (getEnv() === 'WEB') {
    const el = document.getElementById(id)
    if (el && (el.scrollHeight > el.clientHeight || el.scrollTop > 0)) {
      el.scrollTo({ top: 0, behavior: duration > 0 ? 'smooth' : 'instant' })
    } else {
      scrollPage()
    }
    return
  }

  createSelectorQuery()
    .select(`#${id}`)
    .node()
    .exec((res) => {
      const node = res?.[0]?.node
      if (node?.scrollTo) {
        node.scrollTo({ top: 0, duration, animated: duration > 0 })
      } else {
        scrollPage()
      }
    })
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
  const [visible, setVisible] = useState(false)

  // 相同值时 React 会跳过更新，滚动过程中不会产生多余渲染
  const onScroll = useCallback(
    ({ scrollTop = 0 }: PageScrollObject) => setVisible(scrollTop >= threshold),
    [threshold]
  )

  // 页面级滚动（WebView）
  usePageScroll(onScroll)

  // 局部滚动（ScrollView：Skyline / WebView / 鸿蒙 / H5）
  useEffect(() => {
    scrollRes && onScroll(scrollRes)
  }, [onScroll, scrollRes])

  const goTop = (e: ITouchEvent) => {
    onClick?.(e)
    scrollToTop(target, Math.max(duration, 0))
  }

  return (
    <HoverButton
      className={classNames(
        classPrefix,
        { [`${classPrefix}-show`]: visible },
        className
      )}
      style={{ zIndex, ...style }}
      icon={!children && (icon || <Top />)}
      onClick={goTop}
    >
      {children && (
        <View className="nut-hoverbutton-item-container" onClick={goTop}>
          {children}
        </View>
      )}
    </HoverButton>
  )
}

BackTop.displayName = 'NutBackTop'
