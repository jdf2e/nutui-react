# Changelog

本包版本号自 `4.0.0` 起与组件包 `@nutui/nutui-react` 对齐,便于未来支持多版本查询。

## v4.2.0

`2026-11-29`

- feat: 新增内部 CLI / MCP 使用统计,兼容 HTTP / HTTPS registry、workspace 成员配置和普通项目配置查找,外部环境不安装 SDK 或发起上报。
- feat: 使用独立 worker 串行投递事件,registry 检测结果按项目缓存 24 小时,配置查询超时为 3 秒,Windows 通过 Node 执行 npm。
- feat: SDK 固定为 `0.0.78`,通过 HTTPS tarball 和 SHA512 完整性校验安装,刷新失败时回退到已有缓存并退避。
- feat: 支持通过 `DO_NOT_TRACK` 完全退出使用统计,并在 `CI` 环境下自动跳过,公开身份字段和退出方式。
- feat: 为随包 Skills 的 CLI 调用补充 `--skill` 来源参数,未知值按 `unknown` 处理,版本检查每个 Agent 会话一次,旧版 CLI 省略参数后继续任务。

## v4.1.0

`2026-09-04`

- feat: 新增多版本知识查询能力
- feat: 新增 v3 -> v4 迁移的能力

## v4.0.0

`2026-08-21`

- :sparkles: 版本号对齐 `@nutui/nutui-react`(此前为独立的 `0.1.x`),同一大版本的 CLI 与组件库保持一致,为未来多版本支持奠定基础。
- :sparkles: 离线知识查询 CLI:`list` / `info` / `doc` / `demo` / `token`,元数据随包分发,无需网络与 API Key。
- :sparkles: 内置 stdio MCP Server(`mcp` 命令),暴露 5 个工具与 2 个 prompt,供 Claude Code / Cursor / VS Code / Codex 等 IDE 集成。
- :sparkles: 随包分发 Skill:`nutui-react`(编写 / 调试 NutUI React 代码时查询组件知识)、`nutui-react-to-taro`(将 H5 代码迁移到 Taro)。
- :sparkles: 每个 Skill 补充 `metadata.json`,声明版本、兼容性、触发词等元信息。
