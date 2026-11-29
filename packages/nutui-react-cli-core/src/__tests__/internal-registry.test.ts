import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NPM_COMMAND, runExecFile } from '../telemetry/exec.js'
import {
  detectInternalRegistry,
  findWorkspaceRoot,
  isInternalRegistry,
} from '../telemetry/internal-registry.js'
import type { ExecFile } from '../telemetry/types.js'

const output = (stdout: string) => ({ stdout, stderr: '' })
const temporaryDirs: string[] = []

function createWorkspace(pnpm = false) {
  const root = mkdtempSync(path.join(tmpdir(), 'nutui-workspace-'))
  temporaryDirs.push(root)
  const child = path.join(root, 'packages', 'child')
  mkdirSync(child, { recursive: true })
  writeFileSync(
    path.join(root, 'package.json'),
    JSON.stringify(
      pnpm
        ? { name: 'workspace-root', private: true }
        : {
            name: 'workspace-root',
            private: true,
            workspaces: ['packages/*'],
          }
    )
  )
  if (pnpm) writeFileSync(path.join(root, 'pnpm-workspace.yaml'), 'packages:\n')
  writeFileSync(
    path.join(root, '.npmrc'),
    '@jmfe:registry=http://registry.m.jd.com/\n'
  )
  writeFileSync(path.join(child, 'package.json'), '{"name":"child"}')
  writeFileSync(
    path.join(child, '.npmrc'),
    '@jmfe:registry=https://registry.npmjs.org/\n'
  )
  return { root, child }
}

afterEach(() => {
  while (temporaryDirs.length) {
    rmSync(temporaryDirs.pop()!, { recursive: true, force: true })
  }
})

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
    expect(exec.mock.calls[0][1]).toEqual([
      'config',
      'get',
      '@jmfe:registry',
      '--workspaces=false',
      '--prefix',
      findWorkspaceRoot(process.cwd()),
    ])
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
      expect(exec.mock.calls[1][1]).toEqual([
        'config',
        'get',
        'registry',
        '--workspaces=false',
        '--prefix',
        findWorkspaceRoot(process.cwd()),
      ])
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

  it('queries from the npm workspace root instead of the child package', async () => {
    const { root, child } = createWorkspace()
    const exec = vi
      .fn<ExecFile>()
      .mockResolvedValue(output('http://registry.m.jd.com/'))
    await expect(detectInternalRegistry(exec, child)).resolves.toBe(true)
    expect(exec).toHaveBeenCalledWith(
      NPM_COMMAND,
      [
        'config',
        'get',
        '@jmfe:registry',
        '--workspaces=false',
        '--prefix',
        root,
      ],
      { cwd: root, timeout: 500 }
    )
  })

  it('loads the root .npmrc instead of a conflicting child .npmrc', async () => {
    const { child } = createWorkspace()
    const exec: ExecFile = (file, args, options) =>
      runExecFile(file, args, { ...options, timeout: 5000 })
    await expect(detectInternalRegistry(exec, child)).resolves.toBe(true)
  })

  it('also recognizes a pnpm workspace root', () => {
    const { root, child } = createWorkspace(true)
    expect(findWorkspaceRoot(child)).toBe(root)
  })
})
