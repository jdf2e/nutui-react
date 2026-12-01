import React, { FC, useContext, useMemo } from 'react'
import {
  CheckChecked,
  CheckDisabled,
  CheckNormal,
} from '@nutui/icons-react-taro'
import classNames, { Mapping } from 'classnames'
import { ITouchEvent, View } from '@tarojs/components'
import RadioContext from '../radiogroup/context'
import { ComponentDefaults } from '@/utils/typings'
import { renderIconWithColor } from '@/utils/theme'
import isSkyline from '@/utils/taro/is-skyline'
import { usePropsValue } from '@/hooks/use-props-value'
import { useTheme } from '@/hooks/taro/use-theme'
import { TaroRadioProps, RadioShape } from '@/types'

const defaultProps = {
  ...ComponentDefaults,
  disabled: false,
  shape: 'round',
  value: '',
  labelPosition: 'right',
  icon: null,
  activeIcon: null,
  onChange: (checked: boolean) => {},
} as TaroRadioProps
export const Radio: FC<
  Partial<TaroRadioProps> &
    Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange'>
> = (props) => {
  const classPrefix = 'nut-radio'
  const theme = useTheme()
  const skyline = useMemo(() => isSkyline(), [])
  const {
    children,
    className,
    style,
    checked,
    defaultChecked,
    shape,
    value,
    icon,
    activeIcon,
    onChange,
    ariaLabel,
    ...others
  } = {
    ...defaultProps,
    ...props,
  }
  // eslint-disable-next-line prefer-const
  let { labelPosition, disabled } = others
  // eslint-disable-next-line prefer-const
  let [checkedStatement, setCheckedStatement] = usePropsValue<boolean>({
    value: checked,
    defaultValue: defaultChecked,
    finalValue: false,
    onChange,
  })
  const context = useContext(RadioContext)
  if (context) {
    checkedStatement = context.value === value
    if (context.labelPosition !== undefined) {
      labelPosition = context.labelPosition
    }
    if (context.disabled !== undefined) {
      disabled = context.disabled
    }
    setCheckedStatement = (value: boolean) => {
      if (value) {
        context.check(props.value === undefined ? '' : props.value)
      } else {
        context.uncheck()
      }
    }
  }
  const color = (): Mapping => {
    return {
      [`${classPrefix}-icon-disabled`]: disabled,
      [`${classPrefix}-icon`]: !checkedStatement,
      [`${classPrefix}-icon-checked`]: checkedStatement,
    }
  }
  const renderIcon = () => {
    const { icon, activeIcon } = props
    // 未选中态自定义图标：保留旧实现的 className 合并，确保 nut-radio-icon /
    // nut-radio-icon-disabled 基础类（字号、背景等）生效，同时在需要时补齐禁用色
    const renderUncheckedIcon = (customIcon: React.ReactElement<any>) =>
      React.cloneElement<any>(customIcon, {
        ...customIcon.props,
        className: classNames(customIcon.props.className, color()),
        color: customIcon.props.color || theme.disabledColor,
      })
    if (disabled && !checkedStatement) {
      return React.isValidElement(icon) ? (
        renderUncheckedIcon(icon)
      ) : (
        // @ts-ignore
        <CheckDisabled
          color={theme.disabledColor}
          className={classNames(color())}
          ariaHidden
        />
      )
    }
    if (checkedStatement) {
      const activeColor = disabled
        ? theme.specialDisabledColor
        : theme.primaryColor
      if (React.isValidElement(activeIcon)) {
        // Skyline 下图标为无 mask 的背景图层，不合并 nut-radio-icon-checked 以免引入原生圆点的粉红投影；
        // 非 Skyline 端保留原有 className 合并，确保未调用 setTheme 时仍由 CSS 变量赋予选中色与禁用色
        return skyline
          ? renderIconWithColor(activeIcon, activeColor)
          : React.cloneElement<any>(activeIcon, {
              ...activeIcon.props,
              className: classNames(activeIcon.props.className, color()),
              color: (activeIcon.props as any)?.color || activeColor,
            })
      }
      return (
        // @ts-ignore
        <CheckChecked
          color={activeColor}
          className={classNames(color())}
          ariaHidden
        />
      )
    }
    return React.isValidElement(icon) ? (
      renderUncheckedIcon(icon)
    ) : (
      // @ts-ignore
      <CheckNormal
        color={theme.disabledColor}
        className={classNames(color())}
        ariaHidden
      />
    )
  }
  const renderLabel = () => {
    const labelcls = classNames(`${classPrefix}-label`, {
      [`${classPrefix}-label-disabled`]: disabled,
    })
    return (
      <>
        {renderIcon()}
        <View className={labelcls}>{children}</View>
      </>
    )
  }
  const renderButton = () => {
    const buttoncls = classNames(`${classPrefix}-button`, {
      [`${classPrefix}-button-active`]: checkedStatement,
      [`${classPrefix}-button-disabled`]: disabled,
    })
    return <View className={buttoncls}>{children}</View>
  }
  const renderByShape = (shape: RadioShape) => {
    return shape === 'button' ? renderButton() : renderLabel()
  }
  const renderRadioItem = () => {
    return renderByShape(context && context.shape ? context.shape : shape)
  }
  const handleClick = (
    e: React.MouseEvent<Element, MouseEvent> | ITouchEvent
  ) => {
    if (disabled || checkedStatement) return
    setCheckedStatement(!checkedStatement)
  }
  const cls = classNames(
    classPrefix,
    {
      [`${classPrefix}-reverse`]: labelPosition === 'left',
    },
    className
  )
  return (
    <View
      className={cls}
      style={style}
      onClick={handleClick}
      ariaRole="radio"
      ariaLabel={ariaLabel}
      // @ts-ignore
      ariaChecked={checkedStatement}
      ariaDisabled={disabled}
    >
      {renderRadioItem()}
    </View>
  )
}

Radio.displayName = 'NutRadio'
