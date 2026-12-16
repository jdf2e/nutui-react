import React, { useState } from 'react'
import { ScrollView } from '@tarojs/components'
import { Cell, Popup } from '@nutui/nutui-react-taro'

const Demo9 = () => {
  const [mode, setMode] = useState<'normal' | 'guard'>()
  const [atTop, setAtTop] = useState(false)
  const guarded = mode === 'guard'

  return (
    <>
      <Cell
        title="上滑展开、下拉或右滑关闭"
        onClick={() => setMode('normal')}
      />
      <Cell title="拦截下拉和右滑关闭" onClick={() => setMode('guard')} />
      <Popup
        visible={!!mode}
        position="bottom"
        title={atTop ? '已触顶，下拉收起' : '上滑标题展开'}
        style={{ height: '60%' }}
        closeable
        destroyOnClose
        expandable
        onReachTopChange={setAtTop}
        closeOnSwipeRight
        onCloseOnSwipeRight={() => !guarded}
        closeOnPullDown
        onCloseOnPullDown={() => !guarded}
        onClose={() => setMode(undefined)}
      >
        <ScrollView
          scrollY
          style={{ height: '100%' }}
          {...{ nestedScroll: true }}
        >
          {Array.from({ length: 20 }, (_, i) => (
            <Cell key={i} title={`正文内容 ${i + 1}`} />
          ))}
          <Cell title="已到底部，松手后再上滑可展开" />
        </ScrollView>
      </Popup>
    </>
  )
}

export default Demo9
