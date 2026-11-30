import { afterEach, describe, expect, it, vi } from 'vitest'
import { runWithCliUsage, runWithMcpUsage } from '../telemetry/instrument.js'
import { toTrackInput } from '../telemetry/reporter.js'
import type { UsageEvent } from '../telemetry/types.js'
import { createTelemetryConfig } from './telemetry-test-utils.js'

afterEach(() => {
  process.exitCode = 0
})

describe('CLI usage instrumentation', () => {
  it('reports a successful command without changing its behavior', () => {
    const events: UsageEvent[] = []
    const run = vi.fn()
    runWithCliUsage({
      config: createTelemetryConfig(),
      command: 'info',
      skill: 'nutui-react',
      run,
      report: (event) => events.push(event),
    })
    expect(run).toHaveBeenCalledOnce()
    expect(events).toEqual([
      {
        kind: 'cli',
        command: 'info',
        binName: 'nutui-react',
        platform: 'h5',
        skill: 'nutui-react',
        cliVersion: '4.1.0',
        status: 'success',
        exitCode: 0,
      },
    ])
  })

  it('maps a nonzero process exitCode to a failed event', () => {
    const events: UsageEvent[] = []
    process.exitCode = 1
    runWithCliUsage({
      config: createTelemetryConfig(),
      command: 'demo',
      skill: undefined,
      run: () => {},
      report: (event) => events.push(event),
    })
    expect(events[0]).toMatchObject({
      skill: 'unknown',
      status: 'failed',
      exitCode: 1,
      errorCode: 'EXIT_CODE',
    })
  })

  it('reports a sanitized thrown error and rethrows the original error', () => {
    const events: UsageEvent[] = []
    const failure = Object.assign(new Error('private message'), {
      code: 'E_COMPONENT',
    })
    expect(() =>
      runWithCliUsage({
        config: createTelemetryConfig('taro'),
        command: 'diff',
        skill: 'nutui-react-taro-v3-to-v4',
        run: () => {
          throw failure
        },
        report: (event) => events.push(event),
      })
    ).toThrow(failure)
    expect(events[0]).toMatchObject({
      platform: 'taro',
      status: 'failed',
      exitCode: 1,
      errorCode: 'E_COMPONENT',
    })
    expect(events[0]).not.toHaveProperty('message')
  })
})

describe('MCP usage instrumentation', () => {
  it('returns the original result and maps a structured error to failed', async () => {
    const events: UsageEvent[] = []
    const result = { content: [], isError: true }
    await expect(
      runWithMcpUsage({
        config: createTelemetryConfig('taro'),
        name: 'nutui_info',
        run: async () => result,
        report: (event) => events.push(event),
      })
    ).resolves.toBe(result)
    expect(events[0]).toMatchObject({
      kind: 'mcp',
      name: 'nutui_info',
      serverName: 'nutui-react-taro',
      platform: 'taro',
      status: 'failed',
      errorCode: 'TOOL_ERROR',
    })
  })

  it('reports a thrown failure once and preserves the rejection', async () => {
    const events: UsageEvent[] = []
    const failure = new Error('failure')
    await expect(
      runWithMcpUsage({
        config: createTelemetryConfig(),
        name: 'nutui_doc',
        run: async () => {
          throw failure
        },
        report: (event) => events.push(event),
      })
    ).rejects.toBe(failure)
    expect(events).toHaveLength(1)
    expect(events[0]).toMatchObject({ status: 'failed', errorCode: 'UNKNOWN' })
  })
})

describe('track input', () => {
  it('uses dongweb-plugin and a full CLI command name', () => {
    const input = toTrackInput({
      kind: 'cli',
      command: 'info',
      binName: 'nutui-react-taro',
      platform: 'taro',
      skill: 'nutui-react-taro',
      cliVersion: '4.1.0',
      status: 'success',
      exitCode: 0,
    })
    expect(input).toEqual({
      type: 'cli_command',
      name: 'nutui-react-taro info',
      carrier: 'dongweb-plugin',
      extensions: {
        platform: 'taro',
        skill: 'nutui-react-taro',
        cliVersion: '4.1.0',
        status: 'success',
        exitCode: 0,
      },
    })
  })

  it('marks MCP skill attribution as unknown', () => {
    const input = toTrackInput({
      kind: 'mcp',
      name: 'nutui_info',
      platform: 'h5',
      serverName: 'nutui-react',
      status: 'success',
    })
    expect(input).toMatchObject({
      type: 'mcp_tool_call',
      name: 'nutui_info',
      carrier: 'dongweb-plugin',
      extensions: { skill: 'unknown', platform: 'h5', status: 'success' },
    })
  })
})
