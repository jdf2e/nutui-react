import React, { useEffect, useRef, useState } from 'react'
import { Cell, Dialog } from '@nutui/nutui-react'

const Demo9 = () => {
  const [visible, setVisible] = useState(false)
  const [refInfo, setRefInfo] = useState('')
  const dialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (visible && dialogRef.current) {
      setRefInfo(`已获取节点：${dialogRef.current.className}`)
    }
  }, [visible])

  return (
    <>
      <Cell title="通过 ref 获取弹窗节点" onClick={() => setVisible(true)} />
      <Dialog
        ref={dialogRef}
        title="通过 ref 获取弹窗节点"
        visible={visible}
        onConfirm={() => setVisible(false)}
        onCancel={() => setVisible(false)}
      >
        {refInfo || '支持通过 ref 获取对话框主体节点。'}
      </Dialog>
    </>
  )
}

export default Demo9
