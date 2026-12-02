import React, { FunctionComponent, useRef } from 'react'
import { TriangleDown, TriangleUp } from '@nutui/icons-react-taro'
import { Text, View } from '@tarojs/components'
import { ComponentDefaults } from '@/utils/typings'
import { renderIconWithColor } from '@/utils/theme'
import { useTheme } from '@/hooks/taro/use-theme'
import { TaroTrendArrowProps } from '@/types'

const defaultProps = {
  ...ComponentDefaults,
  value: 0,
  digits: 2,
  symbol: false,
  zero: false,
  left: false,
  sync: true,
  color: '#333',
  riseIcon: null,
  dropIcon: null,
} as TaroTrendArrowProps

export const TrendArrow: FunctionComponent<
  Partial<TaroTrendArrowProps> & React.HTMLAttributes<HTMLDivElement>
> = (props) => {
  const theme = useTheme()
  const {
    value,
    digits,
    symbol,
    zero,
    left,
    sync,
    color,
    // 非 Skyline / 非鸿蒙端未显式设置主题色时，沿用 CSS 变量取色
    riseColor = theme.primaryColor ?? 'var(--nutui-brand-6)',
    dropColor = theme.successColor ?? 'var(--nutui-secondary-1)',
    riseIcon,
    dropIcon,
    className,
    style,
    children,
    ...rest
  } = { ...defaultProps, ...props }
  const classPrefix = 'nut-trendarrow'
  const rateTrend = useRef(value > 0)

  const myFixed = (num: any, digit = 2) => {
    if (Object.is(parseFloat(num), NaN)) {
      return console.warn(`传入的值：${num}不是一个数字`)
    }
    num = parseFloat(num)
    // eslint-disable-next-line no-restricted-properties
    const numPow = 10 ** digit
    return (Math.round((num + Number.EPSILON) * numPow) / numPow).toFixed(digit)
  }

  const calcStyle = (() => {
    const arrowColor = rateTrend.current ? riseColor : dropColor
    const textEquArrowColor = sync ? arrowColor : color
    const style = {
      color: value === 0 ? color : textEquArrowColor,
    }
    return style
  })()

  const calcRate = (() => {
    rateTrend.current = value > 0
    const absRate = Math.abs(value)
    if (!zero && value === 0) {
      return '--'
    }
    const resultRate = `${
      // eslint-disable-next-line no-nested-ternary
      symbol && value !== 0 ? (rateTrend.current ? '+' : '-') : ''
    }${myFixed(Number(absRate), digits)}%`

    return resultRate
  })()

  const calcIconProps = (() => {
    const iconProps = {
      color: rateTrend.current ? riseColor : dropColor,
    }
    return iconProps
  })()

  const renderContent = (left: boolean) => {
    const classNameSuffix = !left ? 'icon-after' : 'icon-before'
    return (
      <Text
        className={`${classPrefix}-${classNameSuffix} ${classPrefix}-value`}
        style={calcStyle}
      >
        {calcRate}
      </Text>
    )
  }
  return (
    <View
      className={`${classPrefix} ${className}`}
      style={style}
      {...(rest as any)}
    >
      {!left && renderContent(!left)}
      {Number(value) !== 0 && (
        <>
          {rateTrend.current ? (
            <>
              {renderIconWithColor(riseIcon, calcIconProps.color) || (
                <TriangleUp color={calcIconProps.color} />
              )}
            </>
          ) : (
            <>
              {renderIconWithColor(dropIcon, calcIconProps.color) || (
                <TriangleDown color={calcIconProps.color} />
              )}
            </>
          )}
        </>
      )}
      {left && renderContent(!left)}
    </View>
  )
}

TrendArrow.displayName = 'NutTrendArrow'
