# 从 v3 升级到 v4

本文档将帮助您从 NutUI React `3.x` 升级到 NutUI React `4.x` 版本。

## 升级步骤

1. H5 安装 NutUI React 4.x 版本

```shell
npm install @nutui/nutui-react
```

2. Taro 安装 NutUI React 4.x 版本

```shell
npm install @nutui/nutui-react-taro
```

---

## 不兼容更新与兼容升级说明

### Toast (操作反馈)

- **默认显示时长调整**：默认显示时长（`duration`）由 `2s` 调整为 `3s`。如果您的项目需要维持原有 2s 行为，请在调用时显式传入 `duration: 2`，或通过全局 `Toast.config({ duration: 2 })` 进行配置。
- **宽度与最大宽度边界对齐**：
  - 移除了历史版本在有内容时强制应用的 `max-width: 68.2%` 规则，使得 Toast 宽度不再被视口宽度比例过度干预。
  - **说明型（纯文本）**：最小宽度限制为 `88px`，最大宽度限制为 `200px`。
  - **状态型（带图标/标题）**：最小宽度限制为 `97px`，最大宽度限制为 `225px`。
- **图标及纵向间距调整**：
  - 状态型 Toast 内的图标容器从原来的 `24x24` 缩小为 `20x20`。
  - 重置了图标的外边距（margin 为 0），并增加了上下各 `10px` 的 padding，以完美契合新设计中纵向 0px 的元素间距。
- **历史类名移除（不兼容变更）**：
  - 彻底移除了在有文本内容时向组件容器追加的、带有拼写错误的辅助类名 `.nut-toast-inner-descrption`。由于本次大版本升级已将宽度规范限制直接定义在 `.nut-toast-inner` 容器的主类名上，该辅助类名已不再有任何作用，因此直接删除，不再提供替代类名。
- **引入字重主题变量**：
  - 标题和内容字重不再被硬编码，现已支持 CSS 主题变量定制：
    - 标题字重：`var(--nutui-toast-title-font-weight, 600)`
    - 文字字重：`var(--nutui-toast-text-font-weight, 400)`

### Radio (数据录入)

- **无文本热区与偏心优化**：
  - 移除了在没有 `children` 时依然渲染空 Label 标签的逻辑，消除了 `margin-left` 对纯图标造成的偏心影响。
  - 无文本内容时会追加 `.nut-radio-nolabel` 修饰类，将纯图标的触控热区扩展为不低于 `32x32px`，并在该热区内水平垂直完全居中。
- **去除选中态投影**：移除了单选框选中时的红色投影效果（设置 `box-shadow: none`），使视觉呈现更为平整扁平。

### Checkbox (数据录入)

- **暗黑模式修复与设计稿适配**：
  - 修复并适配了多选框在暗黑模式（`theme-dark`）下的背景色、勾选框边框色等异常色彩映射问题。

### Empty (反馈类)

> **v4 不提供 v3 兼容**：无 Props 别名、无运行时 fallback、无 `EmptyState` 类型别名。请按下表手动迁移。

- **`size` 枚举值变更（不兼容）**：
  - 移除 `base` / `small`，对齐 JD APP V11.0 缺省状态规范，改为 `full` / `half` / `partial` 三种尺寸。
  - 默认值由 `base` 调整为 `half`。
  - 推荐迁移映射：
    - `size="base"`（v3 默认，插图 160px）→ 整页场景用 `size="full"`，局部内嵌场景用 `size="partial"`。
    - `size="small"`（v3 插图 120px）→ `size="half"`（半屏型，插图 80px）。
- **视觉规格对齐设计稿**：
  - **全屏型 `full`**：插图 160px，标题 `$font-size-md` / 行高 24px / `#11141A`，描述 `$font-size-base` / 行高 22px / `#8D9199`，顶部间距 160px。
  - **半屏型 `half`**：插图 80px，标题 `$font-size-s` / 行高 22px，描述 `$font-size-m` / 行高 20px。
  - **局部型 `partial`**：插图 32px 横排，文案 `$font-size-m` / 行高 32px，容器 `padding: 0 16px`，图与文案间距 8px。
- **CSS 类名变更（不兼容）**：
  - 尺寸修饰类：`.nut-empty-base` / `.nut-empty-small` → `.nut-empty--full` / `.nut-empty--half` / `.nut-empty--partial`。
  - 插图容器：`.nut-empty-base` / `.nut-empty-small` → `.nut-empty-image`。
  - 操作区：`.nut-empty-actions-base` / `.nut-empty-actions-small` → `.nut-empty-actions`。
- **主题变量调整**：
  - 新增 `--nutui-empty-title-color`、`--nutui-empty-description-color` 及分尺寸变量（如 `--nutui-empty-full-image-size`）。
  - 字号默认引用 `$font-size-*` 主题 token；行高有对应 token 时引用 `$line-height-*`（如 24px、20px），其余按设计稿 px 值（如 22px、32px）。
  - 旧变量 `--nutui-empty-image-size`、`--nutui-empty-image-small-size`、`--nutui-empty-background-color` 已移除，请改用对应尺寸变量；组件本身为透明背景，展示区域背景由外层容器（如 `Cell`）控制。
- **`status` 枚举变更（不兼容）**：
  - 内置 8 种业务场景：`network` / `comment` / `search` / `shop` / `address` / `order` / `favor` / `cart`。
  - 移除 `empty`、`error`；默认值由 `empty` 调整为 `network`。
  - v3 → v4 推荐映射（需改代码，组件不会自动转换）：
    - `status="empty"` → `status="search"`（通用空态）或按场景选用上表枚举
    - `status="error"` → `status="network"` 或通过 `image` 传入自定义插图
  - 插图通过 CDN URL 运行时加载，映射表见 `src/types/spec/empty/base.ts`。

### Popover (反馈类)

> **v4 不提供 v3 兼容**：无 Props 别名、无 `.nut-popover-dark` 类名回退。请按下表手动迁移。

- **新增 `type` 气泡类型（不兼容默认值行为）**：
  - 新增 `type` 属性，枚举 `status`（状态型：图标 + 文案 + 关闭）/ `description`（说明型：仅文案）。
  - 默认值 `status`；说明型最大宽度 208px，状态型最大宽度 240px。
- **`theme` 默认值变更（不兼容）**：
  - 默认值由 `light` 调整为 `dark`（对齐设计规范深色气泡）。
  - **明亮风格保留**：设置 `theme="light"` 即可使用白底深字的明亮风格。
  - 推荐迁移映射：
    - v3 默认明亮风格 → 显式设置 `theme="light"`
    - v3 `theme="dark"` → v4 可移除该属性（已是默认外观）
- **视觉规格对齐设计稿**：
  - **通用**：高度 28px，字号 12px，背景 `$color-mask`，文案 `$color-primary-text`，垂直内边距 6px、水平内边距 8px。
  - **状态型**：图标/关闭 12×12、80% 透明度，关闭按钮触控热区不低于 36×36px。
  - **说明型**：仅文案，左右内边距各 8px。
- **CSS 类名变更（不兼容）**：
  - 移除 `.nut-popover-dark`；默认样式即为设计规范深色气泡。
  - 明亮风格改用 `.nut-popover-light`（`theme="light"`）。
  - 新增类型修饰类：`.nut-popover--status` / `.nut-popover--description`。
- **主题变量调整**：
  - 新增 `--nutui-popover-padding-horizontal`、`--nutui-popover-padding-vertical`、`--nutui-popover-height`、`--nutui-popover-icon-size`、`--nutui-popover-icon-color`、`--nutui-popover-status-max-width`、`--nutui-popover-description-max-width`、`--nutui-popover-action-hotspot-size`。
  - `--nutui-popover-content-background-color` 默认值由 `#ffffff` 改为 `$color-mask`；`--nutui-popover-text-color` 由 `$color-mask` 改为 `$color-primary-text`。
  - `--nutui-popover-item-width` 默认值由 `160px` 改为 `240px`（等同状态型最大宽度）。

### ResultPage (反馈类)

> **v4 不提供 v3 兼容**：无 Props 别名。请按下表手动迁移。

- **类型入口调整**：
  - 移除 `src/packages/resultpage/types.ts`，统一从 `@/types` 引入 `ResultPageStatus`、`ResultPageAction`、`ResultPageProps`。
- **视觉规格对齐 JD APP 16.0**：
  - 描述文案默认居中；失败状态图标色值 H5 端对齐 `$color-primary`（`#ff2159`）。
  - 图标与内容间距 4px；标题与描述间距 4px；描述与操作区间距 12px；操作按钮横向间距 12px（`margin: 0 6px`）。
  - 标题：`$font-size-md` / 行高 24px；描述行高 22px。
- **主题变量调整**：
  - 新增 `--nutui-resultpage-title-line-height`。
  - `--nutui-resultpage-icon-margin-bottom` 默认 `12px` → `4px`；`--nutui-resultpage-title-margin-bottom` `12px` → `4px`；`--nutui-resultpage-title-font-size` `$font-size-xl` → `$font-size-md`；`--nutui-resultpage-description-line-height` `20px` → `22px`；`--nutui-resultpage-actions-margin-top` `16px` → `12px`。

### Skeleton (反馈类)

- **`size` 视觉规格对齐设计稿（兼容升级）**：
  - `large`（标题）高度由 `32px` 调整为 `28px`；`normal`（价格）高度由 `24px` 调整为 `20px`；`small`（正文）保持 `16px`；圆角保持 `4px`。
  - 尺寸语义映射：`small` 对应正文、`normal` 对应价格、`large` 对应标题。
- **`duration` 默认值变更（不兼容默认值行为）**：
  - 光晕移动时长默认值由 `0.6`（600ms）调整为 `0.4`（400ms）。如需维持原有节奏，请显式传入 `duration={0.6}`。
- **背景色令牌调整**：
  - `--nutui-skeleton-background` 默认回退值由 `$color-background-sunken` 改为 `$color-background`，暗黑模式下自动跟随 `color-background` 令牌。
- **光晕视觉重做**：
  - 加载光晕由横向平移的深色叠加改为白色 30° 斜向光带（宽 80px，渐变透明度 0% → 50% → 0%），由左至右移动 400ms、停顿约 1s 后循环。

### CountDown (展示类)

- **视觉规格对齐 JD APP 16.0**：
  - `type` 仍为 `default`（线性标）/ `primary`（面性标）/ `text`（文本标），**无 type 重命名 Breaking**。
  - 线性标：白底红描边红字；面性标：红底白字圆角块；文本标：红字无底无边。分隔符均在数字块外。
  - 数字块高度 `16px`、最小宽度 `16px`、`padding: 1px`、圆角 `2px`；描边沿用 `::after`，由半倍缩放改为 `scale(1/3)`，视觉约 0.33px（三分之一）。
- **新增 format token `i`**：
  - 百毫秒 1 位（0–9）；`ss.i` 同块渲染（如 `30.5`）；刷新仍由 `requestAnimationFrame` 驱动，仅在展示档变化时 `setState`。
  - 旧 token（`DD`/`HH`/`mm`/`ss`/`S`/`SS`/`SSS`）与自定义 `format` 行为保持不变。
- **结束回调行为**：
  - 倒计时到 0 时仅触发 `onEnd`，不再顺带调用 `onPaused`。
- **移除 `millisecond`（不兼容变更）**：
  - 该属性此前已无实际作用；毫秒/百毫秒精度改由 `format` 中的 `i` / `S` / `SS` / `SSS` 决定（RAF 驱动，按展示档 `setState`）。请删除业务侧的 `millisecond` 传参。
- **新增 `refreshInterval`（兼容）**：
  - 传入固定毫秒步长后，按 `Math.floor(remainTime / refreshInterval)` 节流 `setState`；不传则仍按 `format` 最细单位取整。
- **推荐格式（文档约定，组件不强制按时长自动切换）**：
  - ≥1 天：`DD天HH:mm:ss`，建议 `type="text"`；1～24h：`HH:mm:ss` 或 `HH:mm:ss.i`；&lt;1h：`mm:ss` 或 `mm:ss.i`。
  - 百毫秒仅建议 24h 内强促销场景使用。

### Price (展示类)

- **尺寸档位扩展与字号调整（兼容升级）**：
  - 新增 `size="medium"`（羊角符 / 整数 / 小数：`12 / 14 / 12`）。
  - `xlarge` 调整为 `16 / 24 / 16`，`large` 调整为 `14 / 18 / 14`；`normal`、`small` 字号不变。
  - 字体：`xlarge` / `large` / `normal` 使用京东正黑 Bold；`medium` / `small` 使用京东正黑 Regular。
- **颜色令牌对齐（兼容升级）**：
  - `primary` → `#FF0F23`；`gray` → `#8D9199`；`darkgray` → `#11141A`。
- **新增 `raw`（兼容）**：
  - `raw={true}` 且 `price` 含非法字符时按原文展示；未开启时仍会自动识别无法安全格式化的字符串并原样输出。

### Range (数据录入)

- **游标视觉规格调整（兼容升级）**：
  - 游标尺寸由 `24px` 调整为 `20px`（`--nutui-range-button-width`、`--nutui-range-button-height`）。
  - 游标边框颜色由 `$color-primary` 调整为 `$color-border`（`--nutui-range-button-border`）。
  - 游标投影由单层 `0 1px 2px rgba(0,0,0,0.15)` 调整为三层柔和投影。
- **进度条颜色令牌调整（兼容升级）**：
  - `--nutui-range-inactive-color`（未激活背景）默认回退值由 `$color-primary-light-pressed` 改为 `$color-background-component`，暗黑模式下自动跟随组件背景令牌。
- **禁用态实现变更（兼容升级）**：
  - 禁用态由整体 `opacity: 0.54` 改为使用新增令牌 `--nutui-range-disabled-color`（默认 `$color-primary-light-pressed`）为已选区间着色，规避鸿蒙端透明度分发到子图层的问题。
- **气泡展示（新增）**：
  - `currentDescription` 当前值由裸文字改为深色气泡展示（背景 `$color-mask`、文字 `$color-primary-text`、圆角 `6px`、带指向游标的角标），横向气泡在游标上方、纵向气泡在游标右侧。若通过 `.nut-range-button-number` 自定义过样式，请注意其内部新增了 `.nut-range-button-number-body`（气泡主体）与 `.nut-range-button-number-arrow`（角标）两层结构。
- **左右范围文字与刻度调整（兼容升级）**：
  - 左右范围文字字号由 `12px` 调整为 `16px`（`$font-size-md`），行高 `24px`。
  - 刻度点尺寸由 `11px` 调整为 `8px`，刻度文字字号由 `12px` 调整为 `14px`、行高 `24px`，并以刻度点中线对齐分布。

### ActionSheet (反馈类)

- **`position` 属性现已生效（行为变更）**：
  - 此前组件内部将弹出位置写死为 `bottom` 并忽略外部传入的 `position`，现已支持 `top` / `bottom`，默认仍为 `bottom`。若此前误传过 `position` 且依赖其被忽略，请移除该属性。
- **底部列表项默认样式调整（行为变更）**：
  - 列表项之间新增默认分隔线：`--nutui-actionsheet-item-border-bottom` 默认值由 `none` 调整为 `$color-border`（最后一项不显示分隔线）；列表项行高由 `24px` 调整为 `22px`、上下内边距由 `10px` 调整为 `13px`，列表容器新增左右 `16px` 内边距；取消按钮移除与列表之间的顶部分隔线及间距，行高调整为 `40px`、字号调整为 `$font-size-md`。若需保留旧的无分隔线外观，可将 `--nutui-actionsheet-item-border-bottom` 设为 `none`。
- **`optionKey` 默认新增 `icon` 字段（行为变更）**：
  - `optionKey` 默认值新增 `icon: 'icon'`。当底部列表的 `options` 中存在 `icon` 字段时，列表会自动切换为左对齐的图标列表布局。若你的数据中已有名为 `icon` 的字段但不希望将其渲染为图标，请通过 `optionKey` 指定其它图标字段名或移除该字段。
- **头部结构由 Popup 渲染改为组件自绘（兼容升级）**：
  - 标题、描述改由 ActionSheet 自身渲染，DOM 结构由 `.nut-popup-title*` 变为 `.nut-actionsheet-header*`。若此前通过 `.nut-popup-title` 相关类名覆盖过动作面板头部样式，请迁移至 `.nut-actionsheet-header`、`.nut-actionsheet-header-title`、`.nut-actionsheet-header-description`。
- **移除 CSS 变量 `--nutui-actionsheet-border-color`（不兼容变更）**：
  - 该变量此前用于标题底部与取消按钮顶部的分隔线颜色。头部改为组件自绘、取消按钮移除顶部分隔线后，该变量已不再被使用，故予以移除。若此前通过 `--nutui-actionsheet-border-color` 自定义分隔线颜色，请改用 `--nutui-actionsheet-item-border-bottom`。
- **顶部弹出与网格布局（新增）**：
  - 通过 `position="top"` 从顶部弹出，内容以网格形式展示，`options` 支持 `icon` 字段（字符串使用 `img` 渲染，也可传入自定义节点），可通过 `columns` 设置列数（仅支持 `4` / `5`，默认 `5`）；`cancelText` 在顶部模式下渲染为「点击收起」按钮。网格布局也可通过 `layout="grid"` 用于底部弹出。
- **头部样式与关闭能力（新增）**：
  - 新增 `titleAlign`（`left` / `center`，默认 `center`，仅 `center` 时 `description` 生效）、`headerLeft`、`headerRight` 自定义头部左右内容，以及 `closeable` / `closeIconPosition` 控制关闭按钮的显示与位置。以上均为纯新增能力，不影响原有用法。

### NavBar (导航类)

- **移除 CSS 变量 `--nutui-navbar-margin-bottom`（不兼容变更）**：
  - 该变量此前只被声明、从未被组件消费，导航栏本身也没有任何 margin 生效。本次清理后，若你曾在主题里声明过它，该声明会静默失效，删除即可，无需替代变量。
- **背景色默认值由白色改为透明（视觉变更）**：
  - `--nutui-navbar-background` 的默认值由 `$white` 调整为 `transparent`。若你的页面依赖导航栏自带白底，请显式设置 `--nutui-navbar-background`，或为外层容器补充背景。
- **内边距与左右内容区宽度变量化（新增）**：
  - 新增 `--nutui-navbar-padding`（默认 `4px 8px`）、`--nutui-navbar-subbar-padding`（默认 `8px 0`，控制二级楼层的内边距）、`--nutui-navbar-side-maxwidth`（默认 `108px`）、`--nutui-navbar-side-padding`（默认 `8px`）。导航栏左右内边距由 `16px` 收紧为 `8px`，左右内容区最大宽度由 `124px` 调整为 `116px`。
- **新增二级楼层 `subBar` 能力（新增）**：
  - 新增 `subBar` 属性，用于在标题行下方渲染二级楼层内容；传入后根节点会自动换行排布（附加 `nut-navbar-has-subbar` 类）。属纯新增能力，不影响原有用法。
- **标题字号在品牌间统一为 18px（视觉变更）**：
  - `--nutui-navbar-title-font-size` 在 JMAPP 主题由 `20px`、JRKF 主题由 `16px` 统一为 `18px`（`$font-size-xl`）。

### Cell (展示类)

- **左侧区域类名由 `.nut-cell-left` 改为 `.nut-cell-body`（不兼容变更）**：
  - 为承载新增的识别区（`leading`），原左侧内容区更名为主信息区。若此前通过 `.nut-cell-left` 覆盖过单元格样式，请改用 `.nut-cell-body`。
- **单元格内边距调整为 `16px`（行为变更）**：
  - `--nutui-cell-padding` 默认值由 `13px 16px` 调整为 `16px`，单元格整体高度会增加。若需维持原有间距，可显式设置 `--nutui-cell-padding: 13px 16px`。
- **标题改为单行打点（行为变更）**：
  - `title` 超长时不再换行，改为单行省略号截断。若需要多行标题，请在 `title` 中自行传入节点并覆盖截断样式。
- **右侧区域不再参与拉伸（行为变更）**：
  - `.nut-cell-extra` 由 `flex: 1` 改为按内容宽度自适应，并与主信息区保持 `24px` 最小间距（可通过 `--nutui-cell-extra-margin` 调整）。此前右侧内容较长时会与主信息区平分剩余空间，现在改为右侧优先占位、主信息区相应收窄，可能出现主标题被截断而右侧内容完整的观感变化。
- **新增识别区与下挂插槽（新增）**：
  - 新增 `leading` 属性用于渲染左侧识别区（图标或头像），组件只负责 `12px` 间距（`--nutui-cell-leading-margin`）与对齐，尺寸由使用方决定；新增 `content` 属性作为下挂通栏业务插槽，宽度撑满内容区并与主信息左边界对齐。传入 `content` 后，`description` 会由标题下方改为通栏展示。两项均为纯新增能力，不传时不影响原有用法。

### Tabs (导航类)

- **移除 `direction` 属性（不兼容变更）**：
  - v4 起 Tabs 仅支持水平布局，移除了 `direction` 属性及 `vertical` 相关样式与示例。业务代码中的 `direction="horizontal"` 可直接删除；若使用 `direction="vertical"`，请改用 [SideBar](#/zh-CN/component/sidebar) 组件实现纵向导航。
- **移除纵向样式与主题变量（不兼容变更）**：
  - 不再渲染 `.nut-tabs-vertical` 与 `.nut-tabs-ellipsis` 类名；`--nutui-tabs-vertical-titles-width`、`--nutui-tabs-vertical-titles-item-height`、`--nutui-tabs-vertical-tab-line-color`、`--nutui-tabs-vertical-tab-line-width`、`--nutui-tabs-vertical-tab-line-height` 已删除。若此前针对纵向 Tabs 做过样式覆盖，请迁移到 SideBar 对应变量。

### 变更范围

本节以 `@nutui/nutui-react` 公开导出的 107 个组件为范围，对比 v3.1.0 与 v4.0.0 的源码、样式、主题变量和迁移说明。

- 设计升级包括视觉规格、布局、尺寸、颜色、暗黑模式或主题 token 的变化。
- 实现升级包括 Props、交互行为、DOM、运行时依赖、性能或兼容性的实质调整。
- 仅修改文档、示例、测试、格式化或进行无实际影响的整理不计入。
- 空白表示该维度没有升级。

107 个组件中，双升级 37 个，仅设计升级 17 个，仅实现升级 6 个，无升级 47 个。

| 组件 | 设计升级 | 实现升级 |
| --- | --- | --- |
| ActionSheet | ✅ | ✅ |
| Address | ✅ |  |
| Animate |  |  |
| AnimatingNumbers |  |  |
| Audio | ✅ |  |
| Avatar |  |  |
| AvatarCropper |  |  |
| AvatarGroup | ✅ |  |
| BackTop | ✅ | ✅ |
| Badge | ✅ |  |
| Barrage |  |  |
| Button | ✅ | ✅ |
| Calendar |  |  |
| CalendarCard |  |  |
| CalendarItem |  |  |
| Card |  |  |
| Cascader | ✅ | ✅ |
| Cell | ✅ | ✅ |
| CellGroup |  |  |
| Checkbox | ✅ | ✅ |
| CheckboxGroup |  | ✅ |
| CircleProgress | ✅ |  |
| Col |  |  |
| Collapse |  |  |
| CollapseItem |  |  |
| ConfigProvider |  | ✅ |
| CountDown | ✅ | ✅ |
| DatePicker |  | ✅ |
| DatePickerView |  |  |
| Dialog | ✅ | ✅ |
| Divider |  |  |
| Drag |  |  |
| Elevator | ✅ |  |
| Ellipsis |  |  |
| Empty | ✅ | ✅ |
| FixedNav | ✅ |  |
| Form |  |  |
| FormItem | ✅ |  |
| Grid |  |  |
| GridItem |  |  |
| HoverButton |  |  |
| HoverButtonItem | ✅ | ✅ |
| Image |  |  |
| ImagePreview |  |  |
| Indicator | ✅ | ✅ |
| InfiniteLoading | ✅ | ✅ |
| Input | ✅ | ✅ |
| InputNumber | ✅ | ✅ |
| Layout |  |  |
| Loading |  | ✅ |
| Lottie |  |  |
| MaterialView | ✅ | ✅ |
| Menu |  |  |
| MenuItem |  | ✅ |
| NavBar | ✅ | ✅ |
| NoticeBar | ✅ | ✅ |
| Notify | ✅ | ✅ |
| NumberKeyboard |  |  |
| Overlay |  |  |
| Pagination | ✅ | ✅ |
| Picker |  |  |
| PickerView |  |  |
| Popover | ✅ | ✅ |
| Popup |  | ✅ |
| Price | ✅ | ✅ |
| Progress | ✅ | ✅ |
| PullToRefresh | ✅ | ✅ |
| QuickEnter | ✅ |  |
| Radio | ✅ | ✅ |
| RadioGroup |  |  |
| Range | ✅ | ✅ |
| Rate | ✅ | ✅ |
| ResultPage | ✅ | ✅ |
| Row |  |  |
| SafeArea |  |  |
| SearchBar | ✅ | ✅ |
| Segmented | ✅ |  |
| ShortPassword |  |  |
| SideBar | ✅ |  |
| SideBarItem |  |  |
| Signature | ✅ |  |
| Skeleton | ✅ | ✅ |
| Space |  |  |
| Step | ✅ |  |
| Steps | ✅ |  |
| Sticky |  |  |
| Swipe | ✅ | ✅ |
| Swiper |  |  |
| SwiperItem |  |  |
| Switch | ✅ | ✅ |
| Tabbar | ✅ | ✅ |
| TabbarItem | ✅ | ✅ |
| Table | ✅ |  |
| TabPane |  |  |
| Tabs | ✅ | ✅ |
| Tag | ✅ |  |
| TextArea | ✅ | ✅ |
| TimeDetail |  |  |
| TimeSelect |  |  |
| Toast | ✅ | ✅ |
| Tour | ✅ |  |
| TrendArrow |  |  |
| Uploader |  |  |
| Video |  |  |
| VideoProgress | ✅ | ✅ |
| VirtualList |  |  |
| WaterMark |  |  |
