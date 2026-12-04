/* eslint-disable global-require */
import * as React from 'react'
import { fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@tarojs/taro', () => ({
  default: {
    getEnv: () => 'WEAPP',
  },
  getEnv: () => 'WEAPP',
}))

const { MockView, MockVideo } = vi.hoisted(() => {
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
    MockVideo: passThrough('video'),
  }
})

vi.mock('@tarojs/components', () => ({
  View: MockView,
  Video: MockVideo,
}))

vi.mock('@nutui/icons-react-taro', () => ({
  Close: () => <span data-testid="close-icon" />,
}))

vi.mock('@/packages/popup/index.taro', () => ({
  default: ({ visible, children, className, onClick }: any) =>
    visible ? (
      <div className={className} onClick={onClick}>
        {children}
      </div>
    ) : null,
}))

vi.mock('@/packages/image/index.taro', () => ({
  default: ({ src, onClick, style, className }: any) => (
    <img
      src={src}
      alt=""
      onClick={onClick}
      style={style}
      className={className}
    />
  ),
}))

vi.mock('@/packages/swiper/index.taro', () => ({
  default: ({ children, className, onChange }: any) => (
    <div
      className={className}
      data-testid="imagepreview-swiper"
      onClick={(e) => {
        e.stopPropagation()
        onChange?.({ detail: { current: 1 } })
      }}
    >
      {children}
    </div>
  ),
}))

vi.mock('@/packages/swiperitem/index.taro', () => ({
  default: ({ children, className }: any) => (
    <div className={className}>{children}</div>
  ),
}))

// eslint-disable-next-line import/first
import { ImagePreview } from '../imagepreview.taro'

describe('ImagePreview (Taro) Skyline 页号展示', () => {
  const images = [
    { src: 'https://example.com/1.png' },
    { src: 'https://example.com/2.png' },
    { src: 'https://example.com/3.png' },
    { src: 'https://example.com/4.png' },
  ]

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('页号应渲染为单个文本节点以避免 Skyline 下拆分换行', () => {
    const { container } = render(<ImagePreview images={images} visible />)
    const indexEl = container.querySelector('.nut-imagepreview-index')

    expect(indexEl).not.toBeNull()
    expect(indexEl?.textContent).toBe('1/4')
    expect(indexEl?.childNodes).toHaveLength(1)
    expect(indexEl?.childNodes[0].nodeType).toBe(Node.TEXT_NODE)
  })

  it('指定初始页码或切换页面后页号正确更新且保持单文本节点', () => {
    const onChange = vi.fn()
    const { container } = render(
      <ImagePreview
        images={images}
        visible
        defaultValue={3}
        onChange={onChange}
      />
    )
    const indexEl = container.querySelector('.nut-imagepreview-index')

    expect(indexEl?.textContent).toBe('3/4')
    expect(indexEl?.childNodes).toHaveLength(1)
    expect(indexEl?.childNodes[0].nodeType).toBe(Node.TEXT_NODE)

    const swiper = container.querySelector(
      '[data-testid="imagepreview-swiper"]'
    )!
    fireEvent.click(swiper)

    expect(onChange).toHaveBeenCalledWith(2)
    expect(indexEl?.textContent).toBe('2/4')
    expect(indexEl?.childNodes).toHaveLength(1)
    expect(indexEl?.childNodes[0].nodeType).toBe(Node.TEXT_NODE)
  })
})

describe('ImagePreview (Taro) document.addEventListener 守卫', () => {
  const images = [{ src: 'https://example.com/1.png' }]

  it('缺少 document.addEventListener 时初始化安全退出不抛错', () => {
    const setup = render(<div />)
    setup.unmount()

    const originalAddEventListener = document.addEventListener
    try {
      // @ts-expect-error simulate non-H5 Taro env
      document.addEventListener = undefined
      const { container } = render(<ImagePreview images={images} visible />)
      expect(container.querySelector('.nut-imagepreview')).not.toBeNull()
    } finally {
      document.addEventListener = originalAddEventListener
    }
  })

  it('正常环境下初始化注册预期触摸监听器', () => {
    const addSpy = vi.spyOn(document, 'addEventListener')
    try {
      render(<ImagePreview images={images} visible />)
      const eventNames = addSpy.mock.calls.map(([eventName]) => eventName)
      expect(eventNames).toContain('touchmove')
      expect(eventNames).toContain('touchend')
      expect(eventNames).toContain('touchcancel')
    } finally {
      addSpy.mockRestore()
    }
  })
})
