# Popup 彈出層

彈出層容器，用於展示彈窗、信息提示等內容

## 引入

```tsx
import { Popup } from '@nutui/nutui-react'
```

## 示例代碼

### 基礎用法

`visible` 控製顯示/隱藏

:::demo

<CodeBlock src='h5/demo1.tsx'></CodeBlock>

:::

### 彈出位置

:::demo

<CodeBlock src='h5/demo2.tsx'></CodeBlock>

:::

### 關閉圖標

:::demo

<CodeBlock src='h5/demo3.tsx'></CodeBlock>

:::

### 阻塞關閉

:::demo

<CodeBlock src='h5/demo4.tsx'></CodeBlock>

:::

### 圓角彈框

:::demo

<CodeBlock src='h5/demo5.tsx'></CodeBlock>

:::

### 指定節點掛載

:::demo

<CodeBlock src='h5/demo6.tsx'></CodeBlock>

:::

### 多層堆疊

:::demo

<CodeBlock src='h5/demo7.tsx'></CodeBlock>

:::

### 底部彈層手勢

僅適用於觸控瀏覽器的 `position="bottom"` 彈層。`resizable` 或自訂 `transition` 優先。上滑標題展開，下拉先恢復初始高度，再下拉可關閉。未傳入手勢攔截回呼時，達標即可關閉。

長內容請設定彈層高度，並給內容容器設定 `height: 100%` 和 `overflow-y: auto`。捲動到頂部或底部後，放開再下拉或上滑。橫向捲動區優先處理橫滑，系統返回手勢仍由系統控制。

沒有標題列時，可在正文捲動到頂部後下拉，或在捲動到底部後上滑。上滑展開和下拉收起的吸附距離為 64 設計像素，剩餘距離不足時拖到目標位置即可。

從螢幕左半區右滑，偏角不超過 30°，扣除起始 10 設計像素後，右滑距離達到停靠高度的 30% 或末段右滑速度達到每秒 500 設計像素即可關閉。從初始高度下拉 30% 也可關閉。下拉至少 10 設計像素並以相同速度向下快甩也可關閉。從標題列或無法捲動的區域起手時，無須等清單回到頂部。從可捲動的區域起手時，清單須已在頂部。設計像素以 375 寬度等比換算。

:::demo

<CodeBlock src='h5/demo8.tsx'></CodeBlock>

:::

## Popup

### Props

| 屬性 | 說明 | 類型 | 默認值 |
| --- | --- | --- | --- |
| visible | 當前組件是否顯示 | `boolean` | `false` |
| zIndex | 遮罩層級 | `string` \| `number` | `2000` |
| duration | 遮罩動畫時長，單位秒 | `number` | `0.3` |
| overlayClassName | 自定義遮罩類名 | `string` | `-` |
| overlayStyle | 自定義遮罩樣式 | `CSSProperties` | `-` |
| lockScroll | 背景是否鎖定，strict 用於支援 iOS12 | `boolean\|strict` | `true` |
| overlay | 是否顯示遮罩 | `boolean` | `true` |
| closeOnOverlayClick | 是否點擊遮罩關閉 | `boolean` | `true` |
| position | 彈出位置（top,bottom,left,right,center） | `string` | `center` |
| transition | 動畫名 | `string` | `-` |
| closeable | 是否顯示關閉按鈕 | `boolean` | `false` |
| closeIconPosition | 關閉按鈕位置（top-left,top-right,bottom-left,bottom-right） | `string` | `top-right` |
| closeIcon | 自定義 Icon | `ReactNode` | `close` |
| resizable | 上下滑動調整高度，目前只支援從底部彈出 | `boolean` | `false` |
| closeOnSwipeRight | 允許在面板內从螢幕左半區起手右滑關閉 | `boolean` | `false` |
| onCloseOnSwipeRight | 右滑達標時觸發，回傳 `true` 繼續關閉，回傳 `false` 或不回傳則回彈 | `() => boolean \| void` | `-` |
| expandable | 允許底部彈層上滑展開，展開後可下拉回到初始高度 | `boolean` | `false` |
| onReachTopChange | 面板實際觸頂時回呼 `true`，離頂時回呼 `false` | `(atTop: boolean) => void` | `-` |
| expandableBounce | 是否在上滑放手後自動吸附，關閉時保留放手高度 | `boolean` | `true` |
| closeOnPullDown | 開啟向下拖動關閉底部彈層 | `boolean` | `false` |
| onCloseOnPullDown | 下拉達標時觸發，回傳 `true` 繼續關閉，回傳 `false` 或不回傳則回彈 | `() => boolean \| void` | `-` |
| minHeight | 設定最小高度 | `string` | `26%` |
| left | 标题左侧部分 | `ReactNode` | `-` |
| title | 标题中间部分 | `ReactNode` | `-` |
| description | 子標題/描述部分 | `ReactNode` | `-` |
| destroyOnClose | 组件不可见时，卸载内容 | `boolean` | `false` |
| round | 是否顯示圓角 | `boolean` | `false` |
| portal | 指定節點掛載 | `HTMLElement` \| `(() => HTMLElement)` \| null` | `null` |
| afterShow | 继承于`Overlay`, 遮罩打開動畫結束時觸發 | `event: HTMLElement` | `-` |
| afterClose | 继承于`Overlay`, 遮罩關閉動畫結束時觸發 | `event: HTMLElement` | `-` |
| onClick | 點擊彈框時觸發 | `event: MouseEvent` | `-` |
| onCloseIconClick | 點擊關閉圖標時觸發 | `event: MouseEvent` | `-` |
| onOpen | 打開彈框時觸發 | `-` | `-` |
| onClose | 關閉彈框時觸發 | `-` | `-` |
| onOverlayClick | 點擊遮罩觸發 | `event: MouseEvent` | `-` |
| onTouchStart | 開始觸碰時觸發 | `(height: number, event: TouchEvent<HTMLDivElement>) => void` | `-` |
| onTouchMove | 滑動時觸發 | `(height: number, event: TouchEvent<HTMLDivElement>, 'up' \| 'down') => void` | `-` |
| onTouchEnd | 結束觸碰時觸發 | `(height: number, event: TouchEvent<HTMLDivElement>) => void` | `-` |

## 主題定制

### 樣式變量

組件提供了下列 CSS 變量，可用於自定義樣式，使用方法請參考 [ConfigProvider 組件](#/zh-CN/component/configprovider)。

| 名稱 | 說明 | 默認值 |
| --- | --- | --- |
| \--nutui-popup-border-radius | 彈框的圓角值 | `24px` |
| \--nutui-popup-icon-size | 彈框關閉按鈕的大小 | `18px` |
| \--nutui-popup-title-padding | 標題欄的padding值 | `11px` |
| \--nutui-popup-title-font-size | 標題欄的字號 | `18px` |
| \--nutui-popup-subtitle-font-size | 子標題欄的字號 | `10px` |
| \--nutui-popup-title-height | 標題欄的高度 | `50px` |
| \--nutui-popup-title-border-bottom | 標題欄底部邊框 | `0` |
| \--nutui-popup-animation-duration | 彈框動畫的延時 | `0.3s` |

<Contribution name="Popup" />
