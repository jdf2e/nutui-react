import { afterEach, describe, expect, it, vi } from 'vitest'
import { reportUsage, REPORT_TIMEOUT_MS } from '../telemetry/reporter.js'
import type { CliUsageEvent } from '../telemetry/types.js'

const event: CliUsageEvent = {
  kind: 'cli',
  command: 'info',
  binName: 'nutui-react',
  platform: 'h5',
  skill: 'nutui-react',
  cliVersion: '4.2.0',
  status: 'success',
  exitCode: 0,
}

afterEach(() => {
  vi.useRealTimers()
})

describe('usage reporter', () => {
  it('passes the event to the loaded SDK', async () => {
    const track = vi.fn().mockResolvedValue({ success: true })
    await reportUsage(event, async () => ({ track }))
    expect(track).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'cli_command',
        name: 'nutui-react info',
        carrier: 'dongweb-plugin',
      })
    )
  })

  it('rejects when SDK reporting exceeds the timeout', async () => {
    vi.useFakeTimers()
    const track = vi.fn().mockImplementation(() => new Promise(() => {}))
    const pending = reportUsage(event, async () => ({ track }))
    const assertion = expect(pending).rejects.toThrow('tracking timeout')
    await vi.advanceTimersByTimeAsync(REPORT_TIMEOUT_MS)
    await assertion
  })
})
