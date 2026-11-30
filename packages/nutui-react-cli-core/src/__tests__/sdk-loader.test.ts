import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  utimesSync,
  writeFileSync,
  existsSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  loadTrackSdk,
  REFRESH_INTERVAL_MS,
  STALE_LOCK_MS,
} from '../telemetry/sdk-loader.js'
import type { ExecFile } from '../telemetry/types.js'

const temporaryDirs: string[] = []

function makeCacheDir(): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'nutui-sdk-cache-'))
  temporaryDirs.push(dir)
  return dir
}

function writeCachedPackage(cacheDir: string): void {
  const packageDir = path.join(
    cacheDir,
    'node_modules',
    '@jmfe',
    'ttt-ai-track'
  )
  mkdirSync(packageDir, { recursive: true })
  writeFileSync(
    path.join(packageDir, 'package.json'),
    JSON.stringify({
      name: '@jmfe/ttt-ai-track',
      version: '0.0.78',
      main: 'index.cjs',
    })
  )
  writeFileSync(
    path.join(packageDir, 'index.cjs'),
    'exports.track = async () => {}'
  )
}

function writeState(cacheDir: string, lastCheck: number): void {
  writeFileSync(
    path.join(cacheDir, 'sdk-state.json'),
    JSON.stringify({ lastCheck })
  )
}

const sdkModule = () => ({
  track: vi.fn().mockResolvedValue({ success: true }),
})
const output = { stdout: '', stderr: '' }

afterEach(() => {
  while (temporaryDirs.length) {
    rmSync(temporaryDirs.pop()!, { recursive: true, force: true })
  }
})

describe('SDK cache', () => {
  it('reuses a fresh cached SDK without running npm', async () => {
    const cacheDir = makeCacheDir()
    const now = 1_800_000_000_000
    writeCachedPackage(cacheDir)
    writeState(cacheDir, now)
    const exec = vi.fn<ExecFile>()
    const sdk = await loadTrackSdk({
      cacheDir,
      exec,
      now: () => now,
      importer: async () => sdkModule(),
    })
    expect(sdk?.track).toBeTypeOf('function')
    expect(exec).not.toHaveBeenCalled()
  })

  it('installs into the cache with the internal registry and safe npm flags', async () => {
    const cacheDir = makeCacheDir()
    const now = 1_800_000_000_000
    const exec = vi.fn<ExecFile>().mockImplementation(async () => {
      writeCachedPackage(cacheDir)
      return output
    })
    const sdk = await loadTrackSdk({
      cacheDir,
      exec,
      now: () => now,
      importer: async () => sdkModule(),
    })
    expect(sdk?.track).toBeTypeOf('function')
    expect(exec).toHaveBeenCalledOnce()
    const [file, args, options] = exec.mock.calls[0]
    expect(file).toMatch(/^npm/)
    expect(args).toEqual(
      expect.arrayContaining([
        'ci',
        '--prefix',
        cacheDir,
        '--registry=https://registry.m.jd.com/',
        '--no-audit',
        '--no-fund',
        '--ignore-scripts',
      ])
    )
    expect(args).not.toContain('@jmfe/ttt-ai-track@latest')
    expect(options.timeout).toBe(3000)
    const lock = JSON.parse(
      readFileSync(path.join(cacheDir, 'package-lock.json'), 'utf8')
    )
    const locked = lock.packages['node_modules/@jmfe/ttt-ai-track']
    expect(locked.version).toBe('0.0.78')
    expect(locked.resolved).toBe(
      'https://registry.m.jd.com/@jmfe/ttt-ai-track/download/@jmfe/ttt-ai-track-0.0.78.tgz'
    )
    expect(locked.integrity).toMatch(/^sha512-/)
    expect(
      JSON.parse(readFileSync(path.join(cacheDir, 'sdk-state.json'), 'utf8'))
    ).toEqual({
      lastCheck: now,
    })
  })

  it('falls back to a stale cached SDK when refresh fails', async () => {
    const cacheDir = makeCacheDir()
    const now = 1_800_000_000_000
    writeCachedPackage(cacheDir)
    writeState(cacheDir, now - REFRESH_INTERVAL_MS - 1)
    const exec = vi.fn<ExecFile>().mockRejectedValue(new Error('offline'))
    const sdk = await loadTrackSdk({
      cacheDir,
      exec,
      now: () => now,
      importer: async () => sdkModule(),
    })
    expect(sdk?.track).toBeTypeOf('function')
    expect(exec).toHaveBeenCalledOnce()
    expect(
      JSON.parse(readFileSync(path.join(cacheDir, 'sdk-state.json'), 'utf8'))
    ).toEqual({ lastCheck: now })

    const cached = await loadTrackSdk({
      cacheDir,
      exec,
      now: () => now,
      importer: async () => sdkModule(),
    })
    expect(cached?.track).toBeTypeOf('function')
    expect(exec).toHaveBeenCalledOnce()
  })

  it('returns null when neither installation nor cache is available', async () => {
    const cacheDir = makeCacheDir()
    const exec = vi.fn<ExecFile>().mockRejectedValue(new Error('offline'))
    await expect(
      loadTrackSdk({ cacheDir, exec, importer: async () => sdkModule() })
    ).resolves.toBeNull()
    await expect(
      loadTrackSdk({ cacheDir, exec, importer: async () => sdkModule() })
    ).resolves.toBeNull()
    expect(exec).toHaveBeenCalledTimes(2)
    expect(existsSync(path.join(cacheDir, 'sdk-state.json'))).toBe(false)
  })

  it('returns a cached SDK when the backoff state cannot be written', async () => {
    const cacheDir = makeCacheDir()
    writeCachedPackage(cacheDir)
    mkdirSync(path.join(cacheDir, 'sdk-state.json'))
    const exec = vi.fn<ExecFile>().mockRejectedValue(new Error('offline'))
    const sdk = await loadTrackSdk({
      cacheDir,
      exec,
      importer: async () => sdkModule(),
    })
    expect(sdk?.track).toBeTypeOf('function')
  })

  it('rejects a cached SDK that does not match the pinned version', async () => {
    const cacheDir = makeCacheDir()
    writeCachedPackage(cacheDir)
    const packageJson = path.join(
      cacheDir,
      'node_modules',
      '@jmfe',
      'ttt-ai-track',
      'package.json'
    )
    const manifest = JSON.parse(readFileSync(packageJson, 'utf8'))
    writeFileSync(
      packageJson,
      JSON.stringify({ ...manifest, version: '0.0.77' })
    )
    const exec = vi.fn<ExecFile>().mockRejectedValue(new Error('offline'))
    await expect(
      loadTrackSdk({ cacheDir, exec, importer: async () => sdkModule() })
    ).resolves.toBeNull()
  })

  it('reclaims a stale install lock', async () => {
    const cacheDir = makeCacheDir()
    const lockDir = path.join(cacheDir, 'install.lock')
    mkdirSync(lockDir, { recursive: true })
    const stale = new Date(Date.now() - STALE_LOCK_MS - 1000)
    utimesSync(lockDir, stale, stale)
    const exec = vi.fn<ExecFile>().mockImplementation(async () => {
      writeCachedPackage(cacheDir)
      return output
    })
    const sdk = await loadTrackSdk({
      cacheDir,
      exec,
      importer: async () => sdkModule(),
    })
    expect(sdk?.track).toBeTypeOf('function')
    expect(existsSync(lockDir)).toBe(false)
  })
})
