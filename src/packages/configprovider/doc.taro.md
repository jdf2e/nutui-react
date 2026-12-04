# ConfigProvider 全局配置

用于全局配置 NutUI-React 组件，提供主题定制，国际化支持。

## 引入

```tsx
import { ConfigProvider } from '@nutui/nutui-react-taro'
```

## 示例代码

### 主题定制

NutUI-React 可以通过 [CSS 变量](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Using_CSS_custom_properties) 来组织样式，通过覆盖这些 CSS 变量，可以实现定制主题、动态切换主题等效果。

#### 通过 CSS 覆盖

你可以直接在代码中覆盖这些 CSS 变量，Button 组件的样式会随之发生改变：

> 小程序不存在 `:root` 元素，只能在 `page` 根元素里覆盖 CSS 变量；在微信小程序 **Skyline** 模式下 `:root` 属于非法伪类，若写成 `:root, page` 会导致整条规则被丢弃，需统一使用 `html, page`（纯小程序端可直接使用 `page`）。

```css
/* 添加这段样式后，Primary Button 会变成绿色 */
html,
page {
  --nutui-color-primary: green;
  --nutui-color-primary-stop-1: green;
  --nutui-color-primary-stop-2: green;
}
```

> @nutui/nutui-react-taro 中带了两个主题文件 默认主题：@nutui/nutui-react-taro/dist/styles/themes/default.css; 暗黑主题：@nutui/nutui-react-taro/dist/styles/themes/dark.css; 如果想使用暗黑主题，可以在项目中导入暗黑主题文件。

#### 通过 ConfigProvider 覆盖

ConfigProvider 组件提供了覆盖 CSS 变量的能力，你需要在根节点包裹一个 ConfigProvider 组件，并通过 theme 属性来配置一些主题变量。

> ConfigProvider 组件不是一个虚拟组件，它会生成一个 View 标签。

:::demo

<CodeBlock src='taro/demo1.tsx'></CodeBlock>

:::

#### Skyline 与鸿蒙端主题色配置（setTheme / resetTheme）

在微信小程序 **Skyline** 与 **鸿蒙** 渲染引擎下，外部 CSS 变量（包含暗黑主题及多主题 SCSS 变量，如 jmapp / jrkf / daojia）无法作用到图标（SVG background-image）。当未显式配置时，图标及部分状态文字会回退到内置默认色值（默认京东红 `#ff0f23`）。

如需在 Skyline / 鸿蒙下使用多主题、暗黑主题或动态换肤，请使用以下两种方式之一：

1. **通过 `ConfigProvider` 的 `theme` 属性配置**：传入具体色值（支持驼峰或 CSS 变量名，如 `nutuiColorPrimary` / `--nutui-color-primary`、`nutuiColorTextDisabled`、`nutuiColorPrimaryDisabledSpecial`、`nutuiColorMask`、`nutuiWhite`、`nutuiColorSuccess` 等；包含 `var(...)` 的值在 Skyline / 鸿蒙下无法解析，会被跳过）。
2. **调用 `setTheme` / `resetTheme`（仅 `@nutui/nutui-react-taro` 导出）**：

```tsx
import { setTheme, resetTheme, type ThemeConfig } from '@nutui/nutui-react-taro'

// 更新全局内联主题色（仅传入需要覆盖的字段）
setTheme({
  primaryColor: '#10b981',
  successColor: '#14cc33',
})

// 恢复默认主题并清除 setTheme 显式设置
resetTheme()
```

**颜色优先级**：

`组件 props 显式颜色（如 activeColor、图标自带 color）` > `setTheme 设置` > `ConfigProvider theme（仅 Skyline / 鸿蒙）` > `CSS 变量（WebView / H5）/ 内置默认色（Skyline / 鸿蒙）`

> 说明：`setTheme` 传入过的字段会在**所有 Taro 端**强制以该内联色值覆盖（不再读取 CSS 变量）；未传入的字段在非 Skyline / 非鸿蒙端仍交由 CSS 变量取色。

**`ThemeConfig` 可配置字段及内置默认值**：

| 字段 | 说明 | 默认值 |
| --- | --- | --- |
| primaryColor | 主色 / 激活态颜色 | `#ff0f23` |
| disabledColor | 禁用态 / 未选中图标颜色 | `#c2c4cc` |
| specialDisabledColor | 选中且禁用态颜色 | `#ffadbe` |
| maskColor | 遮罩 / 清除图标颜色 | `rgba(0, 0, 0, 0.2)` |
| whiteColor | 浅色图标（如按钮形态复选框勾选） | `#ffffff` |
| successColor | 成功态颜色（如 TrendArrow 下降色） | `#14cc33` |

**使用注意事项**：

- **订阅与重渲染开销**：使用主题色的组件实例会订阅 `setTheme` 变更；若页面长列表中包含大量 `Checkbox` / `Radio` 等实例，调用 `setTheme` 会触发这些实例重渲染，建议在应用初始化或主题切换时机调用。
- **禁止在渲染期调用**：`setTheme` 会触发订阅组件更新，切勿在组件的 render 过程中直接调用，避免触发 React 状态更新警告。
- **小程序分包隔离**：`setTheme` 与 `resetTheme` 维护模块级状态。若小程序分包各自独立打包了 `@nutui/nutui-react-taro`，`setTheme` 仅对调用方所在的模块副本生效。

#### CSS 变量

NutUI-React 支持的 CSS 变量如下：

```css
html,
page {
  --nutui-color-primary: #FF0F23;
  // 主要内容用色，常用语常规标题内容、细文浏览、常规按钮文字以及图表引导。
  --nutui-gray-7: #1A1A1A;
  // 次要文字色，用于次级标题、属性标示、非主要信息引导等。
  --nutui-black-10: #757575;
  // 不可操作内容色，用于预置内容、无效内容、特殊不可点击按钮、组件边框线等。
  --nutui-gray-6: #C2C4CC;
  // 页面基底色，用于卡片式页面的兜底，永远置于页面最底层。
  --nutui-gray-5: #f4f4f4;
  // 卡片内嵌背景色，用于卡片内部的信息包裹，感知较弱。
  --nutui-gray-4: #F7F8FC;
  // 卡片背景色
  --nutui-black-3: #ffffff;
  // 页面全局蒙层，用于弹出层、弹窗、新功能引导出现的整页遮罩
  --nutui-gray-3: rgba(0, 0, 0, 0.7);
  // 局部蒙层，用于非整页遮罩
  --nutui-gray-2: rgba(0, 0, 0, 0.4);
  // 间隔线/容错线，用于结构或信息分割
  --nutui-black-2: rgba(0, 0, 0, 0.08);
  // 图片容错蒙层
  --nutui-gray-1: rgba(0, 0, 0, 0.02);
}

```

### 国际化

NutUI-React 提供了 ConfigProvider 组件用于全局配置国际化文案。目前支持以下语言:

- 简体中文 | zh-CN
- 繁体中文（中国台湾） | zh-TW
- 维吾尔语 ｜ zh-UG
- 英语（美式） | en-US
- 印尼语 ｜ id-ID

:::demo

<CodeBlock src='taro/demo2.tsx'></CodeBlock>

:::

### RTL

:::demo

<CodeBlock src='taro/demo3.tsx'></CodeBlock>

:::

### 增加语言包

如果你找不到你需要的语言包，欢迎你在 英文语言包 的基础上创建一个新的语言包，并给我们发一个 Pull Request。

## ConfigProvider

### Props

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| locale | 设置多语言包 | `BaseLang` | `zhCN` |
| theme | 设置主题 | `Record<string, string>` | `-` |

<Contribution name="ConfigProvider" />
