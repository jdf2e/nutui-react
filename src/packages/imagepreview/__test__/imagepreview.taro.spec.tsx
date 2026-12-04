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

  it('registers and cleans up real touch listeners in a DOM host', () => {
    const addSpy = vi.spyOn(document, 'addEventListener')
    const removeSpy = vi.spyOn(document, 'removeEventListener')
    const { unmount } = render(<ImagePreview images={images} visible />)

    expect(addSpy).toHaveBeenCalledWith('touchmove', expect.any(Function))
    expect(addSpy).toHaveBeenCalledWith('touchend', expect.any(Function))
    expect(addSpy).toHaveBeenCalledWith('touchcancel', expect.any(Function))
    unmount()
    expect(removeSpy).toHaveBeenCalledWith('touchmove', expect.any(Function))
    expect(removeSpy).toHaveBeenCalledWith('touchend', expect.any(Function))
    expect(removeSpy).toHaveBeenCalledWith('touchcancel', expect.any(Function))

    addSpy.mockRestore()
    removeSpy.mockRestore()
  })

  it('does not require document.addEventListener in a non-DOM Taro host', () => {
    const original = document.addEventListener
    // @ts-expect-error simulate a non-DOM Taro host
    document.addEventListener = undefined
    try {
      const { unmount } = render(<ImagePreview images={images} visible />)
      unmount()
    } finally {
      document.addEventListener = original
    }
  })
})
