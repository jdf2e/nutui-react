import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  detectRegistryCached,
  readRegistryCache,
  REGISTRY_CACHE_TTL_MS,
  writeRegistryCache,
} from '../telemetry/registry-cache.js'
import type { ExecFile } from '../telemetry/types.js'

const temporaryDirs: string[] = []
const now = 1_800_000_000_000

function makeProject() {
  const project = mkdtempSync(path.join(tmpdir(), 'nutui-registry-cache-'))
  temporaryDirs.push(project)
  writeFileSync(path.join(project, 'package.json'), '{"name":"project"}')
  return {
    project,
    cacheFile: path.join(project, 'cache', 'registry-cache.json'),
  }
}

afterEach(() => {
  while (temporaryDirs.length) {
    rmSync(temporaryDirs.pop()!, { recursive: true, force: true })
  }
})

describe('registry cache', () => {
  it('does not create files when reading a missing cache', () => {
    const { project, cacheFile } = makeProject()
    expect(readRegistryCache(project, { cacheFile, now: () => now })).toBeNull()
    expect(existsSync(path.dirname(cacheFile))).toBe(false)
  })

  it('reuses a fresh result and rejects a stale result', () => {
    const { project, cacheFile } = makeProject()
    writeRegistryCache(false, project, { cacheFile, now: () => now })
    expect(readRegistryCache(project, { cacheFile, now: () => now })).toEqual({
      internal: false,
      checkedAt: now,
    })
    expect(
      readRegistryCache(project, {
        cacheFile,
        now: () => now + REGISTRY_CACHE_TTL_MS,
      })
    ).toBeNull()
  })

  it('runs npm only once for the same project and cache period', async () => {
    const { project, cacheFile } = makeProject()
    const exec = vi.fn<ExecFile>().mockResolvedValue({
      stdout: 'https://registry.npmjs.org/',
      stderr: '',
    })
    const options = { cacheFile, now: () => now }
    await expect(detectRegistryCached(exec, project, options)).resolves.toBe(
      false
    )
    await expect(detectRegistryCached(exec, project, options)).resolves.toBe(
      false
    )
    expect(exec).toHaveBeenCalledOnce()
  })
})
