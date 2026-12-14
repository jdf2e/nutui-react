import { BasePopup } from './base'

export interface TaroPopupProps extends BasePopup {
  /**
   * Dynamic / 鸿蒙底部弹层：从面板左缘向右滑动可关闭弹层。
   * Dynamic / Harmony bottom sheets only. Swipe right from the left edge to close.
   * @default false
   */
  closeOnSwipeRight?: boolean
  /**
   * Dynamic / 鸿蒙底部弹层：右滑达标时，默认关闭。传入回调后，只有返回 true 才会关闭，否则回弹。
   * Dynamic / Harmony bottom sheets only. After a right swipe, omission allows closing. A supplied guard must return true. Returning false or nothing cancels closing.
   * @default undefined
   */
  onCloseOnSwipeRight?: () => boolean | void
  /**
   * Dynamic / 鸿蒙底部弹层：上滑展开，下拉恢复到初始高度。
   * Dynamic / Harmony bottom sheets only. Swipe up to expand and down to restore the initial height.
   * @default false
   */
  expandable?: boolean
  /**
   * Dynamic / 鸿蒙底部弹层：开启 expandable 后，面板触顶时传入 true，离开顶部时传入 false。
   * Dynamic / Harmony bottom sheets only. With expandable enabled, reports true on reaching the top and false on leaving it.
   * @default undefined
   */
  onReachTopChange?: (atTop: boolean) => void
  /**
   * Dynamic / 鸿蒙底部弹层：上滑展开时默认自动吸附。设为 false 时，面板停在松手时的高度。
   * Dynamic / Harmony bottom sheets only. Snap on expansion. Set to false to keep the upward drag release height.
   * @default true
   */
  expandableBounce?: boolean
  /**
   * Dynamic / 鸿蒙底部弹层：向下拖动关闭面板。
   * Dynamic / Harmony bottom sheets only. Pull down to close.
   * @default false
   */
  closeOnPullDown?: boolean
  /**
   * Dynamic / 鸿蒙底部弹层：下拉达标时，默认关闭。传入回调后，只有返回 true 才会关闭，否则回弹。
   * Dynamic / Harmony bottom sheets only. After a pull down, omission allows closing. A supplied guard must return true. Returning false or nothing cancels closing.
   * @default undefined
   */
  onCloseOnPullDown?: () => boolean | void
  overlayStyle: React.CSSProperties
  overlayClassName: string
  portal: any
}
