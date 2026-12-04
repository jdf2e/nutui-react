#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'

const args = process.argv.slice(2)
let jsonMode = false
let targetArg = null

for (const arg of args) {
  if (arg === '--json') {
    jsonMode = true
  } else if (arg === '-h' || arg === '--help') {
    console.log(
      'Usage: node scan-skyline-upgrade.mjs [--json] [targetDir]'
    )
    process.exit(0)
  } else if (arg.startsWith('-')) {
    console.error(`Unknown option: ${arg}`)
    process.exit(1)
  } else if (!targetArg) {
    targetArg = arg
  } else {
    console.error(`Unexpected extra argument: ${arg}`)
    process.exit(1)
  }
}

const targetDir = path.resolve(targetArg || process.cwd())
if (!fs.existsSync(targetDir) || !fs.statSync(targetDir).isDirectory()) {
  console.error(`Target directory does not exist: ${targetDir}`)
  process.exit(1)
}

const IGNORE_DIRS = new Set([
  'node_modules',
  'dist',
  'build',
  '.git',
  '.taro-cache',
  '.turbo',
  'coverage',
  'release',
])

const STYLE_EXTS = new Set(['.scss', '.css', '.less', '.wxss'])
const CODE_EXTS = new Set(['.tsx', '.jsx', '.ts', '.js'])

function readJsonSafe(filePath) {
  if (!fs.existsSync(filePath)) return null
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'))
  } catch (e) {
    return { __parseError: e.message }
  }
}

function readTextSafe(filePath) {
  try {
    return fs.readFileSync(filePath, 'utf8')
  } catch {
    return null
  }
}

function findFirstExisting(candidates) {
  for (const rel of candidates) {
    const full = path.join(targetDir, rel)
    if (fs.existsSync(full) && fs.statSync(full).isFile()) {
      return { rel, full }
    }
  }
  return null
}

function walkFiles(dir, onFile) {
  let entries
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const entry of entries) {
    if (IGNORE_DIRS.has(entry.name)) continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      walkFiles(full, onFile)
    } else if (entry.isFile()) {
      onFile(full, entry.name)
    }
  }
}

function getDepVersion(pkg, name) {
  if (!pkg || pkg.__parseError) return null
  return (
    pkg.dependencies?.[name] ||
    pkg.devDependencies?.[name] ||
    pkg.peerDependencies?.[name] ||
    null
  )
}

function getInstalledVersion(name) {
  const pkg = readJsonSafe(
    path.join(targetDir, 'node_modules', ...name.split('/'), 'package.json')
  )
  return pkg && !pkg.__parseError ? pkg.version || null : null
}

function addFinding(findings, severity, category, file, line, message, suggestion) {
  findings.push({
    severity,
    category,
    file: file ? path.relative(targetDir, file) || '.' : null,
    line: line || null,
    message,
    suggestion,
  })
}

const findings = []

// 1. Package versions
const pkgPath = path.join(targetDir, 'package.json')
const pkg = readJsonSafe(pkgPath)
const trackedPkgs = [
  '@nutui/nutui-react-taro',
  '@nutui/icons-react-taro',
  '@tarojs/taro',
  '@tarojs/plugin-platform-weapp',
]
const versions = {}
for (const name of trackedPkgs) {
  versions[name] = {
    declared: getDepVersion(pkg, name),
    installed: getInstalledVersion(name),
  }
}
const hasResolutionsOrOverrides = Boolean(
  pkg && !pkg.__parseError && (pkg.resolutions || pkg.pnpm?.overrides || pkg.overrides)
)

if (!pkg) {
  addFinding(
    findings,
    'high',
    'dependencies',
    pkgPath,
    null,
    '未找到 package.json',
    '请确认扫描路径为 Taro 宿主工程或子包根目录。'
  )
} else if (pkg.__parseError) {
  addFinding(
    findings,
    'high',
    'dependencies',
    pkgPath,
    null,
    `package.json 解析失败: ${pkg.__parseError}`,
    '修复 package.json 语法后重新扫描。'
  )
} else {
  const nutuiVer =
    versions['@nutui/nutui-react-taro'].installed ||
    versions['@nutui/nutui-react-taro'].declared
  const iconsVer =
    versions['@nutui/icons-react-taro'].installed ||
    versions['@nutui/icons-react-taro'].declared
  if (nutuiVer && !/(?:3\.[2-9]|[4-9]\.)/.test(nutuiVer)) {
    addFinding(
      findings,
      'high',
      'dependencies',
      pkgPath,
      null,
      `@nutui/nutui-react-taro 当前版本 (${nutuiVer}) 低于 3.2.0-beta.1`,
      '建议升级至 >= 3.2.0-beta.1，并同步升级 @nutui/icons-react-taro（^3.2.0-beta.1）。'
    )
  }
  if (iconsVer && !/(?:3\.[2-9]|[4-9]\.)/.test(iconsVer)) {
    addFinding(
      findings,
      'medium',
      'dependencies',
      pkgPath,
      null,
      `@nutui/icons-react-taro 当前版本 (${iconsVer}) 可能与 3.2.x 图标着色机制不对齐`,
      '建议同步升级 @nutui/icons-react-taro 至 ^3.2.0-beta.1，并使用 check-icon-changes 排查移除或视觉变更图标。'
    )
  }
}

// 2. project.config.json check
const projectConfigInfo = findFirstExisting(['project.config.json'])
let projectConfigSummary = { exists: false }
if (projectConfigInfo) {
  const pc = readJsonSafe(projectConfigInfo.full)
  if (pc && !pc.__parseError) {
    const skylineRenderEnable = Boolean(pc.setting?.skylineRenderEnable)
    const libVersion = pc.libVersion || null
    projectConfigSummary = {
      exists: true,
      file: projectConfigInfo.rel,
      skylineRenderEnable,
      libVersion,
    }
    if (!skylineRenderEnable) {
      addFinding(
        findings,
        'high',
        'config',
        projectConfigInfo.full,
        null,
        'project.config.json 未开启 setting.skylineRenderEnable',
        '设置 "setting": { "skylineRenderEnable": true } 以启用微信开发者工具 Skyline 渲染。'
      )
    }
    if (libVersion) {
      const m = String(libVersion).match(/^(\d+)\.(\d+)/)
      const ok = m && (Number(m[1]) > 3 || (Number(m[1]) === 3 && Number(m[2]) >= 3))
      if (!ok) {
        addFinding(
          findings,
          'medium',
          'config',
          projectConfigInfo.full,
          null,
          `project.config.json libVersion (${libVersion}) 可能低于 Skyline 推荐版本`,
          '建议将 libVersion 设为 "3.3.0" 或更高。'
        )
      }
    }
  }
} else {
  addFinding(
    findings,
    'info',
    'config',
    null,
    null,
    '未发现 project.config.json（如为组件库子包可忽略，微信小程序宿主工程需配置）',
    '宿主工程需开启 setting.skylineRenderEnable: true 与 libVersion >= 3.3.0。'
  )
}

// 3. app.config.* check
const appConfigInfo = findFirstExisting([
  'src/app.config.ts',
  'src/app.config.js',
  'app.config.ts',
  'app.config.js',
])
let appConfigSummary = { exists: false }
if (appConfigInfo) {
  const content = readTextSafe(appConfigInfo.full) || ''
  const hasSkylineRenderer = /renderer\s*:\s*['"]skyline['"]/.test(content)
  const hasGlassEasel = /componentFramework\s*:\s*['"]glass-easel['"]/.test(content)
  const hasLazyRequired = /lazyCodeLoading\s*:\s*['"]requiredComponents['"]/.test(content)
  const hasRendererOptions = /rendererOptions\s*:/.test(content)
  const hasCustomNav = /navigationStyle\s*:\s*['"]custom['"]/.test(content)
  appConfigSummary = {
    exists: true,
    file: appConfigInfo.rel,
    hasSkylineRenderer,
    hasGlassEasel,
    hasLazyRequired,
    hasRendererOptions,
    hasCustomNav,
  }
  if (!hasSkylineRenderer) {
    addFinding(
      findings,
      'info',
      'config',
      appConfigInfo.full,
      null,
      `${appConfigInfo.rel} 未全局声明 renderer: 'skyline'（如采用单页灰度开启可忽略）`,
      "全局开启需配置 renderer: 'skyline'、componentFramework: 'glass-easel'、lazyCodeLoading: 'requiredComponents'、rendererOptions.skyline 与 navigationStyle: 'custom'。"
    )
  } else {
    if (!hasGlassEasel) {
      addFinding(
        findings,
        'high',
        'config',
        appConfigInfo.full,
        null,
        `${appConfigInfo.rel} 已配置 skyline 但缺少 componentFramework: 'glass-easel'`,
        "补充 componentFramework: 'glass-easel'。"
      )
    }
    if (!hasLazyRequired) {
      addFinding(
        findings,
        'medium',
        'config',
        appConfigInfo.full,
        null,
        `${appConfigInfo.rel} 缺少 lazyCodeLoading: 'requiredComponents'`,
        "Skyline 要求按需注入，补充 lazyCodeLoading: 'requiredComponents'。"
      )
    }
    if (!hasRendererOptions) {
      addFinding(
        findings,
        'medium',
        'config',
        appConfigInfo.full,
        null,
        `${appConfigInfo.rel} 缺少 rendererOptions.skyline 默认布局/样式隔离选项`,
        "建议配置 defaultDisplayBlock: true、defaultContentBox: true、tagNameStyleIsolation: 'legacy'。"
      )
    }
  }
}

// 4. Taro config/index.* check
const taroConfigInfo = findFirstExisting([
  'config/index.ts',
  'config/index.js',
  'config/index.mjs',
])
let hasTextareaCursorPatch = false
let taroConfigSummary = { exists: false }
if (taroConfigInfo) {
  const content = readTextSafe(taroConfigInfo.full) || ''
  const hasSkylineDefine = /process\.env\.SKYLINE/.test(content)
  hasTextareaCursorPatch =
    /PatchTextareaCursorColorPlugin|cursor-color/.test(content)
  const hasPageBlackList = /selectorBlackList[\s\S]*?['"]page['"]/.test(content)
  taroConfigSummary = {
    exists: true,
    file: taroConfigInfo.rel,
    hasSkylineDefine,
    hasTextareaCursorPatch,
    hasPageBlackList,
  }
  if (!hasSkylineDefine) {
    addFinding(
      findings,
      'info',
      'config',
      taroConfigInfo.full,
      null,
      `${taroConfigInfo.rel} 未定义 defineConstants['process.env.SKYLINE']`,
      "如需通过环境变量控制 Skyline 编译期分支，可添加 'process.env.SKYLINE': JSON.stringify(process.env.SKYLINE || '')。"
    )
  }
}

// 5. Walk styles & source code
const scanRoot = fs.existsSync(path.join(targetDir, 'src'))
  ? path.join(targetDir, 'src')
  : targetDir

let styleFilesScanned = 0
let codeFilesScanned = 0
let usesTextarea = false
const textareaFiles = []

walkFiles(scanRoot, (filePath, fileName) => {
  const ext = path.extname(fileName)
  const rel = path.relative(targetDir, filePath)
  const isTestFile =
    rel.includes('__test__') ||
    rel.includes('__tests__') ||
    /\.(spec|test)\.[jt]sx?$/.test(fileName)

  if (STYLE_EXTS.has(ext) && !isTestFile) {
    styleFilesScanned += 1
    const content = readTextSafe(filePath)
    if (!content) return
    const lines = content.split(/\r?\n/)
    lines.forEach((line, idx) => {
      const lineNo = idx + 1
      const trimmed = line.trim()
      if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) {
        return
      }
      if (/(^|[,\s]):root\b/.test(line)) {
        addFinding(
          findings,
          'high',
          'style',
          filePath,
          lineNo,
          '命中 :root 选择器（Skyline 下非法且会导致 :root, page 整条规则失效）',
          '替换为 `html, page`（纯小程序工程可直接用 `page`），勿拆成独立 `:root {}` + `page {}`。'
        )
      }
      if (/:not\([^)]*(?:-of-type)|:(?:first|last|nth|nth-last)-of-type\b/.test(line)) {
        addFinding(
          findings,
          'high',
          'style',
          filePath,
          lineNo,
          '命中 Skyline 不支持的 *-of-type 伪类选择器',
          '改用 `:first-child` / `:last-child` 或附加显式 class 替代。'
        )
      }
      if (/\bcaret-color\s*:/.test(line)) {
        addFinding(
          findings,
          'info',
          'style',
          filePath,
          lineNo,
          '使用了 CSS caret-color（Skyline 下原生输入控件会忽略）',
          '确保对应 <Input> / <TextArea> 组件在非 Web 端透传了 cursorColor 属性。'
        )
      }
    })
  } else if (CODE_EXTS.has(ext) && !isTestFile) {
    codeFilesScanned += 1
    const content = readTextSafe(filePath)
    if (!content) return

    if (/<TextArea\b|<Textarea\b/.test(content)) {
      usesTextarea = true
      textareaFiles.push(rel)
    }

    // Check <BackTop ...> missing target or scrollRes
    const backTopRegex = /<BackTop\b([\s\S]*?)(?:\/>|>)/g
    let match
    while ((match = backTopRegex.exec(content)) !== null) {
      const attrs = match[1] || ''
      const hasTarget = /\btarget\s*=/.test(attrs)
      const hasScrollRes = /\bscrollRes\s*=/.test(attrs)
      if (!hasTarget || !hasScrollRes) {
        const lineNo = content.slice(0, match.index).split(/\r?\n/).length
        addFinding(
          findings,
          'medium',
          'component',
          filePath,
          lineNo,
          `<BackTop> 缺少 ${!hasTarget ? 'target' : ''}${!hasTarget && !hasScrollRes ? ' 和 ' : ''}${!hasScrollRes ? 'scrollRes' : ''} 属性`,
          'Skyline 下页面滚动需使用 <ScrollView id="..." enhanced onScroll={(e) => setScrollRes(e.detail)}>，并传 target 与 scrollRes 给 BackTop。'
        )
      }
    }

    // Check <ConfigProvider theme={{ ... var(-- ... }}>
    const cfgRegex = /<ConfigProvider\b[^>]*\btheme\s*=\s*\{\{([\s\S]*?)\}\}/g
    while ((match = cfgRegex.exec(content)) !== null) {
      if (/var\(--/.test(match[1])) {
        const lineNo = content.slice(0, match.index).split(/\r?\n/).length
        addFinding(
          findings,
          'medium',
          'theme',
          filePath,
          lineNo,
          'ConfigProvider theme 属性中传入了 var(--...) 表达式',
          'Skyline 与鸿蒙下含 var(...) 的 theme 值无法作用于图标且会被跳过，请直接传具体色值或调用 setTheme()。'
        )
      }
    }

    // Check <Popup style={{ ... position: ... }}>
    const popupRegex = /<Popup\b[^>]*\bstyle\s*=\s*\{\{([\s\S]*?)\}\}/g
    while ((match = popupRegex.exec(content)) !== null) {
      if (/\bposition\s*:/.test(match[1])) {
        const lineNo = content.slice(0, match.index).split(/\r?\n/).length
        addFinding(
          findings,
          'info',
          'component',
          filePath,
          lineNo,
          '<Popup> 自定义了 style.position，将跳过 Skyline 内置 flex wrapper',
          '请确认在 Skyline 渲染模式下该自定义定位与宽高展示正常。'
        )
      }
    }
  }
})

// Check Taro 4.x + Textarea missing base.wxml cursor-color patch
const taroVer =
  versions['@tarojs/plugin-platform-weapp'].installed ||
  versions['@tarojs/plugin-platform-weapp'].declared ||
  versions['@tarojs/taro'].installed ||
  versions['@tarojs/taro'].declared
const isTaro4 = taroVer && /(?:^|[^\d])4\./.test(String(taroVer))
if (usesTextarea && isTaro4 && !hasTextareaCursorPatch) {
  addFinding(
    findings,
    'medium',
    'config',
    taroConfigInfo ? taroConfigInfo.full : null,
    null,
    `检测到 Taro 4.x (${taroVer}) 且使用了 TextArea（${textareaFiles.length} 个文件），但未检测到 base.wxml cursor-color 补丁插件`,
    '若 Skyline 下 TextArea 光标仍为微信默认绿色，请在 config/index mini.webpackChain 中接入 PatchTextareaCursorColorPlugin。'
  )
}

const summary = {
  high: findings.filter((f) => f.severity === 'high').length,
  medium: findings.filter((f) => f.severity === 'medium').length,
  info: findings.filter((f) => f.severity === 'info').length,
  styleFilesScanned,
  codeFilesScanned,
}

const result = {
  targetDir,
  versions,
  hasResolutionsOrOverrides,
  projectConfig: projectConfigSummary,
  appConfig: appConfigSummary,
  taroConfig: taroConfigSummary,
  summary,
  findings,
}

if (jsonMode) {
  console.log(JSON.stringify(result, null, 2))
  process.exit(0)
}

console.log(`# NutUI Taro Skyline 升级扫描报告`)
console.log(``)
console.log(`- 扫描目录: \`${targetDir}\``)
console.log(
  `- 扫描范围: 样式文件 ${styleFilesScanned} 个，源码文件 ${codeFilesScanned} 个`
)
console.log(
  `- 问题汇总: 🔴 高优 ${summary.high} 项 | 🟡 建议 ${summary.medium} 项 | 🔵 提示 ${summary.info} 项`
)
console.log(``)
console.log(`## 1. 依赖与环境基线`)
console.log(``)
console.log(`| 包名 | 声明版本 | 已安装版本 |`)
console.log(`| --- | --- | --- |`)
for (const name of trackedPkgs) {
  const v = versions[name]
  console.log(
    `| \`${name}\` | ${v.declared || '-'} | ${v.installed || '-'} |`
  )
}
console.log(``)
console.log(
  `- \`resolutions / overrides\`: ${hasResolutionsOrOverrides ? '已配置（升级时请同步对齐）' : '未配置'}`
)
if (projectConfigSummary.exists) {
  console.log(
    `- \`${projectConfigSummary.file}\`: \`skylineRenderEnable=${projectConfigSummary.skylineRenderEnable}\`, \`libVersion=${projectConfigSummary.libVersion || '-'}\``
  )
}
if (appConfigSummary.exists) {
  console.log(
    `- \`${appConfigSummary.file}\`: \`skylineRenderer=${appConfigSummary.hasSkylineRenderer}\`, \`glassEasel=${appConfigSummary.hasGlassEasel}\`, \`lazyCodeLoading=${appConfigSummary.hasLazyRequired}\`, \`navigationStyleCustom=${appConfigSummary.hasCustomNav}\``
  )
}
if (taroConfigSummary.exists) {
  console.log(
    `- \`${taroConfigSummary.file}\`: \`defineConstants(SKYLINE)=${taroConfigSummary.hasSkylineDefine}\`, \`textareaCursorPatch=${taroConfigSummary.hasTextareaCursorPatch}\`, \`pxtransformBlackList(page)=${taroConfigSummary.hasPageBlackList}\``
  )
}

console.log(``)
console.log(`## 2. 迁移命中项`)
console.log(``)
if (findings.length === 0) {
  console.log(`✅ 未扫描到阻塞项或迁移风险。`)
} else {
  const badge = { high: '🔴', medium: '🟡', info: '🔵' }
  findings.forEach((f, idx) => {
    const loc = f.file ? (f.line ? `${f.file}:${f.line}` : f.file) : '-'
    console.log(
      `${idx + 1}. ${badge[f.severity]} **[${f.category}]** \`${loc}\` — ${f.message}`
    )
    console.log(`   - 建议: ${f.suggestion}`)
  })
}
