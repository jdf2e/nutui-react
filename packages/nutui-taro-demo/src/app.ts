import { PropsWithChildren } from 'react'
import('@/sites/assets/styles/reset.scss')
import('@/packages/nutui.react.scss.taro')
if (process.env.TARO_ENV !== 'dynamic') {
  import('@nutui/touch-emulator')
}

import '../../../src/styles/jd-font.scss'
import './app.scss'

function App({ children }: PropsWithChildren<any>) {
  return children
}

export default App
