import Taro, { nextTick } from '@tarojs/taro'
import React, {
  FunctionComponent,
  useCallback,
  useEffect,
  useRef,
  useState,
  useMemo,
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
  leftIn: <Search />,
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
  const [focused, setFocused] = useState(Boolean(autoFocus))
  const isWeb = Taro.getEnv() === 'WEB'

  const forceFocus = useCallback(() => {
    if (disabled || readOnly) return
    if (isWeb) {
      searchInputRef.current?.focus()
      return
    }
    setFocused(false)
    nextTick(() => {
      setFocused(true)
      searchInputRef.current?.focus()
    })
  }, [disabled, readOnly, isWeb])

  const handleInput = useCallback(
    (event: BaseEventOrig<InputProps.inputEventDetail>) => {
      const eventValue = event.detail?.value
      if (value === eventValue) return
      onChange && onChange(eventValue, event)
      setValue(eventValue)
      if (eventValue === '' && isWeb) {
        forceFocus()
      }
    },
    [onChange, setValue, forceFocus, value, isWeb]
  )

  const handleFocus = useCallback(
    (event: BaseEventOrig<InputProps.inputForceEventDetail>) => {
      setFocused(true)
      onFocus && onFocus(event.detail?.value, event)
      if (tag) setInnerTag(false)
    },
    [onFocus, tag]
  )

  const [blurTimer, setBlurTimer] = useState<NodeJS.Timeout | null>(null)

  const handleBlur = useCallback(
    (event: BaseEventOrig<InputProps.inputValueEventDetail> | any) => {
      setFocused(false)
      if (isWeb) {
        searchInputRef.current?.blur()
      }
      onBlur && onBlur(event.detail?.value, event)
      if (tag) {
        const timer = setTimeout(() => {
          setInnerTag(isWeb && !event.target?.value ? false : tag)
        }, 200)
        setBlurTimer(timer)
      }
    },
    [onBlur, tag, isWeb]
  )

  useEffect(() => {
    return () => {
      if (blurTimer) clearTimeout(blurTimer)
    }
  }, [blurTimer])

  const clearaVal = useCallback(
    (event: ITouchEvent) => {
      if (disabled || readOnly) return
      setValue('')
      forceFocus()
      onChange && onChange('')
      onClear && onClear(event)
    },
    [disabled, readOnly, onChange, onClear, setValue, forceFocus]
  )

  const skyline = isSkyline()

  const cls = useMemo(
    () =>
      classNames(
        classPrefix,
        {
          [`${classPrefix}-disabled`]: disabled,
          [`${classPrefix}-focus`]: left || backable,
          [`${classPrefix}-skyline`]: skyline,
        },
        className
      ),
    [disabled, backable, left, skyline, className]
  )

  useEffect(() => {
    if (autoFocus) {
      if (isWeb) {
        forceFocus()
      } else {
        setFocused(true)
      }
    }
  }, [autoFocus, forceFocus, isWeb])

  useEffect(() => {
    if (innerTag && !value && !focused) {
      forceFocus()
    }
  }, [innerTag, value, focused, forceFocus])

  const renderField = () => {
    return (
      <TaroInput
        className={classNames(`${classPrefix}-input`)}
        ref={searchInputRef}
        style={{
          ...style,
          color: innerTag ? 'transparent' : '#333',
        }}
        value={value}
        placeholder={placeholder || locale.placeholder}
        disabled={disabled || readOnly}
        maxlength={maxLength}
        {...(isWeb
          ? { autoFocus }
          : { focus: focused, cursorColor: theme.primaryColor })}
        onInput={handleInput}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onClick={onInputClick}
        onConfirm={onConfirm}
        {...inputProps}
      />
    )
  }

  const renderValueByTags = useCallback(() => {
    if (!innerTag || !value) return null
    const list = value.split(',')
    if (!list) return null
    return (
      <View className="nut-searchbar-values">
        {list.map((item, index) => (
          <View
            key={`def-${index}`}
            className="nut-searchbar-value"
            onClick={(e) => onItemClick?.(item, e)}
          >
            {item}
            <Close color={theme.disabledColor} />
          </View>
        ))}
      </View>
    )
  }, [value, onItemClick, innerTag, theme.disabledColor])

  const renderLeftIn = useCallback(() => {
    if (!leftIn) return null
    return (
      <View className={`${classPrefix}-leftin ${classPrefix}-icon`}>
        {renderIconWithColor(leftIn, theme.primaryColor)}
      </View>
    )
  }, [leftIn, theme.primaryColor])

  const renderLeft = useCallback(() => {
    if (!backable && !left) return null
    return (
      <View className={`${classPrefix}-left`}>
        {backable ? <ArrowLeft /> : left}
      </View>
    )
  }, [backable, left])

  const renderRightIn = useCallback(() => {
    if (!rightIn) return null
    return (
      <>
        {React.isValidElement(rightIn) ? (
          <View className={`${classPrefix}-rightin ${classPrefix}-icon`}>
            {rightIn}
          </View>
        ) : (
          <View className={`${classPrefix}-rightin`}>{rightIn}</View>
        )}
      </>
    )
  }, [rightIn])

  const renderRight = useCallback(() => {
    if (!right) return null
    return <View className={`${classPrefix}-right`}>{right}</View>
  }, [right])

  const renderClear = useCallback(() => {
    const showClear = !innerTag && Boolean(value) && clearable
    return (
      <View
        className={`${classPrefix}-clear ${classPrefix}-icon`}
        style={{
          visibility: `${showClear ? 'visible' : 'hidden'}`,
          pointerEvents: showClear ? 'auto' : 'none',
        }}
        onClick={clearaVal}
      >
        <MaskClose color={theme.maskColor} />
      </View>
    )
  }, [value, clearable, clearaVal, innerTag, theme.maskColor])

  const onConfirm = () => {
    onSearch && onSearch(value as string)
  }

  return (
    <View className={cls} style={style}>
      {renderLeft()}
      <View
        className={classNames(`${classPrefix}-content`, {
          [`${classPrefix}-round`]: shape === 'round',
        })}
      >
        {renderLeftIn()}
        <View className="nut-searchbar-input-box">{renderField()}</View>
        {renderValueByTags()}
        {renderClear()}
        {renderRightIn()}
      </View>
      {renderRight()}
    </View>
  )
}

SearchBar.displayName = 'NutSearchBar'
