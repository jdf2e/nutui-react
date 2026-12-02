import fs from 'fs'
import path from 'path'
import * as sass from 'sass'

const compileSearchBarScss = () => {
  const file = path.resolve(__dirname, '../searchbar.scss')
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

describe('searchbar.scss', () => {
  const css = compileSearchBarScss()

  test('input 容器与输入框显式声明横向 flex 与 100% 高度，避免 Skyline 下塌陷无法点击聚焦', () => {
    const root = declarations(css, '.nut-searchbar')
    const content = declarations(css, '.nut-searchbar-content')
    const inputBox = declarations(css, '.nut-searchbar-input-box')

    expect(root).toContain('flex-direction: row')
    expect(content).toContain('flex-direction: row')
    expect(inputBox).toContain('display: flex')
    expect(inputBox).toContain('flex-direction: row')
    expect(inputBox).toContain('min-width: 0')
    expect(inputBox).toContain('height: 100%')
  })

  test('非 Skyline 下保留 flex 垂直居中以兼容 Taro H5 taro-input-core', () => {
    const input = declarations(css, '.nut-searchbar-input')

    expect(input).toContain('display: flex')
    expect(input).toContain('align-items: center')
    expect(input).not.toContain('height: 100%')
  })

  test('Skyline 下 input 限定在 .nut-searchbar-skyline 使用块级与 100% 高度', () => {
    const skylineInput = declarations(
      css,
      '.nut-searchbar-skyline .nut-searchbar-input'
    )

    expect(skylineInput).toContain('display: block')
    expect(skylineInput).toContain('height: 100%')
  })

  test('清除按钮使用全高与左右内边距扩大点击热区', () => {
    const clear = declarations(css, '.nut-searchbar-clear.nut-searchbar-icon')

    expect(clear).toContain('height: 100%')
    expect(clear).toContain('padding:')
    expect(css).not.toContain('.nut-searchbar-clear.nut-searchbar-icon::after')
  })
})
