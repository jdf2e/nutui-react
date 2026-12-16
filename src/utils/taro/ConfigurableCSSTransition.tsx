import React, {
  useState,
  useEffect,
  useRef,
  cloneElement,
  useCallback,
} from 'react'

export type TransitionStatus =
  'entering' | 'entered' | 'exiting' | 'exited' | 'unmounted'

interface CSSTransitionProps {
  in?: boolean
  timeout?: number
  classNames?: string
  nodeRef?: React.RefObject<any>
  mountOnEnter?: boolean
  unmountOnExit?: boolean
  onEntered?: () => void
  onExited?: () => void
  children: React.ReactElement
}

const ConfigurableCSSTransition: React.FC<CSSTransitionProps> = (props) => {
  const {
    in: inPhase,
    timeout = 300,
    classNames: baseClassName = '',
    nodeRef,
    mountOnEnter,
    unmountOnExit,
    onEntered,
    onExited,
    children,
  } = props

  const [status, setStatus] = useState<TransitionStatus>(() => {
    if (inPhase) return 'entered'
    return unmountOnExit || mountOnEnter ? 'unmounted' : 'exited'
  })

  const [classes, setClasses] = useState<string>(() => {
    if (inPhase) return `${baseClassName}-enter-done`
    return `${baseClassName}-exit-done`
  })

  const timerRef = useRef<any>(null)
  const activeTimeout = useRef(timeout)
  const callbacks = useRef({ onEntered, onExited })
  callbacks.current = { onEntered, onExited }
  const statusRef = useRef<TransitionStatus>(status)
  const prevInPhase = useRef<boolean | undefined>(inPhase)

  const updateStatus = useCallback((nextStatus: TransitionStatus) => {
    statusRef.current = nextStatus
    setStatus(nextStatus)
  }, [])

  const enter = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current)

    if (statusRef.current === 'unmounted') {
      updateStatus('exited')
    }

    updateStatus('entering')
    setClasses(`${baseClassName}-enter ${baseClassName}-enter-active`)

    timerRef.current = setTimeout(() => {
      updateStatus('entered')
      setClasses(`${baseClassName}-enter-done`)
      callbacks.current.onEntered?.()
    }, timeout)
  }, [baseClassName, timeout, updateStatus])

  const exit = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current)

    updateStatus('exiting')
    setClasses(`${baseClassName}-exit ${baseClassName}-exit-active`)

    timerRef.current = setTimeout(() => {
      updateStatus('exited')
      setClasses(`${baseClassName}-exit-done`)
      if (unmountOnExit) {
        updateStatus('unmounted')
      }
      callbacks.current.onExited?.()
    }, timeout)
  }, [baseClassName, timeout, unmountOnExit, updateStatus])

  useEffect(() => {
    if (prevInPhase.current !== inPhase) {
      activeTimeout.current = timeout
      if (inPhase) {
        enter()
      } else {
        exit()
      }
      prevInPhase.current = inPhase
    }
  }, [inPhase, enter, exit, timeout])

  // 显隐反转由 enter / exit 取消上次动画，普通配置更新不能取消卸载。
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  if (status === 'unmounted') return null

  // 中途修改时长时，当前 CSS 动画和定时器仍共用开始时的时长。
  const running = status === 'entering' || status === 'exiting'
  return cloneElement(children, {
    ...(running &&
      activeTimeout.current !== timeout && {
        style: {
          animationDuration: `${activeTimeout.current}ms`,
          ...children.props.style,
        },
      }),
    className: `${children.props.className || ''} ${classes}`,
  })
}

export default ConfigurableCSSTransition
