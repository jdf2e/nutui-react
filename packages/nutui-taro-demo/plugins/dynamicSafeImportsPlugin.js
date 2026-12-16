/**
 * Taro Dynamic 安全导入插件（仅在 TARO_ENV === 'dynamic' 生效）：
 * 1. 将 `@tarojs/taro` 的具名导出统一改写为从默认导出 `Taro` 上安全读取，
 *    避免部分端侧暂未内置的 API 在模块加载阶段因 `could not find export` 报错导致整包白屏。
 * 2. 将端侧暂不支持的 `@tarojs/components` 具名组件（如 Canvas、Form、Block）
 *    回退为 `View` 别名，保证全量 Demo 聚合包可顺利加载运行。
 * 3. 将误引用 H5 图标库 `@nutui/icons-react` 的导入精确改写为 `@nutui/icons-react-taro`，
 *    避免 v3 `@nutui/icons-react` 内联的 react-jsx-runtime 访问 ReactCurrentOwner 导致端侧加载失败。
 */
const UNSUPPORTED_COMPONENTS = new Set(['Canvas', 'Form', 'Block'])

function rewriteDynamicImports(code) {
  if (
    !code ||
    (!code.includes('@tarojs/taro') &&
      !code.includes('@tarojs/components') &&
      !code.includes('@nutui/icons-react'))
  ) {
    return null
  }

  let next = code
  let changed = false
  let uid = 0

  // 1. 处理 @tarojs/taro 具名导入（跳过 import type）
  next = next.replace(
    /import(?:\s+(?!type\b)([A-Za-z_$][\w$]*)\s*,)?\s*\{([^}]+)\}\s*from\s*(['"])@tarojs\/taro\3\s*;?/g,
    (statement, defaultIdent, specifiers, quote) => {
      const items = specifiers
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .filter((s) => !s.startsWith('type '))

      if (!items.length) {
        return statement
      }

      changed = true
      const taroVar = defaultIdent || `__TaroDyn${++uid}`
      const decls = items.map((spec) => {
        const parts = spec.split(/\s+as\s+/)
        const imported = parts[0].trim()
        const local = (parts[1] || parts[0]).trim()
        if (imported === 'getEnv') {
          return `const ${local} = (${taroVar} && typeof ${taroVar}.getEnv === 'function') ? ${taroVar}.getEnv.bind(${taroVar}) : (() => 'DYNAMIC');`
        }
        return `const ${local} = (${taroVar} && ${taroVar}.${imported}) || (() => undefined);`
      })

      return `import ${taroVar} from ${quote}@tarojs/taro${quote};\n${decls.join('\n')}`
    }
  )

  // 1b. 保护直接调用 Taro.getEnv() / __TaroDyn*.getEnv()
  if (/\b(?:Taro|__TaroDyn\d+)\.getEnv\s*\(\s*\)/.test(next)) {
    changed = true
    next = next.replace(
      /\b(Taro|__TaroDyn\d+)\.getEnv\s*\(\s*\)/g,
      "(typeof $1.getEnv === 'function' ? $1.getEnv() : 'DYNAMIC')"
    )
  }

  // 2. 处理 @tarojs/components 中端侧不支持的组件（Canvas / Form / Block -> View）
  next = next.replace(
    /import\s*\{([^}]+)\}\s*from\s*(['"])@tarojs\/components\2\s*;?/g,
    (statement, specifiers, quote) => {
      const items = specifiers
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .filter((s) => !s.startsWith('type '))

      const kept = []
      const fallbackNames = []

      for (const spec of items) {
        const parts = spec.split(/\s+as\s+/)
        const imported = parts[0].trim()
        const local = (parts[1] || parts[0]).trim()
        if (UNSUPPORTED_COMPONENTS.has(imported)) {
          fallbackNames.push(local)
        } else {
          kept.push(spec)
        }
      }

      if (!fallbackNames.length) {
        return statement
      }

      changed = true
      const fallbackAlias = `__TaroDynFallbackView${++uid}`
      kept.push(`View as ${fallbackAlias}`)
      const decls = fallbackNames.map((local) => `const ${local} = ${fallbackAlias};`)

      return `import { ${kept.join(', ')} } from ${quote}@tarojs/components${quote};\n${decls.join('\n')}`
    }
  )

  // 3. 将精确引用 '@nutui/icons-react' 的导入改写为 '@nutui/icons-react-taro'（不影响 '@nutui/icons-react-taro'）
  const iconsRewritten = next.replace(
    /(['"])@nutui\/icons-react\1/g,
    '$1@nutui/icons-react-taro$1'
  )
  if (iconsRewritten !== next) {
    changed = true
    next = iconsRewritten
  }

  return changed && next !== code ? next : null
}

function ensureCompiledScrollViewVertical(code) {
  const callRe = /\b(?:_?jsxs?|React(?:\.__default)?\.createElement|createElement)\(\s*ScrollView\s*,\s*\{/g
  let out = ''
  let lastIndex = 0
  let changed = false
  let match

  while ((match = callRe.exec(code)) !== null) {
    const openBraceIdx = match.index + match[0].length - 1
    let j = openBraceIdx + 1
    let braceDepth = 1
    let quote = ''
    let escaped = false

    while (j < code.length && braceDepth > 0) {
      const ch = code[j]
      if (quote) {
        if (escaped) {
          escaped = false
        } else if (ch === '\\') {
          escaped = true
        } else if (ch === quote) {
          quote = ''
        }
      } else if (ch === '"' || ch === "'" || ch === '`') {
        quote = ch
      } else if (ch === '{') {
        braceDepth += 1
      } else if (ch === '}') {
        braceDepth -= 1
      }
      j += 1
    }

    const propsSnippet = code.slice(openBraceIdx + 1, j - 1)
    if (!/\bscrollY\s*:|\bscrollX\s*:/.test(propsSnippet)) {
      out += code.slice(lastIndex, openBraceIdx + 1) + ' scrollY: true,'
      lastIndex = openBraceIdx + 1
      changed = true
    }
  }

  if (!changed) return null
  out += code.slice(lastIndex)
  return out
}

function ensureDemoScrollViewVertical(code, file) {
  if (!/(?:^|[\\/])demo\.taro\.tsx$/.test(file) || !code.includes('ScrollView')) {
    return null
  }

  // 优先处理已经过 vite-react 转换后的 jsx(ScrollView, { ... }) 调用
  const compiledFixed = ensureCompiledScrollViewVertical(code)
  if (compiledFixed) {
    return compiledFixed
  }

  if (!code.includes('<ScrollView')) {
    return null
  }

  let out = ''
  let i = 0
  let changed = false
  const tag = '<ScrollView'

  while (i < code.length) {
    const start = code.indexOf(tag, i)
    if (start === -1) {
      out += code.slice(i)
      break
    }

    const afterTag = code[start + tag.length]
    if (!afterTag || !/[\s>/]/.test(afterTag)) {
      out += code.slice(i, start + tag.length)
      i = start + tag.length
      continue
    }

    // 扫描 JSX 开标签直到顶层闭合 `>`（跳过字符串与 `{...}` 表达式内的 `>` / `=>`）
    let j = start + tag.length
    let braceDepth = 0
    let quote = ''
    let escaped = false

    while (j < code.length) {
      const ch = code[j]
      if (quote) {
        if (escaped) {
          escaped = false
        } else if (ch === '\\') {
          escaped = true
        } else if (ch === quote) {
          quote = ''
        }
      } else if (ch === '"' || ch === "'" || ch === '`') {
        quote = ch
      } else if (ch === '{') {
        braceDepth += 1
      } else if (ch === '}') {
        if (braceDepth > 0) braceDepth -= 1
      } else if (ch === '>' && braceDepth === 0) {
        break
      }
      j += 1
    }

    if (j >= code.length) {
      out += code.slice(i)
      break
    }

    const attrs = code.slice(start + tag.length, j)
    out += code.slice(i, start + tag.length)
    if (!/\bscrollY\b|\bscrollX\b/.test(attrs)) {
      out += ' scrollY'
      changed = true
    }
    out += attrs + '>'
    i = j + 1
  }

  return changed ? out : null
}

function dynamicSafeImportsPlugin() {
  return {
    name: 'nutui-dynamic-safe-imports',
    enforce: 'pre',
    transform(code, id) {
      if (process.env.TARO_ENV !== 'dynamic') return null
      if (!id) return null
      const file = id.split('?')[0]
      if (!/\.(m?tsx?|jsx?)$/.test(file)) return null
      // 跳过 @tarojs 自身内置运行时文件
      if (file.includes('node_modules/@tarojs/') || file.includes('node_modules\\.pnpm\\@tarojs')) {
        return null
      }
      let next = code
      const withScrollY = ensureDemoScrollViewVertical(next, file)
      if (withScrollY) next = withScrollY
      const rewritten = rewriteDynamicImports(next)
      if (rewritten) next = rewritten
      return next !== code ? { code: next, map: null } : null
    },
    renderChunk(code, chunk) {
      if (process.env.TARO_ENV !== 'dynamic') return null
      if (!chunk.fileName?.endsWith('.js')) return null
      const next = rewriteDynamicImports(code)
      return next ? { code: next, map: null } : null
    },
  }
}

module.exports = dynamicSafeImportsPlugin
