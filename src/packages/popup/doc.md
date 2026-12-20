# Popup 弹出层

弹出层容器，用于展示弹窗、信息提示等内容

## 引入

```tsx
import { Popup } from '@nutui/nutui-react'
```

## 示例代码

### 基础用法

`visible` 控制显示/隐藏

:::demo

<CodeBlock src='h5/demo1.tsx'></CodeBlock>

:::

### 弹出位置

:::demo

<CodeBlock src='h5/demo2.tsx'></CodeBlock>

:::

### 关闭图标

:::demo

<CodeBlock src='h5/demo3.tsx'></CodeBlock>

:::

### 阻塞关闭

:::demo

<CodeBlock src='h5/demo4.tsx'></CodeBlock>

:::

### 圆角弹框

:::demo

<CodeBlock src='h5/demo5.tsx'></CodeBlock>

:::

### 指定节点挂载

:::demo

<CodeBlock src='h5/demo6.tsx'></CodeBlock>

:::

### 多层堆叠

:::demo

<CodeBlock src='h5/demo7.tsx'></CodeBlock>

:::

### 底部弹层手势

仅在触屏浏览器的 `position="bottom"` 弹层中生效。`resizable` 或自定义 `transition` 优先。上滑标题展开，下拉先恢复初始高度，再下拉可关闭。未传手势拦截回调时，达标即可关闭。

长正文请设置弹层高度，并给正文容器设置 `height: 100%` 和 `overflow-y: auto`。滚到顶部或底部后，松手再下拉或上滑。横向滚动区优先处理横滑，浏览器的系统返回手势仍由系统控制。

上滑展开和下拉收起的吸附距离为 64 设计像素，剩余距离不足时拖到目标位置即可。

在屏幕左半区起手右滑，偏角不超过 30°，扣除起始 10 设计像素后，右滑距离达到停靠高度的 30% 或末段右滑速度达到每秒 500 设计像素即可关闭。从初始高度下拉 30% 也可关闭。下拉至少 10 设计像素并以同样的速度向下快甩也可关闭。在标题栏或正文非滚动区域起手时，无需等列表回顶。在滚动区域内起手时，列表须已在顶部。设计像素按 375 宽度等比换算。

:::demo

<CodeBlock src='h5/demo8.tsx'></CodeBlock>

:::

## Popup

### Props

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| visible | 当前组件是否显示 | `boolean` | `false` |
| zIndex | 遮罩层级 | `string` \| `number` | `2000` |
| duration | 遮罩动画时长，单位毫秒 | `number` | `300` |
| overlayClassName | 自定义遮罩类名 | `string` | `-` |
| overlayStyle | 自定义遮罩样式 | `CSSProperties` | `-` |
| lockScroll | 背景是否锁定，strict 用于支持 iOS12 | `boolean\|strict` | `true` |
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
| top | 顶部占位 | `ReactNode` | `-` |
| description | 子标题/描述部分 | `ReactNode` | `-` |
| destroyOnClose | 组件不可见时，卸载内容 | `boolean` | `false` |
| round | 是否显示圆角 | `boolean` | `false` |
| portal | 指定节点挂载 | `HTMLElement` \| `(() => HTMLElement)` \| null` | `null` |
| afterShow | 继承于`Overlay`, 遮罩打开动画结束时触发 | `event: HTMLElement` | `-` |
| afterClose | 继承于`Overlay`, 遮罩关闭动画结束时触发 | `event: HTMLElement` | `-` |
| onClick | 点击弹框时触发 | `event: MouseEvent` | `-` |
| onCloseIconClick | 点击关闭图标时触发 | `event: MouseEvent` | `-` |
| onOpen | 打开弹框时触发 | `-` | `-` |
| onClose | 关闭弹框时触发 | `-` | `-` |
| onOverlayClick | 点击遮罩触发 | `event: MouseEvent` | `-` |
| onTouchStart | 开始触碰时触发 | `(height: number, event: TouchEvent<HTMLDivElement>) => void` | `-` |
| onTouchMove | 滑动时触发 | `(height: number, event: TouchEvent<HTMLDivElement>, direction: 'up' \| 'down') => void` | `-` |
| onTouchEnd | 结束触碰时触发 | `(height: number, event: TouchEvent<HTMLDivElement>) => void` | `-` |

## 主题定制

### 样式变量

组件提供了下列 CSS 变量，可用于自定义样式，使用方法请参考 [ConfigProvider 组件](#/zh-CN/component/configprovider)。

| 名称 | 说明 | 默认值 |
| --- | --- | --- |
| \--nutui-popup-border-radius | 弹框的圆角值 | `24px` |
| \--nutui-popup-icon-size | 弹框关闭按钮的大小 | `18px` |
| \--nutui-popup-title-padding | 标题栏的padding值 | `11px` |
| \--nutui-popup-title-font-size | 标题栏的字号 | `18px` |
| \--nutui-popup-description-font-size | 子标题栏的字号 | `10px` |
| \--nutui-popup-title-height | 标题栏的高度 | `50px` |
| \--nutui-popup-title-border-bottom | 标题栏底部边框 | `0` |
| \--nutui-popup-animation-duration | 弹框动画的延时 | `0.3s` |

<Contribution name="Popup" />
