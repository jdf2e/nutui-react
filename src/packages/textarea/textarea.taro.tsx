import React, {
  forwardRef,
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
  const getTextareaStyle = () => {
    if (isWeb) return undefined
    if (!theme.primaryColor) return style
    if (typeof style === 'string') {
      return `caret-color:${theme.primaryColor};${style}`
    }
    return { caretColor: theme.primaryColor, ...style }
  }
  const textareaStyle = getTextareaStyle()
  const [focused, setFocused] = useState(Boolean(rest.focus || rest.autoFocus))
  const focusedRef = useRef(focused)
  focusedRef.current = focused

  const setNativeFocus = (nextFocused: boolean) => {
    if (isWeb) return
    if (nextFocused) {
      if (focusedRef.current) {
        setFocused(false)
        Taro.nextTick(() => {
          setFocused(true)
        })
      } else {
        setFocused(true)
      }
      return
    }
    setFocused(false)
  }

  useEffect(() => {
    if (isWeb || rest.focus === undefined) return
    const nextFocused = Boolean(rest.focus)
    if (nextFocused && focusedRef.current) {
      setFocused(false)
      Taro.nextTick(() => {
        setFocused(true)
      })
      return
    }
    setFocused(nextFocused)
  }, [isWeb, rest.focus])

  const handleChange = (event: BaseEventOrig) => {
    const text = event?.detail?.value
    if (text) {
      const value = compositionRef.current ? text : format(text)
      setInnerValue(value)
    } else {
      setInnerValue('')
    }
  }

  const isDisabled = () => disabled || readOnly

  const handleFocus = (event: BaseEventOrig) => {
    if (isDisabled()) return
    if (!isWeb) {
      focusedRef.current = true
      setFocused(true)
    }
    onFocus?.(event)
  }

  const handleBlur = (event: BaseEventOrig) => {
    if (isDisabled()) return
    if (!isWeb) {
      focusedRef.current = false
      setFocused(false)
    }
    onBlur?.(event)
  }

  useImperativeHandle(ref, () => {
    return {
      clear: () => {
        setInnerValue('')
      },
      focus: () => {
        if (isWeb) {
          textareaRef.current?.focus()
        } else if (!isDisabled()) {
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
    }
  })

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
          if (!isWeb && !isDisabled() && e.target === e.currentTarget) {
            setNativeFocus(true)
          }
        }}
      >
        <Textarea
          {...rest}
          {...(isWeb
            ? {}
            : {
                focus: focused,
                cursorColor:
                  (rest as Record<string, unknown>).cursorColor ??
                  theme.primaryColor,
              })}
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
          disabled={Taro.getEnv() === 'WEB' ? disabled : disabled || readOnly}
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
            {innerValue.length}/{maxLength < 0 ? 0 : maxLength}
          </View>
        )}
      </View>
    </>
  )
})

TextArea.displayName = 'NutTextArea'
