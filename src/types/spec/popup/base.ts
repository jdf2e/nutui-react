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
  /**
   * 允许在底部弹层内从屏幕左半区起手右滑关闭。
   * Allow a right swipe starting in the left half of the screen to dismiss the bottom sheet.
   * @default false
   */
  closeOnSwipeRight?: boolean
  /**
   * 右滑达标时调用。未设置时允许关闭，设置后仅返回 `true` 才关闭。
   * Called when a right swipe qualifies. If provided, only `true` allows dismissal.
   */
  onCloseOnSwipeRight?: () => boolean | void
  /**
   * 允许上滑展开底部弹层，下拉恢复初始高度。
   * Swipe up to expand the bottom sheet and pull down to restore its initial height.
   * @default false
   */
  expandable?: boolean
  /**
   * 开启 `expandable` 后，面板触顶时传入 `true`，离开顶部时传入 `false`。
   * With `expandable` enabled, receives `true` when the sheet reaches the top and `false` when it leaves.
   */
  onReachTopChange?: (atTop: boolean) => void
  /**
   * 上滑展开时自动吸附。设为 `false` 时保留松手高度。
   * Snap the sheet to full height on expansion. Set to `false` to keep the release height.
   * @default true
   */
  expandableBounce?: boolean
  /**
   * 允许从初始高度下拉关闭底部弹层。已展开时先回到初始高度。
   * Pull down to dismiss the bottom sheet from its initial height. An expanded sheet collapses first.
   * @default false
   */
  closeOnPullDown?: boolean
  /**
   * 下拉达标时调用。未设置时允许关闭，设置后仅返回 `true` 才关闭。
   * Called when a downward pull qualifies. If provided, only `true` allows dismissal.
   */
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
