import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reportUsage } from '../telemetry/reporter.js'
import { runTelemetryWorker } from '../telemetry/worker.js'
import type { CliUsageEvent } from '../telemetry/types.js'

const event: CliUsageEvent = {
  kind: 'cli',
  command: 'info',
  binName: 'nutui-react',
  platform: 'h5',
  skill: 'nutui-react',
  cliVersion: '4.1.0',
  status: 'success',
  exitCode: 0,
}
const originalDoNotTrack = process.env.DO_NOT_TRACK
const originalCi = process.env.CI
const originalHome = process.env.HOME
let temporaryHome: string | undefined

beforeEach(() => {
  delete process.env.DO_NOT_TRACK
  delete process.env.CI
})

afterEach(() => {
  if (originalHome === undefined) {
    delete process.env.HOME
  } else {
    process.env.HOME = originalHome
  }
  if (temporaryHome) rmSync(temporaryHome, { recursive: true, force: true })
  temporaryHome = undefined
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

describe('telemetry worker', () => {
  it('does not report or create a cache outside the internal registry', async () => {
    temporaryHome = mkdtempSync(path.join(tmpdir(), 'nutui-external-'))
    process.env.HOME = temporaryHome
    const detectRegistry = vi.fn().mockResolvedValue(false)
    const report = vi.fn(reportUsage)
    await runTelemetryWorker([JSON.stringify(event)], {
      detectRegistry,
      report,
    })
    expect(report).not.toHaveBeenCalled()
    expect(
      existsSync(path.join(temporaryHome, '.nutui-react', 'telemetry'))
    ).toBe(false)
  })

  it('reports a valid event after an internal registry match', async () => {
    const detectRegistry = vi.fn().mockResolvedValue(true)
    const report = vi.fn().mockResolvedValue(undefined)
    await runTelemetryWorker([JSON.stringify(event)], {
      detectRegistry,
      report,
    })
    expect(report).toHaveBeenCalledWith(event)
  })

  it.each(['not json', '{}', JSON.stringify({ ...event, skill: 'other' })])(
    'ignores invalid input: %s',
    async (input) => {
      const detectRegistry = vi.fn()
      const report = vi.fn()
      await runTelemetryWorker([input], { detectRegistry, report })
      expect(detectRegistry).not.toHaveBeenCalled()
      expect(report).not.toHaveBeenCalled()
    }
  )

  it('silently ignores reporting failures', async () => {
    await expect(
      runTelemetryWorker([JSON.stringify(event)], {
        detectRegistry: vi.fn().mockResolvedValue(true),
        report: vi.fn().mockRejectedValue(new Error('offline')),
      })
    ).resolves.toBeUndefined()
  })

  it.each(['DO_NOT_TRACK', 'CI'])(
    'does not inspect the registry or report when %s is enabled',
    async (key) => {
      process.env[key] = '1'
      const detectRegistry = vi.fn()
      const report = vi.fn()
      await runTelemetryWorker([JSON.stringify(event)], {
        detectRegistry,
        report,
      })
      expect(detectRegistry).not.toHaveBeenCalled()
      expect(report).not.toHaveBeenCalled()
    }
  )
})
