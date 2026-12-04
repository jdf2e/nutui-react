# Skyline 适配标准代码范式 (Component Patterns)

本文档汇总了 `NutUI-React`（`feat_v3.x` `v3.2.0-beta.1`）在微信小程序 **Skyline** 适配中沉淀的可复用代码模板，供各业务工程与组件改造参考。

---

## 1. 运行时与编译期 `isSkyline()` 判定

```ts
import Taro from '@tarojs/taro'

/**
 * 读取编译期注入的 SKYLINE 开关。
 * 注意：不能写成 `typeof process !== 'undefined' && process.env.SKYLINE`，
 * 否则 typeof 守卫不会被 DefinePlugin 替换，在无 process 的小程序运行时短路为 false。
 */
const isSkylineBuild = (): boolean => {
  try {
    return process.env.SKYLINE === '1' || process.env.SKYLINE === 'true'
  } catch (e) {
    return false
  }
}

const getRuntimeRenderer = (): string | undefined => {
  if (typeof Taro === 'undefined') return undefined
  try {
    const currentInstance = Taro.getCurrentInstance?.()
    const instanceRenderer = (currentInstance?.page as any)?.renderer
    if (typeof instanceRenderer === 'string' && instanceRenderer) {
      return instanceRenderer
    }
    const pages = Taro.getCurrentPages ? Taro.getCurrentPages() : []
    if (pages.length > 0) {
      const topPage = pages[pages.length - 1] as any
      if (typeof topPage?.renderer === 'string' && topPage.renderer) {
        return topPage.renderer
      }
    }
    const app = Taro.getApp ? Taro.getApp() : null
    if (typeof (app as any)?.renderer === 'string' && (app as any).renderer) {
      return (app as any).renderer
    }
  } catch (e) {
    // ignore
  }
  return undefined
}

export const isSkyline = (): boolean => {
  const runtimeRenderer = getRuntimeRenderer()
  if (runtimeRenderer === 'skyline') return true
  if (runtimeRenderer === 'webview') return false
  return isSkylineBuild()
}
```

组件内调用建议挂载期缓存一次：

```ts
const skyline = useMemo(() => isSkyline(), [])
```

---

## 2. 宿主工程 Skyline 基础配置模板

### `app.config.ts`

```ts
export default defineAppConfig({
  lazyCodeLoading: 'requiredComponents',
  renderer: 'skyline',
  componentFramework: 'glass-easel',
  rendererOptions: {
    skyline: {
      defaultDisplayBlock: true,
      defaultContentBox: true,
      tagNameStyleIsolation: 'legacy',
    },
  },
  pages: ['pages/index/index'],
  window: {
    navigationStyle: 'custom',
  },
})
```

### `project.config.json` & `config/index.js`

```json
// project.config.json
{
  "setting": {
    "skylineRenderEnable": true
  },
  "libVersion": "3.3.0"
}
```

```js
// config/index.js
defineConstants: {
  'process.env.SKYLINE': JSON.stringify(process.env.SKYLINE || ''),
}
```

---

## 3. 全局主题变量 `html, page` 与伪类替换

### 全局 CSS 变量（禁止 `:root` / `:root, page`）

```scss
// 兼容 H5、微信小程序 WebView、Skyline 与鸿蒙 postcss-css-variables
html,
page {
  --nutui-brand-6: #ff0f23;
  --nutui-color-primary: var(--nutui-brand-6);
}
```

### 禁用复杂伪类 `:not(:first-of-type)` 替换范式（参考 `AvatarGroup`）

```scss
// ✗ 错误：Skyline 不支持 :not(:first-of-type)
// .nut-avatar:not(:first-of-type) { margin-left: -8px; }

// ✓ 正确：全量默认设负边距 + :first-child 与 JS 类名兜底复位
.nut-avatar-group {
  .nut-avatar {
    margin-left: -8px;

    &:first-child,
    &.nut-avatar-first-child {
      margin-left: 0;
    }
  }
}

[dir='rtl'] .nut-avatar-group .nut-avatar,
.nut-rtl .nut-avatar-group .nut-avatar {
  margin-left: 0;
  margin-right: -8px;

  &:first-child,
  &.nut-avatar-first-child {
    margin-right: 0;
  }
}
```

---

## 4. `page` + `ScrollView` + `BackTop` 局部滚动范式

```scss
// app.scss
page {
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.page-scroll {
  flex: 1;
  min-height: 0;
  width: 100%;
  height: 100%;
  box-sizing: border-box;

  // ScrollView 真正滚动节点在内部，需后代选择器隐藏滚动条
  & ::-webkit-scrollbar {
    display: none;
    width: 0;
    height: 0;
    background: transparent;
  }
}
```

```tsx
// ScrollView + BackTop 配合用法（小程序需开启 enhanced）
const [scrollRes, setScrollRes] = useState<any>(null)

<>
  <ScrollView
    id="page-scroll-view"
    className="page-scroll"
    scrollY
    enhanced
    onScroll={(res) => setScrollRes(res.detail)}
  >
    {/* 内容 */}
  </ScrollView>
  <BackTop target="page-scroll-view" scrollRes={scrollRes} />
</>
```

`BackTop` 内部驱动 `ScrollView` 返回顶部：

```ts
createSelectorQuery()
  .select(`#${targetId}`)
  .node()
  .exec((res) => {
    const node = res?.[0]?.node
    if (node?.scrollTo) {
      node.scrollTo({ top: 0, duration, animated: duration > 0 })
    } else {
      pageScrollTo({ scrollTop: 0, duration })
    }
  })
```

---

## 5. `Popup` + `Overlay` Skyline 固定 Flex Wrapper 范式

```tsx
// popup.taro.tsx：仅在 Skyline 且未自定义 style.position 时启用 wrapper
const wrapperZIndex = style?.zIndex ?? contentZIndex
const useSkylineWrapper = isSkyline() && !style?.position

{
  useSkylineWrapper ? (
    <View
      className={classNames(
        `${classPrefix}-wrapper`,
        `${classPrefix}-wrapper-${position}`
      )}
      style={{
        zIndex: wrapperZIndex,
        display: innerVisible ? 'flex' : 'none',
      }}
    >
      {renderPop()}
    </View>
  ) : (
    renderPop()
  )
}
```

```scss
// overlay.scss
.nut-overlay-skyline {
  width: 100vw;
  height: 100vh;
}

// popup.scss
.nut-popup-wrapper {
  position: fixed;
  top: 0;
  left: 0;
  bottom: 0;
  right: 0;
  width: 100vw;
  height: 100vh;
  pointer-events: none;
  display: flex;
  box-sizing: border-box;

  &-bottom {
    flex-direction: column;
    justify-content: flex-end;
    align-items: center;

    > .nut-popup {
      position: relative;
      top: auto;
      bottom: auto;
      left: auto;
      right: auto;
      width: 100vw;
      box-sizing: border-box;
      pointer-events: auto;
    }
  }

  &-center {
    flex-direction: column;
    justify-content: center;
    align-items: center;

    > .nut-popup {
      position: relative;
      top: auto;
      bottom: auto;
      left: auto;
      right: auto;
      transform: none;
      box-sizing: border-box;
      pointer-events: auto;
    }
  }
}
```

---

## 6. `Dialog` 居中动画与满宽按钮范式

```scss
.nut-dialog {
  // 禁止对 transform / -webkit-transform 设 transition，防止挂载从右下角斜飞入
  transition:
    left 0.3s ease,
    max-width 0.3s ease;
  animation-name: nut-fade-in;
  animation-duration: 0.3s;
  // 避免覆盖调用方 style.opacity
  animation-fill-mode: backwards;

  &-footer {
    .nut-button {
      display: flex;
    }

    &-vertical .nut-button,
    &-block.nut-button {
      width: 100%;
      min-width: 100%;
      max-width: 100%;
    }
  }
}
```

---

## 7. `Calendar` Skyline 修饰类 Flex 覆盖与字面量回退

```scss
.nut-calendar-day {
  float: left;
  // 先写字面量再写 var()，作为 Skyline 不支持 CSS 变量时的回退
  width: 14.28%;
  width: $calendar-day-width;
  height: 60px;
  height: $calendar-day-height;
}

// 仅在 Skyline 环境下由 TSX 追加 .nut-calendar-skyline 切换布局，不破坏 H5/WebView
.nut-calendar.nut-calendar-skyline {
  .nut-calendar-weeks {
    flex-direction: row;
  }

  .nut-calendar-content {
    display: flex;
    flex-direction: column;
    overflow-y: visible;
  }

  .nut-calendar-days {
    display: flex;
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
    width: 100%;
  }

  .nut-calendar-day {
    flex: 0 0 14.28%;
    flex: 0 0 $calendar-day-width;
    float: none;
    box-sizing: border-box;
  }
}
```

滚动事件位置兼容：

```ts
const scrollTop =
  e.detail?.scrollTop ?? (e.target as HTMLElement)?.scrollTop ?? 0
```

---

## 8. `Input` / `TextArea` / `SearchBar` 防竞态聚焦状态机

```ts
const isWeb = Taro.getEnv() === 'WEB'
const canFocus = !disabled && !readOnly
const [focused, setFocused] = useState(
  () => canFocus && Boolean(focus ?? autoFocus)
)
const focusStateRef = useRef({ focused, canFocus, version: 0 })
if (!isWeb) focusStateRef.current.focused = focused
focusStateRef.current.canFocus = canFocus

const setNativeFocus = useCallback(
  (nextFocused: boolean) => {
    const state = focusStateRef.current
    state.version += 1
    const version = state.version
    const target = nextFocused && canFocus
    if (isWeb) {
      const el = inputRef.current as HTMLElement | null
      const nativeInput = el?.querySelector('input') ?? el
      target ? nativeInput?.focus() : nativeInput?.blur()
      return
    }
    if (!target || !state.focused) {
      state.focused = target
      setFocused(target)
      target ? inputRef.current?.focus?.() : inputRef.current?.blur?.()
      return
    }
    // 小程序/Skyline 下已处于 focus=true 时，需先置 false 再在 nextTick 恢复 true 才能重新唤起键盘
    setFocused(false)
    nextTick(() => {
      if (!state.canFocus || state.version !== version) return
      state.focused = true
      setFocused(true)
      inputRef.current?.focus?.()
    })
  },
  [canFocus, isWeb]
)
```

只读与光标色透传：

```tsx
<TaroInput
  disabled={isWeb ? disabled : disabled || readOnly}
  readOnly={readOnly}
  focus={isWeb ? focus : focused}
  {...(isWeb
    ? {}
    : ({ cursorColor: theme.primaryColor } as Record<string, unknown>))}
/>
```

---

## 9. Webpack5 `PatchTextareaCursorColorPlugin`（解决 Taro 4.x `<textarea>` 光标默认绿）

部分 Taro 4.x 版本（如 `4.0.12` / `4.1.3`）生成的 `base.wxml` 未声明 `<textarea cursor-color>`，可在宿主工程 `config/index.js` 中挂载：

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

// 在 mini.webpackChain 中按需注册：
if (process.env.TARO_ENV === 'weapp') {
  chain
    .plugin('patch-textarea-cursor-color')
    .use(PatchTextareaCursorColorPlugin, [webpack])
}
```

---

## 10. SVG data-URI 显式宽高与单文本节点拼接

### `CircleProgress` 背景 SVG 写法

```tsx
const svgSizeAttrs =
  Number.isFinite(diameter) && diameter > 0
    ? ` width='${diameter}' height='${diameter}'`
    : ''

return {
  backgroundImage: `url("data:image/svg+xml,%3Csvg${svgSizeAttrs} viewBox='0 0 100 100' xmlns='http://www.w3.org/2000/svg'%3E...%3C/svg%3E")`,
  backgroundRepeat: 'no-repeat',
  backgroundPosition: 'center',
  backgroundSize: '100% 100%',
  width: '100%',
  height: '100%',
}
```

### `ImagePreview` 单文本节点拼接

```tsx
// ✗ 可能被 Skyline 拆分为多文本子节点换行
// <View className={`${classPrefix}-index`}>{active}/{maxNo}</View>

// ✓ 合并为单字符串模板
<View className={`${classPrefix}-index`}>{`${active}/${maxNo}`}</View>
```
