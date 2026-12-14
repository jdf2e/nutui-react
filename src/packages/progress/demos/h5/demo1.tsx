import React from 'react'
import { Cell, Progress } from '@nutui/nutui-react'

const Demo1 = () => {
  return (
    <Cell>
      <Progress
        percent={30}
        role="progressbar"
        aria-label="进度"
        aria-valuenow={30}
        aria-valuemin={0}
        aria-valuemax={100}
      />
    </Cell>
  )
}
export default Demo1
