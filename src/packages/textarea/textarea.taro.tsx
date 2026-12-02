import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import classNames from 'classnames'
import Taro from '@tarojs/taro'
import { BaseEventOrig, Textarea, View } from '@tarojs/components'
import { useConfig, useRtl } from '@/packages/configprovider/index.taro'
import { ComponentDefaults } from '@/utils/typings'
import { usePropsValue } from '@/hooks/use-props-value'
import { useTheme } from '@/hooks/taro/use-theme'
import { TaroTextAreaProps } from '@/types'

const defaultProps = {
  ...ComponentDefaults,
  defaultValue: '',
  showCount: false,
  maxLength: 140,
  readOnly: false,
  disabled: false,
  autoSize: false,
  plain: false,
  status: 'default',
} as TaroTextAreaProps
export const TextArea = forwardRef((props: Partial<TaroTextAreaProps>, ref) => {
  const { locale } = useConfig()
  const {
    className,
    value,
    defaultValue,
    showCount,
    maxLength,
    rows,
    placeholder,
    readOnly,
    disabled,
    autoSize,
    style,
    plain,
    status,
    viewId,
    onChange,
    onBlur,
    onFocus,
    ...rest
  } = { ...defaultProps, ...props }

  const classPrefix = 'nut-textarea'
  const compositionRef = useRef(false)
  const rtl = useRtl()
  const theme = useTheme()

  const format = (value: string) => {
    if (maxLength !== -1 && value.length > maxLength) {
      return value.substring(0, maxLength)
    }
    return value
  }

  const [innerValue, setInnerValue] = usePropsValue<string>({
    value,
    defaultValue,
    finalValue: format(defaultValue),
    onChange,
  })
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const isWeb = Taro.getEnv() === 'WEB'
  const canFocus = !disabled && !readOnly
  const cursorColor =
    ((rest as Record<string, unknown>).cursorColor as string | undefined) ??
    theme.primaryColor
  let textareaStyle: TaroTextAreaProps['style']
  if (!isWeb) {
    if (!cursorColor) {
      textareaStyle = style
    } else if (typeof style === 'string') {
      textareaStyle = `caret-color:${cursorColor};${style}`
    } else {
      textareaStyle = { caretColor: cursorColor, ...style }
    }
  }
  const [focused, setFocused] = useState(
    () => canFocus && Boolean(rest.focus || rest.autoFocus)
  )
  const focusStateRef = useRef({ focused, canFocus, token: 0 })
  if (!isWeb) focusStateRef.current.focused = focused
  focusStateRef.current.canFocus = canFocus

  const setNativeFocus = useCallback(
    (nextFocused: boolean) => {
      if (isWeb) return
      const state = focusStateRef.current
      state.token += 1
      const { token } = state
      const target = nextFocused && state.canFocus

      if (!target) {
        state.focused = false
        setFocused(false)
        return
      }

      if (!state.focused) {
        state.focused = true
        setFocused(true)
        return
      }

      // 小程序/Skyline 下已处于 focus=true 时需先置 false 再 nextTick 恢复，确保重新唤起键盘
      setFocused(false)
      Taro.nextTick(() => {
        if (state.token !== token || !state.canFocus) return
        state.focused = true
        setFocused(true)
      })
    },
    [isWeb]
  )

  const prevFocusPropRef = useRef(rest.focus)
  useEffect(() => {
    if (isWeb) return
    const prevFocusProp = prevFocusPropRef.current
    prevFocusPropRef.current = rest.focus
    if (!canFocus) {
      setNativeFocus(false)
      return
    }
    if (
      rest.focus !== undefined &&
      (rest.focus !== prevFocusProp ||
        (Boolean(rest.focus) && !focusStateRef.current.focused))
    ) {
      setNativeFocus(Boolean(rest.focus))
    }
  }, [canFocus, isWeb, rest.focus, setNativeFocus])

  useEffect(
    () => () => {
      focusStateRef.current.token += 1
    },
    []
  )

  const handleChange = (event: BaseEventOrig) => {
    const text = event?.detail?.value
    if (text) {
      const value = compositionRef.current ? text : format(text)
      setInnerValue(value)
    } else {
      setInnerValue('')
    }
  }

  const handleFocus = (event: BaseEventOrig) => {
    if (!canFocus) return
    if (!isWeb) {
      focusStateRef.current.token += 1
      focusStateRef.current.focused = true
      setFocused(true)
    }
    onFocus?.(event)
  }

  const handleBlur = (event: BaseEventOrig) => {
    if (!canFocus) return
    if (!isWeb) {
      focusStateRef.current.token += 1
      focusStateRef.current.focused = false
      setFocused(false)
    }
    onBlur?.(event)
  }

  useImperativeHandle(
    ref,
    () => ({
      clear: () => {
        setInnerValue('')
      },
      focus: () => {
        if (isWeb) {
          textareaRef.current?.focus()
        } else {
          setNativeFocus(true)
        }
      },
      blur: () => {
        if (isWeb) {
          textareaRef.current?.blur()
        } else {
          setNativeFocus(false)
        }
      },
      get nativeElement() {
        return textareaRef.current
      },
    }),
    [isWeb, setInnerValue, setNativeFocus]
  )

  return (
    <>
      <View
        id={viewId}
        className={classNames(
          classPrefix,
          {
            [`${classPrefix}-disabled`]: disabled,
            [`${classPrefix}-readonly`]: readOnly,
            [`${classPrefix}-rtl`]: rtl,
            [`${classPrefix}-plain`]: plain,
            [`${classPrefix}-container`]: !plain,
            [`${classPrefix}-${status}`]: status,
          },
          className
        )}
        onClick={(e) => {
          if (!isWeb && canFocus && e?.target && e.target === e.currentTarget) {
            setNativeFocus(true)
          }
        }}
      >
        <Textarea
          {...rest}
          {...(isWeb ? {} : { focus: focused, cursorColor })}
          ref={textareaRef}
          nativeProps={{
            style,
            readOnly,
            rows,
            onCompositionStart: () => {
              compositionRef.current = true
            },
            onCompositionEnd: () => {
              compositionRef.current = false
            },
          }}
          className={classNames(`${classPrefix}-textarea`, {
            [`${classPrefix}-textarea-disabled`]: disabled,
          })}
          style={textareaStyle}
          disabled={isWeb ? disabled : !canFocus}
          // @ts-ignore
          value={innerValue}
          onInput={handleChange}
          onBlur={handleBlur}
          onFocus={handleFocus}
          autoHeight={autoSize}
          maxlength={maxLength}
          placeholder={
            placeholder !== undefined ? placeholder : locale.placeholder
          }
          showCount={showCount}
        />
        {showCount && (
          <View
            className={classNames(`${classPrefix}-limit`, {
              [`${classPrefix}-limit-disabled`]: disabled,
            })}
          >
            {`${innerValue.length}/${maxLength < 0 ? 0 : maxLength}`}
          </View>
        )}
      </View>
    </>
  )
})

TextArea.displayName = 'NutTextArea'
