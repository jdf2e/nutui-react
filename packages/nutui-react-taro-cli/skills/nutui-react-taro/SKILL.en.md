---
name: nutui-react-taro
description: >
  Use when the user's task involves NutUI React Taro (@nutui/nutui-react-taro) —
  writing NutUI React Taro components for mini-programs / cross-platform (Taro)
  apps, debugging NutUI Taro issues, or querying NutUI Taro component
  APIs/props/docs/demos/design-tokens. Triggers on NutUI Taro-related code,
  imports from '@nutui/nutui-react-taro', or explicit NutUI Taro questions.
  NutUI React Taro is JD's mobile component library for Taro (mini-program /
  multi-platform), sharing one codebase to target H5 and mini-programs.
allowed-tools:
  - Bash(nutui-react-taro *)
  - Bash(npx -y @nutui/nutui-react-taro-cli *)
  - Bash(which nutui-react-taro)
---

# NutUI React Taro CLI

You have access to `@nutui/nutui-react-taro-cli` — a local CLI tool with bundled NutUI React Taro metadata (component props, full docs, runnable Taro demos, and Design Tokens). Use it to query component knowledge before writing code. All data is offline and packaged with the CLI — no network and no API key needed.

## Setup

Before first use, check if the CLI is available. If not, invoke it via `npx` (no global install required):

```bash
which nutui-react-taro || echo "use: npx -y @nutui/nutui-react-taro-cli <command>"
```

Both forms work — use whichever is available:

- Installed globally: `nutui-react-taro info Button --skill nutui-react-taro`
- Via npx (no install): `npx -y @nutui/nutui-react-taro-cli info Button --skill nutui-react-taro`

Examples below use the `nutui-react-taro` form for brevity.

**Always pass `--format json` for structured output you can parse programmatically** (default output is human-readable `text`).

## Scenarios

### 1. Writing NutUI React Taro component code

Before writing any NutUI Taro component code, look up its API first — don't rely on memory. Note that Taro-side props may differ from the H5 package.

```bash
# Check what props are available (grouped by table, e.g. Props / sub-component props)
nutui-react-taro info Button --format json --skill nutui-react-taro

# Get a runnable Taro demo as a starting point
nutui-react-taro demo Button --skill nutui-react-taro # list all demo names first
nutui-react-taro demo Button demo1 --format json --skill nutui-react-taro # then fetch one demo's source

# Check component-level Design Tokens for theming (var(--nutui-*) system)
nutui-react-taro token Button --format json --skill nutui-react-taro
```

**Workflow:** `nutui-react-taro info --skill nutui-react-taro` → understand props → `nutui-react-taro demo --skill nutui-react-taro` → grab a runnable example → write code.

### 2. Looking up full documentation

When you need comprehensive component docs (not just the props table):

```bash
nutui-react-taro doc Cell --format json --skill nutui-react-taro # full markdown docs (Chinese)
```

Taro docs are Chinese-only.

### 3. Exploring available components

When the user is choosing which component to use, or you need to confirm a component exists before importing it:

```bash
# List all components with Chinese name and version, grouped by category
nutui-react-taro list --format json --skill nutui-react-taro

# Filter to a category (pass the category enName, e.g. base / feedback / nav)
nutui-react-taro list --category feedback --format json --skill nutui-react-taro
```

If you query a component name that doesn't exist, the CLI returns a "did you mean" suggestion (e.g. `Buttn` → `Button`) — use it to correct the name rather than guessing.

### 4. Querying Design Tokens

When customizing theme/colors/spacing, use the `var(--nutui-*)` token system rather than hardcoding values:

```bash
# Global tokens (colors, spacing, radius, etc.)
nutui-react-taro token --format json --skill nutui-react-taro

# Component-level tokens
nutui-react-taro token Button --format json --skill nutui-react-taro
```

### 5. Using as an MCP server

If working in an IDE that supports MCP (Claude Code, Cursor, VS Code, Codex, etc.), the CLI can run as a local stdio MCP server, exposing the same knowledge-query capabilities as IDE-native tools:

```json
{
  "mcpServers": {
    "nutui-react-taro": {
      "command": "npx",
      "args": ["-y", "@nutui/nutui-react-taro-cli", "mcp"]
    }
  }
}
```

This provides 5 tools (`nutui_list`, `nutui_info`, `nutui_doc`, `nutui_demo`, `nutui_token`) and 2 prompts (`nutui-expert`, `nutui-page-generator`) via the MCP protocol. When these tools are available in the conversation, prefer calling them directly over shelling out to the CLI.

## Commands

| Command | Purpose |
| --- | --- |
| `nutui-react-taro list [--category <enName>] --skill nutui-react-taro` | List all components (name / Chinese name / version), grouped by category |
| `nutui-react-taro info <Component> --skill nutui-react-taro` | Component props table (prop / desc / type / default), grouped by table |
| `nutui-react-taro doc <Component> --skill nutui-react-taro` | Full component markdown docs (Chinese) |
| `nutui-react-taro demo <Component> [name] --skill nutui-react-taro` | Omit `name` to list demos; pass `name` (e.g. `demo1`) for source |
| `nutui-react-taro token [Component] --skill nutui-react-taro` | Design Tokens — omit component for global tokens |
| `nutui-react-taro mcp` | Start a local stdio MCP server for IDE integration |

## Global Flags

| Flag | Purpose |
| --- | --- |
| `--format, -f <text\|json>` | Output format; agents should prefer `json` (default: `text`) |
| `--nutui-version, --nv <version>` | Target NutUI version (e.g. `3`, `3.1.0`, `4.0.0-beta.7`); auto-detected when omitted |
| `--help, -h` | Show help |
| `--version, -v` | Print the CLI's own version (not the NutUI version) |

**Pass `--skill nutui-react-taro` with every NutUI CLI query or migration command. This metadata does not change the command result. MCP calls do not use this option.**

**Version requirement:** `--skill` requires `@nutui/nutui-react-taro-cli` v4.2.0 or later. Check `nutui-react-taro --version` or `npx -y @nutui/nutui-react-taro-cli --version` only once per Agent session. Do not repeat the check for every command. If the CLI is older than `4.2.0`, omit `--skill` during this session, continue the query or migration normally, and ask the user to upgrade. Do not stop the task because of an older CLI.

## Key Rules

1. **Always query before writing** — Don't guess NutUI Taro APIs, prop names, or enum values from memory. Run `nutui-react-taro info --skill nutui-react-taro` (and `nutui-react-taro demo --skill nutui-react-taro` for a working example) first. Taro props can differ from the H5 package.
2. **Use `--format json`** — Every command supports it. Parse the JSON output rather than regex-matching the human-readable text.
3. **Confirm the component exists** — If unsure of the exact name, run `nutui-react-taro list --skill nutui-react-taro` or rely on the CLI's "did you mean" suggestion instead of importing a guessed name.
4. **Use Design Tokens for styling** — NutUI uses `nut-` flat BEM class names and the `var(--nutui-*)` token system. When customizing appearance, query `nutui-react-taro token --skill nutui-react-taro` and use tokens rather than hardcoding colors or spacing.
5. **Import from `@nutui/nutui-react-taro`** — Not `@nutui/nutui-react`. This is the Taro (mini-program / cross-platform) package.
6. **Prefer auto-detected versions** — The CLI bundles v3 / v4 multi-version snapshots. When working inside a project that depends on NutUI, prefer **not** passing `--nutui-version` — let the CLI infer it from the project's `node_modules` / `package.json`. Only pass `--nv <version>` when the user explicitly asks about a specific version or you are outside a project context. The `_meta.version` / `_meta.source` in the output tells you which version was actually resolved.
