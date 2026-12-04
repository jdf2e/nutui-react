import { describe, expect, it } from 'vitest'
import { kebabCase } from '../kebab-case'

describe('kebabCase', () => {
  it('保持常规主题变量键名转换一致', () => {
    expect(kebabCase('nutuiColorPrimary')).toBe('nutui-color-primary')
    expect(kebabCase('XMLHttpRequest')).toBe('xml-http-request')
    expect(kebabCase('fontSize14px')).toBe('font-size-14-px')
    expect(kebabCase('--nutui-color-primary')).toBe('nutui-color-primary')
  })

  it('先去除拉丁字母变音符号再分词', () => {
    expect(kebabCase('caféColor')).toBe('cafe-color')
    expect(kebabCase('naïveTheme')).toBe('naive-theme')
    expect(kebabCase('résuméItem')).toBe('resume-item')
  })

  it('空值与非字母数字串返回空字符串', () => {
    expect(kebabCase('')).toBe('')
    expect(kebabCase('---')).toBe('')
  })
})
