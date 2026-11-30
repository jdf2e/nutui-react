import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import {
  detectInternalRegistry,
  findWorkspaceRoot,
} from './internal-registry.js'
import { runExecFile } from './exec.js'
import type { ExecFile } from './types.js'

const REGISTRY_CACHE_TTL_MS = 24 * 60 * 60 * 1000

interface RegistryCacheEntry {
  internal: boolean
  checkedAt: number
}

interface RegistryCacheOptions {
  cacheFile?: string
  now?: () => number
}

function defaultCacheFile(): string {
  return path.join(
    homedir(),
    '.nutui-react',
    'telemetry',
    'registry-cache.json'
  )
}

function cacheKey(cwd: string): string {
  const project = findWorkspaceRoot(cwd) ?? path.resolve(cwd)
  return createHash('sha256')
    .update(
      JSON.stringify([
        project,
        process.env.NPM_CONFIG_USERCONFIG ?? '',
        process.env.NPM_CONFIG_REGISTRY ?? '',
        process.env.npm_config_registry ?? '',
      ])
    )
    .digest('hex')
}

function isEntry(value: unknown, now: number): value is RegistryCacheEntry {
  return (
    typeof value === 'object' &&
    value !== null &&
    'internal' in value &&
    typeof value.internal === 'boolean' &&
    'checkedAt' in value &&
    typeof value.checkedAt === 'number' &&
    Number.isFinite(value.checkedAt) &&
    value.checkedAt >= 0 &&
    value.checkedAt <= now &&
    now - value.checkedAt < REGISTRY_CACHE_TTL_MS
  )
}

export function readRegistryCache(
  cwd: string,
  options: RegistryCacheOptions = {}
): RegistryCacheEntry | null {
  try {
    const cacheFile = options.cacheFile ?? defaultCacheFile()
    if (!existsSync(cacheFile)) return null
    const now = options.now?.() ?? Date.now()
    const raw: unknown = JSON.parse(readFileSync(cacheFile, 'utf8'))
    if (typeof raw !== 'object' || raw === null || !('entries' in raw)) {
      return null
    }
    const entries = raw.entries
    if (typeof entries !== 'object' || entries === null) return null
    const entry = (entries as Record<string, unknown>)[cacheKey(cwd)]
    return isEntry(entry, now) ? { ...entry } : null
  } catch {
    return null
  }
}

export function writeRegistryCache(
  internal: boolean,
  cwd: string,
  options: RegistryCacheOptions = {}
): void {
  const cacheFile = options.cacheFile ?? defaultCacheFile()
  const now = options.now?.() ?? Date.now()
  const raw: { entries: Record<string, unknown> } = { entries: {} }
  try {
    const previous: unknown = JSON.parse(readFileSync(cacheFile, 'utf8'))
    if (
      typeof previous === 'object' &&
      previous !== null &&
      'entries' in previous &&
      typeof previous.entries === 'object' &&
      previous.entries !== null
    ) {
      raw.entries = { ...previous.entries }
    }
  } catch {
    // 损坏的缓存由本次检测结果替换。
  }
  raw.entries[cacheKey(cwd)] = { internal, checkedAt: now }
  mkdirSync(path.dirname(cacheFile), { recursive: true })
  const temporary = `${cacheFile}.${process.pid}.${Math.random().toString(16).slice(2)}.tmp`
  writeFileSync(temporary, `${JSON.stringify(raw)}\n`, 'utf8')
  renameSync(temporary, cacheFile)
}

export async function detectRegistryCached(
  exec: ExecFile = runExecFile,
  cwd: string = process.cwd(),
  options: RegistryCacheOptions = {}
): Promise<boolean> {
  const cached = readRegistryCache(cwd, options)
  if (cached) return cached.internal
  const internal = await detectInternalRegistry(exec, cwd)
  try {
    writeRegistryCache(internal, cwd, options)
  } catch {
    // 缓存写入失败不改变本次检测结果。
  }
  return internal
}

export { REGISTRY_CACHE_TTL_MS }
