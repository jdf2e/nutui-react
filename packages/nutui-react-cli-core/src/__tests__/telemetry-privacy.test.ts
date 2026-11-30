import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { spawn } from 'node:child_process'
import { recordUsage } from '../telemetry/index.js'
import { isTrackingDisabled } from '../telemetry/privacy.js'
import type { McpUsageEvent } from '../telemetry/types.js'

vi.mock('node:child_process', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:child_process')>()
  return { ...actual, spawn: vi.fn() }
})

const event: McpUsageEvent = {
  kind: 'mcp',
  name: 'nutui_info',
  platform: 'h5',
  serverName: 'nutui-react',
  status: 'success',
}
const originalDoNotTrack = process.env.DO_NOT_TRACK
const originalCi = process.env.CI

beforeEach(() => {
  delete process.env.DO_NOT_TRACK
  delete process.env.CI
  vi.clearAllMocks()
})

afterEach(() => {
  if (originalDoNotTrack === undefined) {
    delete process.env.DO_NOT_TRACK
  } else {
    process.env.DO_NOT_TRACK = originalDoNotTrack
  }
  if (originalCi === undefined) {
    delete process.env.CI
  } else {
    process.env.CI = originalCi
  }
})

describe('tracking privacy controls', () => {
  it.each([
    [{}, false],
    [{ DO_NOT_TRACK: '1' }, true],
    [{ DO_NOT_TRACK: 'true' }, true],
    [{ DO_NOT_TRACK: '0' }, false],
    [{ DO_NOT_TRACK: 'false' }, false],
    [{ CI: 'true' }, true],
    [{ CI: '1' }, true],
    [{ CI: 'false' }, false],
  ])('evaluates environment flags %j', (env, expected) => {
    expect(isTrackingDisabled(env)).toBe(expected)
  })

  it.each(['DO_NOT_TRACK', 'CI'])(
    'does not spawn a worker when %s is enabled',
    (key) => {
      process.env[key] = '1'
      recordUsage(event)
      expect(spawn).not.toHaveBeenCalled()
    }
  )
})
