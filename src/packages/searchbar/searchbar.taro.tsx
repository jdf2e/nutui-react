import Taro, { nextTick } from '@tarojs/taro'
import React, {
  FunctionComponent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  Input as TaroInput,
  ITouchEvent,
  InputProps,
  View,
  BaseEventOrig,
} from '@tarojs/components'
import { ArrowLeft, Close, MaskClose, Search } from '@nutui/icons-react-taro'
import classNames from 'classnames'
import { useConfig } from '@/packages/configprovider/index.taro'
import { ComponentDefaults } from '@/utils/typings'
import { renderIconWithColor } from '@/utils/theme'
import { TaroSearchBarProps } from '@/types'
import { usePropsValue } from '@/hooks/use-props-value'
import { useTheme } from '@/hooks/taro/use-theme'
import { isSkyline } from '@/utils/taro/is-skyline'

const defaultProps = {
  ...ComponentDefaults,
  placeholder: '',
  shape: 'square',
  disabled: false,
  maxLength: 9999,
  clearable: true,
  readOnly: false,
  autoFocus: false,
  backable: false,
  left: '',
  right: '',
  rightIn: '',
  leftIn: <Search ariaHidden />,
  tag: false,
} as TaroSearchBarProps
export const SearchBar: FunctionComponent<
  Partial<TaroSearchBarProps> &
    Omit<
      React.HTMLAttributes<HTMLDivElement>,
      'onChange' | 'onFocus' | 'onBlur'
    >
> = (props) => {
  const classPrefix = 'nut-searchbar'
  const theme = useTheme()
  const { locale } = useConfig()
  const searchInputRef = useRef<HTMLInputElement>(null)
  const {
    value: outerValue,
    defaultValue,
    style,
    placeholder,
    shape,
    className,
    disabled,
    maxLength,
    clearable,
    readOnly,
    autoFocus,
    backable,
    right,
    left,
    leftIn,
    rightIn,
    tag,
    inputProps,
    onChange,
    onFocus,
    onBlur,
    onClear,
    onSearch,
    onInputClick,
    onItemClick,
  } = {
    ...defaultProps,
    ...props,
  }

  const [value, setValue] = usePropsValue<string>({
    value: outerValue,
    defaultValue,
    finalValue: '',
  })

  const [innerTag, setInnerTag] = useState(tag)
  const isWeb = Taro.getEnv() === 'WEB'
  const canFocus = !disabled && !readOnly
  const [focused, setFocused] = useState(() => canFocus && Boolean(autoFocus))
  const focusedRef = useRef(focused)
  const focusTokenRef = useRef(0)
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  // 挂载时固定所属页面渲染器，避免页面栈切换后因 setTheme 重渲染误判 Skyline
  const skyline = useMemo(() => isSkyline(), [])

  const clearBlurTimer = () => {
    if (blurTimerRef.current) {
      clearTimeout(blurTimerRef.current)
      blurTimerRef.current = null
    }
  }

  const updateFocused = useCallback(
    (next: boolean) => {
      focusedRef.current = next
      if (!isWeb) setFocused(next)
    },
    [isWeb]
  )

  const forceFocus = useCallback(() => {
    if (!canFocus) return
    focusTokenRef.current += 1
    const token = focusTokenRef.current
    if (isWeb) {
      searchInputRef.current?.focus()
      return
    }
    const focusNative = () => {
      updateFocused(true)
      searchInputRef.current?.focus?.()
    }
    if (!focusedRef.current) {
      focusNative()
      return
    }
    // 小程序/Skyline 下 Input 已处于 focus=true 时直接传 true 不会再次唤起键盘，
    // 需先置为 false 并在 nextTick 恢复为 true
    updateFocused(false)
    nextTick(() => {
      if (focusTokenRef.current !== token) return
      focusNative()
    })
  }, [canFocus, isWeb, updateFocused])

  const handleInput = (event: BaseEventOrig<InputProps.inputEventDetail>) => {
    const eventValue = event.detail?.value
    if (value === eventValue) return
    onChange?.(eventValue, event)
    setValue(eventValue)
    if (eventValue === '' && isWeb) {
      forceFocus()
    }
  }

  const handleFocus = (
    event: BaseEventOrig<InputProps.inputForceEventDetail>
  ) => {
    clearBlurTimer()
    updateFocused(true)
    onFocus?.(event.detail?.value, event)
    if (tag) setInnerTag(false)
  }

  const handleBlur = (
    event: BaseEventOrig<InputProps.inputValueEventDetail> | any
  ) => {
    focusTokenRef.current += 1
    updateFocused(false)
    onBlur?.(event.detail?.value, event)
    if (tag) {
      const blurValue = isWeb
        ? event.target?.value
        : (event.detail?.value ?? event.target?.value ?? value)
      clearBlurTimer()
      blurTimerRef.current = setTimeout(() => {
        setInnerTag(blurValue ? tag : false)
      }, 200)
    }
  }

  useEffect(() => clearBlurTimer, [])

  const handleClear = (event: ITouchEvent) => {
    if (!canFocus) return
    setValue('')
    forceFocus()
    onChange?.('')
    onClear?.(event)
  }

  const handleConfirm = () => {
    onSearch?.(value as string)
  }

  useEffect(() => {
    if (!canFocus) {
      focusTokenRef.current += 1
      updateFocused(false)
    } else if (autoFocus && (isWeb || !focusedRef.current)) {
      forceFocus()
    }
    return () => {
      focusTokenRef.current += 1
    }
  }, [autoFocus, canFocus, isWeb, forceFocus, updateFocused])

  useEffect(() => {
    if (innerTag && !value && !focusedRef.current) {
      forceFocus()
    }
  }, [innerTag, value, forceFocus])

  const cls = classNames(
    classPrefix,
    {
      [`${classPrefix}-disabled`]: disabled,
      [`${classPrefix}-focus`]: left || backable,
      [`${classPrefix}-skyline`]: skyline,
    },
    className
  )

  const renderInput = () => (
    <TaroInput
      className={`${classPrefix}-input`}
      ref={searchInputRef}
      style={{
        ...style,
        color: innerTag ? 'transparent' : '#333',
      }}
      value={value}
      placeholder={placeholder || locale.placeholder}
      disabled={!canFocus}
      maxlength={maxLength}
      {...(isWeb
        ? { autoFocus }
        : { focus: focused, cursorColor: theme.primaryColor })}
      onInput={handleInput}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onClick={onInputClick}
      onConfirm={handleConfirm}
      {...inputProps}
    />
  )

  const renderTags = () => {
    if (!innerTag || !value) return null
    return (
      <View className="nut-searchbar-values">
        {value.split(',').map((item, index) => (
          <View
            key={`def-${index}`}
            className="nut-searchbar-value"
            onClick={(e) => onItemClick?.(item, e)}
          >
            {item}
            <Close color={theme.disabledColor} ariaLabel={locale.close} />
          </View>
        ))}
      </View>
    )
  }

  const renderClear = () => {
    const showClear = !innerTag && Boolean(value) && clearable
    return (
      <View
        className={`${classPrefix}-clear ${classPrefix}-icon`}
        style={{
          visibility: showClear ? 'visible' : 'hidden',
          pointerEvents: showClear ? 'auto' : 'none',
        }}
        onClick={handleClear}
        ariaRole="button"
        ariaLabel={locale.clear}
      >
        <MaskClose color={theme.maskColor} ariaHidden />
      </View>
    )
  }

  return (
    <View className={cls} style={style}>
      {(backable || left) && (
        <View
          className={`${classPrefix}-left`}
          ariaRole={backable ? 'button' : undefined}
          ariaLabel={backable ? locale.back : undefined}
        >
          {backable ? <ArrowLeft ariaHidden /> : left}
        </View>
      )}
      <View
        className={classNames(`${classPrefix}-content`, {
          [`${classPrefix}-round`]: shape === 'round',
        })}
      >
        {leftIn && (
          <View className={`${classPrefix}-leftin ${classPrefix}-icon`}>
            {renderIconWithColor(leftIn, theme.primaryColor)}
          </View>
        )}
        <View className="nut-searchbar-input-box">{renderInput()}</View>
        {renderTags()}
        {renderClear()}
        {rightIn && (
          <View
            className={classNames(`${classPrefix}-rightin`, {
              [`${classPrefix}-icon`]: React.isValidElement(rightIn),
            })}
          >
            {rightIn}
          </View>
        )}
      </View>
      {right && <View className={`${classPrefix}-right`}>{right}</View>}
    </View>
  )
}

SearchBar.displayName = 'NutSearchBar'
