import fs from 'fs'
import path from 'path'
import * as sass from 'sass'

const compileInputScss = () => {
  const file = path.resolve(__dirname, '../input.scss')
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

describe('input.scss', () => {
  const css = compileInputScss()

  test('容器与输入框声明防塌陷布局属性与光标颜色以兼容 Skyline', () => {
    const root = declarations(css, '.nut-input')
    const container = declarations(css, '.nut-input-container')
    const nativeInput = declarations(css, '.nut-input-native')

    expect(root).toContain('flex-direction: row')
    expect(root).toContain('min-width: 0')
    expect(container).toContain('min-height: 38px')
    expect(nativeInput).toContain('display: block')
    expect(nativeInput).toContain('width: 100%')
    expect(nativeInput).toContain('min-width: 0')
    expect(nativeInput).toContain('height: 100%')
    expect(nativeInput).toContain('min-height:')
    expect(nativeInput).toContain('line-height:')
    expect(nativeInput).toContain('caret-color:')
  })
})
