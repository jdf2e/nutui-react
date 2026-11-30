import React, { FC, useContext, useEffect, useState } from 'react'
import { CheckDisabled, Checked, CheckNormal } from '@nutui/icons-react-taro'
import classNames from 'classnames'
import { CheckboxProps as TCheckboxProps, View } from '@tarojs/components'
import { ComponentDefaults } from '@/utils/typings'
import { renderIconWithColor } from '@/utils/theme'
import Context from '../checkboxgroup/context'
import { usePropsValue } from '@/hooks/use-props-value'
import { useTheme } from '@/hooks/taro/use-theme'
import { TaroCheckboxProps } from '@/types'

const defaultProps = {
  ...ComponentDefaults,
  disabled: false,
  shape: 'round',
  labelPosition: 'right',
  icon: null,
  activeIcon: null,
  indeterminateIcon: null,
  onChange: (value) => {},
} as TaroCheckboxProps

const classPrefix = 'nut-checkbox'
export const Checkbox: FC<
  Partial<TaroCheckboxProps & Pick<TCheckboxProps, 'nativeProps' | 'ariaLabel'>>
> = (props) => {
  const theme = useTheme()
  const { children } = {
    ...defaultProps,
    ...props,
  }
  const {
    icon,
    label,
    className,
    activeIcon,
    checked,
    value,
    defaultChecked,
    shape,
    disabled,
    onChange,
    indeterminate,
    indeterminateIcon,
    ...others
  } = props as any
  // eslint-disable-next-line prefer-const
  let { labelPosition, ...rest } = others
  const ctx = useContext(Context)

  let [innerChecked, setChecked] = usePropsValue<boolean>({
    value: checked,
    defaultValue: defaultChecked,
    finalValue: defaultChecked,
    onChange,
  })
  // eslint-disable-next-line prefer-const
  let [innerDisabled, setDisabled] = useState(disabled)
  const [innerIndeterminate, setIndeterminate] = useState(indeterminate)

  useEffect(() => {
    setDisabled(disabled)
  }, [disabled])

  useEffect(() => {
    setIndeterminate(indeterminate)
  }, [indeterminate])

  if (ctx) {
    if (ctx.labelPosition !== undefined) {
      labelPosition = ctx.labelPosition
    }
    innerDisabled = ctx.disabled !== undefined ? ctx.disabled : innerDisabled
    innerChecked = ctx.value.includes(value)
    setChecked = (checked: boolean) => {
      if (ctx.disabled) return
      if (checked) ctx.check(value)
      if (!checked) ctx.uncheck(value)
    }
  }

  const renderIcon = () => {
    const activeColor = innerDisabled
      ? theme.specialDisabledColor
      : theme.primaryColor
    if (innerDisabled) {
      if (innerIndeterminate) {
        return React.isValidElement(indeterminateIcon) ? (
          renderIconWithColor(indeterminateIcon, activeColor)
        ) : (
          // @ts-ignore
          <CheckDisabled color={activeColor} className={color()} ariaHidden />
        )
      }
      if (innerChecked) {
        return React.isValidElement(activeIcon) ? (
          renderIconWithColor(activeIcon, activeColor)
        ) : (
          // @ts-ignore
          <Checked color={activeColor} className={color()} ariaHidden />
        )
      }
      return React.isValidElement(icon) ? (
        renderIconWithColor(icon, theme.disabledColor)
      ) : (
        // @ts-ignore
        <CheckDisabled
          color={theme.disabledColor}
          className={color()}
          ariaHidden
        />
      )
    }
    if (!innerChecked) {
      return React.isValidElement(icon) ? (
        renderIconWithColor(icon, theme.disabledColor)
      ) : (
        // @ts-ignore
        <CheckNormal
          color={theme.disabledColor}
          className={color()}
          ariaHidden
        />
      )
    }
    if (innerIndeterminate) {
      return React.isValidElement(indeterminateIcon) ? (
        renderIconWithColor(indeterminateIcon, activeColor)
      ) : (
        // @ts-ignore
        <CheckDisabled color={activeColor} className={color()} ariaHidden />
      )
    }
    return React.isValidElement(activeIcon) ? (
      renderIconWithColor(activeIcon, activeColor)
    ) : (
      <View className={`${classPrefix}-icon-wrap`}>
        {/* @ts-ignore */}
        <Checked color={activeColor} className={color()} ariaHidden />
      </View>
    )
  }
  const color = () => {
    const cls = `${classPrefix}-icon `
    if (innerDisabled) {
      if (innerChecked && !innerIndeterminate) {
        return `${cls}${classPrefix}-icon-checked ${classPrefix}-icon-disabled`
      }
      if (innerChecked && innerIndeterminate) {
        return `${cls}${classPrefix}-icon-indeterminate ${classPrefix}-icon-disabled`
      }
      return `${cls}${classPrefix}-icon-disabled`
    }
    if (innerChecked) {
      if (innerIndeterminate) {
        return `${cls}${classPrefix}-icon-indeterminate`
      }
      return `${cls}${classPrefix}-icon-checked`
    }
    return cls
  }
  const renderLabel = () => {
    return (
      <View
        className={classNames(`${classPrefix}-label `, {
          [`${classPrefix}-label-disabled`]: innerDisabled,
        })}
      >
        {children || label}
      </View>
    )
  }

  const handleClick = () => {
    // 禁用的时候直接返回
    if (disabled) return
    // 先转换状态
    const latestChecked = !innerChecked

    setChecked(latestChecked)
  }

  const renderButton = () => {
    return (
      <View
        className={classNames(`${classPrefix}-button`, {
          [`${classPrefix}-button-active`]: innerChecked,
          [`${classPrefix}-button-disabled`]: disabled,
        })}
      >
        {children || label}
        {innerChecked && activeIcon ? (
          <>
            <View className={classNames(`${classPrefix}-button-icon`)} />
            {React.isValidElement(activeIcon)
              ? React.cloneElement(activeIcon as any, {
                  color: (activeIcon.props as any)?.color || theme.whiteColor,
                })
              : activeIcon}
          </>
        ) : null}
      </View>
    )
  }

  const renderListItem = () => {
    return (
      <>
        {renderIcon()}
        {renderLabel()}
      </>
    )
  }

  const renderCheckboxItem = () => {
    if (ctx?.list) {
      return <>{renderListItem()}</>
    }
    if (shape === 'button') {
      return renderButton()
    }
    return (
      <>
        {renderIcon()}
        {renderLabel()}
      </>
    )
  }

  return (
    <View
      className={classNames(
        classPrefix,
        {
          [`${classPrefix}-reverse`]: labelPosition === 'left',
          'nut-checkbox-list-item': ctx?.list,
          [`${classPrefix}-active`]: innerChecked,
        },
        className
      )}
      {...rest}
      onClick={handleClick}
      ariaRole="checkbox"
      tabIndex={innerDisabled ? -1 : 0}
      ariaChecked={innerIndeterminate ? 'mixed' : innerChecked}
    >
      {renderCheckboxItem()}
    </View>
  )
}

Checkbox.displayName = 'NutCheckBox'
