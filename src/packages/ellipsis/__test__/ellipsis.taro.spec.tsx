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

const advanceAndFlush = async (ms: number) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
  await flushNextTick()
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

const hasLoneSurrogate = (text: string) => {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = text.charCodeAt(i + 1)
      if (!(next >= 0xdc00 && next <= 0xdfff)) return true
      i++
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return true
    }
  }
  return false
}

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

  it('保留调用方 id，仅渲染单个隐藏测量节点 rootContain，数字 width 同步到根节点与测量节点', async () => {
    selectorExecResults.current.push(() => [{ width: 100, height: 20 }])
    rectHandler.current = () => ({ width: 100, height: 120 })

    const { container } = render(
      <Ellipsis id="description" content={sampleContent} width={100} />
    )
    const root = container.querySelector('.nut-ellipsis') as HTMLElement
    const copies = container.querySelectorAll('.nut-ellipsis-copy')

    expect(root.id).toBe('description')
    expect(root.style.width).toBe('100px')
    expect(copies).toHaveLength(1)
    expect((copies[0] as HTMLElement).style.width).toBe('100px')
    expect(copies[0].id).toMatch(/^rootContain/)
    expect(copies[0]).toHaveClass('nut-ellipsis-wordbreak')

    await flushNextTick()
    expect(selectorQueries[0].selectors[0]).toMatch(/^#content/)

    await advanceAndFlush(100)
    rectHandler.current = () => ({ width: 100, height: 20 })
    await advanceAndFlush(50)

    const display = container.querySelector(
      '.nut-ellipsis [data-taro-tag="text"]'
    ) as HTMLElement
    expect(display.textContent).toContain('...')
    expect(display.textContent!.length).toBeLessThan(sampleContent.length)
  })

  it('查询正文内容容器可用宽度且不将根节点垂直内边距计入 maxH，支持多方向截断', async () => {
    for (const cfg of [
      { direction: 'end' as const, rows: 1 },
      { direction: 'start' as const, rows: 1 },
      { direction: 'middle' as const, rows: 1 },
      { direction: 'start' as const, rows: 3 },
    ]) {
      selectorQueries.length = 0
      selectorExecResults.current = [() => [{ width: 200, height: 20 }]]
      let callCount = 0
      rectHandler.current = (el: any) => {
        callCount += 1
        if (el?.style?.width !== '200px') return { width: 0, height: 20 }
        // 超过 rows=1 (maxH=30) 或 rows=3 (maxH=70) 后在验证轮返回适配高度
        return { width: 200, height: callCount === 1 ? 80 : 20 }
      }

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
        computedStyle: ['line-height', 'font-size'],
      })

      const rootContain = container.querySelector(
        '[id^="rootContain"]'
      ) as HTMLElement
      expect(rootContain.style.width).toBe('200px')

      await advanceAndFlush(50)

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

    const box = container.querySelector('[id^="content"]') as HTMLElement
    expect(box.style.height).toBe('auto')
    expect(box.textContent).toBe('这是一段短文本')
  })

  it('验证期间仅在隐藏副本微调，确认适配后再一次性更新可见正文，并在字符耗尽时保留至少一个省略号', async () => {
    selectorExecResults.current.push(() => [
      {
        width: 100,
        height: 20,
        'line-height': '20px',
        'font-size': '14px',
      },
    ])

    let callCount = 0
    rectHandler.current = () => {
      callCount += 1
      return { width: 100, height: callCount <= 3 ? 60 : 20 }
    }

    const longWord = 'supercalifragilisticexpialidocious1234567890'
    const { container } = render(
      <Ellipsis content={longWord} direction="end" />
    )
    await flushNextTick()

    // 未完成验证前可见节点保持限高 20px 且不提前露出未验证的省略文本
    const contentBox = container.querySelector('[id^="content"]') as HTMLElement
    expect(contentBox.style.height).toBe('20px')
    expect(contentBox.textContent).toBe(longWord)

    const copyEl = container.querySelector('[id^="rootContain"]') as HTMLElement
    const firstCandidate = copyEl.textContent || ''
    expect(firstCandidate).toContain('...')

    await advanceAndFlush(150)

    expect(contentBox.style.height).not.toBe('20px')
    expect(contentBox.textContent).toContain('...')
    expect(contentBox.textContent!.length).toBeLessThan(firstCandidate.length)

    // 极端窄宽度导致正文字段全部耗尽时仍保留一个 symbol
    selectorExecResults.current = [
      () => [
        { width: 20, height: 20, 'line-height': '20px', 'font-size': '14px' },
      ],
    ]
    rectHandler.current = () => ({ width: 20, height: 100 })
    const narrow = render(<Ellipsis content="甲乙丙" direction="end" />)
    await flushNextTick()
    await advanceAndFlush(500)

    const narrowDisplay = narrow.container.querySelector(
      '.nut-ellipsis [data-taro-tag="text"]'
    ) as HTMLElement
    expect(narrowDisplay.textContent).toBe('...')
    narrow.unmount()
  })

  it('按 Unicode 码点截断与微调 emoji 代理对，不产生残缺代理字符', async () => {
    const emojis = '😀😀😀😀😀'
    selectorExecResults.current.push(() => [
      { width: 40, height: 20, 'line-height': '20px', 'font-size': '14px' },
    ])
    let calls = 0
    rectHandler.current = () => {
      calls += 1
      return { width: 40, height: calls <= 2 ? 40 : 20 }
    }

    const { container } = render(
      <Ellipsis content={emojis} symbol="…" direction="end" />
    )
    await flushNextTick()
    await advanceAndFlush(150)

    const display = container.querySelector(
      '.nut-ellipsis [data-taro-tag="text"]'
    ) as HTMLElement
    expect(hasLoneSurrogate(display.textContent || '')).toBe(false)
    expect(display.textContent).toBe('😀…')
  })

  it('已展开状态下更新 content 时保留展开正文与收起按钮，不闪烁回退至 20px', async () => {
    selectorExecResults.current.push(
      () => [
        { width: 240, height: 20, 'line-height': '20px', 'font-size': '14px' },
      ],
      () => [
        { width: 240, height: 20, 'line-height': '20px', 'font-size': '14px' },
      ]
    )
    let calls = 0
    rectHandler.current = () => {
      calls += 1
      return { width: 240, height: calls % 2 === 1 ? 120 : 20 }
    }

    const { container, rerender } = render(
      <Ellipsis
        content={sampleContent}
        direction="end"
        expandText="展开"
        collapseText="收起"
      />
    )
    await flushNextTick()
    await advanceAndFlush(50)

    const expandBtn = container.querySelector(
      '.nut-ellipsis-text'
    ) as HTMLElement
    await act(async () => {
      fireEvent.click(expandBtn)
    })

    const nextContent = `更新后的长文本：${sampleContent}`
    rerender(
      <Ellipsis
        content={nextContent}
        direction="end"
        expandText="展开"
        collapseText="收起"
      />
    )

    // 重新测量期间仍保持完整展开正文与“收起”按钮，不被限高到 20px
    const contentBox = container.querySelector('[id^="content"]') as HTMLElement
    expect(contentBox.style.height).not.toBe('20px')
    expect(contentBox.textContent).toContain(nextContent)
    expect(container.querySelector('.nut-ellipsis-text')).toHaveTextContent(
      '收起'
    )

    await flushNextTick()
    await advanceAndFlush(50)

    const collapseBtn = container.querySelector(
      '.nut-ellipsis-text'
    ) as HTMLElement
    await act(async () => {
      fireEvent.click(collapseBtn)
    })

    expect(contentBox.textContent).toContain('...')
    expect(contentBox.textContent).toContain('更新后的长文本')
    expect(contentBox.textContent!.length).toBeLessThan(nextContent.length)
  })

  it('展开/收起按钮使用嵌套 Text，点击触发 onChange 且阻止冒泡到 onClick', async () => {
    const onClick = vi.fn()
    const onChange = vi.fn()
    selectorExecResults.current.push(() => [
      { width: 240, height: 20, 'line-height': '20px', 'font-size': '14px' },
    ])
    let calls = 0
    rectHandler.current = () => {
      calls += 1
      return { width: 240, height: calls === 1 ? 120 : 20 }
    }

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
    await advanceAndFlush(50)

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
