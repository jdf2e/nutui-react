import type { CliConfig } from '../config.js'

export function createTelemetryConfig(
  platform: CliConfig['platform'] = 'h5'
): CliConfig {
  const taro = platform === 'taro'
  return {
    binName: taro ? 'nutui-react-taro' : 'nutui-react',
    cliPkgName: taro ? '@nutui/nutui-react-taro-cli' : '@nutui/nutui-react-cli',
    npmPackageName: taro ? '@nutui/nutui-react-taro' : '@nutui/nutui-react',
    platform,
    libLabel: taro ? 'NutUI React（Taro）' : 'NutUI React（H5）',
    demoLabel: taro ? 'Taro' : 'H5',
    version: '4.1.0',
    dataDir: '/unused',
    langs: ['zh'],
    defaultLang: 'zh',
    langLabel: { zh: '中文' },
    mcp: {
      serverName: taro ? 'nutui-react-taro' : 'nutui-react',
      toolPrefix: 'nutui_',
    },
  }
}
