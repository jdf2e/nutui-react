import React, { FC, useContext } from 'react'
import { CheckDisabled, Checked, CheckNormal } from '@nutui/icons-react-taro'
import classNames from 'classnames'
import { CheckboxProps as TCheckboxProps, View } from '@tarojs/components'
import { ComponentDefaults } from '@/utils/typings'
import Context from '../checkboxgroup/context'
import { usePropsValue } from '@/hooks/use-props-value'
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
  Partial<TaroCheckboxProps & Pick<TCheckboxProps, 'nativeProps' | 'ariaLabel'>> & {
    /** Custom icon shown when the checkbox is disabled. */
    disabledIcon?: React.ReactNode
  }
> = (props) => {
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
    disabledIcon,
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
  const innerDisabled = Boolean(disabled || ctx?.disabled)
  const innerIndeterminate = indeterminate

  if (ctx) {
    if (ctx.labelPosition !== undefined) {
      labelPosition = ctx.labelPosition
    }
    innerChecked = ctx.value.includes(value)
    setChecked = (nextChecked: boolean) => {
      if (innerDisabled) return
      if (nextChecked) ctx.check(value)
      if (!nextChecked) ctx.uncheck(value)
    }
  }

  const renderIcon = () => {
    if (innerDisabled) {
      if (React.isValidElement(disabledIcon)) {
        return disabledIcon
      }
      if (innerIndeterminate) {
        // @ts-ignore
        return <CheckDisabled className={color()} ariaHidden />
      }
      if (innerChecked) {
        // @ts-ignore
        return <Checked className={color()} ariaHidden />
      }
      // @ts-ignore
      return <CheckDisabled className={color()} ariaHidden />
    }
    if (!innerChecked) {
      return React.isValidElement(icon) ? (
        icon
      ) : (
        // @ts-ignore
        <CheckNormal className={color()} ariaHidden />
      )
    }
    if (innerIndeterminate) {
      return React.isValidElement(indeterminateIcon) ? (
        indeterminateIcon
      ) : (
        // @ts-ignore
        <CheckDisabled className={color()} ariaHidden />
      )
    }
    return React.isValidElement(activeIcon) ? (
      activeIcon
    ) : (
      <View className={`${classPrefix}-icon-wrap`}>
        {/* @ts-ignore */}
        <Checked className={color()} ariaHidden />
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
    const hasLabel = children || label
    return hasLabel ? (
      <View
        className={classNames(`${classPrefix}-label `, {
          [`${classPrefix}-label-disabled`]: innerDisabled,
        })}
      >
        {hasLabel}
      </View>
    ) : null
  }

  const handleClick = () => {
    // 禁用的时候直接返回
    if (innerDisabled) return
    // 先转换状态
    const latestChecked = !innerChecked

    setChecked(latestChecked)
  }

  const renderButton = () => {
    return (
      <View
        className={classNames(`${classPrefix}-button`, {
          [`${classPrefix}-button-active`]: innerChecked,
          [`${classPrefix}-button-disabled`]: innerDisabled,
        })}
      >
        {children || label}
        {innerChecked && activeIcon ? (
          <>
            <View className={classNames(`${classPrefix}-button-icon`)} />
            {activeIcon}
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
          [`${classPrefix}-nolabel`]: !(children || label),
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
