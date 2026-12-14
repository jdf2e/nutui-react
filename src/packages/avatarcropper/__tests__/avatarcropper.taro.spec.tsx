/* eslint-disable global-require */
import * as React from 'react'
import { render } from '@testing-library/react'
import '@testing-library/jest-dom'

const { canvasNode, createSelectorQuery, exec, node, select } = vi.hoisted(
  () => {
    const canvasNode = { getContext: vi.fn(() => null) }
    const query = {
      select: vi.fn(),
      node: vi.fn(),
      exec: vi.fn(),
    }
    query.select.mockReturnValue(query)
    query.node.mockImplementation((callback) => {
      query.exec.mockImplementation(() => callback({ node: canvasNode }))
      return query
    })
    return {
      canvasNode,
      createSelectorQuery: vi.fn(() => query),
      exec: query.exec,
      node: query.node,
      select: query.select,
    }
  }
)

const { MockCanvas, MockView } = vi.hoisted(() => {
  const React = require('react')
  const MockView = React.forwardRef(({ children, ...props }: any, ref: any) =>
    React.createElement('div', { ...props, ref }, children)
  )
  const MockCanvas = React.forwardRef((props: any, ref: any) =>
    React.createElement('canvas', { ...props, ref })
  )
  MockView.displayName = 'MockView'
  MockCanvas.displayName = 'MockCanvas'
  return { MockCanvas, MockView }
})

vi.mock('@tarojs/taro', () => ({
  createSelectorQuery,
  default: {
    SDKVersion: '2.7.0',
    createCanvasContext: vi.fn(() => ({})),
    getEnv: vi.fn(() => 'ALIPAY'),
  },
}))
vi.mock('@tarojs/components', () => ({
  Canvas: MockCanvas,
  View: MockView,
}))
vi.mock('@/packages/button/button.taro', () => ({
  Button: ({ children }: any) => <button type="button">{children}</button>,
}))
vi.mock('@/packages/configprovider/index.taro', () => ({
  useConfig: () => ({
    locale: {
      avatarCropper: { rotate: 'Rotate' },
      cancel: 'Cancel',
      confirm: 'Confirm',
      edit: 'Edit',
      reset: 'Reset',
    },
  }),
}))
vi.mock('@/utils/taro/get-system-info', () => ({
  getWindowInfo: () => ({
    pixelRatio: 2,
    windowHeight: 600,
    windowWidth: 300,
  }),
}))

// eslint-disable-next-line import/first
import { AvatarCropper } from '../avatarcropper.taro'

test('queries the Alipay canvas when the cropper mounts after page ready', () => {
  const { rerender } = render(<></>)
  expect(createSelectorQuery).not.toHaveBeenCalled()

  rerender(<AvatarCropper />)

  expect(createSelectorQuery).toHaveBeenCalledOnce()
  expect(select).toHaveBeenCalledWith(expect.stringMatching(/^#canvas-/))
  expect(node).toHaveBeenCalledOnce()
  expect(exec).toHaveBeenCalledOnce()
  expect(canvasNode).toMatchObject({ width: 600, height: 1200 })
})
