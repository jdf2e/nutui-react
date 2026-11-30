# Changelog

本包版本号自 `4.0.0` 起与组件包 `@nutui/nutui-react` 对齐,便于未来支持多版本查询。

## v4.2.0

`2026-11-29`

- feat: 新增内部 CLI / MCP 使用统计,外部环境不安装内部 SDK、不创建缓存、不发起上报请求。
- feat: 为随包 Skills 的 CLI 调用补充 `--skill` 来源参数,支持区分多个 Skill 的实际使用情况。
- fix: Windows 环境通过 Node 执行 npm JavaScript 入口,避免 `execFile` 无法启动 `npm.cmd`。
- fix: 校验 workspace 成员关系并保留普通项目的配置查找,避免子包触发 `ENOWORKSPACES` 或误用祖先配置。
- fix: SDK 刷新失败后记录检查时间并回退到已有缓存,退避状态写入失败不影响缓存使用。
- feat: 支持通过 `DO_NOT_TRACK` 完全退出使用统计,并在 `CI` 环境下自动跳过。
- fix: registry 检测兼容 HTTP / HTTPS,SDK 安装统一使用固定 HTTPS tarball、版本和 SHA512 完整性校验。
- fix: 未知 `--skill` 值按 `unknown` 处理,避免新版 Skills 与旧版 CLI 组合时命令失败。
- fix: registry 配置查询超时放宽到 3 秒,降低 Windows 和冷启动环境下的事件丢失。
- perf: registry 检测结果按项目缓存 24 小时,同一进程串行投递事件,避免重复启动 node 和 npm。
- docs: Skill 版本检查改为每个 Agent 会话一次,旧版 CLI 省略 `--skill` 后继续任务。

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
