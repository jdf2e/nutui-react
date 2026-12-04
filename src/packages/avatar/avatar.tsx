import type { MouseEvent } from 'react'
import React, {
  FunctionComponent,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'
import classNames from 'classnames'
import { User } from '@nutui/icons-react'
import { AvatarContext } from '@/packages/avatargroup/context'
import Image from '@/packages/image'
import { ComponentDefaults } from '@/utils/typings'
import AvatarGroup from '@/packages/avatargroup'
import { WebAvatarProps } from '@/types'

const defaultProps = {
  ...ComponentDefaults,
  size: '',
  shape: 'round',
  icon: '',
  background: '#eee',
  color: '#666',
  fit: 'cover',
  src: '',
  alt: '',
} as WebAvatarProps

const classPrefix = `nut-avatar`
export const Avatar: FunctionComponent<Partial<WebAvatarProps>> & {
  Group: typeof AvatarGroup
} = (props) => {
  const {
    children,
    size,
    shape,
    background,
    color,
    src,
    alt,
    icon,
    fit,
    className,
    style,
    onClick,
    onError,
    ...rest
  } = {
    ...defaultProps,
    ...props,
  }

  const [maxSum, setMaxSum] = useState(0) // avatarGroup里的avatar的个数
  const [showMax, setShowMax] = useState(false) // 是否显示的最大头像个数
  const [avatarIndex, setAvatarIndex] = useState(1)
  const avatarRef = useRef<any>(null)
  const parent: any = useContext(AvatarContext)
  const sizeValue = ['large', 'normal', 'small']
  const { propAvatarGroup, avatarGroupRef } = parent

  const classes = classNames({
    [`nut-avatar-${propAvatarGroup?.size || size || 'normal'}`]: true,
    [`nut-avatar-${propAvatarGroup?.shape || shape}`]: true,
    [`nut-avatar-${propAvatarGroup?.size || size || 'normal'}-round`]:
      shape === 'round' && true,
  })
  const cls = classNames(classPrefix, classes, className)

  const styles: React.CSSProperties = {
    width: sizeValue.indexOf(size) > -1 ? '' : `${size}px`,
    height: sizeValue.indexOf(size) > -1 ? '' : `${size}px`,
    backgroundColor: `${background}`,
    color,
    marginLeft:
      avatarIndex !== 1 && propAvatarGroup?.gap
        ? `${propAvatarGroup?.gap}px`
        : '',
    zIndex:
      propAvatarGroup?.level === 'right'
        ? `${Math.abs(maxSum - avatarIndex)}`
        : '',
    ...style,
  }

  const maxStyles: React.CSSProperties = {
    backgroundColor: `${propAvatarGroup?.maxBackground}`,
    color: `${propAvatarGroup?.maxColor}`,
  }

  const avatarLength = useCallback(
    (children: any) => {
      for (let i = 0; i < children.length; i++) {
        if (
          children[i] &&
          children[i].classList &&
          children[i].classList[0] === 'nut-avatar'
        ) {
          children[i].setAttribute('data-index', i + 1)
        }
      }
      const index = Number(avatarRef?.current?.dataset?.index)
      const maxCount = propAvatarGroup?.max || children.length
      setMaxSum(children.length)
      setAvatarIndex(index)
      if (
        index === children.length &&
        index !== maxCount &&
        children.length > maxCount
      ) {
        setShowMax(true)
      } else {
        setShowMax(false)
      }
    },
    [propAvatarGroup?.max]
  )

  useEffect(() => {
    const avatarChildren = avatarGroupRef?.current.children
    if (avatarChildren) {
      avatarLength(avatarChildren)
    }
  }, [avatarLength, avatarGroupRef])

  const errorEvent = () => {
    onError && onError()
  }

  const clickAvatar = (e: MouseEvent<HTMLDivElement>) => {
    onClick && onClick(e)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    ;(rest as React.HTMLAttributes<HTMLDivElement>).onKeyDown?.(e)
    if (!onClick || e.defaultPrevented || (e.key !== 'Enter' && e.key !== ' '))
      return
    e.preventDefault()
    onClick?.(e as unknown as MouseEvent<HTMLDivElement>)
  }

  // @ts-ignore
  const clickableProps = onClick
    ? {
        role: 'button',
        tabIndex: 0,
      }
    : {}

  return (
    <>
      {(showMax ||
        !propAvatarGroup?.max ||
        avatarIndex <= propAvatarGroup?.max) && (
        <div
          className={cls}
          {...clickableProps}
          {...rest}
          style={!showMax ? styles : maxStyles}
          onClick={clickAvatar}
          onKeyDown={handleKeyDown}
          ref={avatarRef}
        >
          {(!propAvatarGroup?.max || avatarIndex <= propAvatarGroup?.max) && (
            <>
              {src && (
                <Image
                  className="nut-avatar-img"
                  src={src}
                  alt={alt}
                  style={{ objectFit: fit }}
                  onError={errorEvent}
                />
              )}
              {React.isValidElement(icon)
                ? React.cloneElement<any>(icon, {
                    ...icon.props,
                    className: `${icon.props.className || ''} nut-avatar-icon`,
                  })
                : null}
              {children && <span className="nut-avatar-text">{children}</span>}
              {!src && !icon && !children && (
                <User aria-hidden="true" className="nut-avatar-icon" />
              )}
            </>
          )}
          {showMax && (
            <div className="nut-avatar-text">
              {propAvatarGroup?.maxContent
                ? propAvatarGroup?.maxContent
                : `+ ${avatarIndex - Number(propAvatarGroup?.max || 0)}`}
            </div>
          )}
        </div>
      )}
    </>
  )
}

Avatar.displayName = 'NutAvatar'
Avatar.Group = AvatarGroup
