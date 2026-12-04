/* eslint-disable global-require */
import * as React from 'react'
import { act, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const {
  canvasNodeState,
  createImageMock,
  canvasToTempFilePathMock,
  chooseImageMock,
  getImageInfoMock,
  MockView,
  MockCanvas,
} = vi.hoisted(() => {
  const React = require('react')
  const nodeState = {
    node: null as any,
  }
  const createImage = vi.fn(() => {
    const img: any = {}
    Object.defineProperty(img, 'src', {
      set() {
        Promise.resolve().then(() => {
          img.onload?.()
        })
      },
    })
    return img
  })
  const canvasToTempFilePath = vi.fn(({ success }: any) => {
    success?.({ tempFilePath: 'tmp://cropped.png' })
  })
  const chooseImage = vi.fn(({ success }: any) => {
    success?.({ tempFiles: [{ path: 'tmp://picked.png', size: 100 }] })
  })
  const getImageInfo = vi.fn(() =>
    Promise.resolve({ width: 200, height: 200, path: 'tmp://picked.png' })
  )
  const passThrough = (tag: string) => {
    const Comp = React.forwardRef(({ children, ...props }: any, ref: any) =>
      React.createElement(tag, { ...props, ref }, children)
    )
    Comp.displayName = `Mock${tag}`
    return Comp
  }
  return {
    canvasNodeState: nodeState,
    createImageMock: createImage,
    canvasToTempFilePathMock: canvasToTempFilePath,
    chooseImageMock: chooseImage,
    getImageInfoMock: getImageInfo,
    MockView: passThrough('div'),
    MockCanvas: passThrough('canvas'),
  }
})

vi.mock('@tarojs/taro', () => {
  const createSelectorQuery = vi.fn(() => ({
    select: vi.fn(() => ({
      node: vi.fn((cb: (res: any) => void) => ({
        exec: vi.fn(() => {
          cb({ node: canvasNodeState.node })
        }),
      })),
    })),
  }))
  const taroMock = {
    getEnv: () => 'ALIPAY',
    SDKVersion: '2.8.0',
    nextTick: (cb: () => void) => {
      Promise.resolve().then(cb)
    },
    createCanvasContext: vi.fn(() => ({})),
    chooseImage: chooseImageMock,
    getImageInfo: getImageInfoMock,
    canvasToTempFilePath: canvasToTempFilePathMock,
    useReady: vi.fn(),
    createSelectorQuery,
  }
  return {
    default: taroMock,
    useReady: taroMock.useReady,
    createSelectorQuery,
  }
})

vi.mock('@tarojs/components', () => ({
  View: MockView,
  Canvas: MockCanvas,
}))

vi.mock('@/utils/taro/get-system-info', () => ({
  getWindowInfo: () => ({
    windowWidth: 375,
    windowHeight: 667,
    pixelRatio: 2,
  }),
}))

vi.mock('@/packages/button/button.taro', () => ({
  Button: ({ children, ...props }: any) => (
    <button type="button" {...props}>
      {children}
    </button>
  ),
}))

vi.mock('@/packages/configprovider/index.taro', () => ({
  useConfig: () => ({
    locale: {
      cancel: '取消',
      reset: '重置',
      confirm: '确认',
      edit: '编辑',
      avatarCropper: {
        rotate: '旋转',
      },
    },
  }),
}))

// eslint-disable-next-line import/first
import { AvatarCropper } from '../avatarcropper.taro'

describe('AvatarCropper (Taro) Alipay Canvas 2D 初始化与空画布防护', () => {
  beforeEach(() => {
    const ctx2d = {
      resetTransform: vi.fn(),
      clearRect: vi.fn(),
      fillStyle: '',
      fillRect: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      scale: vi.fn(),
      drawImage: vi.fn(),
    }
    canvasNodeState.node = {
      width: 0,
      height: 0,
      createImage: createImageMock,
      getContext: vi.fn(() => ctx2d),
    }
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('页面 ready 后挂载时通过 nextTick 初始化 cropperCanvas 并完成选图和导出', async () => {
    const onConfirm = vi.fn()
    const { container } = render(<AvatarCropper onConfirm={onConfirm} />)

    await act(async () => {
      await Promise.resolve()
    })

    const editTrigger = container.querySelector(
      '.nut-avatar-cropper-edit-text'
    ) as HTMLElement
    await act(async () => {
      fireEvent.click(editTrigger)
    })

    await waitFor(() => {
      expect(createImageMock).toHaveBeenCalledTimes(1)
    })

    const toolbarItems = container.querySelectorAll(
      '.nut-avatar-cropper-popup-toolbar-item'
    )
    const confirmItem = toolbarItems[3] as HTMLElement
    await act(async () => {
      fireEvent.click(confirmItem)
    })

    expect(canvasToTempFilePathMock).toHaveBeenCalledTimes(1)
    expect(onConfirm).toHaveBeenCalledWith('tmp://cropped.png')
  })

  it('cropperCanvas 为空时选图与确认裁剪均安全退出且不调用导出', async () => {
    canvasNodeState.node = null
    const onConfirm = vi.fn()
    const { container } = render(<AvatarCropper onConfirm={onConfirm} />)

    await act(async () => {
      await Promise.resolve()
    })

    const editTrigger = container.querySelector(
      '.nut-avatar-cropper-edit-text'
    ) as HTMLElement
    await act(async () => {
      fireEvent.click(editTrigger)
    })

    await waitFor(() => {
      expect(getImageInfoMock).toHaveBeenCalledTimes(1)
    })
    expect(createImageMock).not.toHaveBeenCalled()

    const toolbarItems = container.querySelectorAll(
      '.nut-avatar-cropper-popup-toolbar-item'
    )
    const confirmItem = toolbarItems[3] as HTMLElement
    await act(async () => {
      fireEvent.click(confirmItem)
    })

    expect(canvasToTempFilePathMock).not.toHaveBeenCalled()
    expect(onConfirm).not.toHaveBeenCalled()
  })
})
