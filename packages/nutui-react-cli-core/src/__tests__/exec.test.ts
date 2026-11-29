import { describe, expect, it } from 'vitest'
import { resolveNpmInvocation } from '../telemetry/exec.js'

const args = ['config', 'get', 'registry']

describe('npm invocation', () => {
  it('keeps the Unix executable and argument array unchanged', () => {
    const invocation = resolveNpmInvocation('npm', args, { platform: 'linux' })
    expect(invocation.file).toBe('npm')
    expect(invocation.args).toBe(args)
  })

  it('uses the configured npm JavaScript entry through Node on Windows', () => {
    const invocation = resolveNpmInvocation('npm.cmd', args, {
      platform: 'win32',
      execPath: 'C:\\nodejs\\node.exe',
      npmExecPath: 'C:\\tools\\npm\\bin\\npm-cli.js',
    })
    expect(invocation).toEqual({
      file: 'C:\\nodejs\\node.exe',
      args: ['C:\\tools\\npm\\bin\\npm-cli.js', 'config', 'get', 'registry'],
    })
  })

  it('finds npm next to Node when npm_execpath is unavailable', () => {
    const invocation = resolveNpmInvocation('npm.cmd', args, {
      platform: 'win32',
      execPath: 'C:\\Program Files\\nodejs\\node.exe',
      npmExecPath: '',
    })
    expect(invocation).toEqual({
      file: 'C:\\Program Files\\nodejs\\node.exe',
      args: [
        'C:\\Program Files\\nodejs\\node_modules\\npm\\bin\\npm-cli.js',
        'config',
        'get',
        'registry',
      ],
    })
  })

  it('does not confuse another package manager with npm_execpath', () => {
    const invocation = resolveNpmInvocation('npm.cmd', args, {
      platform: 'win32',
      execPath: 'C:\\nodejs\\node.exe',
      npmExecPath: 'C:\\tools\\pnpm\\bin\\pnpm.cjs',
    })
    expect(invocation.args[0]).toBe(
      'C:\\nodejs\\node_modules\\npm\\bin\\npm-cli.js'
    )
  })

  it('does not rewrite non-npm executables on Windows', () => {
    const invocation = resolveNpmInvocation('git.exe', ['status'], {
      platform: 'win32',
      execPath: 'C:\\nodejs\\node.exe',
    })
    expect(invocation).toEqual({ file: 'git.exe', args: ['status'] })
  })
})
