import type { CliConfig } from '../config.js'
import { recordUsage } from './index.js'
import {
  isNutuiSkillName,
  type CliCommand,
  type UsageReporter,
} from './types.js'

function errorCode(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    if (typeof error.code === 'string' || typeof error.code === 'number') {
      return String(error.code).slice(0, 100)
    }
  }
  return 'UNKNOWN'
}

interface CliInstrumentation {
  config: CliConfig
  command: CliCommand
  skill: unknown
  run: () => void
  report?: UsageReporter
}

export function runWithCliUsage(options: CliInstrumentation): void {
  const report = options.report ?? recordUsage
  const skill = isNutuiSkillName(options.skill) ? options.skill : 'unknown'
  let reported = false

  const reportOnce = (
    status: 'success' | 'failed',
    code: number,
    codeName?: string
  ) => {
    if (reported) return
    reported = true
    try {
      report({
        kind: 'cli',
        command: options.command,
        binName: options.config.binName,
        platform: options.config.platform,
        skill,
        cliVersion: options.config.version,
        status,
        exitCode: code,
        ...(codeName ? { errorCode: codeName } : {}),
      })
    } catch {
      // 测试或自定义 reporter 同样不能影响业务命令。
    }
  }

  const onExit = (code: number) => {
    reportOnce(
      code === 0 ? 'success' : 'failed',
      code,
      code === 0 ? undefined : 'EXIT_CODE'
    )
  }
  process.once('exit', onExit)

  try {
    options.run()
    process.removeListener('exit', onExit)
    const code = typeof process.exitCode === 'number' ? process.exitCode : 0
    reportOnce(
      code === 0 ? 'success' : 'failed',
      code,
      code === 0 ? undefined : 'EXIT_CODE'
    )
  } catch (error) {
    process.removeListener('exit', onExit)
    reportOnce('failed', 1, errorCode(error))
    throw error
  }
}

interface McpInstrumentation<T> {
  config: CliConfig
  name: string
  run: () => Promise<T>
  report?: UsageReporter
}

export async function runWithMcpUsage<T>(
  options: McpInstrumentation<T>
): Promise<T> {
  const report = options.report ?? recordUsage
  const reportOnce = (status: 'success' | 'failed', codeName?: string) => {
    try {
      report({
        kind: 'mcp',
        name: options.name,
        platform: options.config.platform,
        serverName: options.config.mcp.serverName,
        status,
        ...(codeName ? { errorCode: codeName } : {}),
      })
    } catch {
      // 埋点不能改变 MCP 响应。
    }
  }

  try {
    const result = await options.run()
    const failed =
      typeof result === 'object' &&
      result !== null &&
      'isError' in result &&
      result.isError === true
    reportOnce(failed ? 'failed' : 'success', failed ? 'TOOL_ERROR' : undefined)
    return result
  } catch (error) {
    reportOnce('failed', errorCode(error))
    throw error
  }
}
