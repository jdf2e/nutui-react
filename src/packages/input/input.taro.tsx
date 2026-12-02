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
import Taro, { getEnv, nextTick } from '@tarojs/taro'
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
  const isWeb = Taro.getEnv() === ENV_TYPE.WEB
  const [focused, setFocused] = useState(
    () => !disabled && !readOnly && Boolean(focus ?? autoFocus)
  )
  const focusedRef = useRef(focused)
  focusedRef.current = focused
  const focusRequestIdRef = useRef(0)
  const canFocusRef = useRef(!disabled && !readOnly)
  canFocusRef.current = !disabled && !readOnly
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      focusRequestIdRef.current += 1
    }
  }, [])

  // 兼容H5和小程序获取原生input标签
  const getNativeInput = useCallback(() => {
    if (isWeb) {
      const taroInputCoreEl = inputRef.current as HTMLElement | null
      return taroInputCoreEl?.querySelector('input') ?? taroInputCoreEl
    }
    return inputRef.current
  }, [isWeb])

  const setNativeFocus = useCallback(
    (nextFocused: boolean) => {
      focusRequestIdRef.current += 1
      const requestId = focusRequestIdRef.current
      const targetFocused = nextFocused && !disabled && !readOnly
      if (isWeb) {
        const nativeInput = getNativeInput()
        if (targetFocused) {
          nativeInput?.focus()
        } else {
          nativeInput?.blur()
        }
        return
      }
      if (!targetFocused) {
        focusedRef.current = false
        setFocused(false)
        getNativeInput()?.blur?.()
        return
      }
      if (!focusedRef.current) {
        focusedRef.current = true
        setFocused(true)
        getNativeInput()?.focus?.()
        return
      }
      setFocused(false)
      nextTick(() => {
        if (
          !mountedRef.current ||
          !canFocusRef.current ||
          focusRequestIdRef.current !== requestId
        ) {
          return
        }
        focusedRef.current = true
        setFocused(true)
        getNativeInput()?.focus?.()
      })
    },
    [disabled, readOnly, isWeb, getNativeInput]
  )

  useEffect(() => {
    if (disabled || readOnly) {
      focusRequestIdRef.current += 1
      focusedRef.current = false
      setFocused(false)
      return
    }
    const propFocus = focus ?? (autoFocus ? true : undefined)
    if (propFocus === undefined) {
      return
    }
    if (!isWeb && propFocus && focusedRef.current) {
      return
    }
    setNativeFocus(propFocus)
  }, [focus, autoFocus, disabled, readOnly, isWeb, setNativeFocus])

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

  const inputClass = useCallback(() => {
    return classNames(
      classPrefix,
      {
        [`${classPrefix}-disabled`]: disabled,
        [`${classPrefix}-readonly`]: readOnly,
        [`${classPrefix}-plain`]: plain,
        [`${classPrefix}-container`]: !plain,
      },
      className
    )
  }, [disabled, readOnly, plain, className])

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
    focusedRef.current = true
    setFocused(true)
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
    focusedRef.current = false
    setFocused(false)
    const val = isWeb
      ? (event.target as any)?.value
      : (event.detail?.value ?? (event.target as any)?.value ?? value)
    updateValue(val, 'onBlur')
    setTimeout(() => setActive(false), 200)
  }
  const inputType = (type: any) => {
    if (getEnv() === ENV_TYPE.WEB) {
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
      className={inputClass()}
      style={style}
      onClick={(e) => {
        if (!focused && e?.target && e.target === e.currentTarget) {
          setNativeFocus(true)
        }
        onClick && onClick(e)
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
        onClick={(e) => {
          e.stopPropagation()
          if (!disabled) {
            setValue('')
            onClear?.('')
          }
        }}
      >
        {clearIcon || <MaskClose className="nut-input-clear" />}
      </View>
    </View>
  )
})

Input.displayName = 'NutInput'
