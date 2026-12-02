import React, { useState } from 'react'
import Taro from '@tarojs/taro'
import { ScrollView, View } from '@tarojs/components'
import { BackTop, Cell } from '@nutui/nutui-react-taro'
import { useTranslate } from '@/sites/assets/locale/taro'
import Header from '@/sites/components/header'

const BackTopDemo = () => {
  const [translated] = useTranslate({
    'zh-CN': {
      title: '基础用法',
    },
    'en-US': {
      title: 'Basic Usage',
    },
    'zh-TW': {
      title: '基礎用法',
    },
  })
  const [scrollRes, setScrollRes] = useState<any>(null)

  return (
    <>
      <Header />
      <ScrollView
        id="backtop-scroll"
        scrollY
        enhanced
        showScrollbar={false}
        onScroll={(res) => {
          setScrollRes(res.detail)
        }}
        className={`demo ${Taro.getEnv() === 'WEB' ? 'web' : ''}`}
        style={{ width: '100%', height: '100%' }}
      >
        <View className="h2">{translated.title}</View>
        {new Array(24).fill(0).map((_, index) => {
          return <Cell key={index}>我是测试数据{index}</Cell>
        })}
      </ScrollView>
      <BackTop target="backtop-scroll" scrollRes={scrollRes} />
    </>
  )
}

export default BackTopDemo
