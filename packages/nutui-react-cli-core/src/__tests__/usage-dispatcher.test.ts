import { EventEmitter } from 'node:events'
import type { ChildProcess } from 'node:child_process'
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { recordUsage } from '../telemetry/index.js'
import { writeRegistryCache } from '../telemetry/registry-cache.js'
import type { McpUsageEvent } from '../telemetry/types.js'

vi.mock('node:child_process', async (importOriginal) => {
  const actual = await importOriginal()
  return { ...actual, spawn: vi.fn() }
})

const event: McpUsageEvent = {
  kind: 'mcp',
  name: 'nutui_info',
  platform: 'h5',
  serverName: 'nutui-react',
  status: 'success',
}
const originalHome = process.env.HOME
let temporaryHome: string | undefined

afterEach(() => {
  if (originalHome === undefined) {
    delete process.env.HOME
  } else {
    process.env.HOME = originalHome
  }
  if (temporaryHome) rmSync(temporaryHome, { recursive: true, force: true })
  temporaryHome = undefined
  vi.clearAllMocks()
})

describe('usage dispatcher', () => {
  it('queues concurrent calls and skips workers after an external result', () => {
    temporaryHome = mkdtempSync(path.join(tmpdir(), 'nutui-dispatcher-'))
    process.env.HOME = temporaryHome
    delete process.env.DO_NOT_TRACK
    delete process.env.CI
    const child = new EventEmitter() as ChildProcess
    child.unref = vi.fn()
    vi.mocked(spawn).mockReturnValue(child)

    recordUsage(event)
    recordUsage(event)
    recordUsage(event)
    expect(spawn).toHaveBeenCalledOnce()

    writeRegistryCache(false, process.cwd(), {
      cacheFile: path.join(
        temporaryHome,
        '.nutui-react',
        'telemetry',
        'registry-cache.json'
      ),
    })
    child.emit('exit', 0)
    expect(spawn).toHaveBeenCalledOnce()

    recordUsage(event)
    expect(spawn).toHaveBeenCalledOnce()
  })
})
