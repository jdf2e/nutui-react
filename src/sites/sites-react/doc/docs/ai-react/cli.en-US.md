# CLI

This guide explains how to use `@nutui/nutui-react-cli` to query NutUI-React component knowledge from the command line.

## What is the NutUI-React CLI?

[@nutui/nutui-react-cli](https://www.npmjs.com/package/@nutui/nutui-react-cli) is an **offline knowledge-query CLI for NutUI-React**, built for AI coding. It bundles component props, docs, demos, and Design Tokens with the package, so AI coding assistants (Claude Code / Cursor / Copilot, etc.) can _look up_ APIs instead of _guessing_ them — eliminating API hallucinations at the source.

## Highlights

- **Fully offline, zero API key** — Component metadata, docs, and demos are bundled at build time. Once installed, queries run locally in milliseconds with no network requests and no latency.
- **Multi-version snapshots** — Bundles offline snapshots of multiple major versions (v3 / v4). Use `--nutui-version` to query the exact API of any version; when omitted, the CLI auto-detects the version your project uses.
- **Structured output** — Every command supports `--format json` for agents to parse directly, instead of regex-matching text.
- **Smart correction** — Component names are case-insensitive; typed `Buttn`? The CLI suggests `Button` based on edit distance rather than just erroring out.
- **Bilingual docs** — The `doc` command supports `--lang zh|en` to switch between Chinese and English.

## Usage tracking and privacy

The CLI reports usage events through the internal channel only when the npm registry is `http://registry.m.jd.com/` or `https://registry.m.jd.com/`. Public and other private registries do not install the SDK or trigger reporting. Registry detection results are cached locally for 24 hours. A cached external result prevents new telemetry workers from starting. The SDK is pinned to `v0.0.78` and installed from an HTTPS tarball with SHA512 integrity verification instead of `@latest`.

Events include the developer identity, host Agent, and session traceId resolved by the SDK. Identity resolution reads `erpNo` from `~/.ttt/auth.json`, then falls back to `git user.name`, `USER` / `USERNAME`, and `xn_testdev_ci`. Events do not include raw user input or project source code.

Set `DO_NOT_TRACK=1` to opt out completely. The main process will not create a telemetry worker. Reporting is also skipped when `CI=true`. The values `0`, `false`, `no`, and `off` do not enable these flags.

```bash
DO_NOT_TRACK=1 nutui-react info Button
```

## Install

```bash
npm install -g @nutui/nutui-react-cli
```

Requires Node.js `>=18.12.0`. You can also skip the install and invoke it via `npx` (recommended, always uses the latest version):

```bash
npx @nutui/nutui-react-cli list
npx @nutui/nutui-react-cli info Button
```

After a global install, use the `nutui-react` command:

```bash
nutui-react info Button --format json
```

## Quick start

```bash
nutui-react list                     # List all components (by category)
nutui-react list --category feedback # Filter by category
nutui-react info Button              # Props table (prop / desc / type / default)
nutui-react doc Button               # Full Markdown docs (Chinese by default)
nutui-react doc Button --lang en     # English docs
nutui-react demo Button              # List all H5 demo names for the component
nutui-react demo Button demo1        # View a demo's source
nutui-react token                    # Global Design Tokens
nutui-react token Button             # Component-level Design Tokens
nutui-react --nv 3.1.0 info Button   # Query a specific NutUI version's API (auto-detected if omitted)
nutui-react migrate 3 4 --apply ./src # Scan a project and generate v3 → v4 migration guidance
nutui-react diff 3 4 Empty           # Compare Empty props between v3 and v4
nutui-react mcp                      # Start a local MCP server for IDE integration
```

## Commands

| Command | Description |
| --- | --- |
| `nutui-react list [--category <enName>]` | List all components (name / Chinese name / category / version); filter by category enName (e.g. `base` / `feedback`) |
| `nutui-react info <Component>` | Component props table, grouped by table (prop / desc / type / default) |
| `nutui-react doc <Component> [--lang zh\|en]` | Full component Markdown docs (Chinese by default) |
| `nutui-react demo <Component> [name]` | Omit `name` to list all demos; pass `name` (e.g. `demo1`) for source |
| `nutui-react token [Component]` | Design Tokens; omit the component name to list global tokens |
| `nutui-react migrate [from] [to]` | Print a major-version migration guide (defaults to `3 4`); use `--component <Component>` for one component or `--apply <dir>` to scan a project and generate migration guidance |
| `nutui-react diff <v1> <v2> [Component]` | Compare two version snapshots for added, removed, type-changed, and default-changed props |
| `nutui-react mcp` | Start a local MCP server (stdio) for Claude Code / Cursor / VS Code / Codex IDE integration |

When a component name isn't found, the CLI returns a "did you mean" suggestion (e.g. `Buttn` → `Button`) — use it to correct the name rather than guessing.

## Global flags

| Flag | Description | Default |
| --- | --- | --- |
| `--format, -f <text\|json>` | Output format; agents should prefer `json` | `text` |
| `--nutui-version, --nv <version>` | Target NutUI version (e.g. `3`, `3.1.0`, `4.0.0-beta.7`) | Auto-detected |
| `--lang, -l <zh\|en>` | Doc language (for `doc` / `mcp`) | `zh` |
| `--help, -h` | Show help | - |
| `--version, -v` | Print the CLI's own version (not the NutUI version) | - |

## Multi-version

The CLI bundles offline snapshots of multiple NutUI major versions (currently `v3.0.20`, `v3.1.0`, `v4.0.0-beta.7`), so it can answer with the right component knowledge for whichever NutUI version a machine uses. Pass `--nutui-version` (alias `--nv`) to target a version — `3`, `3.1.0`, `4.0.0-beta.7`, etc. all work:

```bash
nutui-react --nv 3.1.0 info Button      # Button props in 3.1.0
nutui-react --nv 3 list                 # latest v3 snapshot
nutui-react --nv 4.0.0-beta.7 doc Cell
```

The target version is resolved in this order (falling through to the next step whenever a source is absent):

1. the `--nutui-version <v>` flag, if passed;
2. the installed version in the project's `node_modules/@nutui/nutui-react/package.json`;
3. the `dependencies` / `devDependencies` / `peerDependencies` declaration in the project's `package.json` (handles `^3.1.0`, `~3.1.0`, etc.);
4. a fallback to the default major version (`v4`) latest.

Version routing is `major.minor`-grained: a request for `3.0.5` lands on the highest patch snapshot of that minor series, `v3.0.20`; a minor higher than any available falls back to the nearest older minor of that major. Every query reports the resolved version and its source (the header in `text` output, the `_meta` field in `json` output).

> When the version can be inferred from the project, prefer not passing `--nutui-version` and let the CLI detect it. The `-v / --version` semantics stay unchanged — it still prints the CLI's own version.

## Migrate from v3 to v4

Both `migrate` and `diff` use offline data shipped with the CLI, but they answer different questions:

- `migrate` reads the official migration guide and covers the reasoning and required edits, including styles, CSS class names, and Design Tokens that are not represented in props tables.
- `diff` compares two version snapshots and precisely reports added, removed, type-changed, and default-changed props.

Scan the project first, then inspect each affected component:

```bash
nutui-react migrate 3 4 --apply ./src --format json
nutui-react migrate 3 4 --component Empty --format json
nutui-react diff 3 4 Empty --format json
```

`--apply` only scans source files and outputs migration steps for the components actually used; it **does not modify files**. In `text` output this includes an extra agent-instruction block ("给代码 Agent 的指令"); `json` output does not include that prose block — instead, `matchedComponents` identifies components to update and `componentsWithoutBreakingChanges` lists used components with no breaking change recorded in the current migration guide, alongside `steps` (the raw per-component migration guide text) that an agent prompt would summarize.

Install the [nutui-react-v3-to-v4 Skill](/#/en-US/ai/skill) for an agent-guided workflow covering dependency upgrades, inventory, component-by-component edits, build checks, and visual verification.

## Usage with AI tools

The CLI package ships with Skills that follow the [Agent Skills](https://github.com/vercel-labs/skills) spec. They cover both component development and v3 → v4 upgrades, guiding the agent to call the right command at the right time.

Install into the current project (directly from the GitHub repo):

```bash
npx skills add jdf2e/nutui-react --skill nutui-react
```

Once installed, the agent automatically follows the "look up first, then write" workflow when it encounters NutUI-React tasks. Compatible with Claude Code / Cursor / VS Code / Codex and any agent that supports the skills protocol.

If your IDE supports MCP, the CLI can also run as an MCP server, registering the same capabilities as IDE-native tools. See the [MCP Server](/#/en-US/ai/mcp) guide.

## Learn more

- [Skill](/#/en-US/ai/skill)
- [MCP Server](/#/en-US/ai/mcp)
- [LLMs.txt](/#/en-US/ai/llms)
- [For Agents](/#/en-US/ai/for-agents)
