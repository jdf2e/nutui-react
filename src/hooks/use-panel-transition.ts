import { useEffect, useRef, useState } from 'react'

export type TransitionStatus =
  | 'entering'
  | 'entered'
  | 'exiting'
  | 'exited'
  | 'unmounted'

export interface PanelTransitionProps {
  in?: boolean
  timeout?: number
  classNames?: string
  mountOnEnter?: boolean
  unmountOnExit?: boolean
  onEntered?: () => void
  onExited?: () => void
  nextFrame?: (run: () => void) => void
}

export function usePanelTransition({
  in: visible,
  timeout = 300,
  classNames = '',
  mountOnEnter,
  unmountOnExit,
  onEntered,
  onExited,
  nextFrame,
}: PanelTransitionProps) {
  // 普通面板首次可见时已经就位。手势面板需先挂载在屏外，下一帧再滑入。
  const [status, setStatus] = useState<TransitionStatus | 'pending'>(() => {
    if (visible) return nextFrame ? 'pending' : 'entered'
    return mountOnEnter || unmountOnExit ? 'unmounted' : 'exited'
  })
  const [animation, setAnimation] = useState({ timeout, classNames })
  const previous = useRef(visible)
  const callbacks = useRef({ onEntered, onExited })
  callbacks.current = { onEntered, onExited }

  useEffect(() => {
    // 普通面板沿用原来的 in 值比较。首次可见的手势面板仍需执行入场。
    if (visible === previous.current && status !== 'pending') return
    previous.current = visible
    let active = true
    let timer: ReturnType<typeof setTimeout>
    setAnimation({ timeout, classNames })
    const finish = () => {
      if (visible) {
        setStatus('entered')
        callbacks.current.onEntered?.()
      } else {
        setStatus(unmountOnExit ? 'unmounted' : 'exited')
        callbacks.current.onExited?.()
      }
    }
    const run = () => {
      if (!active) return
      // 普通 CSS 动画即使为 0ms 也保留异步回调，手势禁用动画时同步就位。
      if (nextFrame && !(timeout > 0)) return finish()
      setStatus(visible ? 'entering' : 'exiting')
      timer = setTimeout(finish, timeout)
    }
    if (visible && nextFrame && timeout > 0) {
      setStatus('pending')
      nextFrame(run)
    } else run()
    return () => {
      active = false
      clearTimeout(timer)
    }
    // 仅显隐反转时取消动画。时长和类名沿用开始值，回调读取最新值。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible])

  const running =
    status === 'entering' || status === 'exiting' || status === 'pending'
  return {
    status,
    duration: running ? animation.timeout : timeout,
    classNames: animation.classNames,
  }
}
