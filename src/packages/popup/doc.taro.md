# Popup 弹出层

弹出层容器，用于展示弹窗、信息提示等内容

## 引入

```tsx
import { Popup } from '@nutui/nutui-react-taro'
```

## 示例代码

### 基础用法

`visible` 控制显示/隐藏

:::demo

<CodeBlock src='taro/demo1.tsx'></CodeBlock>

:::

### 弹出位置

:::demo

<CodeBlock src='taro/demo2.tsx'></CodeBlock>

:::

### 关闭图标

:::demo

<CodeBlock src='taro/demo3.tsx'></CodeBlock>

:::

### 阻塞关闭

:::demo

<CodeBlock src='taro/demo4.tsx'></CodeBlock>

:::

### 圆角弹框

:::demo

<CodeBlock src='taro/demo5.tsx'></CodeBlock>

:::

### 多层堆叠

:::demo

<CodeBlock src='taro/demo7.tsx'></CodeBlock>

:::

### 禁止滚动穿透

> 2.3.0 版本更新，仅适用于 H5 与微信小程序

使用这类全局遮罩类型的组件时，滑动组件可能会出现底层页面一起滑动的问题。

开启 lockScroll 可以阻止 Popup 的背景遮罩层的滚动穿透问题，已默认开启。

使用 Taro 提供的 catchMove 可以阻止 Popup 的内容区域的滚动穿透问题，但会导致其本身无法滑动。

如果需要内容支持溢出滚动，则需要包裹一层 ScrollView 组件。

:::demo

<CodeBlock src='taro/demo8.tsx'></CodeBlock>

:::

### 底部弹层手势示例

上滑标题展开弹层，下拉回到初始高度。将 `expandableBounce` 设为 `false` 可停在松手高度。示例还演示了如何拦截手势关闭，同时保留遮罩和关闭图标。

:::demo

<CodeBlock src='taro/demo9.tsx'></CodeBlock>

:::

### iPhone Duo 适配

闭合状态下，顶部和底部弹层按业务窗口宽度布局，避开右侧安全区域；默认遮罩仍覆盖整窗。内屏完全展开且未启用系统分屏时，竖屏弹层铺满可用宽度，横屏弹层居中展示，最大宽度为 653px。半折叠横屏时收进左侧内容区。折叠状态变化时会自动更新布局。

## Popup

### Props

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| visible | 当前组件是否显示 | `boolean` | `false` |
| zIndex | 遮罩层级 | `string` \| `number` | `2000` |
| duration | 遮罩动画时长，单位毫秒 | `number` | `300` |
| overlayClassName | 自定义遮罩类名 | `string` | `-` |
| overlayStyle | 自定义遮罩样式 | `CSSProperties` | `-` |
| lockScroll | 背景是否锁定 | `boolean` | `true` |
| overlay | 是否显示遮罩 | `boolean` | `true` |
| closeOnOverlayClick | 是否点击遮罩关闭 | `boolean` | `true` |
| position | 弹出位置 | `top` \| `bottom` \| `left` \| `right` \| `center` | `center` |
| transition | 动画名 | `string` | `-` |
| closeable | 是否显示关闭按钮 | `boolean` | `false` |
| closeIconPosition | 关闭按钮位置 | `top-left` \| `top-right` \| `bottom-left` \| `bottom-right` | `top-right` |
| closeIcon | 自定义 Icon | `ReactNode` | `close` |
| resizable | 上下滑动调整高度，当前只支持从底部弹出 | `boolean` | `false` |
| closeOnSwipeRight | 允许在面板内从屏幕左半区起手右滑关闭 | `boolean` | `false` |
| onCloseOnSwipeRight | 右滑达标时触发，返回 `true` 继续关闭，返回 `false` 或不返回则回弹 | `() => boolean \| void` | `-` |
| expandable | 允许底部弹层上滑展开，展开后可下拉回到初始高度 | `boolean` | `false` |
| onReachTopChange | 面板实际触顶时回调 `true`，离顶时回调 `false` | `(atTop: boolean) => void` | `-` |
| expandableBounce | 是否在上滑松手后自动吸附，关闭时保留松手高度 | `boolean` | `true` |
| closeOnPullDown | 开启向下拖动关闭底部弹层 | `boolean` | `false` |
| onCloseOnPullDown | 下拉达标时触发，返回 `true` 继续关闭，返回 `false` 或不返回则回弹 | `() => boolean \| void` | `-` |
| minHeight | 设置最小高度 | `string` | `26%` |
| left | 标题左侧部分 | `ReactNode` | `-` |
| title | 标题中间部分 | `ReactNode` | `-` |
| top | 頂部佔位 | `ReactNode` | `-` |
| description | 子标题/描述部分 | `ReactNode` | `-` |
| destroyOnClose | 组件不可见时，卸载内容 | `boolean` | `false` |
| round | 是否显示圆角 | `boolean` | `false` |
| portal | 指定节点挂载 | ``HTMLElement` \| `(() => HTMLElement)` \| null`` | `null` |
| afterShow | 继承于`Overlay`, 遮罩打开动画结束时触发 | `event: HTMLElement` | `-` |
| afterClose | 继承于`Overlay`, 遮罩关闭动画结束时触发 | `event: HTMLElement` | `-` |
| onClick | 点击弹框时触发 | `event: MouseEvent` | `-` |
| onCloseIconClick | 点击关闭图标时触发 | `event: MouseEvent` | `-` |
| onOpen | 打开弹框时触发 | `-` | `-` |
| onClose | 关闭弹框时触发 | `-` | `-` |
| onOverlayClick | 点击遮罩触发 | `event: MouseEvent` | `-` |
| onTouchStart | 开始触碰时触发 | `(height: number, event: ITouchEvent) => void` | `-` |
| onTouchMove | 滑动时触发 | `(height: number, event: ITouchEvent, direction: 'up' \| 'down') => void` | `-` |
| onTouchEnd | 结束触碰时触发 | `(height: number, event: ITouchEvent) => void` | `-` |

### 底部弹层手势

手势适用于 Taro H5、小程序、Dynamic 和鸿蒙的 `position="bottom"` 弹层。开启 `resizable` 或配置自定义 `transition` 时沿用原来的弹层实现。未传对应的关闭拦截回调时，手势达标即可关闭。传入回调后，只有明确返回 `true` 才会关闭，返回 `false` 或没有返回值时面板回弹。

- 在面板内从屏幕左半区（不含中线）起手向右滑动，水平偏角不超过 30°，移动 10 设计像素后开始跟手。松手时，有效右滑距离（手指水平向右位移扣除 10 设计像素）达到当前停靠高度的 30%，或末段右滑速度达到每秒 500 设计像素且方向符合要求，即可请求关闭。Popup 不拦截页面返回，iOS 屏幕边缘的返回手势由宿主处理。
- 从初始高度下拉，松手时面板下移达到初始高度的 30%，或下移至少 10 设计像素且离手速度达到每秒 500 设计像素，即可请求关闭。在标题栏快速下甩时，正文无需回到顶部。
- 上滑达到 64 设计像素后松手展开。设为 `expandableBounce={false}` 时停在松手高度。展开后下拉 64 设计像素先恢复初始高度，再次下拉才可关闭。距离目标不足 64 设计像素时，拖到目标位置即可。设计像素按 375 宽度等比换算。

#### 正文滚动与操作区域

- 开启纵向手势不会额外添加标题栏。短正文或按下时已在顶部的正文也可直接下拉。若本次滑动途中才到顶，需松手后重新下拉。上滑展开请拖动内置标题栏，Taro H5 还支持在正文到底后松手再上滑。
- 在 Taro H5 的正文非滚动区域可以直接下甩关闭。若按下时列表未回顶，从列表内上滑后再反向下拉，面板最多回到本次手势开始时的高度。
- 长正文请给弹层设置高度，直接放入开启 `scrollY` 的 `ScrollView`，高度设为 `100%`。Popup 不修改 `nestedScroll`、`scrollForward` 或 `scrollBackward`。正文惯性不会拉动面板。
- 小程序和原生端的顶部挂件与标题栏使用相同的手势规则。正文支持多个 `ScrollView`。下拉时只判断起手位置所在的纵向列表是否到顶。在横向列表内起手，即使已滚到最左侧，也不会右滑关闭弹层。Dynamic 端识别到右滑关闭手势后，会暂停当前纵向列表的滚动，手势结束或取消后恢复。
- 鸿蒙端使用横向列表或多个纵向列表时，请给这些 `ScrollView` 绑定 `onTouchStart`、`onTouchMove`、`onTouchEnd` 和 `onTouchCancel`，并允许事件冒泡。保留已有处理函数，缺少的事件可绑定空函数。只有一个纵向列表时，若无法从触摸位置识别列表，仍按该列表是否到顶判断。

```tsx
import React, { useState } from 'react'
import { ScrollView } from '@tarojs/components'
import { Cell, Popup } from '@nutui/nutui-react-taro'

export default function DeliveryPopup() {
  const [visible, setVisible] = useState(false)

  return (
    <>
      <Cell title="查看配送与服务" onClick={() => setVisible(true)} />
      <Popup
        visible={visible}
        position="bottom"
        title="配送与服务"
        style={{ height: '70%' }}
        closeOnSwipeRight
        expandable
        closeOnPullDown
        onClose={() => setVisible(false)}
      >
        <ScrollView scrollY style={{ height: '100%' }}>
          {Array.from({ length: 20 }, (_, i) => (
            <Cell key={i} title={`配送说明 ${i + 1}`} />
          ))}
        </ScrollView>
      </Popup>
    </>
  )
}
```

## 主题定制

### 样式变量

组件提供了下列 CSS 变量，可用于自定义样式，使用方法请参考 [ConfigProvider 组件](#/zh-CN/component/configprovider)。

| 名称 | 说明 | 默认值 |
| --- | --- | --- |
| \--nutui-popup-border-radius | 弹框的圆角值 | `24px` |
| \--nutui-popup-icon-size | 弹框关闭按钮的大小 | `18px` |
| \--nutui-popup-title-padding | 标题栏的padding值 | `11px` |
| \--nutui-popup-title-font-size | 标题栏的字号 | `18px` |
| \--nutui-popup-description-font-size | 子标题/描述栏的字号 | `10px` |
| \--nutui-popup-title-height | 标题栏的高度 | `50px` |
| \--nutui-popup-title-border-bottom | 标题栏底部边框 | `0` |
| \--nutui-popup-animation-duration | 弹框动画的延时 | `0.3s` |

## FAQ

在 iOS 下，有时候 `lockScroll` 可能不生效，此刻在打开 `popup` 时，可将宿主页面的样式增加 `overflow: hidden;`，关闭弹层时，再重置样式。

<Contribution name="Popup" />
