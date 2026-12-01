/* eslint-disable global-require */
import * as React from 'react'
import { act, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { themeConfig, setTheme, resetTheme } from '@/utils/theme'

// 默认按 Skyline 环境断言；非 Skyline 用例会单独切换为 false
const mockedIsSkyline = vi.hoisted(() => vi.fn(() => true))
vi.mock('@/utils/taro/is-skyline', () => ({
  default: mockedIsSkyline,
  isSkyline: mockedIsSkyline,
}))

const { MockView, MockText } = vi.hoisted(() => {
  const React = require('react')
  const passThrough = (tag: string) => {
    const Comp = React.forwardRef(({ children, ...props }: any, ref: any) =>
      React.createElement(tag, { ...props, ref }, children)
    )
    Comp.displayName = `Mock${tag}`
    return Comp
  }
  return { MockView: passThrough('div'), MockText: passThrough('span') }
})

vi.mock('@tarojs/components', () => ({
  View: MockView,
  Text: MockText,
}))

vi.mock('@tarojs/taro', () => ({
  default: { getEnv: () => 'WEAPP' },
  createSelectorQuery: vi.fn(),
  getEnv: () => 'WEAPP',
  nextTick: (cb: () => void) => cb(),
}))

vi.mock('@/utils/taro/get-rect', () => ({
  getRectInMultiPlatform: vi.fn(() => Promise.resolve({ left: 0, width: 0 })),
}))

// 依赖上方对 @tarojs/components 的 mock，需在 vi.mock 之后引入
// eslint-disable-next-line import/first
import { Rate } from '../rate.taro'

const itemIcons = (container: HTMLElement, index: number) =>
  Array.from(
    container.querySelectorAll<HTMLElement>(
      `.nut-rate-item:nth-child(${index + 1}) .nut-icon`
    )
  )

describe('Rate taro', () => {
  afterEach(() => {
    mockedIsSkyline.mockReturnValue(true)
    act(() => {
      resetTheme()
    })
  })

  it('半分时基础图标为禁用色，半宽覆盖层为主色', () => {
    const { container } = render(<Rate allowHalf defaultValue={2.5} />)

    const [baseIcon, halfIcon] = itemIcons(container, 2)
    expect(halfIcon).toBeTruthy()
    expect(baseIcon?.getAttribute('color')).toBe(themeConfig.disabledColor)
    expect(halfIcon?.getAttribute('color')).toBe(themeConfig.primaryColor)
    expect(baseIcon?.style.backgroundColor).toBe(themeConfig.disabledColor)
    expect(halfIcon?.style.backgroundColor).toBe(themeConfig.primaryColor)

    // 已选中的整星保持主色
    expect(itemIcons(container, 0)[0]?.getAttribute('color')).toBe(
      themeConfig.primaryColor
    )
    expect(itemIcons(container, 1)[0]?.getAttribute('color')).toBe(
      themeConfig.primaryColor
    )
    // 未选中的整星不渲染覆盖层
    expect(itemIcons(container, 3)).toHaveLength(1)
  })

  it('自定义 checkedIcon 未显式设置颜色时，半宽覆盖层补主色', () => {
    const { container } = render(
      <Rate
        allowHalf
        defaultValue={2.5}
        checkedIcon={<span data-testid="checked" />}
      />
    )

    const items = container.querySelectorAll('.nut-rate-item')
    const halfItems = container.querySelectorAll('.nut-rate-item-half')
    expect(halfItems).toHaveLength(3)

    const baseIcon = items[2].querySelector('.nut-rate-item-icon')
      ?.firstChild as HTMLElement
    expect(baseIcon.getAttribute('color')).toBe(themeConfig.disabledColor)

    const halfIcon = halfItems[2].firstChild as HTMLElement
    expect(halfIcon.getAttribute('data-testid')).toBe('checked')
    expect(halfIcon.getAttribute('color')).toBe(themeConfig.primaryColor)
  })

  it('自定义 checkedIcon 显式颜色时保持不变，未选中项覆盖为禁用色或清空由 CSS 取色', () => {
    const { container, unmount } = render(
      <Rate
        allowHalf
        defaultValue={2.5}
        checkedIcon={<span data-testid="checked" color="green" />}
      />
    )
    const halfItems = container.querySelectorAll('.nut-rate-item-half')
    expect((halfItems[2].firstChild as HTMLElement).getAttribute('color')).toBe(
      'green'
    )
    // Skyline 下未选中项覆盖为禁用色，避免整排都显示 green
    const uncheckedBase = container
      .querySelectorAll('.nut-rate-item')[3]
      .querySelector('.nut-rate-item-icon')?.firstChild as HTMLElement
    expect(uncheckedBase.getAttribute('color')).toBe(themeConfig.disabledColor)
    unmount()

    // 非 Skyline 下未选中项清空显式 color，交还 CSS 取禁用色
    mockedIsSkyline.mockReturnValue(false)
    const { container: webContainer } = render(
      <Rate
        defaultValue={2}
        checkedIcon={<span data-testid="checked" color="green" />}
      />
    )
    const webChecked = webContainer
      .querySelectorAll('.nut-rate-item')[0]
      .querySelector('.nut-rate-item-icon')?.firstChild as HTMLElement
    const webUnchecked = webContainer
      .querySelectorAll('.nut-rate-item')[3]
      .querySelector('.nut-rate-item-icon')?.firstChild as HTMLElement
    expect(webChecked.getAttribute('color')).toBe('green')
    expect(webUnchecked.getAttribute('color')).toBeNull()
  })

  it('禁用态下半宽覆盖层使用禁用色', () => {
    const { container } = render(<Rate allowHalf defaultValue={2.5} disabled />)
    const [, halfIcon] = itemIcons(container, 2)
    expect(halfIcon?.getAttribute('color')).toBe(themeConfig.disabledColor)
  })

  it('setTheme 后已挂载的图标跟随新主题色', () => {
    const { container } = render(<Rate allowHalf defaultValue={2.5} />)
    expect(itemIcons(container, 0)[0]?.getAttribute('color')).toBe('#ff0f23')
    expect(itemIcons(container, 2)[1]?.getAttribute('color')).toBe('#ff0f23')

    act(() => {
      setTheme({ primaryColor: '#10b981', disabledColor: '#123456' })
    })

    expect(itemIcons(container, 0)[0]?.getAttribute('color')).toBe('#10b981')
    expect(itemIcons(container, 2)[0]?.getAttribute('color')).toBe('#123456')
    expect(itemIcons(container, 2)[1]?.getAttribute('color')).toBe('#10b981')
  })

  it('setTheme 首次显式设置后，重复传入相同色值不触发重渲染', () => {
    let commits = 0
    const onRender = () => {
      commits += 1
    }
    const { container } = render(
      <React.Profiler id="rate" onRender={onRender}>
        <Rate defaultValue={3} />
      </React.Profiler>
    )
    const mounted = commits

    act(() => {
      // 与当前主题完全相同：首次显式设置通知一次（非 Skyline 端取色方式会变化）
      setTheme({ primaryColor: '#ff0f23', disabledColor: '#c2c4cc' })
    })
    expect(commits).toBe(mounted + 1)

    act(() => {
      // 已显式设置且色值未变，不通知
      setTheme({ primaryColor: '#ff0f23', disabledColor: '#c2c4cc' })
    })
    expect(commits).toBe(mounted + 1)

    act(() => {
      // 主题未变化，重复设置同样的新色值只通知一次
      setTheme({ primaryColor: '#10b981' })
      setTheme({ primaryColor: '#10b981' })
    })
    expect(commits).toBe(mounted + 2)
    expect(itemIcons(container, 0)[0]?.getAttribute('color')).toBe('#10b981')
  })

  it('非 Skyline 端默认不注入内联颜色（交由 CSS 变量），setTheme 后才注入', () => {
    mockedIsSkyline.mockReturnValue(false)
    const { container } = render(<Rate allowHalf defaultValue={2.5} />)

    expect(itemIcons(container, 0)[0]?.getAttribute('color')).toBeNull()
    expect(itemIcons(container, 2)[0]?.getAttribute('color')).toBeNull()
    expect(itemIcons(container, 2)[1]?.getAttribute('color')).toBeNull()

    act(() => {
      setTheme({ primaryColor: '#10b981' })
    })

    // 只注入被显式设置的键，未设置的 disabledColor 仍交给 CSS
    expect(itemIcons(container, 0)[0]?.getAttribute('color')).toBe('#10b981')
    expect(itemIcons(container, 2)[1]?.getAttribute('color')).toBe('#10b981')
    expect(itemIcons(container, 2)[0]?.getAttribute('color')).toBeNull()
  })
})
