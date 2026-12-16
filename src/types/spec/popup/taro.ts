import { BasePopup } from './base'

export interface TaroPopupProps extends BasePopup {
  ariaLabel?: string
  overlayStyle: React.CSSProperties
  overlayClassName: string
  portal: any
}
