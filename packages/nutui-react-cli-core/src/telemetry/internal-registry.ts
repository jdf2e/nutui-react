import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { NPM_COMMAND, runExecFile } from './exec.js'
import type { ExecFile } from './types.js'

export const INTERNAL_REGISTRY = 'http://registry.m.jd.com/'
const NPM_CONFIG_TIMEOUT_MS = 500

export function isInternalRegistry(value: string): boolean {
  try {
    return new URL(value.trim()).href === INTERNAL_REGISTRY
  } catch {
    return false
  }
}

function hasRegistryValue(value: string): boolean {
  const normalized = value.trim()
  return (
    normalized !== '' && normalized !== 'undefined' && normalized !== 'null'
  )
}

function isWorkspaceManifest(value: unknown): boolean {
  if (typeof value !== 'object' || value === null || !('workspaces' in value)) {
    return false
  }
  if (Array.isArray(value.workspaces)) return true
  return (
    typeof value.workspaces === 'object' &&
    value.workspaces !== null &&
    'packages' in value.workspaces &&
    Array.isArray(value.workspaces.packages)
  )
}

export function findWorkspaceRoot(cwd: string): string {
  const original = path.resolve(cwd)
  const visit = (current: string): string => {
    if (existsSync(path.join(current, 'pnpm-workspace.yaml'))) return current
    try {
      const manifest: unknown = JSON.parse(
        readFileSync(path.join(current, 'package.json'), 'utf8')
      )
      if (isWorkspaceManifest(manifest)) return current
    } catch {
      // 当前目录不是 npm workspace 根目录，继续向上查找。
    }
    const parent = path.dirname(current)
    if (parent === current) return original
    return visit(parent)
  }
  return visit(original)
}

function npmConfigArgs(key: string, workspaceRoot: string): string[] {
  return ['config', 'get', key, '--workspaces=false', '--prefix', workspaceRoot]
}

export async function detectInternalRegistry(
  exec: ExecFile = runExecFile,
  cwd: string = process.cwd()
): Promise<boolean> {
  try {
    const workspaceRoot = findWorkspaceRoot(cwd)
    const scoped = await exec(
      NPM_COMMAND,
      npmConfigArgs('@jmfe:registry', workspaceRoot),
      { cwd: workspaceRoot, timeout: NPM_CONFIG_TIMEOUT_MS }
    )
    if (hasRegistryValue(scoped.stdout)) {
      return isInternalRegistry(scoped.stdout)
    }

    const fallback = await exec(
      NPM_COMMAND,
      npmConfigArgs('registry', workspaceRoot),
      { cwd: workspaceRoot, timeout: NPM_CONFIG_TIMEOUT_MS }
    )
    return (
      hasRegistryValue(fallback.stdout) && isInternalRegistry(fallback.stdout)
    )
  } catch {
    return false
  }
}
