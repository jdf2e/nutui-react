import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import { Input as TaroInput, View } from '@tarojs/components'
import { MaskClose } from '@nutui/icons-react-taro'
import Taro, { nextTick } from '@tarojs/taro'
import classNames from 'classnames'
import { BaseEventOrig } from '@tarojs/components/types/common'
import { formatNumber } from './utils'
import { useConfig, useRtl } from '@/packages/configprovider/index.taro'
import { ComponentDefaults } from '@/utils/typings'
import { usePropsValue } from '@/hooks/use-props-value'
import { useTheme } from '@/hooks/taro/use-theme'
import { InputFormatTrigger, TaroInputProps } from '@/types'

const ENV_TYPE = {
  WEAPP: 'WEAPP',
  SWAN: 'SWAN',
  ALIPAY: 'ALIPAY',
  TT: 'TT',
  QQ: 'QQ',
  JD: 'JD',
  WEB: 'WEB',
  RN: 'RN',
  HARMONY: 'HARMONY',
  QUICKAPP: 'QUICKAPP',
}

const defaultProps = {
  ...ComponentDefaults,
  type: 'text',
  name: '',
  placeholder: undefined,
  confirmType: 'done',
  align: 'left',
  required: false,
  disabled: false,
  readOnly: false,
  maxLength: 9999,
  clearable: false,
  clearIcon: null,
  formatTrigger: 'onChange',
  autoFocus: false,
  plain: false,
} as TaroInputProps

export const Input = forwardRef((props: Partial<TaroInputProps>, ref) => {
  const classPrefix = 'nut-input'

  const rtl = useRtl()
  const theme = useTheme()
  const { locale } = useConfig()
  const {
    focus,
    type,
    name,
    placeholder,
    align,
    disabled,
    readOnly,
    maxLength,
    clearable,
    clearIcon,
    formatTrigger,
    autoFocus,
    style,
    className,
    plain,
    inputStyle,
    onChange,
    onFocus,
    onBlur,
    onClear,
    formatter,
    onClick,
    confirmType,
    defaultValue,
    value: _value,
    ...rest
  } = {
    ...defaultProps,
    ...props,
  }
  const [value, setValue] = usePropsValue<string>({
    value: _value,
    defaultValue,
    finalValue: '',
    onChange,
  })
  const inputRef = useRef<HTMLInputElement>(null)
  const [active, setActive] = useState(false)
  const isWeb = Taro.getEnv() === 'WEB'
  const canFocus = !disabled && !readOnly
  const [focused, setFocused] = useState(
    () => canFocus && Boolean(focus ?? autoFocus)
  )
  const focusStateRef = useRef({ focused, canFocus, version: 0 })
  if (!isWeb) focusStateRef.current.focused = focused
  focusStateRef.current.canFocus = canFocus

  const setNativeFocus = useCallback(
    (nextFocused: boolean) => {
      const state = focusStateRef.current
      state.version += 1
      const version = state.version
      const target = nextFocused && canFocus
      if (isWeb) {
        const el = inputRef.current as HTMLElement | null
        const nativeInput = el?.querySelector('input') ?? el
        if (target) {
          nativeInput?.focus()
        } else {
          nativeInput?.blur()
        }
        return
      }
      if (!target || !state.focused) {
        state.focused = target
        setFocused(target)
        if (target) {
          inputRef.current?.focus?.()
        } else {
          inputRef.current?.blur?.()
        }
        return
      }
      setFocused(false)
      nextTick(() => {
        if (!state.canFocus || state.version !== version) return
        state.focused = true
        setFocused(true)
        inputRef.current?.focus?.()
      })
    },
    [canFocus, isWeb]
  )

  useEffect(() => {
    const state = focusStateRef.current
    if (!canFocus) {
      state.version += 1
      state.focused = false
      if (!isWeb) setFocused(false)
    } else {
      const propFocus = focus ?? (autoFocus ? true : undefined)
      if (propFocus !== undefined && (isWeb || !propFocus || !state.focused)) {
        setNativeFocus(propFocus)
      }
    }
    return () => {
      state.version += 1
    }
  }, [focus, autoFocus, canFocus, isWeb, setNativeFocus])

  useImperativeHandle(ref, () => {
    return {
      clear: () => {
        setValue('')
      },
      focus: () => setNativeFocus(true),
      blur: () => setNativeFocus(false),
      get nativeElement() {
        return inputRef.current
      },
    }
  }, [setNativeFocus, setValue])

  const inputClass = classNames(
    classPrefix,
    {
      [`${classPrefix}-disabled`]: disabled,
      [`${classPrefix}-readonly`]: readOnly,
      [`${classPrefix}-plain`]: plain,
      [`${classPrefix}-container`]: !plain,
    },
    className
  )

  const [, updateState] = React.useState()
  const forceUpdate = React.useCallback(() => updateState({} as any), [])

  const updateValue = (
    value: any,
    trigger: InputFormatTrigger = 'onChange'
  ) => {
    let val = value
    if (type === 'number') val = formatNumber(val, false, true)
    if (type === 'digit') val = formatNumber(val, true, true)
    if (formatter && trigger === formatTrigger) val = formatter(val)

    setValue(val)
    if (trigger !== 'onChange') {
      const eventHandler = props[trigger]
      eventHandler?.(val)
    }
    forceUpdate()
  }

  const handleFocus = (event: any) => {
    focusStateRef.current.focused = true
    if (!isWeb) setFocused(true)
    if (isWeb) {
      const val: any = (event.target as any).value
      onFocus && onFocus(val)
    } else {
      const height = (event.detail || {}).height
      onFocus?.(value, height)
    }
    setActive(true)
  }

  const handleInput = (event: BaseEventOrig) => {
    updateValue((event.detail || event.currentTarget).value, 'onChange')
  }

  const handleBlur = (event: any) => {
    focusStateRef.current.focused = false
    if (!isWeb) setFocused(false)
    const val = isWeb
      ? (event.target as any)?.value
      : (event.detail?.value ?? (event.target as any)?.value ?? value)
    updateValue(val, 'onBlur')
    setTimeout(() => setActive(false), 200)
  }
  const inputType = (type: any) => {
    if (isWeb) {
      if (type === 'digit') return 'text'
      if (type === 'number') return 'tel'
    } else if (type === 'password') {
      return 'text'
    }
    return type
  }
  const getTextAlign = () => {
    if (rtl) {
      if (align === 'right') return 'left'
      if (align === 'left') return 'right'
    }
    return align
  }
  return (
    <View
      className={inputClass}
      style={style}
      onClick={(e) => {
        if (
          !focusStateRef.current.focused &&
          e?.target &&
          e.target === e.currentTarget
        ) {
          setNativeFocus(true)
        }
        onClick?.(e)
      }}
    >
      <TaroInput
        {...rest}
        name={name}
        className="nut-input-native"
        ref={inputRef}
        style={{ ...{ textAlign: getTextAlign() }, ...inputStyle }}
        type={inputType(type) as any}
        password={type === 'password'}
        maxlength={maxLength}
        placeholder={
          placeholder === undefined ? locale.placeholder : placeholder
        }
        placeholderClass={`${classPrefix}-placeholder`}
        disabled={disabled}
        value={value}
        {...(isWeb
          ? { autoFocus: Boolean(autoFocus || focus) }
          : {
              focus: focused,
              cursorColor: rest.cursorColor ?? theme.primaryColor,
            })}
        confirmType={confirmType}
        onBlur={handleBlur}
        onFocus={handleFocus}
        onInput={handleInput}
        ariaLabel={
          props.ariaLabel ||
          // eslint-disable-next-line no-nested-ternary
          (value
            ? undefined
            : placeholder === undefined
              ? locale.placeholder
              : placeholder)
        }
      />
      <View
        style={{
          display:
            clearable && !readOnly && active && value.length > 0
              ? 'flex'
              : 'none',
          alignItems: 'center',
          cursor: 'pointer',
        }}
        onClick={(e: any) => {
          e.stopPropagation()
          if (!disabled) {
            setValue('')
            onClear?.('')
          }
        }}
        ariaRole="button"
        ariaLabel={(locale as any).clear || '清除'}
      >
        {clearIcon ? (
          React.cloneElement(clearIcon as any, {
            ariaHidden: true,
          })
        ) : (
          <MaskClose ariaHidden className="nut-input-clear" />
        )}
      </View>
    </View>
  )
})

Input.displayName = 'NutInput'
