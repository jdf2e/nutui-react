import React, { useEffect, useMemo, useState } from 'react'
import Taro from '@tarojs/taro'
import { Image, Text, View } from '@tarojs/components'
import { ArrowLeft } from '@nutui/icons-react-taro'
import { td, web } from '@/utils/taro/platform'
import './header.scss'
import config from '../../config.json'

const HEADER_ICON =
  'https://img13.360buyimg.com/imagetools/jfs/t1/67106/30/23857/9375/63b4df85Fce5fd959/35265019206515fe.png'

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

  return (
    <View
      className={`applets-demo-header${isWeb ? ' web' : ''}`}
      style={isDynamic ? { paddingTop: `${statusBarHeight}px` } : undefined}
    >
      <View className="applets-demo-header-bar">
        <View className="applets-demo-header-title">
          <Text className="applets-demo-header-title-text">
            {compName || 'NutUI React'}
          </Text>
        </View>
        <View className="back" onClick={navigateTo}>
          <ArrowLeft size={18} color="#333333" />
        </View>
        <View className="applets-icon">
          <Image className="applets-demo-header-icon-image" src={HEADER_ICON} />
        </View>
      </View>
    </View>
  )
}

export default Header
