/* eslint-disable global-require */
import * as React from 'react'
import { act, fireEvent, render } from '@testing-library/react'
import '@testing-library/jest-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const nextTickQueue = vi.hoisted(() => [] as Array<() => void>)
const selectorQueries = vi.hoisted(
  () =>
    [] as Array<{
      selectors: string[]
      fieldsArgs: any[]
    }>
)
const selectorExecResults = vi.hoisted(() => ({
  current: [] as Array<() => any[]>,
}))
const rectHandler = vi.hoisted(() => ({
  current: (_el: any, _id?: string): any => ({ width: 300, height: 20 }),
}))

const flushNextTick = async () => {
  for (let round = 0; round < 4; round++) {
    const tasks = nextTickQueue.splice(0, nextTickQueue.length)
    if (tasks.length === 0) {
      await act(async () => {
        await Promise.resolve()
      })
      if (nextTickQueue.length === 0) break
    } else {
      await act(async () => {
        tasks.forEach((task) => task())
        await Promise.resolve()
      })
    }
  }
}

vi.mock('@/utils/taro/get-rect', () => ({
  getRectInMultiPlatformWithoutCache: vi.fn(
    async (el: any, harmonyId?: string) => rectHandler.current(el, harmonyId)
  ),
}))

vi.mock('@tarojs/taro', () => {
  const createSelectorQuery = () => {
    const record = {
      selectors: [] as string[],
      fieldsArgs: [] as any[],
    }
    selectorQueries.push(record)
    const api: any = {
      in: () => api,
      select: (sel: string) => {
        record.selectors.push(sel)
        return api
      },
      fields: (opts: any) => {
        record.fieldsArgs.push(opts)
        return api
      },
      exec: (cb: (res: any[]) => void) => {
        const factory = selectorExecResults.current.shift()
        cb(factory ? factory() : [])
      },
    }
    return api
  }

  return {
    default: {
      getEnv: () => 'WEAPP',
      nextTick: (cb: () => void) => nextTickQueue.push(cb),
      createSelectorQuery,
    },
    getEnv: () => 'WEAPP',
    nextTick: (cb: () => void) => nextTickQueue.push(cb),
    createSelectorQuery,
  }
})

const { MockView, MockText } = vi.hoisted(() => {
  const React = require('react')
  const passThrough = (tag: string, testTag: string) => {
    const Comp = React.forwardRef(({ children, ...props }: any, ref: any) =>
      React.createElement(
        tag,
        { ...props, 'data-taro-tag': testTag, ref },
        children
      )
    )
    Comp.displayName = `Mock${testTag}`
    return Comp
  }
  return {
    MockView: passThrough('div', 'view'),
    MockText: passThrough('span', 'text'),
  }
})

vi.mock('@tarojs/components', () => ({
  View: MockView,
  Text: MockText,
}))

// eslint-disable-next-line import/first
import { Ellipsis } from '../ellipsis.taro'

const sampleContent =
  'NutUI3.0上线后我们研发团队也在不断的优化、测试、使用、迭代 Vue3 的相关组件，但是在跨端小程序的开发过程中，发现没有合适的组件库可以支持多端开发。为了填补这一空白，同时为了优化开发者体验，让 NutUI 能够为更多的开发者带来便利，我们决定在 NutUI 中增加小程序多端适配的能力。'

describe('Ellipsis (Taro)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    nextTickQueue.length = 0
    selectorQueries.length = 0
    selectorExecResults.current = []
    rectHandler.current = () => ({ width: 300, height: 20 })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('仅渲染单个隐藏测量节点 rootContain，数字 width 同步到根节点与测量节点', () => {
    const { container } = render(<Ellipsis content="短文本" width={100} />)
    const root = container.querySelector('.nut-ellipsis') as HTMLElement
    const copies = container.querySelectorAll('.nut-ellipsis-copy')

    expect(root.style.width).toBe('100px')
    expect(copies).toHaveLength(1)
    expect((copies[0] as HTMLElement).style.width).toBe('100px')
    expect(copies[0].id).toMatch(/^rootContain/)
  })

  it('SelectorQuery 使用 size: true 与 kebab-case computedStyle，缺失 computedStyle 时同步宽度并完成多方向截断', async () => {
    for (const cfg of [
      { direction: 'end' as const, rows: 1 },
      { direction: 'start' as const, rows: 1 },
      { direction: 'middle' as const, rows: 1 },
      { direction: 'start' as const, rows: 3 },
    ]) {
      selectorQueries.length = 0
      selectorExecResults.current = [() => [{ width: 280, height: 20 }]]
      rectHandler.current = (el: any) => ({
        width: 280,
        height: el?.style?.width === '280px' ? 160 : 20,
      })

      const { container, unmount } = render(
        <Ellipsis
          content={sampleContent}
          direction={cfg.direction}
          rows={cfg.rows}
        />
      )
      await flushNextTick()

      expect(selectorQueries[0].fieldsArgs[0]).toEqual({
        size: true,
        computedStyle: [
          'line-height',
          'padding-top',
          'padding-bottom',
          'font-size',
        ],
      })

      const rootContain = container.querySelector(
        '[id^="rootContain"]'
      ) as HTMLElement
      expect(rootContain.style.width).toBe('280px')

      const display = container.querySelector(
        '.nut-ellipsis [data-taro-tag="text"]'
      ) as HTMLElement
      expect(display.textContent).toContain('...')
      expect(display.textContent!.length).toBeLessThan(sampleContent.length)
      if (cfg.direction === 'start') {
        expect(display.textContent!.startsWith('...')).toBe(true)
      }
      unmount()
    }
  })

  it('未超出最大高度时展示原文并将容器高度切换为 auto', async () => {
    selectorExecResults.current.push(() => [
      { width: 300, height: 20, 'line-height': '20px', 'font-size': '14px' },
    ])
    rectHandler.current = () => ({ width: 300, height: 20 })

    const { container } = render(<Ellipsis content="这是一段短文本" />)
    await flushNextTick()

    const box = container.querySelector(
      '.nut-ellipsis .nut-ellipsis-wordbreak'
    ) as HTMLElement
    expect(box.style.height).toBe('auto')
    expect(box.textContent).toBe('这是一段短文本')
  })

  it('逐字微调直到高度满足要求，并在字符耗尽时安全停止', async () => {
    selectorExecResults.current.push(() => [
      { width: 100, height: 20, 'line-height': '20px', 'font-size': '14px' },
    ])

    let callCount = 0
    rectHandler.current = () => {
      callCount += 1
      return { width: 100, height: callCount <= 3 ? 60 : 20 }
    }

    const { container } = render(
      <Ellipsis content="一二三四五六七八九十甲乙丙丁" direction="end" />
    )
    await flushNextTick()

    const initialText =
      container.querySelector('.nut-ellipsis [data-taro-tag="text"]')
        ?.textContent || ''

    await act(async () => {
      await vi.advanceTimersByTimeAsync(200)
    })

    const trimmedText =
      container.querySelector('.nut-ellipsis [data-taro-tag="text"]')
        ?.textContent || ''
    expect(trimmedText.length).toBeLessThan(initialText.length)

    // 极端情况：高度一直超限也不会死循环
    selectorExecResults.current = [
      () => [
        { width: 50, height: 20, 'line-height': '20px', 'font-size': '14px' },
      ],
    ]
    rectHandler.current = () => ({ width: 50, height: 100 })
    const { unmount } = render(<Ellipsis content="甲乙丙" direction="end" />)
    await flushNextTick()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000)
    })
    unmount()
  })

  it('展开/收起按钮使用嵌套 Text，点击触发 onChange 且阻止冒泡到 onClick', async () => {
    const onClick = vi.fn()
    const onChange = vi.fn()
    selectorExecResults.current.push(() => [
      { width: 240, height: 20, 'line-height': '20px', 'font-size': '14px' },
    ])
    rectHandler.current = () => ({ width: 240, height: 120 })

    const { container } = render(
      <Ellipsis
        content={sampleContent}
        direction="start"
        expandText="展开"
        collapseText="收起"
        onClick={onClick}
        onChange={onChange}
      />
    )
    await flushNextTick()

    const action = container.querySelector('.nut-ellipsis-text') as HTMLElement
    expect(action).toBeInTheDocument()
    expect(action.getAttribute('data-taro-tag')).toBe('text')
    expect(action.parentElement?.getAttribute('data-taro-tag')).toBe('text')
    expect(action).toHaveTextContent('展开')

    await act(async () => {
      fireEvent.click(action)
    })
    expect(onChange).toHaveBeenCalledWith('expand')
    expect(onClick).not.toHaveBeenCalled()

    const collapseAction = container.querySelector(
      '.nut-ellipsis-text'
    ) as HTMLElement
    expect(collapseAction).toHaveTextContent('收起')

    await act(async () => {
      fireEvent.click(collapseAction)
    })
    expect(onChange).toHaveBeenCalledWith('collapse')
    expect(onClick).not.toHaveBeenCalled()
  })
})
