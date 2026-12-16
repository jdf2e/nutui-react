import { ReactNode } from 'react'
import { BaseProps } from '../../base/props'
import { Align, EdgePosition, VAlign } from '../../base/atoms'
import { BaseOverlay } from '@/types'

export type PopupCloseIconPosition = Extract<
  EdgePosition,
  'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
>
export type PopupPosition = Exclude<Align | VAlign, 'middle'> | 'none'

export interface BasePopup extends BaseProps, BaseOverlay {
  position: PopupPosition
  transition: string
  closeable: boolean
  closeIconPosition: PopupCloseIconPosition
  closeIcon: ReactNode
  left?: ReactNode
  title?: ReactNode
  top?: ReactNode
  description?: ReactNode
  destroyOnClose: boolean
  overlay: boolean
  round: boolean
  centerBase?: 'safeArea' | 'full'
  segment?: 'left' | 'right' | 'center' | 'full' | 'auto'
  splitSide?: 'left' | 'right'
  resizable: boolean
  closeOnSwipeRight?: boolean
  onCloseOnSwipeRight?: () => boolean | void
  expandable?: boolean
  onReachTopChange?: (atTop: boolean) => void
  expandableBounce?: boolean
  closeOnPullDown?: boolean
  onCloseOnPullDown?: () => boolean | void
  minHeight: string
  onOpen: () => void
  onClose: () => void
  onOverlayClick: (e: any) => boolean | void
  onCloseIconClick: (e: any) => boolean | void
  onTouchMove: (height: number, e: any, direction: 'up' | 'down') => void
  onTouchStart: (height: number, e: any) => void
  onTouchEnd: (height: number, e: any) => void
  closeAriaLabel?: string
  duoOverlayScope?: 'window' | 'base'
  overlayProps?: any
  animated?: boolean
}
