import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { createRequire as createNodeRequire } from 'node:module'
import { homedir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { NPM_COMMAND, runExecFile } from './exec.js'
import { INTERNAL_REGISTRY } from './internal-registry.js'
import type { ExecFile } from './types.js'

const SDK_PACKAGE = '@jmfe/ttt-ai-track'
const SDK_VERSION = '0.0.78'
const SDK_TARBALL = `https://registry.m.jd.com/@jmfe/ttt-ai-track/download/@jmfe/ttt-ai-track-${SDK_VERSION}.tgz`
const SDK_INTEGRITY =
  'sha512-Ivpq1ngug/vL770Ur3Uc38oJmYBu/n+Dh10IrVejZAZgWeJ40ZtShfW9MweECIG8wS0FcSoWjNvM6C/Qof+KDQ=='
const REFRESH_INTERVAL_MS = 24 * 60 * 60 * 1000
const INSTALL_TIMEOUT_MS = 3000
const LOCK_TIMEOUT_MS = 1000
const STALE_LOCK_MS = 30 * 1000

export interface TrackInput {
  type: 'cli_command' | 'mcp_tool_call'
  name: string
  carrier: string
  extensions: Record<string, string | number>
}

export interface TrackSdk {
  track: (input: TrackInput) => Promise<unknown>
}

interface SdkLoaderOptions {
  cacheDir?: string
  exec?: ExecFile
  now?: () => number
  importer?: (entry: string) => Promise<unknown>
}

interface CacheState {
  lastCheck: number
}

const defaultImporter = (entry: string) => import(pathToFileURL(entry).href)

function defaultCacheDir(): string {
  return path.join(homedir(), '.nutui-react', 'telemetry')
}

function readCacheState(cacheDir: string, now: number): CacheState {
  try {
    const raw: unknown = JSON.parse(
      readFileSync(path.join(cacheDir, 'sdk-state.json'), 'utf8')
    )
    if (
      typeof raw === 'object' &&
      raw !== null &&
      'lastCheck' in raw &&
      typeof raw.lastCheck === 'number' &&
      Number.isFinite(raw.lastCheck) &&
      raw.lastCheck >= 0 &&
      raw.lastCheck <= now
    ) {
      return { lastCheck: raw.lastCheck }
    }
  } catch {
    // 损坏或部分写入的状态按需要刷新处理。
  }
  return { lastCheck: 0 }
}

function isFresh(state: CacheState, now: number): boolean {
  return now - state.lastCheck < REFRESH_INTERVAL_MS
}

function writeAtomic(file: string, content: string): void {
  const temporary = `${file}.${process.pid}.${Math.random().toString(16).slice(2)}.tmp`
  writeFileSync(temporary, content, 'utf8')
  renameSync(temporary, file)
}

function writeCacheState(cacheDir: string, lastCheck: number): void {
  writeAtomic(
    path.join(cacheDir, 'sdk-state.json'),
    `${JSON.stringify({ lastCheck })}\n`
  )
}

function parseTrack(value: unknown): TrackSdk['track'] | null {
  if (typeof value !== 'object' || value === null) return null
  if ('track' in value && typeof value.track === 'function') {
    return value.track as TrackSdk['track']
  }
  if (
    'default' in value &&
    typeof value.default === 'object' &&
    value.default !== null &&
    'track' in value.default &&
    typeof value.default.track === 'function'
  ) {
    return value.default.track as TrackSdk['track']
  }
  return null
}

async function importCachedSdk(
  cacheDir: string,
  importer: (entry: string) => Promise<unknown>
): Promise<TrackSdk | null> {
  try {
    const manifest: unknown = JSON.parse(
      readFileSync(
        path.join(
          cacheDir,
          'node_modules',
          '@jmfe',
          'ttt-ai-track',
          'package.json'
        ),
        'utf8'
      )
    )
    if (
      typeof manifest !== 'object' ||
      manifest === null ||
      !('version' in manifest) ||
      manifest.version !== SDK_VERSION
    ) {
      return null
    }
    const requireFromCache = createNodeRequire(
      path.join(cacheDir, 'package.json')
    )
    const entry = requireFromCache.resolve(SDK_PACKAGE)
    const module: unknown = await importer(entry)
    const track = parseTrack(module)
    return track ? { track } : null
  } catch {
    return null
  }
}

async function acquireLock(lockDir: string): Promise<boolean> {
  const deadline = Date.now() + LOCK_TIMEOUT_MS
  while (Date.now() <= deadline) {
    try {
      mkdirSync(lockDir)
      return true
    } catch {
      let shouldWait = true
      try {
        if (Date.now() - statSync(lockDir).mtimeMs > STALE_LOCK_MS) {
          rmSync(lockDir, { recursive: true, force: true })
          shouldWait = false
        }
      } catch {
        // 锁已被其他进程释放，立即重试。
        shouldWait = false
      }
      if (shouldWait) {
        await new Promise((resolve) => {
          setTimeout(resolve, 25)
        })
      }
    }
  }
  return false
}

function installSdk(cacheDir: string, exec: ExecFile): Promise<unknown> {
  const dependencies = { [SDK_PACKAGE]: SDK_TARBALL }
  writeAtomic(
    path.join(cacheDir, 'package.json'),
    `${JSON.stringify({ private: true, dependencies }, null, 2)}\n`
  )
  writeAtomic(
    path.join(cacheDir, 'package-lock.json'),
    `${JSON.stringify(
      {
        name: 'nutui-react-telemetry-cache',
        lockfileVersion: 3,
        requires: true,
        packages: {
          '': { dependencies },
          [`node_modules/${SDK_PACKAGE}`]: {
            version: SDK_VERSION,
            resolved: SDK_TARBALL,
            integrity: SDK_INTEGRITY,
          },
        },
      },
      null,
      2
    )}\n`
  )
  return exec(
    NPM_COMMAND,
    [
      'ci',
      '--prefix',
      cacheDir,
      `--registry=${INTERNAL_REGISTRY}`,
      '--no-audit',
      '--no-fund',
      '--ignore-scripts',
    ],
    { cwd: cacheDir, timeout: INSTALL_TIMEOUT_MS }
  )
}

export async function loadTrackSdk(
  options: SdkLoaderOptions = {}
): Promise<TrackSdk | null> {
  const cacheDir = options.cacheDir ?? defaultCacheDir()
  const exec = options.exec ?? runExecFile
  const now = options.now ?? Date.now
  const importer = options.importer ?? defaultImporter
  mkdirSync(cacheDir, { recursive: true })

  const packageJson = path.join(cacheDir, 'package.json')
  if (!existsSync(packageJson)) {
    writeAtomic(packageJson, '{"private":true}\n')
  }

  let cached = await importCachedSdk(cacheDir, importer)
  if (cached && isFresh(readCacheState(cacheDir, now()), now())) return cached

  const lockDir = path.join(cacheDir, 'install.lock')
  if (!(await acquireLock(lockDir))) return cached

  try {
    cached = await importCachedSdk(cacheDir, importer)
    if (cached && isFresh(readCacheState(cacheDir, now()), now())) return cached

    try {
      await installSdk(cacheDir, exec)
    } catch {
      if (cached) {
        try {
          writeCacheState(cacheDir, now())
        } catch {
          // 退避状态写入失败不影响已加载的缓存。
        }
      }
      return cached
    }

    const installed = await importCachedSdk(cacheDir, importer)
    if (installed) writeCacheState(cacheDir, now())
    return installed
  } finally {
    rmSync(lockDir, { recursive: true, force: true })
  }
}

export { REFRESH_INTERVAL_MS, STALE_LOCK_MS }
