# Popup

Popup layer container, used to display pop-up windows, information prompts, etc.

## Import

```tsx
import { Popup } from '@nutui/nutui-react'
```

## code demo

### Basic usage

`visible` Control show/hide

:::demo

<CodeBlock src='h5/demo1.tsx'></CodeBlock>

:::

### popup location

:::demo

<CodeBlock src='h5/demo2.tsx'></CodeBlock>

:::

### Close Icon

:::demo

<CodeBlock src='h5/demo3.tsx'></CodeBlock>

:::

### Stop close

:::demo

<CodeBlock src='h5/demo4.tsx'></CodeBlock>

:::

### Rounded popup

:::demo

<CodeBlock src='h5/demo5.tsx'></CodeBlock>

:::

### Mount the specified node

:::demo

<CodeBlock src='h5/demo6.tsx'></CodeBlock>

:::

### multi-layer stacking

:::demo

<CodeBlock src='h5/demo7.tsx'></CodeBlock>

:::

### Bottom sheet gestures

On touch screens, set `position="bottom"`. The `resizable` option and custom `transition` take precedence. Swipe up on the title to expand. Pull down once to restore the initial height and again to close. A qualifying gesture closes the sheet by default when its guard is omitted.

For long content, set a sheet height and use `height: 100%` and `overflow-y: auto` on the scroll container. Lift your finger at the top or bottom, then start a new drag. Horizontal lists keep horizontal swipes. System back gestures remain under browser control.

Without a header, drag the content down when it is at the top or up when it is at the bottom. Drag 64 design pixels to expand or collapse, or reach the target if it is closer. Distances scale with the viewport width relative to 375.

Swipe right from the left half of the screen within 30° of horizontal. After the first 10 design pixels, travel 30% of the resting height or finish at 500 design pixels per second to dismiss. From the initial height, pull down 30% to dismiss. A downward flick at the same speed also works after 10 design pixels. You can flick from the title bar or a non-scrolling area regardless of the list position. A flick inside a scrollable list requires the list to be at the top when you touch it.

:::demo

<CodeBlock src='h5/demo8.tsx'></CodeBlock>

:::

## Popup

### Props

| Props | Description | Type | Default |
| --- | --- | --- | --- |
| visible | Whether the current component is displayed | `boolean` | `false` |
| zIndex | mask level | `string` \| `number` | `2000` |
| duration | Mask animation duration, in ms | `number` | `300` |
| overlayClassName | custom mask class | `string` | `-` |
| overlayStyle | custom mask style | `CSSProperties` | `-` |
| lockScroll | Whether the background is locked ,strict is used to support iOS12 | `boolean\|strict` | `true` |
| overlay | Whether to show the mask | `boolean` | `true` |
| closeOnOverlayClick | Whether to click the mask to close | `boolean` | `true` |
| position | popup location | `top` \| `bottom` \| `left` \| `right` \| `center` | `center` |
| transition | animation name | `string` | `-` |
| closeable | whether to show the close button | `boolean` | `false` |
| closeIconPosition | close button position | `top-left` \| `top-right` \| `bottom-left` \| `bottom-right` | `top-right` |
| closeIcon | Custom Icon | `ReactNode` | `close` |
| resizable | Enable vertical resizing of the popup | `boolean` | `false` |
| closeOnSwipeRight | Swipe right from the left half of the screen inside the sheet to dismiss it | `boolean` | `false` |
| onCloseOnSwipeRight | Called when a right swipe qualifies. Return `true` to close or return `false` or nothing to keep the sheet open | `() => boolean \| void` | `-` |
| expandable | Swipe up to expand the sheet and down to restore its initial height | `boolean` | `false` |
| onReachTopChange | Receives `true` when the sheet reaches the top and `false` when it leaves | `(atTop: boolean) => void` | `-` |
| expandableBounce | Snap to full height on expansion. Set to `false` to keep the release height | `boolean` | `true` |
| closeOnPullDown | Pull down from the initial height to dismiss the sheet | `boolean` | `false` |
| onCloseOnPullDown | Called when a pull qualifies. Return `true` to close or return `false` or nothing to keep the sheet open | `() => boolean \| void` | `-` |
| minHeight | Minimum height of the popup | `string` | `26%` |
| left | The left of title | `ReactNode` | `-` |
| title | The center of title | `ReactNode` | `-` |
| top | The top of popup | `ReactNode` | `-` |
| description | The subtitle/description | `ReactNode` | `-` |
| destroyOnClose | Whether to close after the component is destroyed | `boolean` | `false` |
| round | Whether to show rounded corners | `boolean` | `false` |
| portal | Mount the specified node | `HTMLElement` \| `(() => HTMLElement)` \| null` | `null` |
| afterShow | afterShow from `Overlay`, Fired when the mask opening animation ends | `event: HTMLElement` | `-` |
| afterClose | afterClose from `Overlay`, Fired when the mask closing animation ends | `event: HTMLElement` | `-` |
| onClick | Triggered when the popup is clicked | `event: MouseEvent` | `-` |
| onCloseIconClick | Fired when the close icon is clicked | `event: MouseEvent` | `-` |
| onOpen | Triggered when the popup is opened | `-` | `-` |
| onClose | Fired when the popup is closed | `-` | `-` |
| onOverlayClick | Click on the mask to trigger | `event: MouseEvent` | `-` |
| onTouchStart | triggered when starting to touch | `(height: number, event: TouchEvent<HTMLDivElement>) => void` | `-` |
| onTouchMove | triggered while moving | `(height: number, event: TouchEvent<HTMLDivElement>, direction: 'up' \| 'down') => void` | `-` |
| onTouchEnd | triggered when finishing to touch | `(height: number, event: TouchEvent<HTMLDivElement>) => void` | `-` |

## Theming

### CSS Variables

The component provides the following CSS variables, which can be used to customize styles. Please refer to [ConfigProvider component](#/en-US/component/configprovider).

| Name | Description | Default |
| --- | --- | --- |
| \--nutui-popup-border-radius | popup's border radius | `24px` |
| \--nutui-popup-icon-size | popup's title icon size | `18px` |
| \--nutui-popup-title-padding | popup's title padding | `11px` |
| \--nutui-popup-title-font-size | popup's title font size | `18px` |
| \--nutui-popup-description-font-size | popup's subtitle/description font size | `10px` |
| \--nutui-popup-title-height | popup's title height | `50px` |
| \--nutui-popup-title-border-bottom | popup's title border-bottom | `0` |
| \--nutui-popup-animation-duration | lose icon's animation duration | `0.3s` |

<Contribution name="Popup" />
