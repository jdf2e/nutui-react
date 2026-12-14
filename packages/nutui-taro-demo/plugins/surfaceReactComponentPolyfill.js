/**
 * Surface 端（dynamic Android/iOS、jdharmony_cpp）：taro:///react 不提供 Component 导出时的通用构建补丁。
 * - transform / renderChunk：NutUI 源码与相关 UI 运行时的 Component / PureComponent / createRef polyfill
 * - 不支持组件与 CSS 值/单位的通用降级替换
 * - optimizeDeps.esbuild：兜底预构建路径
 */
const fs = require('fs')
const path = require('path')

const SURFACE_TARO_ENVS = new Set(['dynamic', 'jdharmony_cpp'])

const POLYFILL_CLASS = `
function __TaroReactComponentPolyfill(props, context) {
  this.props = props
  this.context = context
  this.state = {}
  this.refs = {}
  this.updater = {
    enqueueSetState: function enqueueSetState(inst, partialState) {
      const next =
        typeof partialState === 'function' ? partialState(inst.state, inst.props) : partialState
      inst.state = Object.assign({}, inst.state, next)
    },
    enqueueForceUpdate: function enqueueForceUpdate() {},
    enqueueReplaceState: function enqueueReplaceState(inst, completeState) {
      inst.state = completeState
    },
  }
}
__TaroReactComponentPolyfill.prototype.isReactComponent = {}
__TaroReactComponentPolyfill.prototype.setState = function setState(partialState) {
  const next =
    typeof partialState === 'function' ? partialState(this.state, this.props) : partialState
  this.state = Object.assign({}, this.state, next)
}
__TaroReactComponentPolyfill.prototype.forceUpdate = function forceUpdate() {}
__TaroReactComponentPolyfill.prototype.render = function render() {
  return null
}
`

function isSurfaceEnv() {
  return SURFACE_TARO_ENVS.has(process.env.TARO_ENV || '')
}

function needsComponentPolyfill(code) {
  return (
    /\bextends\s+[A-Za-z_$][\w$]*\.(?:Pure)?Component(?:\$\d+)?\b/.test(code) ||
    /\bextends\s+R\.(?:Pure)?Component(?:\$\d+)?\b/.test(code) ||
    /\bextends\s+React\.(?:Pure)?Component(?:\$\d+)?\b/.test(code) ||
    /\bextends\s+(?:Pure)?Component(?:\$\d+)?\b/.test(code) ||
    /\binstanceof\s+[A-Za-z_$][\w$]*\.(?:Pure)?Component\b/.test(code) ||
    /\}\(\s*(?:Pure)?Component\s*\)/.test(code) ||
    /\}\(\s*[A-Za-z_$][\w$]*\.(?:Pure)?Component\s*\)/.test(code) ||
    /import\s+React\s*,\s*\{[^}]*\b(?:Pure)?Component\b[^}]*\}\s*from\s*['"]react['"]/.test(code) ||
    /import\s*\{[^}]*\b(?:Pure)?Component\b[^}]*\}\s*from\s*['"]react['"]/.test(code) ||
    /import\{[^}]*\b(?:Pure)?Component\b[^}]*\}from\s*['"]react['"]/.test(code)
  )
}

function stripComponentNamedImport(code) {
  let next = code.replace(
    /import\s+React\s*,\s*\{([^}]+)\}\s*from\s*['"]react['"];?\s*/g,
    (statement, specifiers) => {
      if (!/\b(?:Pure)?Component\b/.test(specifiers)) return statement
      const kept = specifiers
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .filter((s) => !/^(?:Pure)?Component\b/.test(s) && !/^\w+\s+as\s+(?:Pure)?Component\b/.test(s))
      if (!kept.length) return `import React from 'react';\n`
      return `import React, { ${kept.join(', ')} } from 'react';\n`
    }
  )
  next = next.replace(/import\s*\{([^}]+)\}\s*from\s*['"]react['"];?\s*/g, (statement, specifiers) => {
    if (!/\b(?:Pure)?Component\b/.test(specifiers)) return statement
    const kept = specifiers
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .filter((s) => !/^(?:Pure)?Component\b/.test(s) && !/^\w+\s+as\s+(?:Pure)?Component\b/.test(s))
    if (!kept.length) return ''
    return `import { ${kept.join(', ')} } from 'react';\n`
  })
  next = next.replace(/import\{([^}]+)\}from\s*['"]react['"]/g, (statement, specifiers) => {
    if (!/\b(?:Pure)?Component\b/.test(specifiers)) return statement
    const kept = specifiers
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .filter((s) => !/^(?:Pure)?Component\b/.test(s) && !/as (?:Pure)?Component\b/.test(s))
    if (!kept.length) return ''
    return `import{${kept.join(',')}}from"react"`
  })
  return next
}

function applyPolyfill(code) {
  if (!needsComponentPolyfill(code)) {
    return null
  }

  let next = stripComponentNamedImport(code)

  if (!next.includes('__TaroReactComponentPolyfill')) {
    next = `${POLYFILL_CLASS}\n${next}`
  }

  next = next.replace(
    /\bextends\s+[A-Za-z_$][\w$]*\.(?:Pure)?Component(?:\$\d+)?\b/g,
    'extends __TaroReactComponentPolyfill'
  )
  next = next.replace(/\bextends\s+R\.(?:Pure)?Component(?:\$\d+)?\b/g, 'extends __TaroReactComponentPolyfill')
  next = next.replace(/\bextends\s+React\.(?:Pure)?Component(?:\$\d+)?\b/g, 'extends __TaroReactComponentPolyfill')
  next = next.replace(/\bextends\s+(?:Pure)?Component(?:\$\d+)?\b/g, 'extends __TaroReactComponentPolyfill')
  next = next.replace(
    /\binstanceof\s+[A-Za-z_$][\w$]*\.(?:Pure)?Component\b/g,
    'instanceof __TaroReactComponentPolyfill'
  )
  next = next.replace(/\}\(\s*(?:Pure)?Component\s*\)(;?)/g, '}(__TaroReactComponentPolyfill)$1')
  next = next.replace(/\}\(\s*[A-Za-z_$][\w$]*\.(?:Pure)?Component\s*\)(;?)/g, '}(__TaroReactComponentPolyfill)$1')

  if (next.includes('export function connectReactPage')) {
    next = next.replace(
      /export function connectReactPage\([^)]*\)\{/,
      (match) => `${match}if(arguments[0]&&!arguments[0].Component)arguments[0].Component=__TaroReactComponentPolyfill;`
    )
  }

  if (next.includes('export function createReactApp')) {
    next = next.replace(
      /export function createReactApp\([^)]*\)\{/,
      (match) => `${match}if(arguments[1]&&!arguments[1].Component)arguments[1].Component=__TaroReactComponentPolyfill;`
    )
  }

  if (next.includes('function connectReactPage(R, id)')) {
    next = next.replace(
      /function connectReactPage\(R, id\) \{/,
      `function connectReactPage(R, id) {
  if (R && !R.Component) R.Component = __TaroReactComponentPolyfill`
    )
  }

  return next !== code ? next : null
}

/**
 * Surface dynamic：宿主 @tarojs/components 无 Block / Form 等导出时降级为 View。
 */
const SURFACE_UNSUPPORTED_TARO_COMPONENTS = new Set(['Block', 'Form'])

function stripSurfaceUnsupportedTaroComponents(code) {
  const hasUnsupportedImport = new RegExp(
    `import\\s*\\{[^}]*\\b(?:${[...SURFACE_UNSUPPORTED_TARO_COMPONENTS].join('|')})\\b[^}]*\\}\\s*from\\s*['"]@tarojs/components['"]`
  ).test(code)
  const hasConcatBlock = /\.concat\(Block\)/.test(code)
  const hasNutuiFormImport = /import\s*\{\s*Form\s+as\s+TForm\s*\}\s*from\s*['"]@tarojs\/components['"]/.test(code)

  if (!hasUnsupportedImport && !hasConcatBlock && !hasNutuiFormImport) {
    return null
  }

  let next = code

  next = next.replace(
    /import\s*\{\s*Form\s+as\s+TForm\s*\}\s*from\s*['"]@tarojs\/components['"];?\s*/g,
    "import { View as TForm } from '@tarojs/components';\n"
  )

  for (const name of SURFACE_UNSUPPORTED_TARO_COMPONENTS) {
    next = next.replace(
      new RegExp(
        `import\\s*\\{\\s*${name}\\s+as\\s+${name}\\$?\\d*\\s*\\}\\s*from\\s*['"]@tarojs/components['"];?\\s*`,
        'g'
      ),
      ''
    )
    next = next.replace(
      new RegExp(`import\\s*\\{\\s*${name}\\s*\\}\\s*from\\s*['"]@tarojs/components['"];?\\s*`, 'g'),
      ''
    )
  }

  next = next.replace(/import\s*\{([^}]+)\}\s*from\s*['"]@tarojs\/components['"];?\s*/g, (statement, specifiers) => {
    const parts = specifiers
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    const kept = parts.filter((s) => {
      const base = s.split(/\s+as\s+/)[0].trim()
      return !SURFACE_UNSUPPORTED_TARO_COMPONENTS.has(base)
    })
    if (!kept.length) return ''
    return `import { ${kept.join(', ')} } from '@tarojs/components';\n`
  })

  next = next.replace(/""\.concat\(Block\)/g, '"".concat(View)')
  next = next.replace(/''\.concat\(Block\)/g, "''.concat(View)")

  return next !== code ? next : null
}

const CREATE_REF_POLYFILL = `
function __TaroCreateRefPolyfill() {
  return { current: null }
}
`

function needsCreateRefPolyfill(code) {
  return /\bcreateRef\b/.test(code)
}

function stripCreateRefImport(code) {
  let next = code.replace(
    /import\s+React\s*,\s*\{([^}]+)\}\s*from\s*['"]react['"];?\s*/g,
    (statement, specifiers) => {
      if (!/\bcreateRef\b/.test(specifiers)) return statement
      const kept = specifiers
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .filter((s) => !/^createRef\b/.test(s) && !/^\w+\s+as\s+createRef\b/.test(s))
      if (!kept.length) return `import React from 'react';\n`
      return `import React, { ${kept.join(', ')} } from 'react';\n`
    }
  )
  next = next.replace(/import\s*\{([^}]+)\}\s*from\s*['"]react['"];?\s*/g, (statement, specifiers) => {
    if (!/\bcreateRef\b/.test(specifiers)) return statement
    const kept = specifiers
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .filter((s) => !/^createRef\b/.test(s) && !/^\w+\s+as\s+createRef\b/.test(s))
    if (!kept.length) return ''
    return `import { ${kept.join(', ')} } from 'react';\n`
  })
  return next
}

function applyCreateRefPolyfill(code) {
  if (!needsCreateRefPolyfill(code)) {
    return null
  }

  let next = stripCreateRefImport(code)
  if (!next.includes('__TaroCreateRefPolyfill')) {
    next = `${CREATE_REF_POLYFILL}\n${next}`
  }
  next = next.replace(/\bReact\.createRef\s*\(/g, '__TaroCreateRefPolyfill(')
  next = next.replace(/([^.\w])createRef\s*\(/g, '$1__TaroCreateRefPolyfill(')

  return next !== code ? next : null
}

/** dynamic iOS/Android：产物 CSS 替换不支持的值/单位 */
function patchSurfaceCss(css) {
  let next = css
  next = next.replace(/overflow-x:\s*auto\b/g, 'overflow-x:hidden')
  next = next.replace(/overflow-y:\s*auto\b/g, 'overflow-y:hidden')
  next = next.replace(/overflow:\s*auto\b/g, 'overflow:hidden')
  next = next.replace(/align-items:\s*normal\b/g, 'align-items:flex-start')
  next = next.replace(/width:\s*fit-content\b/g, 'width:auto')
  next = next.replace(/display:\s*contents\b/g, 'display:flex')
  next = next.replace(/display:\s*inline-flex\b/g, 'display:flex')
  next = next.replace(/(-?\d*\.?\d+)PX\b/g, '$1px')
  next = next.replace(/(-?\d*\.?\d+)em\b/g, (_, num) => `${Math.round(parseFloat(num) * 16)}px`)
  return next !== css ? next : null
}

const SURFACE_CSS_ENUM_BLOCKLIST = {
  overflow: new Set(['auto']),
  'overflow-x': new Set(['auto']),
  'overflow-y': new Set(['auto']),
  'align-items': new Set(['normal']),
  width: new Set(['fit-content']),
  display: new Set(['contents', 'inline-flex']),
}

const SURFACE_CSS_UNIT_BLOCKLIST = {
  height: new Set(['PX']),
  padding: new Set(['em']),
  margin: new Set(['em']),
}

function patchAtomCssProperties(atom) {
  const properties = atom?.css?.properties
  if (!properties) return
  Object.entries(properties).forEach(([name, def]) => {
    const enumBlock = SURFACE_CSS_ENUM_BLOCKLIST[name]
    if (enumBlock && Array.isArray(def.enums)) {
      def.enums = def.enums.filter((item) => !enumBlock.has(item))
    }
    const unitBlock = SURFACE_CSS_UNIT_BLOCKLIST[name]
    if (unitBlock && Array.isArray(def.units)) {
      def.units = def.units.filter((item) => !unitBlock.has(item))
    }
    if (Array.isArray(def.units) && def.units.includes('PX')) {
      if (!def.units.includes('px')) def.units.push('px')
      def.units = def.units.filter((item) => item !== 'PX')
    }
  })
}

const BLOCKED_TARO_APIS = new Set([
  'getCurrentPages',
  'getSystemInfoAsync',
  'onAppShow',
  'onAppHide',
  'showLoading',
  'hideLoading',
  '__vitePreload',
])
const BLOCKED_REACT_APIS = new Set(['createRef'])
const BLOCKED_TARO_COMPONENTS = new Set(['Block', 'Form'])

function patchAtomJson(atom) {
  const taro = atom?.js?.imports?.['@tarojs/taro']
  if (Array.isArray(taro)) {
    atom.js.imports['@tarojs/taro'] = taro.filter((item) => typeof item !== 'string' || !BLOCKED_TARO_APIS.has(item))
  }
  const react = atom?.js?.imports?.react
  if (Array.isArray(react)) {
    atom.js.imports.react = react.filter((item) => typeof item !== 'string' || !BLOCKED_REACT_APIS.has(item))
  }
  const taroComponents = atom?.js?.imports?.['@tarojs/components']
  if (Array.isArray(taroComponents)) {
    atom.js.imports['@tarojs/components'] = taroComponents.filter(
      (item) => typeof item !== 'string' || !BLOCKED_TARO_COMPONENTS.has(item)
    )
  }
  patchAtomCssProperties(atom)
  return atom
}

function safeReadUtf8(filePath) {
  try {
    return fs.readFileSync(filePath, 'utf8')
  } catch {
    return null
  }
}

function safeWriteUtf8(filePath, content) {
  try {
    fs.writeFileSync(filePath, content)
    return true
  } catch {
    return false
  }
}

function shouldStripSurfaceApisInTransform() {
  return process.env.NODE_ENV !== 'production' || process.argv.includes('--watch')
}

function stripSurfaceModuleCheckApis(code) {
  if (!/getCurrentPages|getSystemInfoAsync/.test(code)) {
    return null
  }

  let next = code
  next = next.replace(/\.getSystemInfoAsync\b/g, '.getSystemInfoSync')
  next = next.replace(/\bgetSystemInfoAsync\s*\(/g, 'getSystemInfoSync(')
  next = next.replace(/\bTaro\.getCurrentPages\s*\(\s*\)/g, '([])')
  next = next.replace(/\bgetCurrentPages\s*\(\s*\)/g, '([])')
  next = next.replace(/\.getCurrentPages\b/g, "['getCurrent'+'Pages']")

  return next !== code ? next : null
}

const SURFACE_EMPTY_PAGE_STACK = '((function(){return[]}()))'
const SURFACE_API_STUBS =
  'function __surfaceNoopLifecycle(f){return typeof f=="function"?f():void 0}function __surfaceNoopPreload(){return Promise.resolve()}'

function stripSurfaceUnsupportedApis(code) {
  if (!/getCurrentPages|getSystemInfoAsync|onAppShow|onAppHide|showLoading|hideLoading|__vitePreload/.test(code)) {
    return null
  }

  let next = code
  next = next.replace(/\.getSystemInfoAsync\b/g, '.getSystemInfoSync')
  next = next.replace(/\bgetSystemInfoAsync\s*\(/g, 'getSystemInfoSync(')
  next = next.replace(/\bTaro\.getCurrentPages\s*\(\s*\)/g, SURFACE_EMPTY_PAGE_STACK)
  next = next.replace(/\bgetCurrentPages\s*\(\s*\)/g, SURFACE_EMPTY_PAGE_STACK)
  next = next.replace(/\.getCurrentPages\b/g, "['getCurrent'+'Pages']")
  next = next.replace(/\.onAppShow\b/g, '.__surfaceNoopLifecycle')
  next = next.replace(/\.onAppHide\b/g, '.__surfaceNoopLifecycle')
  next = next.replace(/\.showLoading\b/g, '.__surfaceNoopLifecycle')
  next = next.replace(/\.hideLoading\b/g, '.__surfaceNoopLifecycle')
  next = next.replace(/__vitePreload\b/g, '__surfaceNoopPreload')

  if (/__surfaceNoopLifecycle|__surfaceNoopPreload/.test(next) && !next.includes('__surfaceApiStubbed')) {
    next = `var __surfaceApiStubbed=1;${SURFACE_API_STUBS}\n${next}`
  }

  return next !== code ? next : null
}

function applySurfaceApiStrip(code) {
  if (shouldStripSurfaceApisInTransform()) {
    return stripSurfaceUnsupportedApis(code)
  }
  return stripSurfaceModuleCheckApis(code)
}

function patchPageOutputFiles(rootDir) {
  if (!fs.existsSync(rootDir)) return

  const walk = (dir) => {
    let entries = []
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const ent of entries) {
      const full = path.join(dir, ent.name)
      if (ent.isDirectory()) {
        walk(full)
        continue
      }
      if (ent.name === 'index.js') {
        const code = safeReadUtf8(full)
        if (!code) continue
        let next = code
        const patched = applySurfacePatches(next)
        if (patched) next = patched
        const stripped = applySurfaceApiStrip(next)
        if (stripped) next = stripped
        if (next !== code) safeWriteUtf8(full, next)
      }
      if (ent.name === 'index.css') {
        const css = safeReadUtf8(full)
        if (!css) continue
        const next = patchSurfaceCss(css)
        if (next) safeWriteUtf8(full, next)
      }
      if (ent.name === 'atom.json') {
        const raw = safeReadUtf8(full)
        if (!raw || !raw.trim().endsWith('}') || !raw.includes('"js"')) continue
        try {
          const atom = JSON.parse(raw)
          if (!atom?.js?.imports) continue
          safeWriteUtf8(full, `${JSON.stringify(patchAtomJson(atom), null, 2)}\n`)
        } catch {
          // 写入过程中跳过本轮
        }
      }
    }
  }

  walk(rootDir)
}

function patchDynamicSourceOutput() {
  patchPageOutputFiles(path.resolve(process.cwd(), 'dist/dynamic-source/pages'))
  patchPageOutputFiles(path.resolve(process.cwd(), '.td_temp/pages'))
}

function applySurfacePatches(code) {
  let next = code
  let changed = false

  const block = stripSurfaceUnsupportedTaroComponents(next)
  if (block) {
    next = block
    changed = true
  }

  const poly = applyPolyfill(next)
  if (poly) {
    next = poly
    changed = true
  }

  const createRefPatch = applyCreateRefPolyfill(next)
  if (createRefPatch) {
    next = createRefPatch
    changed = true
  }

  return changed ? next : null
}

function isFrameworkRuntimeFile(filePath) {
  return (
    filePath.includes('@tarojs/plugin-framework-react/dist/runtime') &&
    filePath.endsWith('.js') &&
    !filePath.endsWith('.protoBin')
  )
}

function shouldPolyfillPath(filePath) {
  if (!filePath.includes('node_modules')) return true
  return (
    filePath.includes('@nutui/nutui-react-taro') ||
    filePath.includes('@jdtaro/ui') ||
    filePath.includes('@tarojs/plugin-framework-react') ||
    filePath.includes('react-transition-group') ||
    filePath.includes('react-intl') ||
    filePath.includes('@formatjs')
  )
}

function walkAndPatch(rootDir) {
  if (!fs.existsSync(rootDir)) return 0
  let patched = 0

  const walk = (dir) => {
    let entries = []
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const ent of entries) {
      const fullPath = path.join(dir, ent.name)
      if (ent.isDirectory()) {
        if (ent.name === '.git') continue
        walk(fullPath)
        continue
      }
      if (!isFrameworkRuntimeFile(fullPath)) continue
      const code = fs.readFileSync(fullPath, 'utf8')
      const next = applyPolyfill(code)
      if (next) {
        try {
          fs.writeFileSync(fullPath, next)
          patched += 1
        } catch (err) {
          if (err?.code !== 'EPERM' && err?.code !== 'EACCES') {
            throw err
          }
        }
      }
    }
  }

  walk(rootDir)
  return patched
}

function createSurfaceVitePlugin() {
  let frameworkRuntimePath = ''
  try {
    frameworkRuntimePath = path.join(
      path.dirname(require.resolve('@tarojs/plugin-framework-react/package.json')),
      'dist/runtime'
    )
  } catch {
    // framework: 'none' 时可能未安装
  }

  return {
    name: 'surface-react-component-polyfill',
    enforce: 'post',
    config(config) {
      if (!isSurfaceEnv()) return
      config.optimizeDeps = config.optimizeDeps || {}
      config.optimizeDeps.esbuildOptions = config.optimizeDeps.esbuildOptions || {}
      const plugins = config.optimizeDeps.esbuildOptions.plugins || []
      const hasEsbuildPlugin = plugins.some((p) => p?.name === 'surface-component-polyfill-esbuild')
      if (!hasEsbuildPlugin) {
        plugins.push({
          name: 'surface-component-polyfill-esbuild',
          setup(build) {
            build.onLoad({ filter: /\.m?jsx?$/ }, async (args) => {
              if (!shouldPolyfillPath(args.path)) return
              const contents = await fs.promises.readFile(args.path, 'utf8')
              const next = applySurfacePatches(contents)
              if (!next) return
              return { contents: next, loader: 'js' }
            })
          },
        })
      }
      config.optimizeDeps.esbuildOptions.plugins = plugins
    },
    load(id) {
      if (!isSurfaceEnv()) return null
      const file = id.split('?')[0]
      if (!file.includes('@tarojs/plugin-framework-react/dist/runtime')) return null
      if (!file.endsWith('.js')) return null
      const code = fs.readFileSync(file, 'utf8')
      const next = applySurfacePatches(code)
      return next || null
    },
    transform(code, id) {
      if (!isSurfaceEnv()) return null
      if (!id) return null
      const file = id.split('?')[0]
      if (/\.(css|scss|sass|less)$/.test(file)) {
        const cssNext = patchSurfaceCss(code)
        if (cssNext) return { code: cssNext, map: null }
        return null
      }
      if (!/\.(m?tsx?|jsx?)$/.test(file)) return null
      if (file.includes('node_modules') && !shouldPolyfillPath(file)) return null
      let next = code
      const patched = applySurfacePatches(next)
      if (patched) next = patched
      if (shouldStripSurfaceApisInTransform()) {
        const stripped = stripSurfaceUnsupportedApis(next)
        if (stripped) next = stripped
      }
      if (next !== code) return { code: next, map: null }
      return null
    },
    renderChunk(code, chunk) {
      if (!isSurfaceEnv()) return null
      if (chunk.fileName?.endsWith('.css')) {
        const next = patchSurfaceCss(code)
        return next ? { code: next, map: null } : null
      }
      const patched = applySurfacePatches(code)
      if (!patched) return null
      return { code: patched, map: null }
    },
    generateBundle(_options, bundle) {
      if (!isSurfaceEnv()) return
      Object.keys(bundle).forEach((fileName) => {
        const item = bundle[fileName]
        if (item.type === 'chunk' && fileName.endsWith('.js') && item.code) {
          let next = item.code
          const patched = applySurfacePatches(next)
          if (patched) next = patched
          if (shouldStripSurfaceApisInTransform()) {
            const stripped = stripSurfaceUnsupportedApis(next)
            if (stripped) next = stripped
          }
          if (next !== item.code) item.code = next
          return
        }
        if (!fileName.endsWith('.css')) return
        if (item.type !== 'asset' || typeof item.source !== 'string') return
        const next = patchSurfaceCss(item.source)
        if (next) {
          item.source = next
        }
      })
    },
    closeBundle() {
      if (isSurfaceEnv() && process.env.TARO_ENV === 'dynamic') {
        patchDynamicSourceOutput()
      }
      if (!isSurfaceEnv() || !frameworkRuntimePath) return
      const patchedSource = walkAndPatch(frameworkRuntimePath)
      if (patchedSource > 0) {
        console.log(
          `[surface-react-component-polyfill] patched ${patchedSource} file(s) in @tarojs/plugin-framework-react runtime source`
        )
      }
    },
  }
}

function hasDynamicBundleOutput() {
  const dynamicRoot = path.resolve(process.cwd(), 'dist/dynamic/pages')
  if (!fs.existsSync(dynamicRoot)) return false
  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name)
      if (ent.isDirectory()) {
        if (walk(full)) return true
        continue
      }
      if (ent.name.endsWith('.bundle')) return true
    }
    return false
  }
  return walk(dynamicRoot)
}

function schedulePatchDynamicSource(attempt = 0) {
  const dynamicSourceRoot = path.resolve(process.cwd(), 'dist/dynamic-source/pages')
  const tempPagesRoot = path.resolve(process.cwd(), '.td_temp/pages')
  const hasSource = fs.existsSync(dynamicSourceRoot) || fs.existsSync(tempPagesRoot)
  const bundleReady = hasDynamicBundleOutput()

  if (hasSource) {
    patchDynamicSourceOutput()
  }

  if (!bundleReady && attempt < 1500) {
    setTimeout(() => schedulePatchDynamicSource(attempt + 1), 20)
    return
  }

  if (hasSource) {
    patchDynamicSourceOutput()
  }
}

function surfaceReactComponentPolyfill(ctx) {
  if (ctx && typeof ctx.onBuildFinish === 'function') {
    ctx.onBuildStart(() => {
      if (process.env.TARO_ENV !== 'dynamic') return
      schedulePatchDynamicSource()
    })
    ctx.onBuildFinish(() => {
      if (process.env.TARO_ENV !== 'dynamic') return
      schedulePatchDynamicSource()
    })
    return
  }
  const vitePlugin = createSurfaceVitePlugin()
  const originBuildEnd = vitePlugin.buildEnd
  vitePlugin.buildEnd = function buildEnd() {
    if (typeof originBuildEnd === 'function') originBuildEnd.call(this)
    if (process.env.TARO_ENV === 'dynamic') schedulePatchDynamicSource()
  }
  return vitePlugin
}

module.exports = surfaceReactComponentPolyfill
module.exports.applyPolyfill = applyPolyfill
