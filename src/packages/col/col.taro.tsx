import React, { CSSProperties, FunctionComponent, useContext } from 'react'
import classNames from 'classnames'
import { View } from '@tarojs/components'
import { pxTransform } from '@/utils/taro/px-transform'
import { DataContext } from '@/packages/row/context'
import { ComponentDefaults } from '@/utils/typings'
import { TaroColProps } from '@/types'

const defaultProps = {
  ...ComponentDefaults,
  span: '24',
  offset: '0',
  gutter: '0',
  isFirst: false,
  isLast: false,
} satisfies Partial<TaroColProps>

export const Col: FunctionComponent<Partial<TaroColProps>> = (props) => {
  const { className, style, span, offset, children, isFirst, isLast, onClick } =
    {
      ...defaultProps,
      ...props,
    }
  const { gutter = 0, rtl } = useContext(DataContext)
  const spacing: CSSProperties = {}
  if (Number(gutter)) {
    const half = pxTransform(Number(gutter) / 2)
    if (!(rtl ? isLast : isFirst)) spacing.paddingLeft = half
    if (!(rtl ? isFirst : isLast)) spacing.paddingRight = half
  }

  return (
    <View
      className={classNames(
        'nut-col',
        `nut-col-${span}`,
        `nut-col-offset-${offset}`,
        // 原生 RTL 已按列顺序分配间距，旧样式会清空首尾列的内侧间距。
        { 'nut-col-gutter': !rtl && gutter },
        className
      )}
      ariaRole={onClick ? 'button' : undefined}
      style={{ ...style, ...spacing }}
      onClick={onClick ? (e) => onClick(e, 'col') : undefined}
    >
      {children}
    </View>
  )
}

Col.displayName = 'NutCol'
