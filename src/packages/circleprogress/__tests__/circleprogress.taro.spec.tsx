/* eslint-disable global-require */
import * as React from 'react'
import { render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { MockView } = vi.hoisted(() => {
  const React = require('react')
  const MockView = React.forwardRef(
    ({ children, style, ...props }: any, ref: any) =>
      React.createElement(
        'div',
        {
          ...props,
          style,
          'data-taro-style': style ? JSON.stringify(style) : undefined,
          ref,
        },
        children
      )
  )
  MockView.displayName = 'MockView'
  return {
    MockView,
  }
})

vi.mock('@tarojs/components', () => ({
  View: MockView,
}))

// eslint-disable-next-line import/first
import { CircleProgress } from '../circleprogress.taro'

const getRingElement = (container: HTMLElement) =>
  container.firstElementChild?.firstElementChild as HTMLElement

const getRingTaroStyle = (ring: HTMLElement): React.CSSProperties =>
  JSON.parse(ring.getAttribute('data-taro-style') || '{}')

describe('CircleProgress (Taro)', () => {
  beforeEach(() => {
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 1)
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('uses explicit SVG dimensions and non-repeating full-size background by default (radius=50)', () => {
    const { container, getByTestId } = render(
      <CircleProgress data-testid="circle-default" percent={50}>
        50%
      </CircleProgress>
    )
    const root = getByTestId('circle-default')
    const ring = getRingElement(container)
    const taroStyle = getRingTaroStyle(ring)

    expect(root.style.width).toBe('100px')
    expect(root.style.height).toBe('100px')
    expect(ring.style.backgroundRepeat).toBe('no-repeat')
    expect(ring.style.backgroundPosition).toBe('center center')
    expect(ring.style.backgroundSize).toBe('100% 100%')
    expect(taroStyle.backgroundPosition).toBe('center')
    expect(taroStyle.backgroundImage).toContain(
      "width='100' height='100' viewBox='0 0 100 100'"
    )
  })

  it('scales SVG and background cleanly for larger custom radius (radius=60)', () => {
    const { container, getByTestId } = render(
      <CircleProgress data-testid="circle-large" percent={50} radius={60}>
        50%
      </CircleProgress>
    )
    const root = getByTestId('circle-large')
    const ring = getRingElement(container)
    const taroStyle = getRingTaroStyle(ring)

    expect(root.style.width).toBe('120px')
    expect(root.style.height).toBe('120px')
    expect(ring.style.backgroundRepeat).toBe('no-repeat')
    expect(ring.style.backgroundPosition).toBe('center center')
    expect(ring.style.backgroundSize).toBe('100% 100%')
    expect(taroStyle.backgroundPosition).toBe('center')
    expect(taroStyle.backgroundImage).toContain(
      "width='120' height='120' viewBox='0 0 100 100'"
    )
  })

  it('scales SVG and background cleanly for smaller custom radius (radius=30)', () => {
    const { container, getByTestId } = render(
      <CircleProgress data-testid="circle-small" percent={50} radius={30}>
        50%
      </CircleProgress>
    )
    const root = getByTestId('circle-small')
    const ring = getRingElement(container)
    const taroStyle = getRingTaroStyle(ring)

    expect(root.style.width).toBe('60px')
    expect(root.style.height).toBe('60px')
    expect(ring.style.backgroundRepeat).toBe('no-repeat')
    expect(ring.style.backgroundPosition).toBe('center center')
    expect(ring.style.backgroundSize).toBe('100% 100%')
    expect(taroStyle.backgroundPosition).toBe('center')
    expect(taroStyle.backgroundImage).toContain(
      "width='60' height='60' viewBox='0 0 100 100'"
    )
  })

  it('omits SVG width/height attributes when radius is non-positive while keeping background sizing', () => {
    const { container, getByTestId } = render(
      <CircleProgress data-testid="circle-zero" percent={50} radius={0}>
        50%
      </CircleProgress>
    )
    const root = getByTestId('circle-zero')
    const ring = getRingElement(container)
    const taroStyle = getRingTaroStyle(ring)

    expect(root.style.width).toBe('0px')
    expect(root.style.height).toBe('0px')
    expect(ring.style.backgroundRepeat).toBe('no-repeat')
    expect(ring.style.backgroundSize).toBe('100% 100%')
    expect(taroStyle.backgroundImage).toContain("viewBox='0 0 100 100'")
    expect(taroStyle.backgroundImage).not.toContain("width='0'")
  })
})
