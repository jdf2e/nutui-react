import { describe, expect, it, vi } from 'vitest'
import {
  detectInternalRegistry,
  isInternalRegistry,
} from '../telemetry/internal-registry.js'
import type { ExecFile } from '../telemetry/types.js'

const output = (stdout: string) => ({ stdout, stderr: '' })

describe('internal registry detection', () => {
  it.each([
    'http://registry.m.jd.com',
    'http://registry.m.jd.com/',
    'http://registry.m.jd.com:80/',
  ])('accepts the exact internal origin: %s', (value) => {
    expect(isInternalRegistry(value)).toBe(true)
  })

  it.each([
    'https://registry.m.jd.com/',
    'https://registry.npmjs.org/',
    'https://npm.corp.example/',
    'http://registry.m.jd.com.evil.example/',
    'http://registry.m.jd.com/other/',
    'not a url',
  ])('rejects a non-internal or malformed registry: %s', (value) => {
    expect(isInternalRegistry(value)).toBe(false)
  })

  it('prefers the scoped registry', async () => {
    const exec = vi
      .fn<ExecFile>()
      .mockResolvedValue(output('http://registry.m.jd.com/\n'))
    await expect(detectInternalRegistry(exec)).resolves.toBe(true)
    expect(exec).toHaveBeenCalledTimes(1)
    expect(exec.mock.calls[0][1]).toEqual(['config', 'get', '@jmfe:registry'])
  })

  it.each(['', 'undefined', 'null'])(
    'falls back to the global registry when scoped output is %j',
    async (scoped) => {
      const exec = vi
        .fn<ExecFile>()
        .mockResolvedValueOnce(output(scoped))
        .mockResolvedValueOnce(output('http://registry.m.jd.com'))
      await expect(detectInternalRegistry(exec)).resolves.toBe(true)
      expect(exec).toHaveBeenCalledTimes(2)
      expect(exec.mock.calls[1][1]).toEqual(['config', 'get', 'registry'])
    }
  )

  it('does not use an internal global registry when scoped config is public', async () => {
    const exec = vi
      .fn<ExecFile>()
      .mockResolvedValue(output('https://registry.npmjs.org/'))
    await expect(detectInternalRegistry(exec)).resolves.toBe(false)
    expect(exec).toHaveBeenCalledTimes(1)
  })

  it('fails closed when npm cannot be executed', async () => {
    const exec = vi.fn<ExecFile>().mockRejectedValue(new Error('ENOENT'))
    await expect(detectInternalRegistry(exec)).resolves.toBe(false)
  })

  it('fails closed on an npm timeout', async () => {
    const exec = vi.fn<ExecFile>().mockRejectedValue(new Error('ETIMEDOUT'))
    await expect(detectInternalRegistry(exec)).resolves.toBe(false)
  })
})
