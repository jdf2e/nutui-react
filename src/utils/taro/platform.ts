import Taro from '@tarojs/taro'

const getTaroEnv = () => {
  const env =
    typeof Taro?.getEnv === 'function'
      ? Taro.getEnv()
      : process.env.TARO_ENV || ''
  return (env || '').toLowerCase()
}

export const harmony = () => {
  return ['harmony', 'harmonyhybrid', 'jdharmony'].includes(getTaroEnv())
}
export const web = () => {
  return ['web'].includes(getTaroEnv())
}

export const miniprogram = () => {
  return ['mini'].includes(getTaroEnv())
}

export const td = () => {
  return ['dynamic'].includes(getTaroEnv())
}
