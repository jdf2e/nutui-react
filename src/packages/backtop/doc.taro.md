# BackTop 返回顶部

提供较长的页面快捷返回顶部功能。

## 引入

```tsx
import { BackTop } from '@nutui/nutui-react-taro'
```

## 示例代码

### 基础用法

:::demo

<CodeBlock src='taro/demo1.tsx'></CodeBlock>

:::

### 设置出现位置

:::demo

<CodeBlock src='taro/demo2.tsx'></CodeBlock>

:::

### 自定义样式

:::demo

<CodeBlock src='taro/demo3.tsx'></CodeBlock>

:::

### click事件

:::demo

<CodeBlock src='taro/demo4.tsx'></CodeBlock>

:::

### 鸿蒙端与 ScrollView 场景使用

在鸿蒙端、Skyline 或页面使用 `ScrollView` 局部滚动（包括 WebView 模式）时，需配合 `ScrollView` 使用 `scrollRes` 与 `target`（小程序需开启 `enhanced`）。

```tsx
import React, { useState } from 'react'
import { ScrollView, View } from '@tarojs/components'
import { BackTop, Cell } from '@nutui/nutui-react-taro'

const App = () => {
  const [scrollRes, setScrollRes] = useState<any>(null)

  return (
    <>
      <ScrollView
        id="backtop-scroll"
        scrollY
        enhanced
        onScroll={(res) => {
          setScrollRes(res.detail)
        }}
        style={{ width: '100%', height: '100%' }}
      >
        <View className="h2">基础用法</View>
        {new Array(24).fill(0).map((_, index) => (
          <Cell key={index}>我是测试数据{index}</Cell>
        ))}
      </ScrollView>
      <BackTop target="backtop-scroll" scrollRes={scrollRes} />
    </>
  )
}
```

## BackTop

### Props

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| target | 获取监听的目标元素 ID（用于 ScrollView 返回顶部） | `string` | `-` |
| threshold | 页面垂直滚动多高后出现 | `number` | `200` |
| zIndex | 设置组件页面层级 | `number` | `900` |
| duration | 设置动画持续时间，为 0 时表示无动画 | `number` | `1000` |
| scrollRes | 被监听容器滚动时的回调参数 | `PageScrollObejct` | `-` |
| onClick | 按钮点击时触发事件 | `(event: MouseEvent<HTMLDivElement>) => void` | `-` |

## 主题定制

### 样式变量

组件提供了下列 CSS 变量，可用于自定义样式，使用方法请参考 [ConfigProvider 组件](#/zh-CN/component/configprovider)。

| 名称 | 说明 | 默认值 |
| --- | --- | --- |
| \--nutui-backtop-border-color | 边框颜色 | `#e0e0e0` |

<Contribution name="BackTop" />
