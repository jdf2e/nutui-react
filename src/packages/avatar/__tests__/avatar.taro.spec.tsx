/* eslint-disable global-require */
import * as React from 'react'
import * as fs from 'fs'
import * as path from 'path'
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

const { MockView, MockImage } = vi.hoisted(() => {
  const React = require('react')
  const passThrough = (tag: string) => {
    const Comp = React.forwardRef(({ children, ...props }: any, ref: any) =>
      React.createElement(tag, { ...props, ref }, children)
    )
    Comp.displayName = `Mock${tag}`
    return Comp
  }
  return {
    MockView: passThrough('div'),
    MockImage: passThrough('img'),
  }
})

vi.mock('@tarojs/components', () => ({
  View: MockView,
  Image: MockImage,
}))
vi.mock('@tarojs/taro', () => ({
  default: {
    getEnv: () => 'WEAPP',
  },
  getEnv: () => 'WEAPP',
}))

// 依赖上方对 @tarojs/components 的 mock，需在 vi.mock 之后引入
// eslint-disable-next-line import/first
import { Avatar } from '../avatar.taro'

describe('Avatar (Taro) Skyline 适配', () => {
  it('默认 User 图标透传 color prop（含默认值与显式值）', () => {
    const { container } = render(
      <>
        <Avatar />
        <Avatar color="#ff0f23" />
      </>
    )
    const icons = container.querySelectorAll<HTMLElement>(
      '.nut-avatar .nut-icon'
    )
    expect(icons[0]?.getAttribute('color')).toBe('#666')
    expect(icons[1]?.getAttribute('color')).toBe('#ff0f23')
  })

  it('未传 Avatar.color 时保留 icon 自身 color，显式传 Avatar.color 时覆盖', () => {
    const { container } = render(
      <>
        <Avatar
          icon={<i className="nut-icon custom-icon-self" color="#00aa00" />}
        />
        <Avatar
          color="#112233"
          icon={<i className="nut-icon custom-icon-override" color="#00aa00" />}
        />
      </>
    )
    expect(
      container.querySelector('.custom-icon-self')?.getAttribute('color')
    ).toBe('#00aa00')
    expect(
      container.querySelector('.custom-icon-override')?.getAttribute('color')
    ).toBe('#112233')
  })

  it('默认空 size 时不产生 NaNpx 内联宽高', () => {
    const { container } = render(<Avatar size="">N</Avatar>)
    const avatar = container.querySelector<HTMLElement>('.nut-avatar')
    expect(avatar?.style.width).toBe('')
    expect(avatar?.style.height).toBe('')
  })

  it('avatargroup.scss 不包含 :first-of-type 且 [dir="rtl"] 与 .nut-rtl 分离', () => {
    const scssPath = path.resolve(
      __dirname,
      '../../avatargroup/avatargroup.scss'
    )
    const content = fs.readFileSync(scssPath, 'utf8')
    expect(content).not.toContain(':first-of-type')
    expect(content).not.toMatch(/\[dir=['"]rtl['"]\][^}]*,\s*\.nut-rtl/)
    expect(content).toContain('.nut-rtl .nut-avatar-group')
  })
})
