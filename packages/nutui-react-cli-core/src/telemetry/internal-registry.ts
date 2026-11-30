import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { NPM_COMMAND, runExecFile } from './exec.js'
import type { ExecFile } from './types.js'

export const INTERNAL_REGISTRY = 'https://registry.m.jd.com/'
const INTERNAL_REGISTRY_URLS = new Set([
  'http://registry.m.jd.com/',
  INTERNAL_REGISTRY,
])
const NPM_CONFIG_TIMEOUT_MS = 3000

export function isInternalRegistry(value: string): boolean {
  try {
    return INTERNAL_REGISTRY_URLS.has(new URL(value.trim()).href)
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

function findNearestPackageRoot(cwd: string): string | null {
  const visit = (current: string): string | null => {
    if (existsSync(path.join(current, 'package.json'))) return current
    const parent = path.dirname(current)
    return parent === current ? null : visit(parent)
  }
  return visit(path.resolve(cwd))
}

function readPnpmWorkspacePatterns(file: string): string[] {
  const lines = readFileSync(file, 'utf8').split('\n')
  const patterns: string[] = []
  let inPackages = false
  for (const line of lines) {
    if (!inPackages) {
      inPackages = line.trim() === 'packages:'
    } else if (/^\S/.test(line)) {
      break
    } else {
      const item = line.match(/^\s+-\s+(.+)$/)
      if (item) {
        const value = item[1].trim()
        const unquoted = value.replace(/^(['"])(.*)\1$/, '$2')
        patterns.push(unquoted.replace(/\s+#.*$/, '').trim())
      }
    }
  }
  return patterns.filter(Boolean)
}

function readNpmWorkspacePatterns(dir: string): string[] | null {
  try {
    const manifest: unknown = JSON.parse(
      readFileSync(path.join(dir, 'package.json'), 'utf8')
    )
    if (typeof manifest !== 'object' || manifest === null) return null
    if (!('workspaces' in manifest)) return null
    const workspaces = manifest.workspaces
    if (Array.isArray(workspaces)) {
      return workspaces.every((item) => typeof item === 'string')
        ? workspaces
        : null
    }
    if (
      typeof workspaces === 'object' &&
      workspaces !== null &&
      'packages' in workspaces &&
      Array.isArray(workspaces.packages) &&
      workspaces.packages.every((item) => typeof item === 'string')
    ) {
      return workspaces.packages
    }
  } catch {
    // 无效 manifest 不能用于证明 workspace 成员关系。
  }
  return null
}

function readWorkspacePatterns(dir: string): string[] | null {
  const pnpmFile = path.join(dir, 'pnpm-workspace.yaml')
  if (existsSync(pnpmFile)) {
    try {
      return readPnpmWorkspacePatterns(pnpmFile)
    } catch {
      return null
    }
  }
  return readNpmWorkspacePatterns(dir)
}

function workspacePatternRegExp(pattern: string): RegExp | null {
  const normalized = pattern.replace(/^\.\//, '').replace(/\/+$/, '')
  if (
    ['[', ']', '{', '}', '(', ')', '\\'].some((char) =>
      normalized.includes(char)
    )
  ) {
    return null
  }
  let source = ''
  for (let index = 0; index < normalized.length; index += 1) {
    const char = normalized[index]
    if (char === '*') {
      if (normalized[index + 1] === '*') {
        index += 1
        if (normalized[index + 1] === '/') {
          index += 1
          source += '(?:.*/)?'
        } else {
          source += '.*'
        }
      } else {
        source += '[^/]*'
      }
    } else if (char === '?') {
      source += '[^/]'
    } else {
      source += /[$^+.|]/.test(char) ? `\\${char}` : char
    }
  }
  return new RegExp(`^${source}$`)
}

function isWorkspaceMember(
  workspaceRoot: string,
  packageRoot: string,
  patterns: string[]
): boolean {
  if (workspaceRoot === packageRoot) return true
  const relative = path.relative(workspaceRoot, packageRoot)
  if (relative.startsWith('..') || path.isAbsolute(relative)) return false
  const packagePath = relative.split(path.sep).join('/')
  let matched = false
  for (const value of patterns) {
    const excluded = value.startsWith('!')
    const pattern = excluded ? value.slice(1) : value
    const regExp = workspacePatternRegExp(pattern)
    if (!regExp) return false
    if (regExp.test(packagePath)) matched = !excluded
  }
  return matched
}

export function findWorkspaceRoot(cwd: string): string | null {
  const packageRoot = findNearestPackageRoot(cwd)
  if (!packageRoot) return null
  const visit = (current: string): string | null => {
    const patterns = readWorkspacePatterns(current)
    if (patterns && isWorkspaceMember(current, packageRoot, patterns)) {
      return current
    }
    const parent = path.dirname(current)
    return parent === current ? null : visit(parent)
  }
  return visit(packageRoot)
}

function npmConfigArgs(key: string): string[] {
  return ['config', 'get', key, '--workspaces=false']
}

export async function detectInternalRegistry(
  exec: ExecFile = runExecFile,
  cwd: string = process.cwd()
): Promise<boolean> {
  try {
    const configCwd = findWorkspaceRoot(cwd) ?? cwd
    const scoped = await exec(NPM_COMMAND, npmConfigArgs('@jmfe:registry'), {
      cwd: configCwd,
      timeout: NPM_CONFIG_TIMEOUT_MS,
    })
    if (hasRegistryValue(scoped.stdout)) {
      return isInternalRegistry(scoped.stdout)
    }

    const fallback = await exec(NPM_COMMAND, npmConfigArgs('registry'), {
      cwd: configCwd,
      timeout: NPM_CONFIG_TIMEOUT_MS,
    })
    return (
      hasRegistryValue(fallback.stdout) && isInternalRegistry(fallback.stdout)
    )
  } catch {
    return false
  }
}
