import React, { CSSProperties, useState } from 'react'
import { Row, Col, pxTransform } from '@nutui/nutui-react-taro'
import { View } from '@tarojs/components'

const Demo2 = () => {
  const [expanded, setExpanded] = useState(false)
  const flexContent: CSSProperties = {
    display: 'flex',
    width: '100%',
    height: pxTransform(40),
    alignItems: 'center',
    justifyContent: 'center',
    color: '#fff',
    textAlign: 'center',
    borderRadius: pxTransform(6),
    backgroundColor: '#ff8881',
    fontSize: pxTransform(14),
  }
  const flexContentLight: CSSProperties = {
    ...flexContent,
    backgroundColor: '#ffc7c4',
  }

  return (
    <>
      <Row gutter="10">
        <Col span="8">
          <View style={flexContent}>span:8</View>
        </Col>
        <Col span="8">
          <View style={flexContentLight}>span:8</View>
        </Col>
        <Col span="8">
          <View style={flexContent}>span:8</View>
        </Col>
      </Row>
      <Row gutter={10}>
        {!expanded && (
          <Col span={6} offset={3}>
            <View style={flexContent}>offset:3</View>
          </Col>
        )}
        <Col span={expanded ? 24 : 6} onClick={() => setExpanded(!expanded)}>
          <View style={flexContentLight}>{expanded ? '24 → 6' : '6 → 24'}</View>
        </Col>
        {!expanded && (
          <Col span={6}>
            <View style={flexContent}>span:6</View>
          </Col>
        )}
      </Row>
    </>
  )
}
export default Demo2
