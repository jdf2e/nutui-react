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

上滑标题展开弹层，下拉回到初始高度。长正文滚到底部后，松手再上滑也能展开。将 `expandableBounce` 设为 `false` 可停在松手高度。示例还演示了如何拦截手势关闭，同时保留遮罩和关闭图标。可以在横向列表内右滑，确认弹层保持打开。

:::demo

<CodeBlock src='taro/demo9.tsx'></CodeBlock>

:::

### iPhone Duo 适配

闭合状态下，顶部和底部弹层按业务窗口宽度布局，避开右侧安全区域；默认遮罩仍覆盖整窗。展开状态下居中展示，最大宽度为 653px，半折叠横屏时收进左侧内容区。折叠状态变化时会自动更新布局。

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
- 从初始高度下拉，松手时面板实际下移达到初始高度的 30%，或正文在按下时已位于顶部、面板下移至少 10 设计像素且离手时向下速度达到每秒 500 设计像素，即可请求关闭。从正文中间开始下拉时，只有面板实际下移的距离计入关闭阈值，回到顶部的速度不触发快甩关闭。
- 开启 `expandable` 后，上滑达到 64 设计像素时松手展开，关闭吸附则保留松手高度。从高于初始高度的位置下拉达到 64 设计像素时，松手先恢复初始高度，再次下拉才可关闭。关闭吸附且停留高度与初始高度相差不足 64 设计像素时，拖回初始高度即可复位。

#### H5 和小程序

H5 和小程序使用纵向 `ScrollView` 时，给弹层设置明确高度，正文设置 `scrollY` 和 `height: '100%'`。标题占用的空间会自动扣除。将列表直接放入 Popup，或仅用 `View`、`Fragment` 包裹，方便 Popup 获取滚动位置。H5 还可识别普通的 `overflow-y: auto` 容器。正文滑到边界后先松手，再在底部上滑展开或在顶部下拉收起。同一手势内反向滑动仍由原容器处理。

小程序中，右滑和下拉关闭的距离阈值默认为当前停靠高度的 30%。如果本次手势起手时发起的测量在松手前返回有效的面板高度，则按实测高度的 30% 判断，已开始的拖动不会改变位移起点。

横向 `ScrollView` 和横向 `Swiper` 内的右滑优先交给控件。嵌在纵向正文中时，仍可从该区域上下滑动正文。H5 还会识别实际存在横向溢出的 `overflow-x: auto` 或 `scroll` 容器。

小程序开启 `expandable` 且宿主未返回 `scrollHeight` 时，Popup 会在纵向 `ScrollView` 末尾添加一个高度为 0 的 `View`，用于判断首次滚动前的内容是否已到底。列表项样式如依赖 `:last-child`，请改用显式的类名标识最后一项。

```tsx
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
    {content}
  </ScrollView>
</Popup>
```

#### Dynamic 和鸿蒙

将纵向 `ScrollView` 直接放入 Popup，或仅用 `View`、`Fragment` 包裹，并开启 `scrollY` 和 `nestedScroll`。自定义组件内部的列表自行管理滚动。

开启 `expandable` 或 `closeOnPullDown` 后，正文下滑默认使用 `scrollBackward="selfFirst"`，上滑默认使用 `scrollForward="parentFirst"`。两个方向可独立设置，显式配置优先。例如，上滑设为 `selfFirst` 后，反向上滑时正文优先滚动，面板不再保证先复位。鸿蒙仅在按住当前列表时启用下滑交接，松手或取消后临时使用 `selfOnly`，避免正文惯性传给面板。

- 从开启 `scrollX` 的 `ScrollView`（含双向滚动）或 `Swiper` 内起手时，本次横滑由内部组件处理。即使内容已在最左端，或手指滑出该区域，也不会触发右滑关闭。松手后可从标题或普通正文重新起手右滑关闭。
- **下拉和反向**　默认配置下，正文回到顶部后，继续下拉即可带动面板，无需松手。此时反向上滑，面板先回到本次按下时的停靠高度，剩余位移交给正文。正文已经在顶部时，第一次下拉就能带动面板。`scrollBackward="selfOnly"` 禁用正文下拉交接。
- **上滑展开**　正文滚到底部后，松手再上滑才可触发展开。同一次触摸中到达底部再反向，仍可滚动正文。`scrollForward="selfOnly"` 禁用从正文上滑展开。

iOS 下 Popup 会关闭外层容器以及可直接访问的正文 `ScrollView` 的边界回弹。自定义组件内部的 `ScrollView` 可自行设置 `bounces={false}`。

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
