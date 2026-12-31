import React, { useEffect, useMemo, useState } from 'react'
import Taro from '@tarojs/taro'
import { Image, Text, View } from '@tarojs/components'
import { ArrowLeft } from '@nutui/icons-react-taro'
import { td, web } from '@/utils/taro/platform'
import './header.scss'
import config from '../../config.json'

const HEADER_ICON =
  'https://img13.360buyimg.com/imagetools/jfs/t1/67106/30/23857/9375/63b4df85Fce5fd959/35265019206515fe.png'

const DYNAMIC_HEADER_STYLE: React.CSSProperties = {
  position: 'relative',
  zIndex: 12,
  display: 'flex',
  flexDirection: 'column',
  flexShrink: 0,
  width: '100%',
  backgroundColor: '#ffffff',
  boxSizing: 'border-box',
  boxShadow: '0px 4px 10px 0px rgba(0, 0, 0, 0.07)',
}

const DYNAMIC_HEADER_BAR_STYLE: React.CSSProperties = {
  position: 'relative',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '100%',
  height: '57px',
  backgroundColor: '#ffffff',
}

const DYNAMIC_HEADER_BACK_STYLE: React.CSSProperties = {
  position: 'absolute',
  left: 0,
  top: 0,
  bottom: 0,
  zIndex: 2,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '50px',
  height: '100%',
}

const DYNAMIC_HEADER_TITLE_STYLE: React.CSSProperties = {
  width: '100%',
  padding: '0 120px',
  boxSizing: 'border-box',
  textAlign: 'center',
}

const DYNAMIC_HEADER_TITLE_TEXT_STYLE: React.CSSProperties = {
  fontSize: '20px',
  fontWeight: 'bold',
  lineHeight: '57px',
  color: 'rgba(51, 51, 51, 1)',
  overflow: 'hidden',
  whiteSpace: 'nowrap',
  textOverflow: 'ellipsis',
}

const DYNAMIC_HEADER_ICON_STYLE: React.CSSProperties = {
  position: 'absolute',
  top: 0,
  right: 0,
  zIndex: 2,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '120px',
  height: '100%',
}

const DYNAMIC_HEADER_ICON_IMAGE_STYLE: React.CSSProperties = {
  width: '87px',
  height: '36px',
}

const getRegisteredPagePath = () => {
  try {
    const readPages = (globalThis as any).__TARO_DEVTOOLS_READ_PAGES_V1__
    if (typeof readPages !== 'function') return ''

    const pages = readPages()?.pages
    if (!Array.isArray(pages) || !pages.length) return ''
    return String(pages[pages.length - 1]?.pagePath || '')
  } catch {
    return ''
  }
}

const getCurrentRoute = () => {
  try {
    const current = (Taro as any).getCurrentInstance?.()
    const route = String(
      current?.router?.path ||
        current?.page?.path ||
        current?.router?.$taroPath ||
        ''
    )
    return route || getRegisteredPagePath()
  } catch {
    return getRegisteredPagePath()
  }
}

const getComponentKey = (isWeb: boolean, route: string) => {
  if (isWeb && typeof location !== 'undefined') {
    const hashPart = location.hash.split('pages/')[1]
    if (hashPart) {
      return hashPart.replace('/index', '').split('?')[0].toLowerCase()
    }
  }

  if (!route) return ''

  const match = route.match(/pages\/([^/]+)\/index/)
  return match?.[1]?.toLowerCase() || ''
}

const getDynamicStatusBarHeight = () => {
  try {
    if (typeof Taro.getSystemInfoSync === 'function') {
      const info = Taro.getSystemInfoSync() as any
      const height = Number(info?.statusBarHeight ?? info?.safeArea?.top ?? 0)
      if (Number.isFinite(height) && height > 0) {
        return height
      }
    }
  } catch {
    // 读取失败时使用刘海屏兜底高度
  }

  return 44
}

const Header = () => {
  const isDynamic = process.env.TARO_ENV === 'dynamic' || td()
  const isWeb = !isDynamic && web()
  const [route, setRoute] = useState('')
  const resolvedRoute = isDynamic ? route || getCurrentRoute() : route
  const isDemoHub =
    isDynamic && /(?:^|\/)pages\/demo\/index(?:\?|$)/.test(resolvedRoute)
  const statusBarHeight = useMemo(
    () => (isDynamic ? getDynamicStatusBarHeight() : 0),
    [isDynamic]
  )

  useEffect(() => {
    if (!isDynamic) return

    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let attempts = 0

    const updateRoute = () => {
      const nextRoute = getCurrentRoute()
      if (nextRoute) {
        if (!cancelled) setRoute(nextRoute)
        return
      }
      if (!cancelled && attempts < 30) {
        attempts += 1
        timer = setTimeout(updateRoute, 100)
      }
    }

    updateRoute()
    return () => {
      cancelled = true
      if (timer) clearTimeout(timer)
    }
  }, [isDynamic])

  const navigateTo = () => {
    Taro.navigateBack({
      delta: 1,
    })
  }

  const compName = useMemo(() => {
    const key = getComponentKey(isWeb, resolvedRoute)
    if (!key) return ''

    const allComps = config.nav.reduce(
      (all: any[], item: any) => all.concat(item.packages || []),
      []
    )
    const targetComp = allComps.find(
      (item: any) => key === item.name.toLowerCase()
    )

    return targetComp?.name || key.charAt(0).toUpperCase() + key.slice(1)
  }, [isWeb, resolvedRoute])

  if (!isWeb && !isDynamic) return null
  if (isDemoHub) return null

  if (isWeb) {
    return (
      <div className="applets-demo-header">
        <div className="back" onClick={navigateTo}>
          <ArrowLeft />
        </div>
        <div className="applets-icon">
          <img src={HEADER_ICON} />
        </div>
        <div>{compName}</div>
      </div>
    )
  }

  return (
    <View
      className="dynamic-demo-header"
      style={{
        ...DYNAMIC_HEADER_STYLE,
        paddingTop: `${statusBarHeight}px`,
      }}
    >
      <View
        className="dynamic-demo-header-bar"
        style={DYNAMIC_HEADER_BAR_STYLE}
      >
        <View
          className="dynamic-demo-header-title"
          style={DYNAMIC_HEADER_TITLE_STYLE}
        >
          <Text
            className="dynamic-demo-header-title-text"
            style={DYNAMIC_HEADER_TITLE_TEXT_STYLE}
          >
            {compName || 'NutUI React'}
          </Text>
        </View>
        <View
          className="dynamic-demo-header-back"
          style={DYNAMIC_HEADER_BACK_STYLE}
          onClick={navigateTo}
        >
          <ArrowLeft size={18} color="#333333" />
        </View>
        <View
          className="dynamic-demo-header-icon"
          style={DYNAMIC_HEADER_ICON_STYLE}
        >
          <Image
            className="dynamic-demo-header-icon-image"
            style={DYNAMIC_HEADER_ICON_IMAGE_STYLE}
            src={HEADER_ICON}
          />
        </View>
      </View>
    </View>
  )
}

export default Header
