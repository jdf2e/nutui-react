// import * as renderer from 'react-test-renderer'
import * as React from 'react'
import '@testing-library/jest-dom'
import { render, fireEvent, waitFor } from '@testing-library/react'

import { Jd } from '@nutui/icons-react'
import Toast from '@/packages/toast'
import Cell from '@/packages/cell'
import Notification from '@/packages/toast/Notification'

const onClickToast = vi.fn((type, msg, options?) => {
  switch (type) {
    case 'text':
      Toast.show({ content: msg, ...options })
      break
    case 'success':
      Toast.show({ content: msg, icon: 'success', ...options })
      break
    case 'fail':
      Toast.show({ content: msg, icon: 'fail', ...options })
      break
    case 'warn':
      Toast.show({ content: msg, icon: 'warn', ...options })
      break
    case 'loading':
      Toast.show({ content: msg, icon: 'loading', ...options })
      break
    default:
      break
  }
})

test('event click-show-toast test', async () => {
  const { getByTestId } = render(
    <Cell
      data-testid="emit-click"
      onClick={() => onClickToast('text', '文案', { id: 'custom1' })}
    />
  )
  await waitFor(() => {
    fireEvent.click(getByTestId('emit-click'))
    expect(onClickToast).toBeCalled()
    expect(document.body.querySelector('.nut-toast')).toBeTruthy()
  })
})

test('test toast props', async () => {
  const { getByTestId } = render(
    <Cell
      data-testid="emit-click"
      onClick={() =>
        onClickToast('text', '文案', {
          id: 'custom2',
          duration: 2,
          title: 'title展示',
          icon: <Jd />,
          size: 'small',
        })
      }
    />
  )
  await waitFor(() => {
    fireEvent.click(getByTestId('emit-click'))
    expect(onClickToast).toBeCalled()
    expect(document.querySelector('.nut-toast-text')?.innerHTML).toBe('文案')
    expect(document.querySelector('.nut-toast-inner')).toHaveClass(
      'nut-toast-inner-small'
    )
    expect(document.querySelector('.nut-toast')).toHaveClass(
      'nut-toast-has-icon'
    )
    expect(document.querySelector('.nut-icon')).toHaveClass('nut-icon-Jd')
    expect(document.querySelector('.nut-toast-title')?.innerHTML).toBe(
      'title展示'
    )
  })
})

test('event show-success-toast', async () => {
  const { getByTestId } = render(
    <Cell
      data-testid="emit-click"
      onClick={() => onClickToast('success', 'success')}
    />
  )
  await waitFor(() => {
    fireEvent.click(getByTestId('emit-click'))
    expect(onClickToast).toBeCalled()
    expect(document.querySelector('.nut-icon')).toHaveClass(
      'nut-icon nut-icon-Success'
    )
    expect(document.querySelector('.nut-toast-text')?.innerHTML).toBe('success')
  })
})

test('event show-fail-toast', async () => {
  const { getByTestId } = render(
    <Cell
      data-testid="emit-click"
      onClick={() => onClickToast('fail', 'fail')}
    />
  )
  await waitFor(() => {
    fireEvent.click(getByTestId('emit-click'))
    expect(onClickToast).toBeCalled()
    expect(document.querySelector('.nut-icon')).toHaveClass('nut-icon-Failure')
    expect(document.querySelector('.nut-toast-text')?.innerHTML).toBe('fail')
  })
})

test('event show-warn-toast', async () => {
  const { getByTestId } = render(
    <Cell
      data-testid="emit-click"
      onClick={() => onClickToast('warn', 'warn')}
    />
  )
  await waitFor(() => {
    fireEvent.click(getByTestId('emit-click'))
    expect(onClickToast).toBeCalled()
    expect(document.querySelector('.nut-icon')).toHaveClass('nut-icon-Tips')
    expect(document.querySelector('.nut-toast-text')?.innerHTML).toBe('warn')
  })
})

test('event show-loading-toast', async () => {
  const { getByTestId } = render(
    <Cell
      data-testid="emit-click"
      onClick={() => onClickToast('loading', 'loading')}
    />
  )
  await waitFor(() => {
    fireEvent.click(getByTestId('emit-click'))
    expect(onClickToast).toBeCalled()
    expect(document.querySelector('.nut-icon')).toHaveClass('nut-icon-loading')
    expect(document.querySelector('.nut-toast-text')?.innerHTML).toBe('loading')
  })
})

test('toast without overlay and non-blocking mode test', async () => {
  const { getByTestId } = render(
    <Cell
      data-testid="emit-click"
      onClick={() =>
        Toast.show({
          content: '非阻断提示',
          hasOverlay: false,
        })
      }
    />
  )
  await waitFor(() => {
    fireEvent.click(getByTestId('emit-click'))
    expect(document.querySelector('.nut-toast-text')?.innerHTML).toBe(
      '非阻断提示'
    )
    expect(document.querySelector('.nut-overlay')).toBeNull()
    expect(document.querySelector('.nut-toast-overlay')).toBeNull()
  })
})

test('toast with overlay and onClick content event test', async () => {
  const onClick = vi.fn()
  const { getByTestId } = render(
    <Cell
      data-testid="emit-click"
      onClick={() =>
        Toast.show({
          content: '可点击提示',
          hasOverlay: true,
          onClick,
        })
      }
    />
  )
  await waitFor(() => {
    fireEvent.click(getByTestId('emit-click'))
    expect(document.querySelector('.nut-overlay')).toBeNull()
    expect(document.querySelector('.nut-toast-overlay')).toBeTruthy()

    const inner = document.querySelector('.nut-toast-inner') as HTMLElement
    expect(inner).toBeTruthy()
    fireEvent.click(inner)
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})

test('applies zIndex to the wrapper and keeps overlay and content styles separate', () => {
  const { container } = render(
    <Notification
      duration={0}
      zIndex={1666}
      style={{ backgroundColor: 'rgb(1, 2, 3)' }}
      overlayStyle={{ opacity: 0.4 }}
      contentStyle={{ color: 'rgb(4, 5, 6)' }}
      content="分层样式"
    />
  )
  const wrapper = container.querySelector('.nut-toast-wrapper') as HTMLElement
  const overlay = container.querySelector('.nut-toast-overlay') as HTMLElement
  const inner = container.querySelector('.nut-toast-inner') as HTMLElement

  expect(wrapper).toHaveStyle({ zIndex: '1666' })
  expect(overlay).toHaveStyle({
    backgroundColor: 'rgb(1, 2, 3)',
    opacity: '0.4',
  })
  expect(inner).toHaveStyle({ color: 'rgb(4, 5, 6)' })
  expect(inner.style.backgroundColor).toBe('')
})

test('releases the H5 body scroll lock when disabled and unmounted', () => {
  const { rerender, unmount } = render(
    <Notification duration={0} lockScroll content="滚动锁定" />
  )
  expect(document.body).toHaveClass('nut-overflow-hidden')

  rerender(<Notification duration={0} lockScroll={false} content="滚动锁定" />)
  expect(document.body).not.toHaveClass('nut-overflow-hidden')

  rerender(<Notification duration={0} lockScroll content="滚动锁定" />)
  expect(document.body).toHaveClass('nut-overflow-hidden')
  unmount()
  expect(document.body).not.toHaveClass('nut-overflow-hidden')
})
