import { PropsWithChildren, useEffect } from 'react'
import { initScaleF } from '@/utils/scale-f'
import('@/sites/assets/styles/reset.scss')
import('@/packages/nutui.react.scss.taro')
if (process.env.TARO_ENV !== 'dynamic') {
  import('@nutui/touch-emulator')
}

import '../../../src/styles/jd-font.scss'
import './app.scss'

// H5 开发模式下自动启动 VConsole
if (process.env.TARO_ENV === 'h5' && process.env.NODE_ENV === 'development') {
  import('vconsole').then(({ default: VConsole }) => {
    new VConsole()
  })
}

function App({ children }: PropsWithChildren<any>) {
  useEffect(() => {
    // 写入 :root 的 --nut-scale-f / --nut-scale-font / --nut-scale-icon，与组件内 scale-* 一致
    return initScaleF()
  }, [])

  return children
}

export default App
