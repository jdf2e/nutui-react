import * as React from 'react'
import { render, fireEvent, screen } from '@testing-library/react'
import '@testing-library/jest-dom'
import { useState } from 'react'
import { Check } from '@nutui/icons-react'
import Radio from '@/packages/radio'
import RadioGroup from '@/packages/radiogroup'

describe('radio', () => {
  test('supports keyboard selection and preserves caller ARIA and tabIndex', () => {
    const onChange = vi.fn()
    const { container } = render(
      <Radio aria-label="配送方式" tabIndex={-1} onChange={onChange}>
        快递
      </Radio>
    )
    const radio = container.querySelector('.nut-radio') as HTMLElement

    expect(radio).toHaveAttribute('aria-label', '配送方式')
    expect(radio).toHaveAttribute('tabindex', '-1')
    fireEvent.keyDown(radio, { key: 'Enter' })
    expect(onChange).toHaveBeenCalledWith(true)
    expect(radio).toHaveAttribute('aria-checked', 'true')
  })

  test('radio className', () => {
    const { container } = render(
      <Radio className="test-radio">Test Case</Radio>
    )
    expect(container.querySelector('.nut-radio')).toHaveClass('test-radio')
  })

  test('radio disable', () => {
    const { container } = render(<Radio disabled>Test Case</Radio>)
    expect(container.querySelector('.nut-icon')).toHaveClass(
      'nut-radio-icon-disabled'
    )
  })

  test('radio checked', () => {
    const { container } = render(<Radio checked>Test Case</Radio>)
    expect(container.querySelector('.nut-icon')).toHaveClass(
      'nut-icon-CheckChecked'
    )
  })

  test('radio custom icon', () => {
    const { container } = render(
      <Radio
        icon={<Check className="test-class" />}
        activeIcon={<Check className="test-active-class" />}
      >
        自定义图标
      </Radio>
    )
    expect(container.querySelector('.nut-icon')).toHaveClass('test-class')
  })

  test('radio custom icon checked', () => {
    const { container } = render(
      <Radio
        defaultChecked
        icon={<Check className="test-class" />}
        activeIcon={<Check className="test-active-class" />}
      >
        自定义图标
      </Radio>
    )
    expect(container.querySelector('.nut-icon')).toHaveClass(
      'test-active-class'
    )
  })

  test('radio custom icon does not carry builtin dot decoration class', () => {
    const { container } = render(
      <Radio
        icon={<Check className="test-class" />}
        activeIcon={<Check className="test-active-class" />}
      >
        自定义图标
      </Radio>
    )
    expect(container.querySelector('.nut-icon')).toHaveClass(
      'nut-radio-icon-custom'
    )
  })

  test('radio builtin icon keeps dot decoration', () => {
    const { container } = render(
      <>
        <Radio>Test Case</Radio>
        <Radio checked>Test Case</Radio>
      </>
    )
    const icons = container.querySelectorAll('.nut-icon')
    expect(icons[0]).not.toHaveClass('nut-radio-icon-custom')
    expect(icons[1]).not.toHaveClass('nut-radio-icon-custom')
  })

  test('radioGroup onChange toBeCalled', () => {
    const changeFn = vi.fn()
    const RadioGroupLast = () => {
      const [radioVal] = useState('1')
      return (
        <>
          <RadioGroup value={radioVal} onChange={changeFn}>
            <Radio value="1">选项1</Radio>
            <Radio disabled value="2">
              选项2
            </Radio>
            <Radio value="3" data-testid="r3">
              选项3
            </Radio>
          </RadioGroup>
        </>
      )
    }
    const { container } = render(<RadioGroupLast />)
    fireEvent.click(screen.getByTestId('r3'))
    expect(changeFn).toBeCalledWith('3')
  })

  test('Render radios by configuring options', () => {
    const RadioGroupOptions = () => {
      const [radioVal] = useState('1')
      const [optionsDemo1] = useState([
        {
          label: '选项一',
          value: '1',
        },
        {
          label: '选项二',
          value: '2',
          disabled: true,
        },
        {
          label: '选项三',
          value: '3',
        },
      ])
      return (
        <>
          <RadioGroup value={radioVal} options={optionsDemo1} />
        </>
      )
    }
    const { container } = render(<RadioGroupOptions />)
  })

  test('Render radios by shape', () => {
    const RadioGroupLast = () => {
      const [radioVal] = useState('1')
      return (
        <>
          <RadioGroup value={radioVal} shape="button">
            <Radio data-testid="shape-round" shape="round" value="1">
              选项1
            </Radio>
            <Radio disabled value="2">
              选项2
            </Radio>
            <Radio value="3" data-testid="r3">
              选项3
            </Radio>
          </RadioGroup>
        </>
      )
    }
    const { container, getByTestId } = render(<RadioGroupLast />)
    expect(container.querySelectorAll('.nut-radio-button').length).toBe(3)
  })
})
