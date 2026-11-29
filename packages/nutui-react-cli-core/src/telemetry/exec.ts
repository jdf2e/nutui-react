import { execFile } from 'node:child_process'
import path from 'node:path'
import { promisify } from 'node:util'
import type { ExecFile, ExecFileOptions } from './types.js'

const execFileAsync = promisify(execFile)

export const NPM_COMMAND = process.platform === 'win32' ? 'npm.cmd' : 'npm'

interface NpmInvocationOptions {
  platform?: NodeJS.Platform
  execPath?: string
  npmExecPath?: string
}

export function resolveNpmInvocation(
  file: string,
  args: string[],
  options: NpmInvocationOptions = {}
): { file: string; args: string[] } {
  const platform = options.platform ?? process.platform
  if (platform !== 'win32' || file !== 'npm.cmd') return { file, args }

  const execPath = options.execPath ?? process.execPath
  const npmExecPath = options.npmExecPath ?? process.env.npm_execpath
  const npmCli =
    npmExecPath && path.win32.basename(npmExecPath) === 'npm-cli.js'
      ? npmExecPath
      : path.win32.join(
          path.win32.dirname(execPath),
          'node_modules',
          'npm',
          'bin',
          'npm-cli.js'
        )
  return { file: execPath, args: [npmCli, ...args] }
}

export const runExecFile: ExecFile = async (
  file,
  args,
  options: ExecFileOptions
) => {
  const invocation = resolveNpmInvocation(file, args)
  const result = await execFileAsync(invocation.file, invocation.args, {
    ...options,
    encoding: 'utf8',
    windowsHide: true,
    maxBuffer: 64 * 1024,
  })
  return { stdout: String(result.stdout), stderr: String(result.stderr) }
}
