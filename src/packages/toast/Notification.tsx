import * as React from 'react'
import classNames from 'classnames'
import { Failure, Loading, Success, Tips } from '@nutui/icons-react'
import { render, unmount } from '@/utils/render'
import { WebToastProps } from '@/types'
import { useLockScroll } from '@/hooks/use-lock-scroll'

export interface NotificationState {
  show: boolean
}

const classPrefix = 'nut-toast'
type ToastNativeProps = Partial<WebToastProps>

const ToastWrapper = ({
  lockScroll,
  zIndex,
  children,
}: {
  lockScroll?: boolean
  zIndex: number
  children: React.ReactNode
}) => {
  const rootRef = React.useRef<HTMLDivElement>(null)
  useLockScroll(rootRef, Boolean(lockScroll))
  return (
    <div ref={rootRef} className={`${classPrefix}-wrapper`} style={{ zIndex }}>
      {children}
    </div>
  )
}

export default class Notification extends React.PureComponent<
  ToastNativeProps,
  NotificationState
> {
  static newInstance: (properties: ToastNativeProps, callback: any) => void

  private closeTimer: number | undefined

  constructor(props: ToastNativeProps) {
    super(props)
    this.close = this.close.bind(this)
    this.startCloseTimer = this.startCloseTimer.bind(this)
    this.clearCloseTimer = this.clearCloseTimer.bind(this)
    this.clickCover = this.clickCover.bind(this)
    this.state = {
      show: true,
    }
  }

  close() {
    this.setState({
      show: false,
    })
    this.clearCloseTimer()
    if (this.props.id) {
      const element = document.getElementById(this.props.id)
      element && element.parentNode && element.parentNode.removeChild(element)
    }
    this.props.onClose && this.props.onClose()
  }

  startCloseTimer() {
    const { duration } = this.props
    if (duration) {
      this.closeTimer = window.setTimeout(() => {
        this.close()
      }, duration * 1000)
    }
  }

  clearCloseTimer() {
    if (this.closeTimer) {
      clearTimeout(this.closeTimer)
      this.closeTimer = -1
    }
  }

  clickCover() {
    const { closeOnOverlayClick } = this.props
    if (closeOnOverlayClick) {
      this.close()
    }
  }

  renderIcon() {
    const { icon } = this.props
    if (typeof icon === 'string') {
      const iconNode = {
        success: <Success />,
        fail: <Failure />,
        warn: <Tips />,
        loading: <Loading className="nut-icon-loading" />,
      }[icon]
      return <p className={`${classPrefix}-icon-wrapper`}>{iconNode}</p>
    }
    return icon
  }

  componentDidMount() {
    this.startCloseTimer()
  }

  componentWillUnmount() {
    this.clearCloseTimer()
  }

  render() {
    const {
      id,
      icon,
      title,
      content,
      position,
      size,
      closeOnOverlayClick,
      style,
      className,
      contentClassName,
      contentStyle,
      wordBreak,
      zIndex = 1300,
      lockScroll,
      hasOverlay = true,
      overlayStyle,
      overlayClassName,
      onClick,
    } = this.props
    const { show } = this.state
    if (!show) return null
    const classes = classNames({
      'nut-toast-has-icon': icon,
    })
    return (
      <ToastWrapper lockScroll={lockScroll} zIndex={zIndex}>
        {hasOverlay && (
          <div
            className={classNames(`${classPrefix}-overlay`, overlayClassName)}
            style={{ ...style, ...overlayStyle }}
            onClick={() => this.clickCover()}
          />
        )}
        <div
          className={classNames(classPrefix, classes, className)}
          id={`toast-${id}`}
        >
          <div
            className={classNames(
              `${classPrefix}-inner`,
              `${classPrefix}-${position}`,
              contentClassName,
              `${classPrefix}-inner-${size}`,
              `${classPrefix}-inner-${wordBreak}`,
              {
                [`${classPrefix}-inner-descrption`]: content,
              }
            )}
            style={{
              ...contentStyle,
            }}
            role="alert"
            aria-label={(title ?? '') + (content ?? '')}
            onClick={onClick}
          >
            {this.renderIcon()}
            {title && <div className={`${classPrefix}-title`}>{title}</div>}
            {content && (
              <span className={`${classPrefix}-text`}>{content}</span>
            )}
          </div>
        </div>
      </ToastWrapper>
    )
  }
}

Notification.newInstance = (properties, callback) => {
  const element = document.createElement('div')
  const id = properties.id ? properties.id : `${Date.now()}`
  element.id = id
  properties.id = id
  document.body.appendChild(element)

  let called = false

  function ref(instance: any) {
    if (called) {
      return
    }
    called = true
    callback({
      component: instance,
      destroy() {
        unmount(element)
        element && element.parentNode && element.parentNode.removeChild(element)
      },
    })
  }

  render(<Notification {...properties} ref={ref} />, element)
}
