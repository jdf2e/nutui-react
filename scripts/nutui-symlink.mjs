#!/usr/bin/env node
/**
 * NutUI-React-Taro 本地软链联调管理工具
 *
 * 用法：
 *   node scripts/nutui-symlink.mjs link [targetProjectPath]
 *   node scripts/nutui-symlink.mjs unlink [targetProjectPath]
 *   node scripts/nutui-symlink.mjs status [targetProjectPath]
 */

import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { createRequire } from 'node:module'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execSync } from 'node:child_process'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const rootDir = resolve(__dirname, '..')
const defaultDemoDir = resolve(rootDir, 'packages/nutui-taro-demo')
const releaseTaroDir = resolve(rootDir, 'release/taro')
const PNPM_VIRTUAL_STORE_RE =
  /[\\/]node_modules[\\/]\.pnpm[\\/][^\\/]+[\\/]node_modules[\\/]@nutui[\\/]nutui-react-taro$/

const [,, command = 'status', customTarget] = process.argv
const targetProject = customTarget ? resolve(process.cwd(), customTarget) : defaultDemoDir

function log(msg, icon = 'ℹ️') {
  console.log(`${icon} [nutui-symlink] ${msg}`)
}

function error(msg) {
  console.error(`❌ [nutui-symlink] 错误: ${msg}`)
}

function ensureReleaseTaro() {
  const pkgPath = resolve(releaseTaroDir, 'package.json')
  const distPath = resolve(releaseTaroDir, 'dist')
  if (!existsSync(pkgPath) || !existsSync(distPath)) {
    log('检测到 release/taro 尚未编译，正在执行 pnpm build:taro ...', '🔨')
    execSync('pnpm build:taro', { cwd: rootDir, stdio: 'inherit' })
  }
}

function getSymlinkPath(targetDir) {
  return resolve(targetDir, 'node_modules/@nutui/nutui-react-taro')
}

function getStateFilePath(targetDir) {
  return resolve(targetDir, 'node_modules/.cache/nutui-symlink.json')
}

function readSymlinkState(targetDir) {
  const stateFile = getStateFilePath(targetDir)
  if (!existsSync(stateFile)) return null
  try {
    return JSON.parse(readFileSync(stateFile, 'utf8'))
  } catch {
    return null
  }
}

function writeSymlinkState(targetDir, state) {
  const stateFile = getStateFilePath(targetDir)
  mkdirSync(dirname(stateFile), { recursive: true })
  writeFileSync(stateFile, `${JSON.stringify(state, null, 2)}\n`, 'utf8')
}

function removeSymlinkState(targetDir) {
  const stateFile = getStateFilePath(targetDir)
  if (existsSync(stateFile)) {
    rmSync(stateFile, { force: true })
  }
}

function isPnpmVirtualStorePackagePath(pkgPath) {
  return PNPM_VIRTUAL_STORE_RE.test(pkgPath)
}

function resolveTargetPnpmStorePath(targetDir, linkPath, savedState) {
  // 1. 优先从目标工程现有 node_modules 软链读取其实际指向的 .pnpm 虚拟存储条目
  try {
    const stat = lstatSync(linkPath)
    if (stat.isSymbolicLink()) {
      const rawTarget = readlinkSync(linkPath)
      const resolvedTarget = resolve(dirname(linkPath), rawTarget)
      if (
        resolvedTarget !== releaseTaroDir &&
        isPnpmVirtualStorePackagePath(resolvedTarget)
      ) {
        return resolvedTarget
      }
    }
  } catch {
    // 路径不存在时继续尝试模块解析
  }

  // 2. 通过目标工程的模块解析定位实际使用的 @nutui/nutui-react-taro 虚拟存储路径
  try {
    const req = createRequire(resolve(targetDir, '__nutui_symlink__.js'))
    const pkgJsonPath = req.resolve('@nutui/nutui-react-taro/package.json')
    const resolvedDir = realpathSync(dirname(pkgJsonPath))
    if (
      resolvedDir !== releaseTaroDir &&
      isPnpmVirtualStorePackagePath(resolvedDir)
    ) {
      return resolvedDir
    }
  } catch {
    // 未安装或无法解析时回退到已记录的状态
  }

  // 3. 回退读取先前 link 时保存的精确虚拟存储路径
  if (
    savedState?.pnpmStorePath &&
    isPnpmVirtualStorePackagePath(savedState.pnpmStorePath)
  ) {
    return savedState.pnpmStorePath
  }

  return null
}

function checkStatus(targetDir) {
  const linkPath = getSymlinkPath(targetDir)
  log(`目标工程: ${targetDir}`, '📂')
  log(`软链位置: ${linkPath}`)

  let stat
  try {
    stat = lstatSync(linkPath)
  } catch {
    log('状态: 未创建软链（不存在）', '⚪')
    return false
  }

  if (stat.isSymbolicLink()) {
    const rawTarget = readlinkSync(linkPath)
    const resolvedTarget = resolve(dirname(linkPath), rawTarget)
    const isMatching = resolvedTarget === releaseTaroDir
    const targetExists = existsSync(resolvedTarget)
    log(`状态: 已软链 -> ${rawTarget}`, '🔗')
    if (isMatching) {
      if (targetExists) {
        log('软链指向有效，正指向当前仓库 release/taro 本地构建产物！', '✅')
        return true
      }
      log(
        `警告: 软链指向当前仓库 release/taro，但目标目录不存在（${resolvedTarget}），请先执行 pnpm build:taro 重新构建。`,
        '⚠️'
      )
      return false
    }
    log(`警告: 软链指向了其他路径: ${rawTarget}`, '⚠️')
    return false
  }

  log('状态: 当前为实体文件夹（普通 node_modules 依赖，非软链）', '📦')
  return false
}

function linkPnpmVirtualStore(targetDir, targetPnpmStorePath, savedState) {
  if (!targetPnpmStorePath || !existsSync(dirname(targetPnpmStorePath))) {
    return null
  }

  let pnpmBackupPath = savedState?.pnpmBackupPath
  try {
    const stat = lstatSync(targetPnpmStorePath)
    if (stat.isSymbolicLink()) {
      const rawTarget = readlinkSync(targetPnpmStorePath)
      const resolvedTarget = resolve(dirname(targetPnpmStorePath), rawTarget)
      if (resolvedTarget === releaseTaroDir) {
        return { pnpmStorePath: targetPnpmStorePath, pnpmBackupPath }
      }
      rmSync(targetPnpmStorePath)
    } else if (stat.isDirectory()) {
      pnpmBackupPath = `${targetPnpmStorePath}.backup-${Date.now()}`
      renameSync(targetPnpmStorePath, pnpmBackupPath)
    }
  } catch {
    // 路径不存在则直接创建软链
  }

  symlinkSync(releaseTaroDir, targetPnpmStorePath, 'dir')
  log(`已同步建立 pnpm 虚拟存储软链: ${targetPnpmStorePath}`, '🔗')
  return { pnpmStorePath: targetPnpmStorePath, pnpmBackupPath }
}

function unlinkPnpmVirtualStore(targetPnpmStorePath, savedState) {
  if (!targetPnpmStorePath) return
  try {
    const stat = lstatSync(targetPnpmStorePath)
    if (stat.isSymbolicLink()) {
      const rawTarget = readlinkSync(targetPnpmStorePath)
      const resolvedTarget = resolve(dirname(targetPnpmStorePath), rawTarget)
      if (resolvedTarget === releaseTaroDir) {
        rmSync(targetPnpmStorePath)
        log(`已移除 pnpm 虚拟存储软链: ${targetPnpmStorePath}`, '🧹')
      }
    }
  } catch {
    // 忽略不存在的路径
  }

  const backupPath = savedState?.pnpmBackupPath
  if (
    backupPath &&
    savedState?.pnpmStorePath === targetPnpmStorePath &&
    existsSync(backupPath) &&
    !existsSync(targetPnpmStorePath)
  ) {
    renameSync(backupPath, targetPnpmStorePath)
    log(`已恢复 pnpm 虚拟存储实体目录: ${targetPnpmStorePath}`, '📦')
  }
}

function doLink(targetDir) {
  ensureReleaseTaro()
  const linkPath = getSymlinkPath(targetDir)
  const atNutuiDir = dirname(linkPath)

  if (!existsSync(targetDir)) {
    error(`目标工程不存在: ${targetDir}`)
    process.exit(1)
  }

  const savedState = readSymlinkState(targetDir)
  const targetPnpmStorePath = resolveTargetPnpmStorePath(
    targetDir,
    linkPath,
    savedState
  )

  if (!existsSync(atNutuiDir)) {
    mkdirSync(atNutuiDir, { recursive: true })
  }

  // 如果已存在旧软链或旧目录，先行清理
  try {
    const stat = lstatSync(linkPath)
    if (stat.isSymbolicLink()) {
      rmSync(linkPath)
      log('已清除旧软链')
    } else if (stat.isDirectory()) {
      const backupDir = `${linkPath}.backup-${Date.now()}`
      log(`检测到已存在的实体依赖目录，移动备份至: ${backupDir}`, '📦')
      renameSync(linkPath, backupDir)
    }
  } catch {
    // 路径不存在则直接跳过
  }

  // 创建绝对路径软链
  symlinkSync(releaseTaroDir, linkPath, 'dir')
  log(`成功建立软链!`, '🎉')
  log(`  源路径: ${releaseTaroDir}`)
  log(`  目标位置: ${linkPath}`)

  // 仅同步替换目标工程实际解析到的 pnpm 虚拟存储条目
  const nextState = linkPnpmVirtualStore(
    targetDir,
    targetPnpmStorePath,
    savedState
  )
  if (nextState) {
    writeSymlinkState(targetDir, nextState)
  }

  // 打印产物版本确认
  try {
    const pkg = JSON.parse(readFileSync(resolve(releaseTaroDir, 'package.json'), 'utf8'))
    log(`已链接的 NutUI-React-Taro 版本: ${pkg.version}`, '🏷️')
  } catch {
    // ignore
  }

  log('提示: 若目标工程处于运行中，建议重启 dev 进程以刷新模块缓存。', '💡')
}

function doUnlink(targetDir) {
  const linkPath = getSymlinkPath(targetDir)
  const savedState = readSymlinkState(targetDir)
  const targetPnpmStorePath = resolveTargetPnpmStorePath(
    targetDir,
    linkPath,
    savedState
  )

  try {
    const stat = lstatSync(linkPath)
    if (stat.isSymbolicLink()) {
      rmSync(linkPath)
      log(`已成功移除软链: ${linkPath}`, '🧹')
    } else {
      log(`指定路径不是软链，未做操作: ${linkPath}`, '⚠️')
    }
  } catch {
    log(`未找到软链，无需移除: ${linkPath}`, '⚪')
  }

  unlinkPnpmVirtualStore(targetPnpmStorePath, savedState)
  removeSymlinkState(targetDir)
}

switch (command) {
  case 'link':
    doLink(targetProject)
    break
  case 'unlink':
    doUnlink(targetProject)
    break
  case 'status':
  default:
    checkStatus(targetProject)
    break
}
