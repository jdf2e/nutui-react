import fs from 'fs'
import path from 'path'
import * as sass from 'sass'
import postcss from 'postcss'
// @ts-expect-error postcss-css-variables lacks bundled types
import cssvariables from 'postcss-css-variables'

const stylesDir = path.resolve(__dirname, '../../../styles')
const countupScssPath = path.resolve(
  __dirname,
  '../../animatingnumbers/countup.scss'
)

const readStyleWithoutFont = (fileName: string) =>
  fs
    .readFileSync(path.join(stylesDir, fileName), 'utf8')
    .replace(/@import\s+['"]\.\/jd-font['"];\s*/g, '')

const compileStyleFile = (fileName: string) =>
  sass
    .compileString(readStyleWithoutFont(fileName), {
      loadPaths: [stylesDir],
      quietDeps: true,
      logger: { warn() {}, debug() {} },
    })
    .css.replace(/\r\n/g, '\n')

const extractHtmlPageBlock = (css: string) => {
  const match = css.match(/(?:^|\n)html,\s*\n?page\s*\{([^}]*)\}/)
  if (!match) {
    throw new Error('未找到 html, page 选择器块')
  }
  return match[1]
}

const themeFiles = [
  'theme-default.scss',
  'theme-dark.scss',
  'theme-daojia.scss',
  'theme-dark-daojia.scss',
  'theme-jmapp.scss',
  'theme-jrkf.scss',
]

describe('theme & variables SCSS Skyline 选择器兼容性', () => {
  test('variables.scss 使用 html, page 定义缩放变量且不含 :root', () => {
    const css = compileStyleFile('variables.scss')

    expect(css).not.toMatch(/:root\b/)
    const block = extractHtmlPageBlock(css)
    expect(block).toContain('--nut-scale-f: 1')
    expect(block).toContain('--nut-icon-height:')
  })

  test.each(themeFiles)(
    '%s 使用 html, page 定义主题变量且不含 :root，避免 Skyline 整条规则被丢弃',
    (fileName) => {
      const css = compileStyleFile(fileName)

      expect(css).not.toMatch(/:root\b/)
      const block = extractHtmlPageBlock(css)
      expect(block).toContain('--nutui-brand-6:')
      expect(block).toContain('--nutui-color-primary:')
    }
  )

  test('theme-default.scss + variables.scss + countup.scss 经 postcss-css-variables 展开正常', async () => {
    const varsSource = readStyleWithoutFont('variables.scss')
    const themeSource = readStyleWithoutFont('theme-default.scss')
    const countupSource = fs.readFileSync(countupScssPath, 'utf8')

    const compiled = sass
      .compileString(`${themeSource}\n${varsSource}\n${countupSource}`, {
        loadPaths: [stylesDir],
        quietDeps: true,
        logger: { warn() {}, debug() {} },
      })
      .css.replace(/\r\n/g, '\n')

    expect(compiled).not.toMatch(/:root\b/)

    const result = await postcss([cssvariables()]).process(compiled, {
      from: undefined,
    })

    expect(result.css).not.toContain('undefined')
    expect(result.css).toMatch(
      /\.nut-countup-separator\s*\{[^}]*color:\s*#171a26/
    )
  })
})
