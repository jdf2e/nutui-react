import { BasePopup } from './base'

export interface TaroPopupProps extends BasePopup {
  closeOnSwipeRight?: boolean
  onCloseOnSwipeRight?: () => boolean | void
  expandable?: boolean
  onReachTopChange?: (atTop: boolean) => void
  expandableBounce?: boolean
  closeOnPullDown?: boolean
  onCloseOnPullDown?: () => boolean | void
  ariaLabel?: string
  overlayStyle: React.CSSProperties
  overlayClassName: string
  portal: any
}
