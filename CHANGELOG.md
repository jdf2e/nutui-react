# v3.2.0-beta.1

`2026-12-03`

- :sparkles: feat(taro): 增加 Skyline 编译开关与环境判断 (#3613)
- :sparkles: feat(taro): Popup 使用固定定位容器适配 Skyline 弹层 (#3617)
- :sparkles: feat(taro): Demo 使用自定义导航栏 Header (#3614)
- :sparkles: feat(Dialog): 适配 iPhone Duo 折叠屏 (#3560)
- :bug: fix(taro): 适配 Avatar、AvatarGroup、NoticeBar 在 Skyline 下的图标主题着色与选择器，新增 useThemeColor 并更新 ConfigProvider 文档 (#3634)
- :bug: fix(taro): 适配 Ellipsis 在 Skyline 下的测量与断行展示，并将全局主题变量选择器 `:root` 替换为 `html` 以兼容 Skyline (#3633)
- :bug: fix(dialog): 适配 Dialog 在 Skyline 下的展示与交互 (#3632)
- :bug: fix(taro): 适配 CircleProgress、ImagePreview、Swipe 在 Skyline 下的展示问题 (#3631)
- :bug: fix(taro): 适配 TextArea 在 Skyline 下的聚焦与光标兼容 (#3629)
- :bug: fix(taro): 适配 Input、InputNumber、SearchBar 在 Skyline 下的聚焦、光标颜色与布局兼容 (#3627, #3626, #3625)
- :bug: fix(taro): 修复 Toast、BackTop 及其他组件在 Skyline 模式下图标与文字状态色丢失问题 (#3628, #3624, #3619)
- :bug: fix(taro): Calendar 适配 Skyline 排版与滚动，解决 Demo 页面 scroll-view 无法上下滑动及启动配置问题 (#3616, #3611)
- :bug: fix(build): 补充 Taro 打包对组件内 `use-*` hook 及 hooks 路径改写的支持 (#3630)
- :bug: fix(icon): 按需引入 `style_icon_animate` 动画样式并修正 Uploader Taro Demo 图标导入源

# v3.1.0

`2026-07-07`

- :bug: fix: 解决taro版本demo变量文件重复注入导致超时的问题 (#3484)

# v3.1.0-beta.2

`2026-06-08`

- 🏡 chore: 增加4x官网入口
- :bug: fix: 移除jmfe桥接方式 (#3478)

# v3.1.0-beta.1

`2026-05-26`

- :sparkles: feat: 等比适配 (#3463)

# v3.0.20

`2026-05-20`

- :sparkles: feat: enhance SafeArea with className/style props and constant() iOS fallback (#3388)
- :sparkles: feat(language): 添加越南语语言包 (#3378)
- :bug: fix: 修改多语言
- :bug: fix: 修订demo
- 🏡 chore(deps): update dependency jest to v30 (#3288)
- 🏡 chore(deps): update commitlint monorepo to v20 (#3428)
- 🏡 chore(deps): update actions/github-script action to v9 (#3432)
- 🔨 build: 添加postinstall脚本以收集使用统计信息 (#3436)

# v3.0.19

`2026-03-06`

- :sparkles: feat: 合并近期跨原生改动点，增加了无障碍，部分组件增加了新功能。 (#3420)
- :sparkles: feat: 给 searchbar 暴露 input 更多属性 (#3416)
- :sparkles: feat(toast): add functionality to make toast persistent until manually cleared (#3410)
- :sparkles: feat(avatar): support image fill mode in taro avatar component (#3405)
- :sparkles: feat(language): 添加日语语言包 (#3384)
- :sparkles: feat(ascf): 支持ASCF鸿蒙元服务 (#3402)
- :sparkles: feat(theme): 升级8月份主题的微调，修订dialog 样式的鸿蒙适配等 (#3351)
- :sparkles: feat(Popup): 新增弹层可上下滑动 (#3340)
- :bug: fix(tag): 修订样式 (#3425)
- :bug: fix: 修订导入方式,兼容五端处理 (#3419)
- :bug: fix(countup): 修改千分位展示异常问题 (#3417)
- :bug: fix(datepicker): 修复在使用 DatePicker 时页面会短暂出现 0 的问题 (#3399)
- :bug: fix: fix showCount props is invalid in alipay (#3366)
- :bug: fix: 更正正黑字体 (#3363)
- :bug: fix: 兼容nextjs ssr，初始状态class=""元素会闪一下 (#3358)
- :bug: fix: dialog.taro中defaultProps使用ts断言确认类型 (#3347)
- :bug: fix(uploader): 处理非图片文件类型问题 (#3343)
- :bug: fix(input): 兼容h5和小程序获取原生input标签 (#3341)
- :bug: fix(range): taro环境异步渲染useReady不会触发 (#3297)
- :bug: fix(swiper): duration属性透传 (#3337)
- zap: perf(col): 使用hooks优化 (#3361)

# v3.0.18

`2026-03-06`

- 🏡 chore(release): v3.0.18
- 🏡 chore: 升级icon库 (#3330)
- 🏡 chore: 发布taro下的样式按需插件
- 📖 docs: 更新介绍部分内容 (#3324)
- :sparkles: feat: 合并近期跨原生改动点，增加了无障碍，部分组件增加了新功能。 (#3420)
- :sparkles: feat: 给 searchbar 暴露 input 更多属性 (#3416)
- :sparkles: feat(toast): add functionality to make toast persistent until manually cleared (#3410)
- :sparkles: feat(avatar): support image fill mode in taro avatar component (#3405)
- :sparkles: feat(language): 添加日语语言包 (#3384)
- :sparkles: feat(ascf): 支持ASCF鸿蒙元服务 (#3402)
- :sparkles: feat(theme): 升级8月份主题的微调，修订dialog 样式的鸿蒙适配等 (#3351)
- :sparkles: feat(Popup): 新增弹层可上下滑动 (#3340)
- :sparkles: feat: Ellipsis校验越界不走缓存配置 (#3329)
- :sparkles: feat(price): 支持自定义颜色&数据原样输出 (#3328)
- :sparkles: feat(notify): 支持promise调用notice (#3319)
- :bug: fix(tag): 修订样式 (#3425)
- :bug: fix: 修订导入方式,兼容五端处理 (#3419)
- :bug: fix(countup): 修改千分位展示异常问题 (#3417)
- :bug: fix(datepicker): 修复在使用 DatePicker 时页面会短暂出现 0 的问题 (#3399)
- :bug: fix: fix showCount props is invalid in alipay (#3366)
- :bug: fix: 更正正黑字体 (#3363)
- :bug: fix: 兼容nextjs ssr，初始状态class=""元素会闪一下 (#3358)
- :bug: fix: dialog.taro中defaultProps使用ts断言确认类型 (#3347)
- :bug: fix(uploader): 处理非图片文件类型问题 (#3343)
- :bug: fix(input): 兼容h5和小程序获取原生input标签 (#3341)
- :bug: fix(range): taro环境异步渲染useReady不会触发 (#3297)
- :bug: fix(swiper): duration属性透传 (#3337)
- :bug: fix(noticebar): 适配鸿蒙样式修复 (#3332)
- :bug: Fix icons svg (#3331)
- zap: perf(col): 使用hooks优化 (#3361)

# v3.0.18

`2025-08-15`

- 🏡 chore: 升级icon库 (#3330)
- 🏡 chore: 发布taro下的样式按需插件
- 📖 docs: 更新介绍部分内容 (#3324)
- :sparkles: feat: Ellipsis校验越界不走缓存配置 (#3329)
- :sparkles: feat(price): 支持自定义颜色&数据原样输出 (#3328)
- :sparkles: feat(notify): 支持promise调用notice (#3319)
- :bug: fix(noticebar): 适配鸿蒙样式修复 (#3332)
- :bug: Fix icons svg (#3331)

# v3.0.17

`2025-08-01`

- :sparkles: feat: add plugin for bizui using nutui (#3318)
- :bug: fix(skeleton): correct v3 update docs (#3313)
- :bug: fix(pulltorefresh): 增加 catchMove 属性，用于显示控制 (#3311)
- :bug: fix: 修复日历只有一个月的情况 (#3306)
- 🏡 chore(harmonycss): 每个组件构建全量的css (#3316)

# v3.0.16

`2025-07-04`

- :bug: fix(calendar): 类型修订 (#3292)
- :bug: fix(swiper): 修改初始值时不生效问题 (#3293)
- :bug: fix(noticebar): children cannot update responsively in vertical mode (#3251)

# v3.0.15

`2025-06-27`

- 📖 docs(checkbox): 修订数据类型 (#3273)
- :sparkles: feat(dialog): close和cancel各司其职 (#3282)
- :sparkles: feat(calendarcard): 增加自定义头 (#3285)
- :sparkles: feat(calendarcard): 对函数做了优化处理 (#3284)
- :bug: fix(configprovider): 修订路径别名 (#3287)
- :bug: fix(form): 单测错误修复 (#3286)
- :bug: fix(noticebar): first item is not visible when scrolling vertically (#3249)
- :bug: fix(form): 修复右侧星星无法展示的问题 (#3283)
- :bug: fix(form): label无法修改字号 (#3280)
- :bug: fix: remove -zIndex CSS variable due to lower priority and default value confusion (#3262)
- :bug: fix(button): 禁用样式修订 (#3279)
- :bug: fix(datepicker): 修改不设置事件类型的返回值 (#3270)
- :bug: fix(pickerview): 修改快速滚动偶现滑动错位问题 (#3278)

# v3.0.14

`2025-06-13`

- 🏡 chore(site): adjust online debugging visibility (#3257)
- :sparkles: feat(image): support custom error state class name (#3263)
- :bug: fix: docs (#3268)
- :bug: fix(datepicker): 解决未传默认值时限制时间边界不准确问题 (#3265)
- :bug: fix(input): handleBlur callback value is undefined in mini-programs (#3266)
- :bug: fix(image): 修复内联样式不生效 (#3254)
- :bug: fix(switch): 移除重复的onchange回调 (#3259)
- :bug: fix(tabs): correct tabpane-background-color css variables (#3255)
- :bug: fix(navbar): 支持background的配置,补充了部分demo (#3258)
- :bug: fix(configprovider): 调整demo,修复web h5 下引入不一致问题,修复文档 (#3244)
- :bug: fix(elevator): v15 适配 & 选中值支持受控 (#3210)

# v3.0.13

`2025-05-30`

- :sparkles: feat(lottie): 支持显示设置 dpr 设置宽高 (#3237)
- :sparkles: feat(Textarea): 增加 ref 属性 (#3229)
- :sparkles: feat(Swiper): 修订autoplay属性,并在taro版本上对齐了tc属性值 (#3225)
- :bug: fix: 删除无用代码
- :bug: fix: 适配td (#3241)
- :bug: fix(input): 不需要加 get 属性的，用 nativeElement 就可了 (#3235)
- :bug: fix(pickerview): 高度获取失败兜底值变更 (#3230)
- :bug: fix(uploader): 修复官网蒙层层级、demo中ListItem类型的引入并更新文档 (#3239)
- :bug: fix(textarea): 修订没有写placeholder时无法展示默认值的情况 (#3233)
- :bug: fix(configprovider): 调整demo展示 (#3232)

# v3.0.12

`2025-05-17`

- :sparkles: feat(range): 鸿蒙适配,修订NaN,纵向mark时异常问题 (#3217)
- :sparkles: feat(progress): 兼容并支持taro components的progressProps & v15适配 (#3202)
- :sparkles: feat(searchbar): v15 适配,增加了受控和默认值 (#3209)
- :sparkles: feat(steps): v15 (#3216)
- :bug: fix(uploader): beforeUpload failed to work (#3219)
- :bug: fix(uploader): 多端上传媒体文件逻辑与2x保持一致 (#3223)
- :bug: fix(address): 构建单一样式文件 (#3220)

# v3.0.11

`2025-05-09`

- :bug: fix(address): 构建单一样式文件 (#3220)
- 📖 docs: 升级文档补充 (#3204)
- :sparkles: feat(address): v15 适配 (#3171)
- :bug: fix: 修复编译单个组件在小程序下路径异常的问题 (#3215)
- :bug: fix(picker): 解决透传popup的round属性不生效问题 (#3205)
- zap: perf: optimize the performance issues caused by style injection (#3203)

# v3.0.10

`2025-04-25`

- 📖 docs: jmapp 不判断环境，直接打开 (#3193)
- :sparkles: feat(switch): loading 态受控 (#3149)
- :sparkles: feat(uploader): add listUploadRender prop for custom list mode upload… (#3198)
- :sparkles: feat(video): 兼容taro Component属性 (#3185)
- :sparkles: feat(radio): 支持自定义icon的classname (#3196)
- :bug: fix(tabs): 修复滚动计算问题，优化定位逻辑 (#3183)
- :bug: fix: 兼容选中值为0的情况 (#3192)

# v3.0.9

`2025-04-18`

- :sparkles: feat(form): 增加 taro components 属性的支持,抽象类型 (#3182)
- :sparkles: feat(input): 增加 taro components 属性的支持 (#3181)
- :sparkles: feat(button): 兼容 taro components (#3188)
- :bug: fix(image): update image props tsType (#3178)
- 🪵 refactor: 打包组件不同主题的 css 文件 (#3189)
- 🪵 refactor(loading): 移除内置的 lottie，可通过 icon 属性加载 lottie (#3184)
- 📖 docs(audio): 修订audio taro 端文档,不再支持taro多端 (#3187)
- 🏡 chore: update taro version (#3186)
- 🏡 chore: 调整 utils 和 hooks 的导出方式 (#3162)

# v3.0.8

`2025-04-11`

- :sparkles: feat(v15): swipe 增加 v15 的 demo (#3160)
- :sparkles: feat(dialog): 添加变量处理 (#3172)
- :bug: fix(sidebar): scroll animation not working with sidebarDuration prop (#3169)
- :bug: fix(switch): 异步操作中抛错可中断 loading 态 (#3143)
- :bug: fix: jmapp demo build (#3146)
- :bug: fix(image): 组件内部的style处理覆盖传入的className (#3165)
- :bug: fix(cascader): 选中后 tab 应展示 text 字段的值 (#3167)
- :bug: fix: codesandbox displays abnormal (#3159)
- :bug: fix(docs): 修复 markdown 无法正确编译注释 (#3158)
- :bug: fix(skeleton): 废弃inline 导致的警告问题修复 (#3154)
- 🏡 chore: 增加 useHtmlComponents 模式 (#3156)
- 📖 docs: 补充快速上手和主题中的配置项的解释 (#3163)

# v3.0.7

`2025-04-03`

- :sparkles: feat(jdesign): 修订变量名 (#3127)
- :sparkles: feat(collapse): 适配鸿蒙 (#3139)
- :bug: fix(tabs): 兼容16的处理 (#3150)
- :bug: fix(dialog)：修复函数式调用时 hidecancel 不生效问题 (#3145)
- :bug: fix(button): 样式变量无法生效问题修复 (#3142)
- :bug: fix(Popup): 调整最小高度设定为 26% (#3144)
- :bug: fix: popover 无法关闭的问题,删除无用代码和无用的样式变量 (#3129)
- :bug: fix: contribution img failed to display (#3141)
- :bug: fix(switch): 简化props使用 (#3132)
- :bug: fix: tabbar config json (#3134)
- 🪵 refactor(dialog): 抽离types到标准spec下，去掉web h5 wrap层 (#3147)
- 🏡 chore: 修复正式环境的 publicPath (#3137)

# v3.0.6

`2025-03-28`

- :sparkles: feat(skeleton): v15 (#3086)
- :sparkles: feat(Tabbar): v15 样式适配；增加 icon/value/title 的function类型，支持根据active状态渲染不同数据；增加 onDoubleClick 事件 (#3110)
- :sparkles: feat(indicator): 增加 UI 变体的类型 (#3114)
- :sparkles: feat(switch): 异步切换支持受控loading态 (#3122)
- :sparkles: feat(notify): v15 (#3082)
- :sparkles: feat(lottie): 支持京东小程序 (#3080)
- :sparkles: feat(demoblock): code block scrolling behavior， CodesandBox function and copyCode styles (#3106)
- :bug: fix(searchbar): 支付宝小程序设置 enableInPageRenderInput 后无法触发 onChange (#3130)
- :bug: fix: doc css (#3126)
- :bug: fix(overlay): 扩大点击范围 (#3117)
- :bug: fix(pickerview): 解决小程序获取高度计算错误 (#3120)
- :bug: fix(badge): 修正css变量定义 (#3123)
- :bug: fix: update pkgjson title (#3119)
- 🪵 refactor(badge): 支持禁用模式 (#3118)
- 🏡 chore: support ui review (#3121)

# v3.0.5

`2025-03-21`

- feat(pickerview): 小程序支持自定义列表行高 (#3102)
- feat: 优化了一下文档样式,更紧凑清晰 (#3105)
- fix(ImagePreview): 优化代码，fix 因为popup最大宽度导致的问题 (#2939)
- fix(badge): 解决中文偏上问题 (#3111)
- fix(swipe): 调整 demo 中字体为 12 (#3093)
- fix: correct import paths (#3089)
- fix: 开发环境中导出 types 下的类型 (#3090)
- fix(inputnumber): value 大于 max 图标应处于禁用态 (#3107)
- fix(resultpage): 引入button样式 (#3103)
- fix(SearchBar): demo 样式变量修订 (#3101)
- fix: adjust site style (#3096)
- refactor(fixednav): support harmony (#3095)
- docs: 补充web 设置 px 转 rem时的文档 (#3098)
- feat(pickerview): 选中值增加class类名用于自定义样式 (#3097)
- test(uploader): optimize async test cases stability (#3104)

# v3.0.4

`2025-03-07`

- fix(sidebar): 禁用属性和内容显示异常 (#3084)
- fix: 示例中 toast 的用法修复 (#3083)
- chore: 移除废弃的 github action (#3085)
- chore(deps): 升级 actions/github-script 到 v7 (#3012)

# v3.0.3

`2025-03-07`

- refactor(pagination): 组件重构, hooks 实现数据抽象 (#2988)
- refactor(cascader): 组件重构，修订 lazy 属性的定义 (#3007)
- fix(countdown): 秒位补 0 展示 (#3072)
- fix(popup): 修复 popup 示例问题 (#3075)
- fix(calendarcard): 修复日历卡片在 JD 小程序下的示例 (#3074)
- fix(inputnumber): 组件重构, 增加 beforeChange，调整异步触发逻辑 (#3006)
- chore: 类型文件中增加 jsdoc (#3073)
- chore: 类型规范化 (#3034)
- docs: 增加组件相关Issues和更新日志的展示 (#3027)
- docs: 修复快速上手中的按需加载配置 (#3071)
- docs: 更新迁移文档 (#3077)

# v3.0.2

`2025-03-07`

- feat(form): 同步 2.x 的功能 (#2976)
- feat(swipe): harmony (#3039)
- fix: sync v15 sign (#3067)
- fix: 解决按需引入picker和datepicker没有样式问题 (#3064)
- fix(signature): 解决taro h5不能绘制问题 (#3060)
- fix(input): style 属性设置为 CSSProperties 类型的值 (#3059)
- fix: taro default import error (#3057)
- fix(docs): 快速上手文件 (#3058)
- docs(site): 删除无用的代码，更新视觉版本号 (#3063)
- docs: update common docs
- docs: fix some mistakes in the documentation (#3056)
- chore: add jdtaro. True means that will repeat (#3065)
- chore: update site style (#3055)
- refactor: migrate site to nutui-react (#2955)

# v3.0.1

`2025-03-05`

- feat: 增加一个以组为单位的编译逻辑 (#3042)
- feat(shortpassword): harmony (#3017)
- feat: datepickerview (#3026)
- fix(drag): 解决 taro 不能滑动问题 (#3054)
- fix(input): 显示设置 placeholder 字体颜色 (#3050)
- fix: hoverbutton h5 border (#3053)
- fix(navbar): 居左展示时，副标题居左 (#3049)
- fix: demos full css (#3051)
- fix: 调整 dd 展示 (#3052)
- fix: H5 小程序走查中遇到的问题修复 (#3047)
- fix(navbar): tabpane 展示控制只限于 navbar (#3048)
- fix: config v15 调整 (#3046)
- fix: change index (#3045)
- fix: inactive color (#3044)
- fix: merge tabs 2.x, 修复第一个项目无法滚动到视图的问题 (#3043)
- fix: popup 鸿蒙下层级问题修复，dialog 的适配做了调整，日历卡片调整了 demo (#3038)
- fix(watermark): 小程序图片高度未撑开 (#3040)
- fix(collapse): 去掉 demo 顶部留白 (#3041)
- fix: textarea 鸿蒙适配 (#3037)

# v3.0.0

`2025-02-28`

### 1. **Fix (修复问题)**

- `fix(swiper): 设置横向轮播后，手势无法触发页面的滚动 (#3004)`
- `fix(form): replace with Taro Form and add the rest property for passt… (#3016)`
- `fix: check harmony adaptions (#3005)`
- `fix: badge harmony (#3001)`
- `fix: jdharmonycpp version and dd attribute are updated (#2997)`
- `fix: throw error should not block the export of component (#2996)`
- `fix: remove demo conditional restrictions & update the creation process (#2991)`
- `fix: receiving a 404 error when publishing npm in CI (#2994)`
- `fix: adjust pr-label strategy (#2984)`
- `fix: github actions permission (#2981)`
- `fix: resolve 'Resource not accessible by integration' (#2980)`
- `fix: add PR review labels automation (#2972)`
- `fix: calender footer button css (#2971)`
- `fix: corepack manager use pnpm failed  (#2965)`
- `fix: update variables`
- `fix: update the v15 style (#2843)`
- `fix: modifykey`
- `fix(elevator): harmony适配 (#2836)`
- `fix: popover dark and maxwidth`
- `fix: aimate不再设置inline-block`
- `fix(countup): 分隔符文字颜色支持css变量修改 (#2871)`
- `fix: jd white screen (#2824)`
- `fix: space harmony (#2817)`
- `fix(empty): correct css and docs (#2819)`
- `fix: change scss import path (#2812)`
- `fix(timeselect): harmony适配 (#2806)`
- `fix(Ellipsis): Correction of text (#2778)`
- `fix(progress): fix style & support icon demo (#2729)`
- `fix(pagination): color of icon (#2769)`
- `fix(toast): svg color (#2775)`
- `fix: loading (#2733)`
- `fix: radio type (#2735)`
- `fix(searchbar): 多端适配 (#2657)`
- `fix: vite5 relative warnings and deprecated usage (#2704)`
- `fix(inputnumber): icon 适配 && 修改icon宽度和设定的--nut-icon-width一致 (#2707)`
- `fix(cell): update Icon (#2716)`
- `fix: 恢复icon,简化demo (#2725)`

### 2. **Refactor (代码重构)**

- `refactor: datepicker (#3023)`
- `refactor: picker (#2990)`
- `refactor: popup 优化代码 (#2944)`
- `refactor: new components are generated automatically (#2940)`
- `refactor: remove special handling for rntaro's environment configuration and component (#2934)`
- `refactor: site running faster when it's development (#2926)`
- `refactor: replace lodash.isEqual with react-fast-compare (#2925)`
- `refactor: add global scss (#2798)`
- `refactor: use compatible systemInfo util API (#2975)`
- `refactor: fixed overlay zIndex is not effective, and extract types of compnoents (#2954)`
- `refactor: popup 优化代码 (#2944)`
- `refactor: tabs 适配鸿蒙 (#2820)`
- `refactor: modify import mode (#2782)`
- `refactor: modify ts (#2781)`
- `refactor: add global scss (#2798)`
- `refactor: fix icon svg (#2742)`
- `refactor: backtop using hoverbutton and v15 adaption (#2866)`

### 3. **Feat (新增功能)**

- `feat: pickerview 组件 (#2986)`
- `feat: icons 的替换方案优化，支持无法可用 icon 映射的情况 (#2922)`
- `feat: sidebar 组件 (#2868)`
- `feat: lottie 组件 (#2867)`
- `feat(price): v15 (#2885)`
- `feat(indicator): v15 (#2746)`
- `feat(input): v15 (#2889)`
- `feat(textarea): v15 (#2887)`
- `feat(navbar): v15 (#2881)`
- `feat(infinite): v15 (#2841)`
- `feat(backtop): v15 (#2866)`
- `feat(badge): v15 (#2826)`
- `feat(numberkeyboard): v15 (#2799)`
- `feat(inputNumber): v15 (#2823)`
- `feat(tabs): v15 (#2820)`
- `feat(checkbox): v15 (#2730)`
- `feat(button): v15 (#2737)`
- `feat(calendarcard): v15 (#2732)`
- `feat(radio): v15 (#2721)`
- `feat(input): v15 (#2711)`
- `feat(pagination): v15 (#2712)`
- `feat(trendarrow): v15  (#2540)`
- `feat(Toast): v15 (#2299)`

### 4. **Perf (性能优化)**

- `perf: input (#2978)`
- `perf: 优化渲染节点 (#2967)`
- `perf: 优化 animate (#2968)`

# v2.x

去 [GitHub](https://github.com/jdf2e/nutui-react/blob/2.x-stable/CHANGELOG.md) 查看 `1.x` 的 Change Log。

# v1.x

去 [GitHub](https://github.com/jdf2e/nutui-react/blob/1.x-stable/CHANGELOG.md) 查看 `1.x` 的 Change Log。

# v3.0.24-cpp-beta.5

`2026-11-18`

- 🐛 fix(dialog): 修复 iPhone Duo 分屏模式下弹窗定位偏移，改为在当前分屏窗口内严格左右居中展示
- 🐛 fix(dialog): 优化 iPhone Duo 左右屏及分屏模式下的 Dialog 居中逻辑，将安全区域包含在基准宽度内严格居中；Popup 继续保持避让右侧安全区策略
- 🔧 feat(dialog): BaseDialog 新增 `centerBase?: 'safeArea' | 'full'` 属性，支持按需指定弹框居中基准
- 🐛 fix(popup): 适配 iPhone Duo 分屏模式，分屏左侧自适应铺满单屏，分屏右侧自动避让 84px 侧边栏安全区
- 📱 feat(duo): 完善多姿态及分屏单侧屏幕宽度（resolveDuoSplitScreenMetrics）与左右侧分屏判断机制
- 🚀 feat(animatingnumbers): 重构为 FC，消除 `Component` 具名导入，解决 Taro Surface 动态化运行时报错
- 🛠️ feat(build): Taro 构建流程增加 Surface 动态化兼容性 Guard 校验

# v3.0.24-cpp-beta.3

`2026-10-29`

- 🐛 fix(popup): 闭合状态下顶部和底部弹层按业务窗口宽度布局，避开右侧安全区域
- 🐛 fix(dialog): 修复分屏模式下左侧分屏弹层居中展示问题
- 📝 docs(popup): 补充 iPhone Duo 适配文档说明

# v3.0.24-cpp-beta.2

`2026-10-22`

- 📱 feat(duo): 适配 iOS Duo 屏蔽导航栏覆盖右侧安全区（callIOSDialogAppearanceSync）
- 🐛 fix(dialog): 修复 Dialog 闭合与平铺状态下直接居中展示（不产生位移动画）
- 🐛 fix(dialog): 修复 Dialog 在闭合盖住安全区域时以屏幕宽度居中
- 🐛 fix(popup): 修复 Taro 小程序环境不支持 max-width: min(...) 导致的样式异常
- 🧹 chore: 清理 Duo 调试冗余代码与死代码

# v3.0.24-cpp-beta.1

`2026-10-21`

- 📱 feat(duo): 适配双屏折叠屏设备，支持微弯与平铺姿态自适应布局（useDuoLayout）
- 🚀 feat(popup,dialog): 弹窗避开折叠屏物理中缝铰链，支持半屏蒙层与分屏展示
- 🚀 feat(toast): 移除 Overlay 强依赖，支持非阻断式展示与内容区点击事件
- 🚀 feat(overlay,popup): 支持动画时长通过 duration 联动 CSS 变量
- 🐛 fix(dialog): 修复 Dialog 在 Duo 微弯下被 max-width 挤压变形与文字折行问题
- 🐛 fix(popup,dialog): 修复 zIndex 层级问题，内容层严格高于遮罩层

# v3.0.23-cpp

`2026-09-03`

- 🪵 refactor(configprovider): 将 lodash.kebabcase 替换为 lodash-es (#3519)

# v3.0.22-cpp

`2026-08-28`

- 🐛 fix(swipe): 修复 Taro Android/iOS 环境下 `document.addEventListener` 不是函数导致报错的问题
- 🐛 fix(taro): 修复 imagepreview/barrage/popover 在 Taro 非 H5 环境下访问 `document` API 报错的问题

# v3.0.21-cpp

`2026-05-20`

- 📦 build: 添加postinstall脚本以收集使用统计信息 (#3436)

# v3.0.20-cpp

`2026-05-15`

- 🚀 feat(price): 增加 `raw` 属性，开启后 price 包含非法字符时原样展示 (#3453)
- ♿️ feat(price): 支持无障碍 (#3441)
- 🚀 feat(calendar): 处理日历在多端表现异常问题，解决 weekend 样式优先级问题 (#3452)
- 🚀 feat(popup): 增加属性用于表达是否展示动效，并透传 overlay 属性
- 🐛 fix(calendar): 修复文本 color 继承问题，calendarCard 顶部箭头 icon 替换为 Image 标签 (#3444)
- 🏡 chore(steps): 调整样式 (#3458)

# v3.0.19-cpp.28

`2026-04-27`

- 🚀 feat(price): 组件增加原样渲染的兜底逻辑，支持输入内容包含无价格或多个价格时直接原样返回 (#3440)
- ♿️ feat(calendarcard): 补充无障碍支持 (A11y)，增加 `dayAriaLabel` 多语言配置，开放 `renderDayAriaLabel` 以及在 Web 端支持了 `weekdays` 属性自定义星期的表头

# v3.0.19-cpp.27

`2026-04-24`

- 🏡 chore: 升级京东正黑字体到 2.3 (#3435)
- 🏡 chore: 升级 icon 库版本
- 🚀 feat: 针对小程序环境进行性能优化与 SelectorQuery 作用域适配 (Tabs, CountUp, getRect)
- ♿️ feat: 全面适配无障碍 (A11y)，涉及组件：Image, Dialog, Button, SearchBar, Popup, Tabs, Progress, Avatar, NavBar, ResultPage
- 📖 docs: 新增组件标准白皮书与 AI 助手相关文档
- 🐛 fix(avatar): 修复 onClick 条件判断逻辑并支持 Taro 端 alt 属性
- 🐛 fix(tabs): 修复 useRtl 引用路径并优化无障碍属性
- 🐛 fix(quickenter): 修复顶部安全区域适配问题
- 🐛 fix(type): 修复类型导出与 lint 问题

# v3.0.18

`2025-08-15`

- 🏡 chore: 升级icon库 (#3330)
- 🏡 chore: 发布taro下的样式按需插件
- 📖 docs: 更新介绍部分内容 (#3324)
- :sparkles: feat: Ellipsis校验越界不走缓存配置 (#3329)
- :sparkles: feat(price): 支持自定义颜色&数据原样输出 (#3328)
- :sparkles: feat(notify): 支持promise调用notice (#3319)
- :bug: fix(noticebar): 适配鸿蒙样式修复 (#3332)
- :bug: Fix icons svg (#3331)

# v3.0.17

`2025-08-01`

- :sparkles: feat: add plugin for bizui using nutui (#3318)
- :bug: fix(skeleton): correct v3 update docs (#3313)
- :bug: fix(pulltorefresh): 增加 catchMove 属性，用于显示控制 (#3311)
- :bug: fix: 修复日历只有一个月的情况 (#3306)
- 🏡 chore(harmonycss): 每个组件构建全量的css (#3316)

# v3.0.16

`2025-07-04`

- :bug: fix(calendar): 类型修订 (#3292)
- :bug: fix(swiper): 修改初始值时不生效问题 (#3293)
- :bug: fix(noticebar): children cannot update responsively in vertical mode (#3251)

# v3.0.15

`2025-06-27`

- 📖 docs(checkbox): 修订数据类型 (#3273)
- :sparkles: feat(dialog): close和cancel各司其职 (#3282)
- :sparkles: feat(calendarcard): 增加自定义头 (#3285)
- :sparkles: feat(calendarcard): 对函数做了优化处理 (#3284)
- :bug: fix(configprovider): 修订路径别名 (#3287)
- :bug: fix(form): 单测错误修复 (#3286)
- :bug: fix(noticebar): first item is not visible when scrolling vertically (#3249)
- :bug: fix(form): 修复右侧星星无法展示的问题 (#3283)
- :bug: fix(form): label无法修改字号 (#3280)
- :bug: fix: remove -zIndex CSS variable due to lower priority and default value confusion (#3262)
- :bug: fix(button): 禁用样式修订 (#3279)
- :bug: fix(datepicker): 修改不设置事件类型的返回值 (#3270)
- :bug: fix(pickerview): 修改快速滚动偶现滑动错位问题 (#3278)

# v3.0.14

`2025-06-13`

- 🏡 chore(site): adjust online debugging visibility (#3257)
- :sparkles: feat(image): support custom error state class name (#3263)
- :bug: fix: docs (#3268)
- :bug: fix(datepicker): 解决未传默认值时限制时间边界不准确问题 (#3265)
- :bug: fix(input): handleBlur callback value is undefined in mini-programs (#3266)
- :bug: fix(image): 修复内联样式不生效 (#3254)
- :bug: fix(switch): 移除重复的onchange回调 (#3259)
- :bug: fix(tabs): correct tabpane-background-color css variables (#3255)
- :bug: fix(navbar): 支持background的配置,补充了部分demo (#3258)
- :bug: fix(configprovider): 调整demo,修复web h5 下引入不一致问题,修复文档 (#3244)
- :bug: fix(elevator): v15 适配 & 选中值支持受控 (#3210)

# v3.0.13

`2025-05-30`

- :sparkles: feat(lottie): 支持显示设置 dpr 设置宽高 (#3237)
- :sparkles: feat(Textarea): 增加 ref 属性 (#3229)
- :sparkles: feat(Swiper): 修订autoplay属性,并在taro版本上对齐了tc属性值 (#3225)
- :bug: fix: 删除无用代码
- :bug: fix: 适配td (#3241)
- :bug: fix(input): 不需要加 get 属性的，用 nativeElement 就可了 (#3235)
- :bug: fix(pickerview): 高度获取失败兜底值变更 (#3230)
- :bug: fix(uploader): 修复官网蒙层层级、demo中ListItem类型的引入并更新文档 (#3239)
- :bug: fix(textarea): 修订没有写placeholder时无法展示默认值的情况 (#3233)
- :bug: fix(configprovider): 调整demo展示 (#3232)

# v3.0.12

`2025-05-17`

- :sparkles: feat(range): 鸿蒙适配,修订NaN,纵向mark时异常问题 (#3217)
- :sparkles: feat(progress): 兼容并支持taro components的progressProps & v15适配 (#3202)
- :sparkles: feat(searchbar): v15 适配,增加了受控和默认值 (#3209)
- :sparkles: feat(steps): v15 (#3216)
- :bug: fix(uploader): beforeUpload failed to work (#3219)
- :bug: fix(uploader): 多端上传媒体文件逻辑与2x保持一致 (#3223)
- :bug: fix(address): 构建单一样式文件 (#3220)

# v3.0.11

`2025-05-09`

- :bug: fix(address): 构建单一样式文件 (#3220)
- 📖 docs: 升级文档补充 (#3204)
- :sparkles: feat(address): v15 适配 (#3171)
- :bug: fix: 修复编译单个组件在小程序下路径异常的问题 (#3215)
- :bug: fix(picker): 解决透传popup的round属性不生效问题 (#3205)
- zap: perf: optimize the performance issues caused by style injection (#3203)

# v3.0.10

`2025-04-25`

- 📖 docs: jmapp 不判断环境，直接打开 (#3193)
- :sparkles: feat(switch): loading 态受控 (#3149)
- :sparkles: feat(uploader): add listUploadRender prop for custom list mode upload… (#3198)
- :sparkles: feat(video): 兼容taro Component属性 (#3185)
- :sparkles: feat(radio): 支持自定义icon的classname (#3196)
- :bug: fix(tabs): 修复滚动计算问题，优化定位逻辑 (#3183)
- :bug: fix: 兼容选中值为0的情况 (#3192)

# v3.0.9

`2025-04-18`

- :sparkles: feat(form): 增加 taro components 属性的支持,抽象类型 (#3182)
- :sparkles: feat(input): 增加 taro components 属性的支持 (#3181)
- :sparkles: feat(button): 兼容 taro components (#3188)
- :bug: fix(image): update image props tsType (#3178)
- 🪵 refactor: 打包组件不同主题的 css 文件 (#3189)
- 🪵 refactor(loading): 移除内置的 lottie，可通过 icon 属性加载 lottie (#3184)
- 📖 docs(audio): 修订audio taro 端文档,不再支持taro多端 (#3187)
- 🏡 chore: update taro version (#3186)
- 🏡 chore: 调整 utils 和 hooks 的导出方式 (#3162)

# v3.0.8

`2025-04-11`

- :sparkles: feat(v15): swipe 增加 v15 的 demo (#3160)
- :sparkles: feat(dialog): 添加变量处理 (#3172)
- :bug: fix(sidebar): scroll animation not working with sidebarDuration prop (#3169)
- :bug: fix(switch): 异步操作中抛错可中断 loading 态 (#3143)
- :bug: fix: jmapp demo build (#3146)
- :bug: fix(image): 组件内部的style处理覆盖传入的className (#3165)
- :bug: fix(cascader): 选中后 tab 应展示 text 字段的值 (#3167)
- :bug: fix: codesandbox displays abnormal (#3159)
- :bug: fix(docs): 修复 markdown 无法正确编译注释 (#3158)
- :bug: fix(skeleton): 废弃inline 导致的警告问题修复 (#3154)
- 🏡 chore: 增加 useHtmlComponents 模式 (#3156)
- 📖 docs: 补充快速上手和主题中的配置项的解释 (#3163)

# v3.0.7

`2025-04-03`

- :sparkles: feat(jdesign): 修订变量名 (#3127)
- :sparkles: feat(collapse): 适配鸿蒙 (#3139)
- :bug: fix(tabs): 兼容16的处理 (#3150)
- :bug: fix(dialog)：修复函数式调用时 hidecancel 不生效问题 (#3145)
- :bug: fix(button): 样式变量无法生效问题修复 (#3142)
- :bug: fix(Popup): 调整最小高度设定为 26% (#3144)
- :bug: fix: popover 无法关闭的问题,删除无用代码和无用的样式变量 (#3129)
- :bug: fix: contribution img failed to display (#3141)
- :bug: fix(switch): 简化props使用 (#3132)
- :bug: fix: tabbar config json (#3134)
- 🪵 refactor(dialog): 抽离types到标准spec下，去掉web h5 wrap层 (#3147)
- 🏡 chore: 修复正式环境的 publicPath (#3137)

# v3.0.6

`2025-03-28`

- :sparkles: feat(skeleton): v15 (#3086)
- :sparkles: feat(Tabbar): v15 样式适配；增加 icon/value/title 的function类型，支持根据active状态渲染不同数据；增加 onDoubleClick 事件 (#3110)
- :sparkles: feat(indicator): 增加 UI 变体的类型 (#3114)
- :sparkles: feat(switch): 异步切换支持受控loading态 (#3122)
- :sparkles: feat(notify): v15 (#3082)
- :sparkles: feat(lottie): 支持京东小程序 (#3080)
- :sparkles: feat(demoblock): code block scrolling behavior， CodesandBox function and copyCode styles (#3106)
- :bug: fix(searchbar): 支付宝小程序设置 enableInPageRenderInput 后无法触发 onChange (#3130)
- :bug: fix: doc css (#3126)
- :bug: fix(overlay): 扩大点击范围 (#3117)
- :bug: fix(pickerview): 解决小程序获取高度计算错误 (#3120)
- :bug: fix(badge): 修正css变量定义 (#3123)
- :bug: fix: update pkgjson title (#3119)
- 🪵 refactor(badge): 支持禁用模式 (#3118)
- 🏡 chore: support ui review (#3121)

# v3.0.5

`2025-03-21`

- feat(pickerview): 小程序支持自定义列表行高 (#3102)
- feat: 优化了一下文档样式,更紧凑清晰 (#3105)
- fix(ImagePreview): 优化代码，fix 因为popup最大宽度导致的问题 (#2939)
- fix(badge): 解决中文偏上问题 (#3111)
- fix(swipe): 调整 demo 中字体为 12 (#3093)
- fix: correct import paths (#3089)
- fix: 开发环境中导出 types 下的类型 (#3090)
- fix(inputnumber): value 大于 max 图标应处于禁用态 (#3107)
- fix(resultpage): 引入button样式 (#3103)
- fix(SearchBar): demo 样式变量修订 (#3101)
- fix: adjust site style (#3096)
- refactor(fixednav): support harmony (#3095)
- docs: 补充web 设置 px 转 rem时的文档 (#3098)
- feat(pickerview): 选中值增加class类名用于自定义样式 (#3097)
- test(uploader): optimize async test cases stability (#3104)

# v3.0.4

`2025-03-07`

- fix(sidebar): 禁用属性和内容显示异常 (#3084)
- fix: 示例中 toast 的用法修复 (#3083)
- chore: 移除废弃的 github action (#3085)
- chore(deps): 升级 actions/github-script 到 v7 (#3012)

# v3.0.3

`2025-03-07`

- refactor(pagination): 组件重构, hooks 实现数据抽象 (#2988)
- refactor(cascader): 组件重构，修订 lazy 属性的定义 (#3007)
- fix(countdown): 秒位补 0 展示 (#3072)
- fix(popup): 修复 popup 示例问题 (#3075)
- fix(calendarcard): 修复日历卡片在 JD 小程序下的示例 (#3074)
- fix(inputnumber): 组件重构, 增加 beforeChange，调整异步触发逻辑 (#3006)
- chore: 类型文件中增加 jsdoc (#3073)
- chore: 类型规范化 (#3034)
- docs: 增加组件相关Issues和更新日志的展示 (#3027)
- docs: 修复快速上手中的按需加载配置 (#3071)
- docs: 更新迁移文档 (#3077)

# v3.0.2

`2025-03-07`

- feat(form): 同步 2.x 的功能 (#2976)
- feat(swipe): harmony (#3039)
- fix: sync v15 sign (#3067)
- fix: 解决按需引入picker和datepicker没有样式问题 (#3064)
- fix(signature): 解决taro h5不能绘制问题 (#3060)
- fix(input): style 属性设置为 CSSProperties 类型的值 (#3059)
- fix: taro default import error (#3057)
- fix(docs): 快速上手文件 (#3058)
- docs(site): 删除无用的代码，更新视觉版本号 (#3063)
- docs: update common docs
- docs: fix some mistakes in the documentation (#3056)
- chore: add jdtaro. True means that will repeat (#3065)
- chore: update site style (#3055)
- refactor: migrate site to nutui-react (#2955)

# v3.0.1

`2025-03-05`

- feat: 增加一个以组为单位的编译逻辑 (#3042)
- feat(shortpassword): harmony (#3017)
- feat: datepickerview (#3026)
- fix(drag): 解决 taro 不能滑动问题 (#3054)
- fix(input): 显示设置 placeholder 字体颜色 (#3050)
- fix: hoverbutton h5 border (#3053)
- fix(navbar): 居左展示时，副标题居左 (#3049)
- fix: demos full css (#3051)
- fix: 调整 dd 展示 (#3052)
- fix: H5 小程序走查中遇到的问题修复 (#3047)
- fix(navbar): tabpane 展示控制只限于 navbar (#3048)
- fix: config v15 调整 (#3046)
- fix: change index (#3045)
- fix: inactive color (#3044)
- fix: merge tabs 2.x, 修复第一个项目无法滚动到视图的问题 (#3043)
- fix: popup 鸿蒙下层级问题修复，dialog 的适配做了调整，日历卡片调整了 demo (#3038)
- fix(watermark): 小程序图片高度未撑开 (#3040)
- fix(collapse): 去掉 demo 顶部留白 (#3041)
- fix: textarea 鸿蒙适配 (#3037)

# v3.0.0

`2025-02-28`

### 1. **Fix (修复问题)**

- `fix(swiper): 设置横向轮播后，手势无法触发页面的滚动 (#3004)`
- `fix(form): replace with Taro Form and add the rest property for passt… (#3016)`
- `fix: check harmony adaptions (#3005)`
- `fix: badge harmony (#3001)`
- `fix: jdharmonycpp version and dd attribute are updated (#2997)`
- `fix: throw error should not block the export of component (#2996)`
- `fix: remove demo conditional restrictions & update the creation process (#2991)`
- `fix: receiving a 404 error when publishing npm in CI (#2994)`
- `fix: adjust pr-label strategy (#2984)`
- `fix: github actions permission (#2981)`
- `fix: resolve 'Resource not accessible by integration' (#2980)`
- `fix: add PR review labels automation (#2972)`
- `fix: calender footer button css (#2971)`
- `fix: corepack manager use pnpm failed  (#2965)`
- `fix: update variables`
- `fix: update the v15 style (#2843)`
- `fix: modifykey`
- `fix(elevator): harmony适配 (#2836)`
- `fix: popover dark and maxwidth`
- `fix: aimate不再设置inline-block`
- `fix(countup): 分隔符文字颜色支持css变量修改 (#2871)`
- `fix: jd white screen (#2824)`
- `fix: space harmony (#2817)`
- `fix(empty): correct css and docs (#2819)`
- `fix: change scss import path (#2812)`
- `fix(timeselect): harmony适配 (#2806)`
- `fix(Ellipsis): Correction of text (#2778)`
- `fix(progress): fix style & support icon demo (#2729)`
- `fix(pagination): color of icon (#2769)`
- `fix(toast): svg color (#2775)`
- `fix: loading (#2733)`
- `fix: radio type (#2735)`
- `fix(searchbar): 多端适配 (#2657)`
- `fix: vite5 relative warnings and deprecated usage (#2704)`
- `fix(inputnumber): icon 适配 && 修改icon宽度和设定的--nut-icon-width一致 (#2707)`
- `fix(cell): update Icon (#2716)`
- `fix: 恢复icon,简化demo (#2725)`

### 2. **Refactor (代码重构)**

- `refactor: datepicker (#3023)`
- `refactor: picker (#2990)`
- `refactor: popup 优化代码 (#2944)`
- `refactor: new components are generated automatically (#2940)`
- `refactor: remove special handling for rntaro's environment configuration and component (#2934)`
- `refactor: site running faster when it's development (#2926)`
- `refactor: replace lodash.isEqual with react-fast-compare (#2925)`
- `refactor: add global scss (#2798)`
- `refactor: use compatible systemInfo util API (#2975)`
- `refactor: fixed overlay zIndex is not effective, and extract types of compnoents (#2954)`
- `refactor: popup 优化代码 (#2944)`
- `refactor: tabs 适配鸿蒙 (#2820)`
- `refactor: modify import mode (#2782)`
- `refactor: modify ts (#2781)`
- `refactor: add global scss (#2798)`
- `refactor: fix icon svg (#2742)`
- `refactor: backtop using hoverbutton and v15 adaption (#2866)`

### 3. **Feat (新增功能)**

- `feat: pickerview 组件 (#2986)`
- `feat: icons 的替换方案优化，支持无法可用 icon 映射的情况 (#2922)`
- `feat: sidebar 组件 (#2868)`
- `feat: lottie 组件 (#2867)`
- `feat(price): v15 (#2885)`
- `feat(indicator): v15 (#2746)`
- `feat(input): v15 (#2889)`
- `feat(textarea): v15 (#2887)`
- `feat(navbar): v15 (#2881)`
- `feat(infinite): v15 (#2841)`
- `feat(backtop): v15 (#2866)`
- `feat(badge): v15 (#2826)`
- `feat(numberkeyboard): v15 (#2799)`
- `feat(inputNumber): v15 (#2823)`
- `feat(tabs): v15 (#2820)`
- `feat(checkbox): v15 (#2730)`
- `feat(button): v15 (#2737)`
- `feat(calendarcard): v15 (#2732)`
- `feat(radio): v15 (#2721)`
- `feat(input): v15 (#2711)`
- `feat(pagination): v15 (#2712)`
- `feat(trendarrow): v15  (#2540)`
- `feat(Toast): v15 (#2299)`

### 4. **Perf (性能优化)**

- `perf: input (#2978)`
- `perf: 优化渲染节点 (#2967)`
- `perf: 优化 animate (#2968)`

# v2.x

去 [GitHub](https://github.com/jdf2e/nutui-react/blob/2.x-stable/CHANGELOG.md) 查看 `1.x` 的 Change Log。

# v1.x

去 [GitHub](https://github.com/jdf2e/nutui-react/blob/1.x-stable/CHANGELOG.md) 查看 `1.x` 的 Change Log。
