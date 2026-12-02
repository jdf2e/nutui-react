# ConfigProvider

Used to configure NutUI-React components globally, provide theme customization, internationalization support.

## Import

```tsx
import { ConfigProvider } from '@nutui/nutui-react'
```

## Demo

### Customize theme

NutUI-React Styles can be organized through [CSS variables](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Using_CSS_custom_properties) and by overriding these CSS variables, you can achieve effects such as customizing themes, dynamically switching themes, and so on.

#### Overrides via CSS

You can override these CSS variables directly in your code, and the styling of the Button component will change:

> MiniPrograms do not have a ':root' element, only CSS variables can be overridden in the page root element.

```css
/* After you add this style, the Primary Button turns green */
:root {
  --nutui-color-primary: green;
  --nutui-color-primary-stop-1: green;
  --nutui-color-primary-stop-2: green;
}
```

> @nutui/nutui-react comes with two theme files default：@nutui/nutui-react/dist/styles/themes/default.css; dark：@nutui/nutui-react/dist/styles/themes/dark.css; If you want to use the dark theme, you can import the dark theme file in your project.

#### Overrides via ConfigProvider

The ConfigProvider component provides the ability to override CSS variables, and you need to wrap a ConfigProvider component at the root node and pass the theme Properties to configure some theme variables.

> "ConfigProvider" component is not a virtual component, it generates a "div" tag.

:::demo

<CodeBlock src='h5/demo1.tsx'></CodeBlock>

:::

#### Taro Skyline & HarmonyOS Theme Configuration (`setTheme` / `resetTheme`)

Under WeChat Mini Program **Skyline** and **HarmonyOS**, CSS variables (including dark themes and multi-theme SCSS presets such as jmapp / jrkf / daojia) cannot pierce icon SVG background-images. Without explicit configuration, icons fall back to built-in default colors (such as primary `#ff0f23`).

In `@nutui/nutui-react-taro` (Taro only; H5 uses CSS variables directly), you can configure theme colors via:

1. **`ConfigProvider` `theme` prop**: Pass explicit color strings (camelCase or CSS variable keys, e.g. `nutuiColorPrimary` / `--nutui-color-primary`; values containing `var(...)` are skipped under Skyline / HarmonyOS).
2. **`setTheme` / `resetTheme` API** (exported from `@nutui/nutui-react-taro`, type `ThemeConfig`):

```tsx
import { setTheme, resetTheme, type ThemeConfig } from '@nutui/nutui-react-taro'

setTheme({
  primaryColor: '#10b981',
})

resetTheme()
```

- **Priority**: `Component explicit color props > setTheme > ConfigProvider theme (Skyline / HarmonyOS) > CSS variables (WebView / H5) / Built-in defaults (Skyline / HarmonyOS)`.
- **Fields (`ThemeConfig`)**: `primaryColor` (`#ff0f23`), `disabledColor` (`#c2c4cc`), `specialDisabledColor` (`#ffadbe`), `maskColor` (`rgba(0, 0, 0, 0.2)`), `whiteColor` (`#ffffff`), `successColor` (`#14cc33`).
- **Caveats**:
  - Calling `setTheme` re-renders subscribed component instances; avoid calling it during render (will trigger React warnings), and invoke at app initialization or theme-switch time.
  - State is module-scoped: if mini-program subpackages bundle separate copies of `@nutui/nutui-react-taro`, `setTheme` only affects the bundle copy where it is called.

#### CSS variables

NutUI-React supports the following CSS variables:

```css
:root,
page {
  --nutui-color-primary: #FF0F23;
  // The main content is colored, common words, general title content, detailed text browsing, general button text and chart guidance
  --nutui-gray-7: #1A1A1A;
  // Secondary text color, used for secondary headings, attribute indications, non-primary information guidance, etc.
  --nutui-black-10: #757575;
  // Non-operable content color for preset content, invalid content, special non-clickable buttons, component border lines, etc.
  --nutui-gray-6: #C2C4CC;
  // The base color of the page, used for the bottom of the card-style page, is always placed at the bottom of the page.
  --nutui-gray-5: #f4f4f4;
  // The background color is embedded in the card, which is used for information wrapping inside the card, and the perception is weak.
  --nutui-gray-4: #F7F8FC;
  // Card background color
  --nutui-black-3: #ffffff;
  // Page global mask, used for pop-up layers, pop-ups, full-page masks that new features lead to appear
  --nutui-gray-3: rgba(0, 0, 0, 0.7);
  // Local masks for non-full-page masking
  --nutui-gray-2: rgba(0, 0, 0, 0.4);
  // Spacer/fault-tolerant lines for structure or information segmentation
  --nutui-black-2: rgba(0, 0, 0, 0.08);
  // Image fault tolerance mask
  --nutui-gray-1: rgba(0, 0, 0, 0.02);
}

```

### Internationalization

NutUI-React provides a ConfigProvider component for global configuration of internationalized copywriting. The following languages are currently supported:

- Chinese Simplified | zh-CN
- Chinese Traditional (Taiwan) | zh-TW
- Uyghur | zh-UG
- English (American) | en-US
- Indonesian | id-ID

:::demo

<CodeBlock src='h5/demo2.tsx'></CodeBlock>

:::

### RTL

:::demo

<CodeBlock src='h5/demo3.tsx'></CodeBlock>

:::

### Add language packs

If you can't find the language pack you need, you are welcome to create a new language pack based on English Language Pack and send us a pull request.

## ConfigProvider

### Props

| Property | Description | Type | Default |
| --- | --- | --- | --- |
| locale | set the language | `BaseLang` | `zhCN` |
| theme | set the theme | `Record<string, string>` | `-` |

<Contribution name="ConfigProvider" />
