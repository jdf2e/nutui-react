---
trigger: model_decision
description: 微信小程序 Skyline 渲染模式适配规范（Taro 组件、SCSS 动效/布局、全局 CSS 变量选择器、图标着色与单测约束）。在修改或评审 src/packages/**/*.taro.tsx、src/packages/**/*.scss 与 src/styles/**/*.scss 的 Skyline 兼容问题时遵循。
---

# 微信小程序 Skyline 适配规范

在修改或评审 `src/packages/**/*.taro.tsx`、`src/packages/**/*.scss` 与 `src/styles/**/*.scss` 的 Skyline 兼容问题时，必须遵循以下约束：

## 1. 通用方案优先，克制 `isSkyline()` 分支与套壳（wrapper）

- 先定位触发异常的最小 CSS 或结构根因；能通过全端通用 CSS 解决的问题，不新增外层 DOM 节点（wrapper）或 `isSkyline()` 条件分支。
- 仅在渲染引擎存在硬差异时（如 SVG base64 图标着色、`scroll-view` 局部滚动容器等）才使用 `isSkyline()` 或 `useTheme()`。

## 2. 严控包体与实现复杂度

- 禁止因小众边缘场景在单组件内手写 CSS 变量字符串解析、额外 helper 或引入冗余模块依赖。
- Skyline / 鸿蒙下外部 CSS `color` 无法穿透 `@nutui/icons-react-taro` 的 SVG `background-image`，图标着色统一复用 `@/hooks/taro/use-theme`（`useTheme()`）既有 token 直接传 `color` prop；非 Skyline / 非鸿蒙端返回 `undefined`，继续交由 CSS 控制。

## 3. 先查复用再写样式

- 新增 `@keyframes` 动效或主题色前，先检查组件当前已 `@import` 的样式文件（例如 `../overlay/overlay.scss` 中已定义的 `nut-fade-in`）与 `src/styles/variables.scss`，避免重复定义动画或硬编码色值。

## 4. 样式、动画、过渡与布局必查

1. **居中定位禁止叠加 `transition: transform`**：使用 `top: 50%; left: 50%; transform: translate(-50%, -50%)` 居中的元素禁止对 `transform` / `-webkit-transform` 设过渡，防止 Skyline 挂载尺寸结算时从右下角斜向飞入。
2. **常驻类动画填充模式**：挂在常驻基础类上的淡入/入场动画避免使用 `animation-fill-mode: both` 或 `forwards`（会在动画结束后永久覆盖调用方传入的 `style.opacity`），优先使用 `animation-fill-mode: backwards` 或仅挂在临时过渡类上。
3. **过渡迁移保留无修饰类回退态**：收窄或调整 `transition` 时，必须确认从修饰类（如 `segment-*`）切回无修饰类（如 `auto`）的回退路径仍保留过渡效果，避免状态切换突跳。
4. **满宽按钮与容器防塌陷**：禁止仅写 `display: inline-block; width: auto; min-width: 100%;` 撑满宽度（Skyline 下内部 `width: 100%` 子元素会按内容宽度结算导致文字贴左），应显式设置 `display: flex; width: 100%; max-width: 100%;` 并核查不被同级 `max-width` 截断。
5. **全局 CSS 变量禁止使用 `:root` / `:root, page`**：Skyline 不支持 `:root` 伪类，且逗号联合选择器中任一项非法会导致整条规则被丢弃（连带 `page` 全部失效）；多端共用样式统一使用 `html, page`（见 `docs/skyline-root-selector-adaptation.md`）。禁止拆分为独立 `:root {}` + `page {}`，否则 `cssnano` 的 partial merge 会重新合并回 `:root,page`，且独立 `:root` 块会逃逸 `pxtransform` 的 `page` 黑名单并导致产物冗余。

## 5. 单测与 PR 自查

- 方案收敛重构后，同步清理单测中与最终改动无关的断言；不在 `happy-dom` 单元测试中用 `toHaveStyle` 断言 Skyline 实际层级或布局定位。
- 提交 PR 前核对分支标题、PR 描述与实际文件 diff 一致，避免复用旧分支导致元数据不匹配。
