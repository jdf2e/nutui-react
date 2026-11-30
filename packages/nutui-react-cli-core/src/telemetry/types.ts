export const NUTUI_SKILL_NAMES = [
  'nutui-react',
  'nutui-react-v3-to-v4',
  'nutui-react-to-taro',
  'nutui-react-taro',
  'nutui-react-taro-v3-to-v4',
] as const

export type NutuiSkillName = (typeof NUTUI_SKILL_NAMES)[number]
export type NutuiPlatform = 'h5' | 'taro'
export type UsageStatus = 'success' | 'failed'
const CLI_COMMANDS = [
  'list',
  'info',
  'doc',
  'demo',
  'token',
  'migrate',
  'diff',
] as const
export type CliCommand = (typeof CLI_COMMANDS)[number]

interface UsageEventBase {
  platform: NutuiPlatform
  status: UsageStatus
  errorCode?: string
}

export interface CliUsageEvent extends UsageEventBase {
  kind: 'cli'
  command: CliCommand
  binName: string
  skill: NutuiSkillName | 'unknown'
  cliVersion: string
  exitCode: number
}

export interface McpUsageEvent extends UsageEventBase {
  kind: 'mcp'
  name: string
  serverName: string
}

export type UsageEvent = CliUsageEvent | McpUsageEvent
export type UsageReporter = (event: UsageEvent) => void

export interface ExecFileOptions {
  cwd?: string
  timeout: number
}

export type ExecFile = (
  file: string,
  args: string[],
  options: ExecFileOptions
) => Promise<{ stdout: string; stderr: string }>

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0
}

export function isNutuiSkillName(value: unknown): value is NutuiSkillName {
  return NUTUI_SKILL_NAMES.some((name) => name === value)
}

function isPlatform(value: unknown): value is NutuiPlatform {
  return value === 'h5' || value === 'taro'
}

function isStatus(value: unknown): value is UsageStatus {
  return value === 'success' || value === 'failed'
}

function isCliCommand(value: unknown): value is CliCommand {
  return CLI_COMMANDS.some((command) => command === value)
}

function parseBase(value: Record<string, unknown>) {
  if (!isPlatform(value.platform) || !isStatus(value.status)) return null
  if (value.errorCode !== undefined && typeof value.errorCode !== 'string') {
    return null
  }
  return {
    platform: value.platform,
    status: value.status,
    ...(typeof value.errorCode === 'string'
      ? { errorCode: value.errorCode }
      : {}),
  }
}

export function parseUsageEvent(value: unknown): UsageEvent | null {
  if (!isRecord(value)) return null
  const base = parseBase(value)
  if (!base) return null

  if (value.kind === 'cli') {
    if (
      !isCliCommand(value.command) ||
      !isNonEmptyString(value.binName) ||
      !isNonEmptyString(value.cliVersion) ||
      typeof value.exitCode !== 'number' ||
      !Number.isInteger(value.exitCode) ||
      (value.skill !== 'unknown' && !isNutuiSkillName(value.skill))
    ) {
      return null
    }
    return {
      ...base,
      kind: 'cli',
      command: value.command,
      binName: value.binName,
      skill: value.skill,
      cliVersion: value.cliVersion,
      exitCode: value.exitCode,
    }
  }

  if (value.kind === 'mcp') {
    if (!isNonEmptyString(value.name) || !isNonEmptyString(value.serverName)) {
      return null
    }
    return {
      ...base,
      kind: 'mcp',
      name: value.name,
      serverName: value.serverName,
    }
  }

  return null
}
