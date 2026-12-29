import React, { FunctionComponent } from 'react'
import classNames from 'classnames'
import { View } from '@tarojs/components'
import { useConfig } from '@/packages/configprovider/index.taro'
import { calcByProfile } from '@/utils/scale-f'
import { harmony, td } from '@/utils/taro/platform'
import { DataContext } from './context'
import { ComponentDefaults } from '@/utils/typings'
import { TaroRowProps } from '@/types'

const classPrefix = 'nut-row'

const defaultProps = {
  ...ComponentDefaults,
  type: '',
  justify: 'start',
  align: 'flex-start',
  wrap: 'nowrap',
  gutter: '0',
} satisfies Partial<TaroRowProps>
export const Row: FunctionComponent<
  Partial<TaroRowProps> & Omit<React.HTMLAttributes<HTMLDivElement>, 'onClick'>
> = (props) => {
  const {
    className,
    style,
    children,
    type,
    justify,
    align,
    wrap,
    gutter,
    onClick,
  } = {
    ...defaultProps,
    ...props,
  }
  const getClass = (prefix: string, type: string) => {
    const classType = type ? `nut-row-${prefix}-${type}` : ''
    if (prefix) return classType
    if (type) return `nut-row-${type}`
    return ''
  }
  const getClasses = () => {
    return classNames(
      classPrefix,
      getClass('', type),
      getClass('justify', justify),
      getClass('align', align),
      getClass('flex', wrap)
    )
  }
  const columns = React.Children.toArray(children)
  const { direction, theme } = useConfig()
  const native = td() || harmony()
  const rtl = native && direction === 'rtl'
  const scale = Number(theme?.nutScaleF ?? theme?.['--nut-scale-f'])
  const parentRow = {
    rtl,
    gutter:
      native && scale > 0 && scale !== 1
        ? calcByProfile(Number(gutter), { scale })
        : gutter,
  }

  return (
    <DataContext.Provider value={parentRow}>
      <View
        className={classNames(getClasses(), className)}
        ariaRole={onClick ? 'button' : undefined}
        style={rtl ? { flexDirection: 'row-reverse', ...style } : style}
        onClick={onClick ? (e) => onClick(e, 'row') : undefined}
      >
        {columns.map((child, index) => {
          // @ts-ignore
          return child?.type?.displayName === 'NutCol'
            ? // @ts-ignore
              React.cloneElement(child, {
                isFirst: index === 0,
                isLast: index === columns.length - 1,
              })
            : child
        })}
      </View>
    </DataContext.Provider>
  )
}

Row.displayName = 'NutRow'
