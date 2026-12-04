---
name: skyline-adaptation
description: 微信小程序 Skyline 渲染模式通用适配指南（Taro + React / 通用小程序工程）。覆盖工程配置与运行时引擎检测、全局 CSS 变量与选择器兼容（html, page、伪类限制）、ScrollView 局部滚动与返回顶部、SVG/图标着色与动态主题、Fixed 弹层/动效/布局避坑、表单聚焦与光标颜色适配，以及 skyline-cli 静态校验工作流。当用户需要进行 Skyline 适配、排查 Skyline 样式/布局/滚动/图标/输入框异常、或评审 Skyline 兼容代码时激活。
---

# 微信小程序 Skyline 通用适配技能 (skyline-adaptation)

基于 `NutUI-React`（`feat_v3.x` `v3.2.0-beta.1`）全量组件及 Demo 工程的 Skyline 适配实践沉淀，指导开发者与 AI 助手系统性定位、改造与验收微信小程序 **Skyline** 渲染模式下的兼容问题。

> 与仓库约束文件 [skyline-adaptation.md](../../../.agents/rules/skyline-adaptation.md) 保持一致；具体组件代码范式与模板见 [component-patterns.md](./references/component-patterns.md)。

---

## 1. 核心适配原则（5 条红线）

1. **通用方案优先，克制引擎分支与套壳**：先定位触发异常的最小 CSS 或结构根因；能通过全端通用 CSS 解决的问题（如 `html, page`、`:first-child`、去除居中 `transform` 过渡），不新增外层 DOM 节点（wrapper）或 `isSkyline()` 条件分支。
2. **硬差异精确隔离**：仅在渲染引擎存在硬差异时（如 SVG data-URI 图标着色、`position: fixed` + 百分比高度弹层、`float` 布局、`ScrollView` 局部滚动）使用 `isSkyline()`，并通过独立修饰类（如 `.xxx-skyline`）或条件逻辑隔离，避免回归破坏 H5 / WebView。
3. **挂载期缓存引擎判定**：在组件内调用运行时判定时，务必通过 `useMemo(() => isSkyline(), [])` 在挂载期缓存结果，防止页面栈切换或全局主题更新重渲染时读到错误的栈顶页面。
4. **严控包体与实现复杂度**：禁止为边缘场景手写 CSS 变量字符串解析器、重复定义 `@keyframes` 或硬编码主题色；新增样式前优先复用已有动画（如 `nut-fade-in`）与变量文件。
5. **单测边界与回归清理**：补齐组件 Taro 单测与 SCSS 静态规则单测；不在 `happy-dom` 单元测试中用 `toHaveStyle` 断言 Skyline 真实布局；方案收敛后同步清理无关断言。

---

## 2. 高频问题快速诊断矩阵

| 现象 | 根因 | 标准解法 |
| --- | --- | --- |
| 全局主题 CSS 变量全部失效，无 fallback 的元素“隐身” | Skyline 不支持 `:root` 伪类；`:root, page` 中任一选择器非法会导致整条规则被丢弃 | 统一替换为 `html, page`（纯小程序可用 `page`）；禁止拆分为独立 `:root {}` + `page {}` |
| `process.env.SKYLINE` 永远为 `false` | `typeof process !== 'undefined'` 守卫阻止 Webpack `DefinePlugin` 替换 | 直接 `try { return process.env.SKYLINE === '1' \|\| process.env.SKYLINE === 'true' } catch { return false }` |
| 页面无法上下滚动，内容被截断 | Skyline 无原生页面流滚动，依赖 `ScrollView` 但缺弹性高度约束 | `page` 设 `height: 100%; display: flex; flex-direction: column; overflow: hidden;`；`ScrollView scrollY` 设 `flex: 1; min-height: 0;` |
| `BackTop` 点击无效或无法监听滚动 | `Taro.pageScrollTo` 与 `usePageScroll` 无法驱动 `ScrollView` | `ScrollView` 开启 `enhanced` 并指定 `id`，经 `createSelectorQuery().select('#id').node()` 调用 `node.scrollTo` |
| SVG / 图标变黑或状态色丢失 | Skyline / 鸿蒙下外部 CSS `color` 无法穿透 `@nutui/icons-react-taro` 的 SVG data-URI `background-image` | 显式传 `color` prop，或通过 `useTheme()` / `useThemeColor()` + `renderIconWithColor` 注入 |
| SVG 背景环形进度条不显示或拉伸异常 | Skyline 对 SVG data-URI 缺少显式尺寸与 `background` 简写解析兼容性不足 | `<svg width='...' height='...'>` 显式写入宽高，CSS 拆写 `backgroundImage / backgroundRepeat / backgroundPosition / backgroundSize` |
| 居中弹窗首次从右下角斜向飞入 | `top: 50%; left: 50%; transform: translate(-50%, -50%)` 叠加了 `transition: transform` | 移除 `transform` / `-webkit-transform` 过渡，改用淡入动画 + `animation-fill-mode: backwards` |
| 满宽按钮文字贴左 / 表单项输入框塌陷 | `display: inline-block; width: auto; min-width: 100%` 下内部 `width: 100%` 按内容结算；flex 子项缺 `min-width: 0` | 满宽按钮改 `display: flex; width: 100%; max-width: 100%`；FormItem/Input 补充 `min-width: 0` 与 `min-height` |
| 底部/顶部 Fixed 弹层错位或高度溢出 | Skyline 对 `position: fixed` 配合百分比宽高及定位边支持不足 | 仅在 `isSkyline() && !style?.position` 启用 `100vw x 100vh` `fixed` flex wrapper（`pointer-events: none`），内部弹层改 `position: relative; pointer-events: auto` |
| 日历/宫格 `float` 错位、头像组首项间距错乱 | Skyline 不支持 `float`、不支持 `:not(:first-of-type)` 等复杂伪类 | Skyline 修饰类下改 `flex-wrap: wrap; float: none`；伪类改默认全部设负边距 + `:first-child` 复位（可叠加 JS 类名兜底） |
| 省略号测量失真 / 文本拼接换行 | 离屏 `top: -999999px` 在 Skyline 布局测量异常；JSX 多表达式 `{a}/{b}` 生成多文本节点 | 隐藏测量节点改 `position: fixed; left: 0; top: 0; opacity: 0; pointer-events: none; z-index: -9999`；相邻文本合并为单字符串模板 ``{`${a}/${b}`}`` |
| 输入框二次聚焦不弹键盘 / 光标仍为微信默认绿 / 只读仍可输 | 重复传 `focus={true}` 不重唤键盘；不认 CSS `caret-color` 且 Taro 4.x `base.wxml` 缺 `<textarea cursor-color>`；小程序无 `readOnly` | `false -> nextTick -> true` + `version/token` 防竞态状态机；非 Web 端 `disabled={disabled \|\| readOnly}`；透传 `cursorColor` 并挂 Webpack5 `PatchTextareaCursorColorPlugin` |

---

## 3. 分域适配标准作业程序（SOP）

### 3.1 工程配置与运行时引擎检测

1. **宿主构建配置**：
   - `project.config.json`：开启 `"skylineRenderEnable": true`，并将基础库 `"libVersion"` 设为 `"3.3.0"` 或以上。
   - `app.config.ts`（或页面级 `page.config.ts`）：配置 `renderer: 'skyline'`、`componentFramework: 'glass-easel'`、`lazyCodeLoading: 'requiredComponents'`，并设置：
     ```ts
     rendererOptions: {
       skyline: {
         defaultDisplayBlock: true,
         defaultContentBox: true,
         tagNameStyleIsolation: 'legacy',
       },
     }
     ```
     同时开启 `window.navigationStyle: 'custom'`（Skyline 下建议使用自定义导航栏）。
   - `config/index.js`：通过 `defineConstants` 注入 `'process.env.SKYLINE': JSON.stringify(process.env.SKYLINE || '')`。
2. **运行时判定优先级（`isSkyline()`）**：
   - **优先采信运行时真实引擎**：依次读取 `Taro.getCurrentInstance()?.page?.renderer` → `Taro.getCurrentPages()` 栈顶页面 `renderer` → `Taro.getApp()?.renderer`，命中 `'skyline'` 返回 `true`、命中 `'webview'` 返回 `false`（防止微信开发者工具关闭 Skyline 或客户端降级 WebView 时误判）。
   - **编译期环境变量兜底**：仅当运行时未挂载或无法获取 `renderer` 时，回退读取 `process.env.SKYLINE`（必须裸写表达式配合 `try/catch`，禁止 `typeof process` 守卫）。

### 3.2 CSS 选择器、变量与压缩器兼容

1. **全局选择器统一使用 `html, page`**：
   - **禁止使用 `:root` 或 `:root, page`**：Skyline 仅支持 `:first-child`、`:last-child` 伪类，`:root` 报错且会连带整条逗号规则（包括 `page`）被引擎丢弃。
   - **禁止拆分为独立 `:root {}` + `page {}`**：生产构建中 `cssnano`（`postcss-merge-rules`）的 partial merge 会把相同声明重新合并回 `:root,page{...}`，导致“开发环境正常、生产压缩后在 Skyline 失效”；同时独立 `:root` 块会逃逸 `postcss-pxtransform` 的 `selectorBlackList: ['page']` 并使产物体积翻倍。
   - **禁止使用 `@supports` 或 `@media screen { :root }`**：小程序 `wcsc` / Skyline 报 `Unsupported @supports block`；鸿蒙 `postcss-css-variables` 在 `@media` 下会产生 `color: undefined`。
2. **精简伪类与 CSS 变量回退**：
   - 避免 `:not(:first-of-type)`、`:nth-child(...)` 等 Skyline 不支持的伪类；优先写成“基础样式 + `:first-child`（及组件级类名如 `.nut-avatar-first-child`）复位”。
   - 关键尺寸变量（如 `Calendar` 单元格宽高 `14.28%` / `60px`、`Ellipsis` 展开色 `#0073ff`）可采用“先写字面量回退，再写 `var(...)`”的双声明写法。
   - 全局隐藏滚动条时，由于 `ScrollView` 真正滚动的内部节点不在宿主元素自身，需补充后代选择器 `& ::-webkit-scrollbar`。

### 3.3 页面滚动、局部滚动与自定义导航栏

1. **页面滚动容器约束**：
   - Skyline 页面不支持 WebView 式的整页默认滚动，所有长内容页应以 `<ScrollView scrollY>` 作为主滚动容器。
   - 根容器 `page` 必须固定为 `height: 100%; display: flex; flex-direction: column; overflow: hidden;`；`<ScrollView>` 必须设置 `flex: 1; min-height: 0; width: 100%; height: 100%;`，否则在 Flex 容器中无法触发上下滑动。
2. **滚动事件与 `BackTop`**：
   - `ScrollView` 滚动回调优先读取 `e.detail?.scrollTop ?? e.target?.scrollTop ?? 0`（Skyline 的 `ScrollView` 滚动位置在 `e.detail.scrollTop`）。
   - 使用 `BackTop` 时，`ScrollView` 需传 `id` 与 `enhanced`，并将 `onScroll` 的 `res.detail` 传给 `<BackTop target="scroll-id" scrollRes={scrollRes} />`；回到顶部通过 `createSelectorQuery().select('#id').node()` 获取 `ScrollViewContext` 并调用 `node.scrollTo({ top: 0, duration, animated: duration > 0 })`。
3. **自定义导航栏**：
   - 启用 `navigationStyle: 'custom'` 后，小程序端需结合系统状态栏高度与胶囊按钮位置（`getMenuButtonBoundingClientRect`）计算顶部安全占位，并支持区分展示当前页面是 `Skyline` 还是 `WebView` 模式。

### 3.4 图标与多端主题体系

1. **SVG 着色失效原理**：
   - 在 Skyline 与鸿蒙端，`@nutui/icons-react-taro` 底层基于带 SVG data-URI 的 `background-image`（或 `Image`）渲染，外部 CSS `color` 属性无法穿透到 SVG 内部 `fill`/`stroke`。
2. **颜色注入优先级与最佳实践**：
   - 优先级链路：`组件 props 显式颜色（如 activeColor、图标自带 color）` > `setTheme 设置` > `ConfigProvider theme（仅 Skyline / 鸿蒙，跳过包含 var(...) 的值）` > `CSS 变量（WebView / H5）/ 内置默认色（Skyline / 鸿蒙）`。
   - **默认不污染 WebView / H5**：非 Skyline、非鸿蒙端且未调用 `setTheme` 时，`useTheme()` / `useThemeColor()` 返回 `undefined`，继续交由 CSS 变量驱动（保证暗黑主题与业务自定义变量不受内联样式覆盖）。
   - **自定义图标传色规范**：业务方传入自定义图标或 `Swipe` / `Toast` / `Avatar` / `NoticeBar` / `Radio` / `Checkbox` / `Rate` 等图标时，建议传入明确的 6 位 hex（如 `#ffffff`），避免部分 SVG data-URI 编码或解析对缩写色值兼容不佳；自定义 `Radio` 图标在 Skyline 下应跳过内置圆点投影底盘类（如 `.nut-radio-icon-custom` 置透明去阴影）。

### 3.5 弹层、动画、布局与文本规范

1. **Fixed 弹层（`Popup` / `Overlay`）**：
   - `Overlay` 在 Skyline 下补充 `100vw x 100vh` 尺寸兜底。
   - `Popup` 仅在 `isSkyline() && !style?.position` 时包一层固定定位 Flex 容器（`.nut-popup-wrapper`：`position: fixed; inset: 0; width: 100vw; height: 100vh; pointer-events: none; display: flex;`），按 `top/bottom/left/right/center` 用 Flex 对齐；内部 `.nut-popup` 改 `position: relative; pointer-events: auto;` 并透传 `style.zIndex`。
2. **居中与动效（`Dialog` 等）**：
   - 使用 `top: 50%; left: 50%; transform: translate(-50%, -50%)` 居中的元素，**禁止**对 `transform` / `-webkit-transform` 设置 `transition`，否则 Skyline 挂载测量尺寸时会从右下角斜向飞入。
   - 常驻基础类上的淡入动效使用 `animation-name: nut-fade-in; animation-fill-mode: backwards;`（避免 `both` / `forwards` 动画结束后覆盖调用方 `style.opacity`）。
   - 保留无修饰回退态的过渡属性（如折叠屏 `segment` 切回 `auto` 时保留 `left` / `max-width` 过渡）。
3. **布局防塌陷与 `float` 迁移**：
   - 满宽按钮禁止只写 `display: inline-block; width: auto; min-width: 100%`，应显式设置 `display: flex; width: 100%; max-width: 100%`。
   - Flex 表单行内容器（`FormItem` / `Input`）必须加 `min-width: 0`，输入框本体设 `display: block; width: 100%; min-width: 0; min-height: ...`。
   - 不支持 `float` 的网格/日历（`Calendar`）：在 `.nut-calendar.nut-calendar-skyline` 修饰类下切为 `display: flex; flex-wrap: wrap; float: none; overflow-y: visible;`。
4. **文本与离屏测量**：
   - 需要精确测量宽度的隐藏拷贝节点（如 `Ellipsis`）禁用 `top: -999999px`，改用 `position: fixed; left: 0; top: 0; opacity: 0; pointer-events: none; z-index: -9999;`。
   - 相邻动态插值（如 `${active}/${maxNo}`）合并为单个字符串模板节点 `{`${active}/${maxNo}`}`，防止 Skyline 拆行渲染。

### 3.6 表单输入聚焦、只读与光标颜色

1. **命令式聚焦状态机（`Input` / `TextArea` / `SearchBar`）**：
   - 小程序 / Skyline 下当 `<Input focus={true} />` 已经处于 `focus=true` 状态时，直接再次传 `true` 或在 `onBlur` 中同步调 `ref.focus()` 无法重新唤起键盘。
   - 标准做法：维护 `focused` 状态、`committed`（或 `focusedRef`）以及递增的 `version` / `token` 计数器；若目标为聚焦且当前已提交为聚焦状态，先 `setFocused(false)`，再于 `Taro.nextTick` 内核对 `token === state.version && canFocus` 后置回 `true` 并调用原生 `.focus?.()`，防止延迟回调覆盖后续失焦或禁用态。
2. **只读态兼容（`readOnly`）**：
   - 微信小程序原生 `<input>` / `<textarea>` 不识别 HTML `readOnly` 属性；非 Web 端需映射为 `disabled={disabled || readOnly}`（保留点击等外层交互时注意视觉类名仍区分为 `readonly`）。
3. **光标颜色（`caret-color` 与 `cursor-color`）**：
   - CSS 补充 `caret-color: $color-primary;`（兼容 H5 / WebView），同时非 Web 端向底层 `<Input>` / `<Textarea>` 透传 `cursorColor={cursorColor ?? theme.primaryColor}`。
   - **Taro 4.x `<textarea>` 编译补丁**：部分 Taro 4.x 版本（如 `4.0.12` / `4.1.3`）的 `@tarojs/plugin-platform-weapp` 未在 `base.wxml` 的 `<textarea>` 模板声明 `cursor-color`，导致 Skyline 下光标仍为微信默认绿色。需在宿主工程 `config/index` 的 `mini.webpackChain` 中挂载 `PatchTextareaCursorColorPlugin`（见 [component-patterns.md](./references/component-patterns.md)）。

---

## 4. 静态检测与验证闭环

完成适配后，按顺序执行以下验证：

1. **WXSS 语法与选择器静态扫描**：
   ```bash
   # 对编译后的小程序产物或单组件编译 CSS 执行 Skyline WXSS 校验
   npx skyline-cli wxss check --json < dist/weapp/app-origin.wxss
   ```
   确认输出 `"error_count": 0` 且无 `:root` / `@supports` / 非法伪类告警。
2. **压缩与鸿蒙 CSS 变量流水线核验**：
   - 验证经 `cssnano` / `csso` 压缩后的全局样式产物不含 `:root` 且完整保留 `html,page{...}`。
   - 若工程同时面向鸿蒙，验证 `postcss-css-variables` 静态展开无 `undefined`。
3. **组件与样式单元测试**：
   - 运行对应组件的 `*.taro.spec.tsx` 与 `*.scss.spec.ts`（如主题变量编译校验、聚焦状态机与 `token` 竞态、图标着色回退逻辑）。
4. **双模式真机 / 开发者工具验收**：
   - 分别在微信开发者工具 **开启 Skyline** 与 **关闭 Skyline（WebView）** 模式下验证：页面滚动、自定义导航栏胶囊对齐、Popup/Dialog 弹层定位与动画、主题色与自定义图标着色、表单聚焦/失焦/只读/光标颜色。
