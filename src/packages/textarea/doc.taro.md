# TextArea 文本域

文本框内输入或编辑文字，支持限制输入数量。

## 引入

```tsx
import { TextArea } from '@nutui/nutui-react-taro'
```

## 示例代码

### 基础用法

:::demo

<CodeBlock src='taro/demo1.tsx'></CodeBlock>

:::

### 受控方式

:::demo

<CodeBlock src='taro/demo2.tsx'></CodeBlock>

:::

### 显示字数统计

:::demo

<CodeBlock src='taro/demo3.tsx'></CodeBlock>

:::

### 自定义行数，设置自动高度

:::demo

<CodeBlock src='taro/demo4.tsx'></CodeBlock>

:::

### 自定义字数统计样式

:::demo

<CodeBlock src='taro/demo5.tsx'></CodeBlock>

:::

### 只读

:::demo

<CodeBlock src='taro/demo6.tsx'></CodeBlock>

:::

### 禁用

:::demo

<CodeBlock src='taro/demo7.tsx'></CodeBlock>

:::

### 文本位置

:::demo

<CodeBlock src='taro/demo8.tsx'></CodeBlock>

:::

## TextArea

### Props

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| value | 输入框内容，受控 | `string` | `-` |
| defaultValue | 初始默认值，非受控 | `string` | `-` |
| placeholder | 设置占位提示文字 | `string` | `请输入内容` |
| maxLength | 限制最长输入字符，-1 表示无限制 | `number` | `140` |
| rows | textarea 的行数（仅支持H5） | `number` | `2` |
| showCount | textarea 是否展示输入字符。须配合`maxLength`使用 | `boolean` | `false` |
| autoSize | 高度是否可拉伸 | `boolean` | `false` |
| readOnly | 只读属性 | `boolean` | `false` |
| disabled | 禁用属性 | `boolean` | `false` |
| plain | 标记文本域的容器类型，false 为容器型 `container`, true 为 `纯文本型` | `boolean` | `false` |
| status | 文本域状态，可标记为 默认状态 和 错误状态 | `default /\ error` | `default` |
| onChange | 输入内容时触发 | `(value) => void` | `-` |
| onFocus | 聚焦时触发 | `(event) => void` | `-` |
| onBlur | 失焦时触发 | `(event) => void` | `-` |

### Ref

通过 ref 可以获取到 Textarea 实例并调用实例方法。

| 方法名 | 说明 | 参数 |
| --- | --- | --- |
| clear | 清除容器中的数据 | `-` |
| focus | 使容器获取焦点 | `-` |
| blur | 使容器失去焦点 | `-` |
| nativeElement | 获取当前容器 | `-` |

## 主题定制

### 样式变量

组件提供了下列 CSS 变量，可用于自定义样式，使用方法请参考 [ConfigProvider 组件](#/zh-CN/component/configprovider)。

| 名称 | 说明 | 默认值 |
| --- | --- | --- |
| \--nutui-textarea-padding | 内边距 | `10px 25px` |
| \--nutui-textarea-text-color | 文本颜色 | `$color-title` |
| \--nutui-textarea-text-curror-color | 光标颜色 | `$color-title` |

## FAQ

### 微信小程序 Skyline 下光标仍为默认绿色

`TextArea` 在非 Web 端已默认向底层 `<Textarea>` 透传 `cursorColor`（读取主题主色 `primaryColor`，也可通过 `cursorColor` 属性覆盖）。但部分 Taro 4.x 版本（如 `4.0.12` / `4.1.3`）的 `@tarojs/plugin-platform-weapp` 未在 `<textarea>` 编译模板 `base.wxml` 中声明 `cursor-color` 属性，而 Skyline 渲染引擎下的 `<textarea>` 不识别 CSS `caret-color`，会导致光标仍显示为微信默认绿色。

可通过以下任一方式在宿主项目中兼容：

1. 在宿主 Taro 项目的 `config/index`（Webpack5）`mini.webpackChain` 中为根目录及独立分包生成的 `base.wxml` 中的 `<textarea>` 模板补充 `cursor-color` 绑定：

```js
class PatchTextareaCursorColorPlugin {
  constructor(webpack) {
    this.webpack = webpack
  }

  apply(compiler) {
    const { Compilation, sources } = this.webpack
    compiler.hooks.thisCompilation.tap(
      'PatchTextareaCursorColorPlugin',
      (compilation) => {
        compilation.hooks.processAssets.tap(
          {
            name: 'PatchTextareaCursorColorPlugin',
            stage: Compilation.PROCESS_ASSETS_STAGE_REPORT,
          },
          (assets) => {
            Object.keys(assets).forEach((assetName) => {
              if (!/(^|[\\/])base\.wxml$/.test(assetName)) return
              const raw = assets[assetName].source()
              const source = Buffer.isBuffer(raw) ? raw.toString('utf8') : raw
              if (typeof source !== 'string') return
              const patched = source.replace(
                /<textarea(?=\s)(?![^>]*\bcursor-color=)/g,
                '<textarea cursor-color="{{i.cursorColor}}"'
              )
              if (patched !== source) {
                assets[assetName] = new sources.RawSource(patched)
              }
            })
          }
        )
      }
    )
  }
}

// 在 config.mini.webpackChain 中注册：
if (process.env.TARO_ENV === 'weapp') {
  chain
    .plugin('patch-textarea-cursor-color')
    .use(PatchTextareaCursorColorPlugin, [webpack])
}
```

2. 升级已修复 `<textarea>` `cursor-color` 模板的 Taro 版本，或使用 `patch-package` 为 `@tarojs/plugin-platform-weapp` 的 `Textarea` 组件属性表补充 `'cursor-color': ''`。

<Contribution name="TextArea" />
