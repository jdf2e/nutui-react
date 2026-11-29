import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import type { ExecFile, ExecFileOptions } from './types.js'

const execFileAsync = promisify(execFile)

export const runExecFile: ExecFile = async (
  file,
  args,
  options: ExecFileOptions
) => {
  const result = await execFileAsync(file, args, {
    ...options,
    encoding: 'utf8',
    windowsHide: true,
    maxBuffer: 64 * 1024,
  })
  return { stdout: String(result.stdout), stderr: String(result.stderr) }
}

export const NPM_COMMAND = process.platform === 'win32' ? 'npm.cmd' : 'npm'
