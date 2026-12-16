# NutUI-React Taro Dynamic 适配与共建指南

本文档面向 NutUI-React 共建者，说明如何在本仓库完成 **Taro Dynamic（Android / iOS 原生动态化）** 环境的搭建、全量 Demo 真机验证、组件适配规范及常见排障方法。

---

## 1. 架构概览

当前仓库基于 **Taro `4.2.0`** 与 **`@jdtaro/plugin-platform-dynamic`（1.x.x 单插件架构）** 接入 Taro Dynamic：

- `packages/nutui-taro-demo` 在 `TARO_ENV=dynamic` 时，`framework` 自动切换为 `'none'`，由 `@jdtaro/plugin-platform-dynamic` 接管 Vite 编译与 QuickJS 字节码打包。
- 为适配单页 bundle 上传预览模式（`--upload-bundle=oss` / `local` 每次仅处理单个页面 bundle，无法依赖 `Taro.navigateTo` 跨分包跳页），新增了全量 Demo 聚合入口 **`pages/demo/index`**，在单页内整合全部 87 个 Taro 组件 Demo，同时保留原有的单组件页构建能力（如 `base/pages/button/index`）。

---

## 2. 环境准备与双轨依赖安装

### 2.1 系统前置条件（macOS）

QuickJS 编译器依赖 `pcre2`，若构建时报 `libpcre2-8.0.dylib` 缺失，请先安装：

```bash
brew install pcre2
```

### 2.2 本地私有源配置（不提交）

仓库根目录 `.npmrc` 已被 `.gitignore` 忽略。如需安装私有 scope 下的 Dynamic 插件与运行期依赖，请在本地根目录 `.npmrc` 中按需配置私有源：

```ini
<INTERNAL_SCOPE>:registry=<INTERNAL_REGISTRY_URL>
```

### 2.3 安装依赖（保持 `pnpm-lock.yaml` 纯净）

仓库通过 `.pnpmfile.cjs` 过滤私有插件依赖，确保开源 CI 与 `scripts/check-lock.js` 校验通过（`pnpm-lock.yaml` 中禁止出现非 `registry.npmjs.org` 的 tarball）。

1. **常规开源依赖安装 / 更新锁文件**：
   ```bash
   pnpm install
   node scripts/check-lock.js
   ```
2. **本地安装 Dynamic 插件与运行期依赖（不改写 lockfile）**：
   ```bash
   pnpm install --ignore-pnpmfile --lockfile=false
   ```

> [!IMPORTANT]
> 切勿直接运行不带 `--lockfile=false` 的 `pnpm install --ignore-pnpmfile`，否则会把私有源 tarball 写入 `pnpm-lock.yaml`，导致 pre-commit 钩子与 CI 报错。

---

## 3. 快速上手与真机验证

### 3.1 聚合页一键全量 Demo（推荐）

在 `packages/nutui-taro-demo` 目录下构建全量组件 Demo 并上传生成真机预览二维码：

```bash
cd packages/nutui-taro-demo
pnpm run build:dynamic --pages=pages/demo/index --upload-bundle=oss
```

如需自定义扫码唤起协议模板，可通过以下任一方式提供（不进入开源仓库）：

1. 在本地创建已被 `.gitignore` 忽略的 `packages/nutui-taro-demo/config/dynamic.local.js`：
   ```js
   module.exports = {
     openAppUrl: '<OPEN_APP_URL_TEMPLATE>',
   }
   ```
2. 或在执行命令前注入环境变量 `TARO_DYNAMIC_OPEN_APP_URL`：
   ```bash
   TARO_DYNAMIC_OPEN_APP_URL='<OPEN_APP_URL_TEMPLATE>' pnpm run build:dynamic --pages=pages/demo/index --upload-bundle=oss
   ```

> [!WARNING]
> 若未配置 `openAppUrl` 直接执行 `--upload-bundle=oss`，生成的二维码将是裸 `bundle.zip` 下载地址，App 扫码后会在 WebView 中直接打开二进制压缩包并显示乱码。

或在仓库根目录使用快捷脚本：

```bash
pnpm build:jdtaro:dynamic:demo
```

用支持 Dynamic 调试的测试包扫描控制台输出的二维码，即可进入组件列表，支持中英文搜索、原地进入任意组件 Demo、上/下一个切换与返回列表。

### 3.2 指定部分组件生成（加速局部验证）

通过 `C=`（按组件名）或 `G=`（按分类名）更新入口与注册表后，再单独构建：

```bash
C=button,popup,form pnpm run update:taro:entry
pnpm --dir ./packages/nutui-taro-demo run build:dynamic --pages=pages/demo/index --upload-bundle=oss
```

> 调试结束后请不带 `C=` / `G=` 重跑一次 `pnpm run update:taro:entry`，恢复全部 89 个 Demo 注册。

### 3.3 单组件独立页面构建

如需单独调试某个分包页面：

```bash
pnpm --dir ./packages/nutui-taro-demo run build:dynamic --pages=base/pages/button/index --upload-bundle=oss
```

产物输出在 `packages/nutui-taro-demo/dist/dynamic/<page>/index.bundle`。

### 3.4 本地热更新开发（`dev:dynamic`）

```bash
pnpm --dir ./packages/nutui-taro-demo run dev:dynamic --pages=pages/demo/index --devtools --disable-upgrade
```

- 终端会输出局域网 `Target` 地址、二维码以及 `DevTools` 地址。
- 若手机扫码后无法加载，先用手机浏览器访问控制台打印的 `http://<本机IP>:10085/pages/demo/index.tsx` 验证测试机与开发机的网络连通性。

### 3.5 源码产物审计（`--generate-source`）

```bash
pnpm --dir ./packages/nutui-taro-demo run build:dynamic --pages=pages/demo/index --generate-source
```

构建后可在 `packages/nutui-taro-demo/dist/dynamic-source/pages/demo/index/` 查看编码前的 `index.js` 与 `index.css`，用于排查 `could not find export` 等端侧加载问题。

---

## 4. 关键文件说明

| 文件路径 | 作用 |
| --- | --- |
| `packages/nutui-taro-demo/package.json` | 统一 `@tarojs/*` 为 `4.2.0`，配置 `@jdtaro/plugin-platform-dynamic`、`@jdtaro/dynamic-types`、`@jdtaro/ui` 及 `build:dynamic` / `dev:dynamic` 脚本 |
| `packages/nutui-taro-demo/config/index.js` | `TARO_ENV=dynamic` 时切换 `framework: 'none'`、配置 `dynamic` 构建选项（含 `TARO_DYNAMIC_OPEN_APP_URL` / `config/dynamic.local.js`）及 Vite 插件 |
| `packages/nutui-taro-demo/babel.config.js` | `dynamic` 下使用 `compiler: 'vite'`，通过 `overrides` 按 `.tsx` / `.ts` 区分 TypeScript 转换 |
| `packages/nutui-taro-demo/global.d.ts` | 引入 `/// <reference types="@jdtaro/dynamic-types" />` 并扩展 `TARO_ENV` 联合类型 |
| `packages/nutui-taro-demo/plugins/surfaceReactComponentPolyfill.js` | Surface 端 `Component` / `PureComponent` / `createRef` polyfill，以及不兼容 CSS / 组件替换 |
| `packages/nutui-taro-demo/plugins/dynamicSafeImportsPlugin.js` | `@tarojs/taro` 具名导出与 `Taro.getEnv()` 安全改写、`@tarojs/components` 缺省组件回退，以及 `demo.taro.tsx` `<ScrollView>` 自动补齐 `scrollY` |
| `scripts/taro/generate-dynamic-demo.js` | 扫描 `src/config.json` 生成全量 Demo 注册表 `demos-registry.ts`（已接入 `scripts/harmony/update-taro-entry.js`） |
| `packages/nutui-taro-demo/src/pages/demo/*` | 全量 Demo 聚合页（含 `navigationStyle: 'custom'` 状态栏避让、搜索、切换栏与字体映射） |
| `src/utils/taro/platform.ts` | 封装 `getTaroEnv()` 安全判断，避免端侧缺失 `Taro.getEnv` 抛异常 |
| `.pnpmfile.cjs` | 过滤私有包以保证开源锁文件及 CI 校验通过 |

---

## 5. 组件与 Demo 适配规范（避坑清单）

共建者在新增或修改组件及 `demo.taro.tsx` 时，请遵守以下规范：

### 5.1 禁止新增 React 类组件

Taro Dynamic 宿主内置的 `taro:///react` 不导出 `Component` / `PureComponent`。虽然 `surfaceReactComponentPolyfill.js` 已对历史代码做了兜底，但 **新组件与 Demo 请一律使用函数式组件 + Hooks**。

### 5.2 安全使用 `@tarojs/taro` API（尤其是 `Taro.getEnv`）

- **不要直接静态具名导入端侧可能未内置的 API**，例如：

  ```ts
  // ❌ 在 Dynamic 端模块加载阶段会因找不到导出而整包白屏
  import { createOffscreenCanvas, getEnv } from '@tarojs/taro'

  // ✅ 推荐：使用默认导入 + 能力探测
  import Taro from '@tarojs/taro'
  if (typeof Taro?.getEnv === 'function' && Taro.getEnv() === 'WEB') { ... }
  ```

- **端环境判断优先复用 `src/utils/taro/platform.ts`** 提供的 `td()`、`harmony()`、`web()`、`miniprogram()`，不要手写 `Taro.getEnv().toLowerCase()`。

### 5.3 `<ScrollView>` 必须显式声明滚动方向

- 在 Taro Dynamic 下，`<ScrollView>` **不传 `scrollY` 会默认横向排列并横向滚动**。
- 新写或修改 `demo.taro.tsx` 时，纵向页面请显式写 `<ScrollView scrollY className="...">`，且避免在外层再嵌套一层 `ScrollView`。

### 5.4 自定义导航栏与状态栏避让

Taro Dynamic 页面默认从屏幕顶部 `y = 0` 开始绘制。若页面配置了 `navigationStyle: 'custom'`，顶部必须通过 `Taro.getSystemInfoSync()` 读取 `statusBarHeight`（或 `safeArea.top`）并预留占位，否则会与系统状态栏或刘海屏区域重叠。

### 5.5 样式与条件编译规范

- 平台差异样式使用标准条件编译注释：

  ```scss
  /* #ifdef dynamic */
  display: flex;
  flex-direction: column;
  /* #endif */

  /* #ifndef dynamic */
  display: inline-flex;
  /* #endif */
  ```

- 避免在 Dynamic 生效样式中使用端侧不支持的 CSS 值与单位，如 `overflow: auto`、`width: fit-content`、`display: contents`、`display: inline-flex`、`em`、`PX` 等。

### 5.6 浏览器专属逻辑隔离 & 单页 Bundle 隔离

- 浏览器环境专用依赖（如 `@nutui/touch-emulator`、`vconsole`）必须使用 `process.env.TARO_ENV !== 'dynamic'` 隔离。
- Dynamic 单页 bundle 不会自动打包 `app.ts` 与 `app.scss`；若新页面需要全局 demo 样式，需在页面入口显式引入（如 `pages/demo/index.tsx` 中引入 `../../app.scss`）。

---

## 6. 提交 PR 前验证清单

1. **锁文件校验**（必须通过）：
   ```bash
   node scripts/check-lock.js
   ```
2. **Taro TypeScript 类型校验**：
   ```bash
   pnpm run checked:taro
   ```
3. **Taro Dynamic 构建与导入审计**：
   ```bash
   pnpm --dir ./packages/nutui-taro-demo run build:dynamic --pages=pages/demo/index --generate-source
   ```
   确认 `packages/nutui-taro-demo/dist/dynamic/pages/demo/index/index.bundle` 生成成功，且 `dist/dynamic-source/pages/demo/index/index.js` 顶部外部 `import` 仅包含默认导入、无 `React.Component` 或不支持组件的直接具名导入。
4. **传统端回归验证**：
   ```bash
   pnpm --dir ./packages/nutui-taro-demo build:weapp
   ```
