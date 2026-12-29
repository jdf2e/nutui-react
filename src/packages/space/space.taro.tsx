import React, { FunctionComponent } from 'react'
import { View } from '@tarojs/components'
import classNames from 'classnames'
import { useRtl } from '@/packages/configprovider/index.taro'
import { harmony, td } from '@/utils/taro/platform'
import { TaroSpaceProps } from '@/types'

const prefixCls = 'nut-space'

const defaultProps = {
  direction: 'horizontal',
} as TaroSpaceProps

export const Space: FunctionComponent<
  Partial<TaroSpaceProps> & React.HTMLAttributes<HTMLDivElement>
> = (props) => {
  const { className, style, children, wrap, align, direction, justify } = {
    ...defaultProps,
    ...props,
  }
  const rtl = useRtl()
  const reverse = rtl && direction === 'horizontal' && (td() || harmony())
  const cls = classNames(prefixCls, {
    [`${prefixCls}-${direction}`]: direction,
    [`${prefixCls}-${direction}-wrap`]: wrap,
    [`${prefixCls}-align-${align}`]: align,
    [`${prefixCls}-justify-${justify}`]: justify,
    [`${className}`]: className,
  })
  const itemCls = classNames(`${prefixCls}-item`, {
    [`${prefixCls}-${direction}-item`]: direction,
    [`${prefixCls}-${direction}-wrap-item`]: wrap,
    [`${prefixCls}-item-rtl`]: rtl,
  })
  const items = React.Children.toArray(children)

  return (
    <View
      className={cls}
      style={reverse ? { flexDirection: 'row-reverse', ...style } : style}
    >
      {React.Children.map(items, (child, index) => (
        <View
          className={classNames(
            itemCls,
            index === items.length - 1 && `${prefixCls}-${direction}-item-last`
          )}
        >
          {child}
        </View>
      ))}
    </View>
  )
}

Space.displayName = 'NutSpace'
