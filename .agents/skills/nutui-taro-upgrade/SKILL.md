---
name: nutui-taro-upgrade
description: >-
  升级下游 Taro / 微信小程序项目或二次封装库中的 @nutui/nutui-react-taro
  （及 @nutui/icons-react-taro）版本，迁移至支持微信小程序 Skyline 渲染模式的
  3.2.x 版本，并完成依赖同步、配置改造、代码迁移扫描与双模式回归验收。
---

# NutUI-React-Taro 组件库升级与 Skyline 迁移指南 (nutui-taro-upgrade)

用于将下游 Taro / 微信小程序工程或 Monorepo 二次封装组件库中的 `@nutui/nutui-react-taro`（及配套 `@nutui/icons-react-taro`）升级到支持 Skyline 渲染模式的新版本（`>= 3.2.0-beta.1`）。

---

## 前置：零参数自动预扫描

调度本 Skill 时，**先在目标工程目录运行内置扫描脚本**（默认取当前工作目录，只读不修改文件）：

```bash
node <本Skill所在目录>/scripts/scan-skyline-upgrade.mjs [目标工程目录]
# 如需 JSON 结构化结果：
node <本Skill所在目录>/scripts/scan-skyline-upgrade.mjs --json [目标工程目录]
```

脚本会自动识别：

1. `@nutui/nutui-react-taro`、`@nutui/icons-react-taro`、`@tarojs/taro`、`@tarojs/plugin-platform-weapp` 版本及 `resolutions`/`overrides`。
2. `project.config.json`、`app.config.*`、`config/index.*` 的 Skyline 配置与 Taro `<textarea>` `cursor-color` 补丁情况。
3. 业务源码与样式中的 Skyline 迁移命中点（`:root`、`:not(:first-of-type)`、`BackTop`、`TextArea`、`ConfigProvider theme` 中的 `var(...)`、`Popup` 自定义 `position` 等）。

---

## 标准升级 SOP（6 步）

### Step 1：版本核对与图标兼容预检

1. **确认目标版本与关联图标库版本**：
   ```bash
   npm view @nutui/nutui-react-taro versions --json
   npm view @nutui/nutui-react-taro@<target-version> dependencies
   ```
   - 从 `3.2.0-beta.1` 起，`@nutui/nutui-react-taro` 配套升级了 `@nutui/icons-react-taro`（`^3.2.0-beta.1`），升级时请同步对齐图标库版本。
2. **图标破坏性变更预检**：
   - 若跨大版本或跨 `3.0.x -> 3.2.x / 4.x` 升级 `@nutui/icons-react-taro`，先检查业务中使用的图标是否存在移除或 SVG 视觉重绘（可调用 `check-icon-changes` 技能或比对导出清单）。
3. **排查基础库与 Taro 版本**：
   - 确认小程序基础库 `libVersion >= 3.3.0`，若 Taro 为 `4.0.12` / `4.1.3` 且工程中使用了 `<TextArea>`，提前准备 Step 3 的 `base.wxml` 补丁插件。

---

### Step 2：升级依赖与多实例 / 缓存治理

1. **更新 `package.json`**：
   - 升级 `@nutui/nutui-react-taro` 与 `@nutui/icons-react-taro` 到目标版本。
   - 若工程包含 `resolutions` 或 `pnpm.overrides`，**必须同步更新**，避免 Monorepo 子包解析出多份不同版本。
   - 若为二次封装组件库（如聚合透传 `@nutui/nutui-react-taro` 并包含自定义 `npm pack` 资源同步脚本），同步检查硬编码版本号与 `CHANGELOG`/`README`。
2. **本地未发布产物联调（可选）**：
   - 如需先验证本地编译的 `nutui-react` 产物而非正式包，可使用 `nutui-symlink-debug`（`node scripts/nutui-symlink.mjs link <宿主目录>`）。
   - 软链或 Monorepo 多目录引用时，务必在 `config/index` 配置 `alias` 锁定单一 `react`、`react-dom`、`@tarojs/taro` 实例，防止 `Invalid hook call`。
3. **重装依赖并清理编译缓存**：
   ```bash
   pnpm install   # 或 npm / yarn install
   rm -rf .taro-cache dist
   ```

---

### Step 3：宿主工程 Skyline 配置与编译补丁

1. **`project.config.json`**：
   - 开启 `"skylineRenderEnable": true`，并将 `"libVersion"` 提升至 `"3.3.0"` 或更高。
2. **页面 / 全局渲染配置（`app.config.ts` 或单页 `*.config.ts`）**：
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
     window: {
       navigationStyle: 'custom',
     },
   })
   ```
   > 建议渐进式接入的业务先在目标页面 `*.config.ts` 局部开启 `renderer: 'skyline'` + `navigationStyle: 'custom'`，稳定后再切全量。
3. **Taro 编译配置（`config/index.js`）**：
   - 按需在 `defineConstants` 注入 `'process.env.SKYLINE': JSON.stringify(process.env.SKYLINE || '')`。
   - 确认 `postcss.pxtransform.config.selectorBlackList` 包含 `'page'`（避免 `html, page` 中的主题 px 变量被误转）。
   - 若扫描报告提示 Taro 4.x 且项目使用了 `<TextArea>`，在 `mini.webpackChain` 接入 `PatchTextareaCursorColorPlugin`（完整代码见 [v3.2-skyline-migration-checklist.md](./references/v3.2-skyline-migration-checklist.md)）。

---

### Step 4：按扫描报告逐项迁移业务代码与样式

根据前置扫描报告与 [v3.2-skyline-migration-checklist.md](./references/v3.2-skyline-migration-checklist.md) 完成以下改造：

1. **全局 CSS 变量选择器**：
   - 将所有 `:root`、`:root, page` 替换为 `html, page`（纯小程序端可直接用 `page`）。
   - 移除 `:not(:first-of-type)` 等不支持的伪类，改为 `:first-child` 归零覆盖。
2. **多主题 / 暗黑模式 / 自定义图标色**：
   - 若业务在 Skyline 下使用了多主题、暗黑主题或自定义图标颜色：
     - `ConfigProvider theme` 需传具体色值（不要传 `var(--...)`），或在应用入口调用 `setTheme({ ... })` / `resetTheme()`。
     - **禁止**在组件 render 期间调用 `setTheme()`；独立分包场景需注意模块级状态隔离。
     - 业务直接传入自定义 `<Icon />` 时显式补充 `color` prop，自定义颜色值统一使用 6 位 hex（如 `#ffffff`）。
3. **页面滚动与 `BackTop`**：
   - Skyline 页面 `page` 设 `height: 100%; display: flex; flex-direction: column; overflow: hidden;`，页面内容包在 `<ScrollView scrollY enhanced id="..." onScroll={...}>`（设 `flex: 1; min-height: 0;`）。
   - `<BackTop>` 补充传入 `target="<ScrollView id>"` 与 `scrollRes={scrollRes}`。
4. **重点组件核查**：
   - `Popup`（自定义 `style.position` 时不走内置 Skyline wrapper，需自查定位）
   - `Dialog`（确认未被业务覆写回 `transition: transform` 或 `animation-fill-mode: forwards`）
   - `Calendar`、`Input`、`InputNumber`、`SearchBar`、`TextArea`、`Ellipsis`、`Avatar`、`NoticeBar`、`Toast`、`CircleProgress`（详见迁移清单）。

---

### Step 5：构建、静态 WXSS 检查与自动化校验

```bash
# 1. 构建微信小程序产物
pnpm build:weapp   # 或项目对应 taro build --type weapp 命令

# 2. 对编译产物执行 Skyline WXSS 静态校验
npx skyline-cli wxss check --json < dist/weapp/app-origin.wxss

# 3. 执行项目类型检查与单元测试
pnpm typecheck && pnpm test
```

确认 `skyline-cli` 输出 `error_count: 0`（无 `:root`、非法伪类或 `@supports` 报错），单测全部通过。

---

### Step 6：双模式走查与回滚预案

1. **双模式真机 / 开发者工具验收**：
   - **Skyline 开启态**：验证主题变量、图标着色、表单聚焦与光标色、弹层定位与入场动画、列表与日历滚动、`BackTop` 返回顶部、`Ellipsis` 展开收起。
   - **WebView 降级态**：在开发者工具关闭 Skyline（或去掉页面 `renderer: 'skyline'`），确认 H5/WebView 跨月日历滚动、自定义 `activeColor`、居中样式与主题覆盖零回归。
2. **线上快速回滚方案**：
   - 渲染引擎层降级：将异常页面的 `renderer: 'skyline'` 移除或回退至 WebView 即可立即止血（`3.2.x` 组件默认兼容 WebView）。
   - 依赖层回退：恢复 `package.json` 与 lockfile 至上一稳定版本并清缓存重编。

---

## 参考文档与相关 Skill

- [v3.2-skyline-migration-checklist.md](./references/v3.2-skyline-migration-checklist.md) — `v3.1.0` → `v3.2.0-beta.1` 组件变更矩阵、`setTheme`/`resetTheme` API 与配置补丁模板
- [scan-skyline-upgrade.mjs](./scripts/scan-skyline-upgrade.mjs) — 只读工程预扫描脚本
- [skyline-adaptation](../skyline-adaptation/SKILL.md) — 业务页面或自研组件的 Skyline 深度适配与疑难排查
- [nutui-symlink-debug](../nutui-symlink-debug/SKILL.md) — 本地未发布构建产物的软链预联调
- `check-icon-changes` — `@nutui/icons-react-taro` 跨版本图标移除与视觉变更预检
