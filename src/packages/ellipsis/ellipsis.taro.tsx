import React, { FunctionComponent, useState, useRef, useEffect } from 'react'
import { nextTick, createSelectorQuery } from '@tarojs/taro'
import classNames from 'classnames'
import { View, Text } from '@tarojs/components'
import { getRectInMultiPlatformWithoutCache } from '@/utils/taro/get-rect'
import { ComponentDefaults } from '@/utils/typings'
import { useRtl } from '@/packages/configprovider/index.taro'
import { TaroEllipsisProps } from '@/types'

const defaultProps = {
  ...ComponentDefaults,
  content: '',
  direction: 'end',
  rows: 1,
  expandText: '',
  collapseText: '',
  symbol: '...',
  lineHeight: '20',
  width: 'auto',
} as TaroEllipsisProps

const classPrefix = 'nut-ellipsis'
const chineseReg = /^[\u4e00-\u9fa5]$/
const digitReg = /^[0-9]$/
const letterUpperReg = /^[A-Z]$/
const letterLowerReg = /^[a-z]$/

const pxToNumber = (value?: string | number | null) => {
  if (value === null || value === undefined || value === '') return 0
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0
  const match = String(value)
    .trim()
    .match(/^\d*(\.\d*)?/)
  return match && match[0] ? Number(match[0]) : 0
}

const getCharWidth = (ch: string, fontSize: number) => {
  if (chineseReg.test(ch)) return fontSize
  if (letterUpperReg.test(ch)) return fontSize * 0.72
  if (letterLowerReg.test(ch)) return fontSize * 0.53
  if (digitReg.test(ch)) return fontSize * 0.4
  return fontSize * 0.75
}

const estimateWidth = (text: string, fontSize: number) => {
  let total = 0
  for (let i = 0; i < text.length; i++) {
    total += getCharWidth(text[i], fontSize)
  }
  return total
}

const sliceByWidth = (
  text: string,
  targetWidth: number,
  fontSize: number,
  fromEnd: boolean
) => {
  if (targetWidth <= 0 || !text.length) return ''
  let acc = 0
  if (!fromEnd) {
    let i = 0
    while (i < text.length) {
      const next = acc + getCharWidth(text[i], fontSize)
      if (next > targetWidth) break
      acc = next
      i++
    }
    return text.slice(0, i)
  }
  let i = text.length
  while (i > 0) {
    const next = acc + getCharWidth(text[i - 1], fontSize)
    if (next > targetWidth) break
    acc = next
    i--
  }
  return text.slice(i)
}

const parseLineHeight = (
  raw: string | number | undefined,
  fontSize: number,
  fallback: number
) => {
  if (
    raw !== undefined &&
    raw !== null &&
    raw !== '' &&
    raw !== 'normal' &&
    raw !== 'auto'
  ) {
    const parsed = pxToNumber(raw)
    if (typeof raw === 'string' && raw.endsWith('px')) {
      if (parsed > 0) return parsed
    } else if (parsed >= fontSize * 0.8) {
      return parsed
    } else if (parsed > 0 && parsed < 5) {
      return fontSize * parsed
    }
  }
  return fallback || Math.ceil(fontSize * 1.4) || 20
}

const formatEllipsisText = (
  leading: string,
  tailing: string,
  symbol: string,
  expandText: string
) =>
  `${leading}${leading ? symbol : ''}${expandText}${tailing ? symbol : ''}${tailing}`

export const Ellipsis: FunctionComponent<
  Partial<TaroEllipsisProps> &
    Omit<React.HTMLAttributes<HTMLDivElement>, 'onClick' | 'onChange'>
> = (props) => {
  const {
    children,
    content,
    direction,
    rows,
    className,
    style,
    expandText,
    collapseText,
    symbol,
    lineHeight,
    width,
    onClick,
    onChange,
    ...rest
  } = { ...defaultProps, ...props }

  const numericWidth =
    width !== undefined && width !== '' ? Number(width) : Number.NaN
  const hasNumericWidth = !Number.isNaN(numericWidth) && numericWidth > 0
  const widthStyle = hasNumericWidth ? `${numericWidth}px` : 'auto'
  const styleFontSize = style?.fontSize
  const styleLineHeight = style?.lineHeight

  const [expanded, setExpanded] = useState(false)
  const [state, setState] = useState({
    exceeded: false,
    ready: false,
    leading: '',
    tailing: '',
  })
  const [measure, setMeasure] = useState<{
    text: string
    style: React.CSSProperties
  }>({
    text: content,
    style: { width: widthStyle },
  })

  const rootRef = useRef<HTMLDivElement>(null)
  const copyRef = useRef<HTMLDivElement>(null)
  const uidRef = useRef(Math.random().toString(36).slice(-8))

  const rtl = useRtl()
  const classes = classNames(
    classPrefix,
    width ? `${classPrefix}-width` : '',
    rtl ? `${classPrefix}-rtl` : '',
    className
  )

  useEffect(() => {
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined

    const wait = (ms = 0) =>
      new Promise<void>((resolve) => {
        if (ms <= 0) {
          nextTick(() => resolve())
        } else {
          timer = setTimeout(resolve, ms)
        }
      })

    const queryRoot = () =>
      new Promise<any>((resolve) => {
        const scope = (rootRef.current as any)?._scope
        const query = scope
          ? createSelectorQuery().in(scope)
          : createSelectorQuery()
        query
          .select(`#root${uidRef.current}`)
          .fields({
            size: true,
            computedStyle: [
              'line-height',
              'padding-top',
              'padding-bottom',
              'font-size',
            ],
          })
          .exec(([res] = []) => resolve(res))
      })

    const measureCopyHeight = async () => {
      const rect = await getRectInMultiPlatformWithoutCache(
        copyRef.current,
        `rootContain${uidRef.current}`
      )
      return rect?.height || 0
    }

    const run = async () => {
      setState({ exceeded: false, ready: false, leading: '', tailing: '' })
      setMeasure({ text: content, style: { width: widthStyle } })

      if (!content) {
        setState({ exceeded: false, ready: true, leading: '', tailing: '' })
        return
      }

      await wait()
      if (cancelled) return

      // 1. 获取容器实际宽度与文本计算样式
      let rootRes: any = null
      let containerWidth = 0
      for (let i = 0; i < 4; i++) {
        rootRes = await queryRoot()
        if (cancelled) return
        containerWidth = hasNumericWidth
          ? numericWidth
          : pxToNumber(rootRes?.width)
        if (rootRes && containerWidth > 0) break
        await wait(50)
        if (cancelled) return
      }

      if (!rootRes || containerWidth <= 0) {
        setState({ exceeded: false, ready: true, leading: '', tailing: '' })
        return
      }

      const rawFontSize = rootRes['font-size'] ?? rootRes.fontSize
      const parsedFontSize = pxToNumber(rawFontSize)
      const fontSize = parsedFontSize > 0 ? parsedFontSize : 14
      const rawLineHeight = rootRes['line-height'] ?? rootRes.lineHeight
      const resolvedLineH = parseLineHeight(
        rawLineHeight,
        fontSize,
        pxToNumber(lineHeight)
      )
      const paddingV =
        pxToNumber(rootRes['padding-top'] ?? rootRes.paddingTop) +
        pxToNumber(rootRes['padding-bottom'] ?? rootRes.paddingBottom)
      const rowCount = Math.max(1, Number(rows) || 1)
      const maxH = Math.floor(resolvedLineH * (rowCount + 0.5) + paddingV)

      const hasComputedLineH =
        rawLineHeight !== undefined &&
        rawLineHeight !== null &&
        rawLineHeight !== '' &&
        rawLineHeight !== 'normal' &&
        rawLineHeight !== 'auto'
      const copyFontSize =
        parsedFontSize > 0 ? `${parsedFontSize}px` : styleFontSize
      const copyLineHeight = hasComputedLineH
        ? `${resolvedLineH}px`
        : styleLineHeight
      const copyStyle: React.CSSProperties = {
        width: `${containerWidth}px`,
        ...(copyFontSize ? { fontSize: copyFontSize } : {}),
        ...(copyLineHeight ? { lineHeight: copyLineHeight } : {}),
      }

      // 2. 同步宽度到测量节点并测量完整高度
      setMeasure({ text: content, style: copyStyle })
      await wait()
      if (cancelled) return

      let fullHeight = 0
      for (let i = 0; i < 4; i++) {
        fullHeight = await measureCopyHeight()
        if (cancelled) return
        if (fullHeight > 0) break
        await wait(50)
        if (cancelled) return
      }

      if (!fullHeight || fullHeight <= maxH) {
        setState({ exceeded: false, ready: true, leading: '', tailing: '' })
        return
      }

      // 3. 估算初始截断文本
      const symbolStr =
        direction === 'middle'
          ? `${symbol}${expandText}${symbol}`
          : `${symbol}${expandText}`
      const contentWidth = Math.max(
        0,
        containerWidth * rowCount -
          Math.ceil(estimateWidth(symbolStr, fontSize))
      )
      let leading = ''
      let tailing = ''
      if (direction === 'middle') {
        leading = sliceByWidth(content, contentWidth / 2, fontSize, false)
        tailing = sliceByWidth(content, contentWidth / 2, fontSize, true)
      } else if (direction === 'end') {
        leading = sliceByWidth(content, contentWidth, fontSize, false)
      } else {
        tailing = sliceByWidth(content, contentWidth, fontSize, true)
      }

      setState({ exceeded: true, ready: false, leading, tailing })
      setMeasure({
        text: formatEllipsisText(leading, tailing, symbol, expandText),
        style: copyStyle,
      })

      // 4. 逐字微调直到高度满足 maxH
      for (let step = 0; step < content.length; step++) {
        await wait(50)
        if (cancelled) return
        const currentHeight = await measureCopyHeight()
        if (cancelled) return
        if (!currentHeight || currentHeight <= maxH) break

        if (direction === 'end') {
          if (!leading) break
          leading = leading.slice(0, -1)
        } else if (direction === 'start') {
          if (!tailing) break
          tailing = tailing.slice(1)
        } else {
          if (!leading && !tailing) break
          if ((step % 2 === 0 && tailing) || !leading) {
            tailing = tailing.slice(1)
          } else {
            leading = leading.slice(0, -1)
          }
        }

        setState({ exceeded: true, ready: false, leading, tailing })
        setMeasure({
          text: formatEllipsisText(leading, tailing, symbol, expandText),
          style: copyStyle,
        })
      }

      if (!cancelled) {
        setState((prev) => ({ ...prev, ready: true }))
      }
    }

    run()

    return () => {
      cancelled = true
      if (timer) clearTimeout(timer)
    }
  }, [
    content,
    rows,
    direction,
    width,
    hasNumericWidth,
    numericWidth,
    widthStyle,
    styleFontSize,
    styleLineHeight,
    symbol,
    expandText,
    lineHeight,
  ])

  const renderAction = (label: string, nextExpanded: boolean) => (
    <Text
      className={`${classPrefix}-text`}
      onClick={(e) => {
        e.stopPropagation()
        setExpanded(nextExpanded)
        onChange?.(nextExpanded ? 'expand' : 'collapse')
      }}
    >
      {label}
    </Text>
  )

  const renderContent = () => {
    if (!state.exceeded) {
      return <Text className="nut-ellipsis-wordbreak">{content}</Text>
    }
    if (expanded) {
      return (
        <Text className="nut-ellipsis-wordbreak">
          {content}
          {expandText ? renderAction(collapseText, false) : null}
        </Text>
      )
    }
    return (
      <Text className="nut-ellipsis-wordbreak">
        {state.leading}
        {state.leading && symbol}
        {expandText ? renderAction(expandText, true) : null}
        {state.tailing && symbol}
        {state.tailing}
      </Text>
    )
  }

  const rootStyle: React.CSSProperties | undefined = hasNumericWidth
    ? { ...style, width: widthStyle }
    : style

  return (
    <>
      <View
        className={classes}
        style={rootStyle}
        onClick={() => onClick?.()}
        ref={rootRef}
        id={`root${uidRef.current}`}
        {...(rest as any)}
      >
        <View
          className="nut-ellipsis-wordbreak"
          style={{
            width: widthStyle,
            ...(!state.exceeded
              ? {
                  minHeight: '20px',
                  height: state.ready ? 'auto' : '20px',
                  overflow: 'hidden',
                }
              : {}),
          }}
        >
          {renderContent()}
        </View>
      </View>
      <View
        className={`${classPrefix}-copy ${classPrefix}-wordbreak`}
        ref={copyRef}
        id={`rootContain${uidRef.current}`}
        style={measure.style}
      >
        <Text className="nut-ellipsis-wordbreak">{measure.text}</Text>
      </View>
    </>
  )
}

Ellipsis.displayName = 'NutEllipsis'
