/* eslint-disable global-require */
import * as React from 'react'
import { render } from '@testing-library/react'
import '@testing-library/jest-dom'

const { MockText, MockView } = vi.hoisted(() => {
  const React = require('react')
  const passThrough = (tag: string) => {
    const Component = React.forwardRef(
      ({ children, ariaLabel, ariaHidden, ...props }: any, ref: any) =>
        React.createElement(
          tag,
          {
            ...props,
            'aria-label': ariaLabel,
            'aria-hidden': ariaHidden,
            ref,
          },
          children
        )
    )
    Component.displayName = `Mock${tag}`
    return Component
  }
  return { MockText: passThrough('span'), MockView: passThrough('div') }
})

vi.mock('@tarojs/components', () => ({ Text: MockText, View: MockView }))
vi.mock('@/utils/taro/platform', () => ({
  harmony: () => false,
  td: () => false,
}))

// eslint-disable-next-line import/first
import { Price } from '../price.taro'

test('exposes the visible integer without a decimal when digits is zero', () => {
  const { container } = render(
    <Price price={1234.56} digits={0} thousands symbol="&yen;" />
  )

  expect(container.querySelector('.nut-price')).toHaveAttribute(
    'aria-label',
    '¥1,234'
  )
})

test('exposes raw price text verbatim', () => {
  const { container } = render(<Price price="价格待定" raw />)

  expect(container.querySelector('.nut-price')).toHaveAttribute(
    'aria-label',
    '价格待定'
  )
})
