import React, { useEffect, useRef, useState } from 'react'
import { Cell, Dialog } from '@nutui/nutui-react-taro'

const Demo9 = () => {
  const [visible, setVisible] = useState(false)
  const [refInfo, setRefInfo] = useState('')
  const dialogRef = useRef<any>(null)

  useEffect(() => {
    if (visible && dialogRef.current) {
      const name = dialogRef.current.className
      setRefInfo(name ? `已获取节点：${name}` : '已获取 Dialog 主体节点')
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
