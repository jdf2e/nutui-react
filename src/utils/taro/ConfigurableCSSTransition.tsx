import React, { cloneElement } from 'react'
import { usePanelTransition } from '@/hooks/use-panel-transition'
import type { PanelTransitionProps } from '@/hooks/use-panel-transition'

export type { TransitionStatus } from '@/hooks/use-panel-transition'

interface CSSTransitionProps extends Omit<PanelTransitionProps, 'nextFrame'> {
  nodeRef?: React.RefObject<any>
  children: React.ReactElement
}

const ConfigurableCSSTransition: React.FC<CSSTransitionProps> = (props) => {
  const { children, nodeRef, timeout = 300 } = props
  const { status, duration, classNames: base } = usePanelTransition(props)
  if (status === 'unmounted') return null

  const entering = status === 'entering' || status === 'entered'
  const prefix = `${base}-${entering ? 'enter' : 'exit'}`
  const running = status === 'entering' || status === 'exiting'
  const classes = running ? `${prefix} ${prefix}-active` : `${prefix}-done`
  return cloneElement(children, {
    ...(running &&
      duration !== timeout && {
        style: {
          animationDuration: `${duration}ms`,
          ...children.props.style,
        },
      }),
    className: `${children.props.className || ''} ${classes}`,
  })
}

export default ConfigurableCSSTransition
