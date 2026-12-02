# BackTop

Provides a quick return to the top function for long pages.

## Import

```tsx
import { BackTop } from '@nutui/nutui-react'
```

## Code

### Basic Usage

:::demo

<CodeBlock src='h5/demo1.tsx'></CodeBlock>

:::

### Threshold

:::demo

<CodeBlock src='h5/demo2.tsx'></CodeBlock>

:::

### Custom Style

:::demo

<CodeBlock src='h5/demo3.tsx'></CodeBlock>

:::

### Scroll Inside Parent Element

:::demo

<CodeBlock src='h5/demo4.tsx'></CodeBlock>

:::

### Click event

:::demo

<CodeBlock src='h5/demo5.tsx'></CodeBlock>

:::

### HarmonyOS & ScrollView usage

When using `ScrollView` local scrolling (including HarmonyOS, Skyline, and WebView), use `scrollRes` together with `target` (enable `enhanced` on mini-program `ScrollView`).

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
        <View className="h2">Basic Usage</View>
        {new Array(24).fill(0).map((_, index) => (
          <Cell key={index}>Test Data {index}</Cell>
        ))}
      </ScrollView>
      <BackTop target="backtop-scroll" scrollRes={scrollRes} />
    </>
  )
}
```

## BackTop

### Props

| Property | Description | Type | Default |
| --- | --- | --- | --- |
| target | The listening element | `string` | `-` |
| threshold | How high to scroll the page vertically | `number` | `200` |
| zIndex | Set the component z-index | `number` | `900` |
| duration | Set animation duration | `number` | `1000` |
| scrollRes | Callback parameters of a ScrollView listener, mainly used for HarmonyOS | `PageScrollObejct` | `-` |
| onClick | Emitted when component is clicked | `(event: MouseEvent<HTMLDivElement>) => void` | `-` |

## Theming

### CSS Variables

The component provides the following CSS variables, which can be used to customize styles. Please refer to [ConfigProvider component](#/en-US/component/configprovider).

| Name | Description | Default |
| --- | --- | --- |
| \--nutui-backtop-border-color | border color | `#e0e0e0` |

<Contribution name="BackTop" />
