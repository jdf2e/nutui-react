import fs from 'fs'
import path from 'path'
import * as sass from 'sass'

const compileEllipsisScss = () => {
  const file = path.resolve(__dirname, '../ellipsis.scss')
  const source = fs
    .readFileSync(file, 'utf8')
    .replace(/@import\s+['"](\.{2}?\/)[^'".]+(.s?css)['"];/g, '')
  return sass
    .compileString(`@import "styles/variables.scss";\n${source}`, {
      loadPaths: [path.resolve(__dirname, '../../../')],
      quietDeps: true,
      logger: { warn() {}, debug() {} },
    })
    .css.replace(/\r\n/g, '\n')
}

const declarations = (css: string, selector: string) => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = css.match(new RegExp(`(?:^|\\n)${escaped} \\{([^}]*)\\}`))
  if (!match) {
    throw new Error(`未找到选择器 ${selector}`)
  }
  return match[1]
}

describe('ellipsis.scss', () => {
  const css = compileEllipsisScss()

  test('展开/收起按钮声明字面量颜色兜底在 CSS 变量之前，并默认使用 display: inline', () => {
    const textDecl = declarations(css, '.nut-ellipsis .nut-ellipsis-text')
    const literalIdx = textDecl.indexOf('color: #0073ff')
    const varIdx = textDecl.indexOf('color: var(')
    expect(literalIdx).toBeGreaterThanOrEqual(0)
    expect(varIdx).toBeGreaterThan(literalIdx)
    expect(textDecl).toMatch(/display:\s*inline;/)
    expect(textDecl).not.toContain('inline-block')
  })

  test('RTL 模式下保留 display: inline-block', () => {
    const rtlTextDecl = declarations(
      css,
      '.nut-ellipsis.nut-ellipsis-rtl .nut-ellipsis-text'
    )
    expect(rtlTextDecl).toContain('display: inline-block')
  })

  test('断行规则 .nut-ellipsis-wordbreak 定义在顶层，使副本与正文共享 word-break: break-all', () => {
    const wordbreakDecl = declarations(css, '.nut-ellipsis-wordbreak')
    expect(wordbreakDecl).toContain('word-break: break-all')
  })

  test('测量容器留在视口内透明不可见，避免 Skyline 视口外裁剪', () => {
    const copyDecl = declarations(css, '.nut-ellipsis-copy')
    expect(copyDecl).toContain('position: fixed')
    expect(copyDecl).toContain('opacity: 0')
    expect(copyDecl).toContain('pointer-events: none')
  })
})
