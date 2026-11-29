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

export async function detectInternalRegistry(
  exec: ExecFile = runExecFile
): Promise<boolean> {
  try {
    const scoped = await exec(
      NPM_COMMAND,
      ['config', 'get', '@jmfe:registry'],
      { timeout: NPM_CONFIG_TIMEOUT_MS }
    )
    if (hasRegistryValue(scoped.stdout)) {
      return isInternalRegistry(scoped.stdout)
    }

    const fallback = await exec(NPM_COMMAND, ['config', 'get', 'registry'], {
      timeout: NPM_CONFIG_TIMEOUT_MS,
    })
    return (
      hasRegistryValue(fallback.stdout) && isInternalRegistry(fallback.stdout)
    )
  } catch {
    return false
  }
}
