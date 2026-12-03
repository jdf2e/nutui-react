---
name: release-cli
description: 快速发布 @nutui/nutui-react-cli 与 @nutui/nutui-react-taro-cli：校验构建、更新版本号、提交并触发 release-cli.yml（Tag 或 workflow_dispatch）完成 npm 发版与结果核验。
---

# Release NutUI React CLI

用于快速发布以下两个 CLI 包（支持单发或双发）：

- `@nutui/nutui-react-cli`（`packages/nutui-react-cli`）
- `@nutui/nutui-react-taro-cli`（`packages/nutui-react-taro-cli`）

依赖的 CI 工作流：`.github/workflows/release-cli.yml`（基于 GitHub OIDC Trusted Publishing）。

## 执行流程

### 1. 确认发版参数

在改动文件前，先确认以下信息（用户未指定时给出默认值并确认）：

- **发布范围**：`both`（默认，两个包同步发版）/ `h5`（仅 `nutui-react-cli`）/ `taro`（仅 `nutui-react-taro-cli`）
- **目标版本号**：先读取两个 `package.json` 的当前 `version`，以及 npm 线上最新版本（`npm view @nutui/nutui-react-cli version`、`npm view @nutui/nutui-react-taro-cli version`），确定新版本号（例如 patch/minor/beta）。
- **dist-tag**：默认 `auto`（版本号含 `-` 如 `4.2.1-beta.0` 发 `beta`，否则发 `latest`）。
- **触发方式**：
  - **方式 A（推荐，Tag 自动触发）**：提交版本号改动 → 推送分支 → 打并推送 `cli-v<version>` tag，自动触发 `release-cli.yml` 发布双包。
  - **方式 B（手动 workflow_dispatch）**：提交并推送分支后，通过 `gh workflow run release-cli.yml` 或 GitHub Actions 页面手动选择 `packages` 与 `dist_tag` 触发。

### 2. 发版前本地校验

在仓库根目录执行构建与类型检查，确保两个包（或指定包）可正常编译：

```bash
pnpm --filter @nutui/nutui-react-cli run typecheck
pnpm --filter @nutui/nutui-react-cli run build
pnpm --filter @nutui/nutui-react-taro-cli run typecheck
pnpm --filter @nutui/nutui-react-taro-cli run build
```

> 若只发布其中一个包，仅校验对应包即可。

### 3. 更新版本号并提交

1. 修改目标包的 `package.json` 中 `"version"` 字段：
   - `packages/nutui-react-cli/package.json`
   - `packages/nutui-react-taro-cli/package.json`
2. 仅暂存本次发版涉及的 `package.json`（不要顺带提交无关的未暂存改动），提交并推送当前分支：

```bash
git add packages/nutui-react-cli/package.json packages/nutui-react-taro-cli/package.json
git commit -m "chore(cli): release v<version>"
git push origin HEAD
```

### 4. 触发 CI 发版

- **方式 A（Tag 触发，发布双包）**：

```bash
git tag cli-v<version>
git push origin cli-v<version>
```

- **方式 B（手动触发，支持单包或指定 dist-tag）**：

```bash
gh workflow run release-cli.yml \
  --ref "$(git branch --show-current)" \
  -f packages=<both|h5|taro> \
  -f dist_tag=<auto|latest|beta>
```

若本机未登录 `gh`，提示用户前往 GitHub Actions → **Release CLI** → **Run workflow** 手动触发。

### 5. 发版后核验

等待工作流完成后，检查 npm 线上版本与 dist-tag：

```bash
npm view @nutui/nutui-react-cli dist-tags
npm view @nutui/nutui-react-taro-cli dist-tags
```

## 常见问题排查

- **Publish 阶段报 `ENEEDAUTH` / OIDC 鉴权失败**：检查 npmjs.com 上 `@nutui/nutui-react-cli` 与 `@nutui/nutui-react-taro-cli` 的 **Settings → Trusted Publisher** 是否已配置：
  - Organization / User: `jdf2e`
  - Repository: `nutui-react`
  - Workflow filename: `release-cli.yml`
  - Environment: 留空
- **其中一个包成功、另一个失败**：`release-cli.yml` 已内置版本存在检查，修复后直接 **Re-run failed jobs**，已发布的包会自动跳过。
