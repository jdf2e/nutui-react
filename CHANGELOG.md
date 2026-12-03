# v4.0.0-beta.15

`2026-12-03`

- 🏡 chore(ci): add github-copilot-hub patrol tool and upgrade CI quality gate (#3605)
- 🤖 ci(release): 发布时直接创建 GitHub Release，移除 realease-tag.yml
- 🤖 ci(workflow): 对齐 Release 与 Release Beta 的分支门禁发布流程
- :sparkles: feat(cli): 增加内部使用统计 (#3618)
- :sparkles: feat(navbar): support liquid-glass material and themed skinning (#3610)
- :sparkles: Feat/agent ready cli (#3609)
- :sparkles: feat(cli): 支持 --dense 极简模式、init 初始化命令与 demo intent 意图搜索，并同步更新 Agent 文档 (#3606)
- :bug: fix(input): native height auto for taro h5 global css conflict (#3622)
- :bug: fix(range): keep rounded release values within current bounds (#3612)
- :bug: fix(navbar): optimize demo title layout and capsule shrink behavior
- :bug: fix(calendar): pass previous year for December padding days in January (#3580) (#3604)

# v4.0.0

`2026-11-20`

- :sparkles: feat(tabs): 移除 Tabs 组件的 direction 属性，支持水平布局 (#3602)
- :sparkles: feat(noticebar): 补齐圆角描边并新增营销与破出示例 (#3586)
- :sparkles: feat: 新增多版本知识查询与 v3→v4 迁移能力 (#3524)
- :bug: fix(countdown): 用 token 映射 JSX 替代 HTML 字符串渲染 (#3597)
- :bug: fix(Switch): 去掉叠层 transform-origin 伪类 (#3598)
- :bug: fix(swipe): 修复暗黑模式下容器白色裁切与阴影透白问题 (#3585)
- :bug: fix: 暗黑主题修复 (#3581)
- :zap: perf(tabbar): 解耦 MaterialView 并保留毛玻璃背板 (#3603)
- :zap: perf(noticebar): 精简倒计时渲染并修复多端兼容 (#3593)
- :zap: perf(progress): 组件包体优化 (#3582)
- :zap: perf: bundle size (#3576)
- 🪵 refactor(range): 简化标记样式计算和按钮包装逻辑并补齐单测 (#3601)
- 🪵 refactor(inputnumber): 使用伪元素精简分割线并补齐双端测试 (#3592)
- 🪵 refactor(pagination): 合并指示器结构并补齐双端测试 (#3594)
- 🪵 refactor(rate): 精简尺寸布局样式并补齐双端测试 (#3595)
- 🏡 chore(materialview): 将 MaterialView 组件分类调整至基础组件

# v4.0.0-beta.14

`2026-11-03`

- :sparkles: feat(actionsheet): add top horizontal swipe demo (#3571)
- :bug: fix(searchbar): 修复走查问题，调整demo样式 (#3573)
- :bug: fix(resultPage): 更新按钮样式 (#3574)
- :bug: fix(button): 更新按钮状态样式 (#3572)
- 📖 docs: 更新 v16 组件 new 标识

# v4.0.0-beta.13

`2026-11-01`

- :bug: fix(NavBar): 修复 v16 设计走查 (#3566)
- :bug: fix(Form): 修改表单标签样式 (#3567)
- :bug: fix(tabbar): align skin and browse icons (#3568)

# v4.0.0-beta.12

`2026-10-23`

- :sparkles: feat(Price): 增加切换动效 (#3558)
- :bug: fix(SearchBar): 优化demo样式(#3562)
- :bug: fix(Tabbar): 修复 V16 版本设计走查问题 (#3561)
- :bug: fix(InputNumber): 修改步进器图标大小 (#3557)
- :bug: fix: 修复 navbar V16 版本设计走查问题 (#3563)

# v4.0.0-beta.11

`2026-10-21`

- :sparkles: feat(ActionSheet): 更新文档和示例，修改弹出位置描述及添加横向滚动功能 (#3553)
- :sparkles: feat(Tag): 更新primary背景为 #ff0f23 (#3554)
- :sparkles: feat(input): 优化demo
- :bug: fix(Searchbar): 修复AI搜索demo样式
- :bug: fix: 更新icon版本解决popover箭头异常问题
- 🏡 chore: 更新MaterialView组件配置

# v4.0.0-beta.10

`2026-10-16`

- :sparkles: feat(Tabs): V16适配 (#3534)
- :sparkles: Feat/searchbar v16 (#3548)
- :sparkles: Feat tabbar v16 (#3544)
- :sparkles: Feat（NavBar）：v16适配 (#3549)
- :sparkles: feat(rate): 补充自定义评分示例 (#3551)
- :sparkles: Feat/pulltorefresh v16 (#3543)
- 🪵 refactor(Price): v16适配 (#3550)

# v4.0.0-beta.8

`2026-10-14`

- 📖 docs: 完善开源组件开发规范与PR自查清单
- :sparkles: feat(Cell): v16适配 (#3537)
- :sparkles: feat: 进度条progress组件视频进度条支持 (#3533)
- :sparkles: feat(swipe): 适配16
- :sparkles: feat(Steps): V16适配 (#3541)
- :sparkles: feat(badge): v16适配 (#3539)
- :sparkles: Feat text area 16.0 (#3538)
- :sparkles: feat(icon): 升级
- :sparkles: feat: 新增组件
- :sparkles: feat(checkbox): 代码优化,等比适配,文档补充
- :sparkles: feat(backtop): 等比适配
- :sparkles: feat(hoverbutton): cr 问题修复
- :sparkles: feat(backtop): 重构backtop,极简化组件实现
- :sparkles: feat: 升级组件变更
- :sparkles: feat: icon 升级到 16
- :sparkles: feat(ActionSheet): V16适配 (#3526)
- :sparkles: feat: nutui-react/taro Skill 优化 (#3509)
- :sparkles: Feat input 16.0 (#3520)
- :bug: Fix input demo (#3545)
- :bug: fix: 修改表单样式 (#3540)
- :bug: fix(checkbox): 类型修改
- :bug: fix: 等比
- :bug: fix(switch): 修复等比及异常时处理,并增加demo
- :bug: fix(radio): cr 问题修复
- :bug: fix(button): 修复cr问题
- :bug: fix: 调整样式
- :bug: fix: 添加Lottie形式loading新样式 (#3531)
- 🪵 refactor(countdown): v16适配 (#3546)
- 🪵 refactor(style): 优化等比缩放机制并还原组件SCSS裸px
- 🪵 refactor(ResultPage): v16 适配 (#3493)

# v4.0.0-beta.7

`2026-08-31`

- :sparkles: Feat v16 noticebar simple (#3491)
- :bug: fix(deps): update all non-major dependencies (#3503)
- 🪵 refactor(popover): v16适配 (#3492)

# v4.0.0-beta.6

`2026-08-10`

- :sparkles: feat: 为 @nutui/nutui-react-taro 补齐 AI-Coding 能力(CLI / MCP / Skill + 站点文档) (#3500)
- :bug: fix(Cascader): preserve normalized option keys (#3501)

# v4.0.0-beta.5

`2026-07-21`

- :sparkles: feature: MCP Server + Skill (#3497)
- :sparkles: feat: 新增组件样式结构(Semantic)文档,完善面向 AI Coding 的站点接入 (#3496)
- :sparkles: feat: 新增面向 AI Coding 的 LLMs 文档生成 (#3495)

# v4.0.0-beta.4

`2026-06-18`

- 📖 docs: 更新站点版本与 v16 组件 new 标识
- 🪵 refactor(Rate): v16 适配 (#3487)
- 🪵 refactor(Empty): v16适配 (#3486)

# v4.0.0-beta.3

`2026-06-12`

- 🏡 chore(deps): update actions/setup-python action to v6 (#3477)
- :sparkles: feat(switch): 适配 v16 (#3483)
- :sparkles: feat: indicator基础升级完成 (#3480)
- :bug: fix: 解决taro版本demo变量文件重复注入导致超时的问题 (#3482)

# v4.0.0-beta.2

`2026-06-08`

- :bug: fix: 移除jmfe桥接方式 (#3479)

# v4.0.0-beta.1

`2026-06-05`

- 🤖 ci: add strict error handling and exit codes to issue resolver agent
- 📖 docs: 修订文档
- :sparkles: feat(agents): add local issue watcher daemon script
- :sparkles: feat(toast): 适配v16，增加升级v4版本的文档 (#3471)
- :sparkles: feat: inputnumber暗黑适配 (#3470)
- :sparkles: feat: inputnumber更新 (#3466)
- :sparkles: feat(checkbox): 适配v16并补充主题相关文档 (#3469)
- :sparkles: feat(radio): 适配V16 (#3468)
- :sparkles: feat(test): 单测处理 (#3467)
- :sparkles: feat(button): v16 重构+无障碍支持 (#3465)
- :bug: fix(swipe): resolve infinite re-render loop causing page freeze
- :bug: fix(datepicker): 解决时间解析为 Invalid Date 的 Bug (#3472)
- :bug: fix: conflicts
- 🪵 refactor: 添加手动触发 (#3474)
- 🪵 refactor: 添加GitHub Actions 自动化的 workflow 配置文件 (#3473)
- 💡 test(swipe): add touch interaction tests for coverage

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
