const path = require('path')
const dynamicSafeImportsPlugin = require('../plugins/dynamicSafeImportsPlugin')
const surfaceReactComponentPolyfill = require('../plugins/surfaceReactComponentPolyfill')

let dynamicLocalConfig = {}
try {
  // 可选本地配置（已加入 .gitignore），用于存放不进入开源仓的真机唤起协议模板
  dynamicLocalConfig = require('./dynamic.local')
} catch {
  dynamicLocalConfig = {}
}

const dynamicOpenAppUrl =
  process.env.TARO_DYNAMIC_OPEN_APP_URL || dynamicLocalConfig.openAppUrl || ''

if (
  process.env.TARO_ENV === 'dynamic' &&
  !dynamicOpenAppUrl &&
  process.argv.some((arg) => arg.includes('--upload-bundle'))
) {
  console.warn(
    '[nutui-taro-demo] 未配置 TARO_DYNAMIC_OPEN_APP_URL 或 config/dynamic.local.js，--upload-bundle 生成的二维码将指向裸 bundle.zip URL，App 直接扫码会在 WebView 中显示乱码。'
  )
}

let fileStr = `src/styles/variables.scss`
let themeStr = `src/styles/theme-default.scss`
const projectID = process.env.VITE_APP_PROJECT_ID
const JD = process.env.JD
console.log('JDJDJDJDJDJD', JD)
const useHtml = process.env.USE_HTML
console.log('useHtml', useHtml)

if (projectID) {
  fileStr = `src/styles/variables-${projectID}.scss`
  themeStr = `src/styles/theme-${projectID}.scss`
}

let plugins = !['harmony', 'jdharmony', 'dynamic'].includes(process.env.TARO_ENV)
  ? ['@tarojs/plugin-html']
  : []

if (process.env.TARO_ENV === 'harmony') {
  plugins.push('@tarojs/plugin-platform-harmony-ets')
}

if (process.env.TARO_ENV === 'dynamic') {
  plugins.push('@jdtaro/plugin-platform-dynamic')
  plugins.push('@jdtaro/taro-pilot-plugin')
}

// 小程序、jd H5 通过此插件覆盖
if (
  (process.env.TARO_ENV === 'weapp' ||
    process.env.TARO_ENV === 'jd' ||
    process.env.TARO_ENV === 'jdhybrid') &&
  JD
) {
  plugins.push('@dongdesign/inject-jd-platform-styles')
}

if (process.env.TARO_ENV === 'jdhybrid' && JD) {
  plugins.push([
    '@jdtaro/plugin-platform-jdhybrid',
    {
      externals: {
        '@jdtaro/plugin-platform-jdhybrid': 'local',
      },
    },
  ])
}
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-expect-error
if (process.env.TARO_ENV === 'jdharmony' && JD) {
  plugins = ['@jdtaro/taro-platform-jdharmony']
}
if (process.env.TARO_ENV === 'jdharmony_cpp' && JD) {
  plugins = ['@jdtaro/plugin-platform-jdharmony-cpp']
}
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-expect-error
// if (process.env.TARO_ENV === 'jdharmony') {
//   plugins = ['@test/taro-platform-jdharmony']
// }

const isHarmony = process.env.TARO_ENV === 'harmony'
const isHarmonycpp = process.env.TARO_ENV === 'jdharmony_cpp'

const config = {
  projectName: 'first',
  date: '2022-7-11',
  designWidth: 375,
  deviceRatio: {
    640: 2.34 / 2,
    750: 1,
    828: 1.81 / 2,
    375: 2 / 1,
  },
  sourceRoot: 'src',
  outputRoot: `dist/${process.env.TARO_ENV === 'h5' ? 'demo' : process.env.TARO_ENV}`,
  plugins: [...plugins],
  compiler: {
    type: 'webpack5',
    prebundle: {
      exclude: ['@nutui/icons-react-taro'],
    },
  },
  alias: {
    '@nutui/nutui-react-taro/dist/es/lottie/animation/light/loading.json':
      path.resolve(
        __dirname,
        '../../../src/packages/lottie/animation/light/loading.json'
      ),
    '@nutui/nutui-react-taro/dist/es/lottie/animation/light/global.json':
      path.resolve(
        __dirname,
        '../../../src/packages/lottie/animation/light/global.json'
      ),
    '@nutui/nutui-react-taro/dist/es/lottie/animation/light/pulltorefresh.json':
      path.resolve(
        __dirname,
        '../../../src/packages/lottie/animation/light/pulltorefresh.json'
      ),
    '@nutui/nutui-react-taro/dist/es/lottie/animation/dark/loading.json':
      path.resolve(
        __dirname,
        '../../../src/packages/lottie/animation/dark/loading.json'
      ),
    '@nutui/nutui-react-taro/dist/es/lottie/animation/dark/global.json':
      path.resolve(
        __dirname,
        '../../../src/packages/lottie/animation/dark/global.json'
      ),
    '@nutui/nutui-react-taro/dist/es/lottie/animation/dark/pulltorefresh.json':
      path.resolve(
        __dirname,
        '../../../src/packages/lottie/animation/dark/pulltorefresh.json'
      ),
    '@nutui/nutui-react-taro/dist/es/lottie/animation/dark/pulltorefresh-white.json':
      path.resolve(
        __dirname,
        '../../../src/packages/lottie/animation/dark/pulltorefresh-white.json'
      ),
    '@nutui/nutui-react-taro/dist/es/locales/en-US': path.resolve(
      __dirname,
      '../../../src/locales/en-US.ts'
    ),
    '@/packages': path.resolve(__dirname, '../../../src/packages'),
    '@/sites': path.resolve(__dirname, '../../../src/sites'),
    '@/locales': path.resolve(__dirname, '../../../src/locales'),
    '@/utils': path.resolve(__dirname, '../../../src/utils'),
    '@/hooks': path.resolve(__dirname, '../../../src/hooks'),
    '@/types': path.resolve(__dirname, '../../../src/types'),
    '@nutui/nutui-react-taro': path.resolve(
      __dirname,
      '../../../src/packages/nutui.react.taro.ts'
    ),
  },
  sass: {
    resource: [
      path.resolve(__dirname, '../../../', fileStr),
      path.resolve(__dirname, '../../../', themeStr),
    ],
  },
  defineConstants: {},
  copy: {
    patterns: [],
    options: {},
  },
  framework: process.env.TARO_ENV === 'dynamic' ? 'none' : 'react',
  // Taro Dynamic 相关配置
  dynamic: {
    compiler: {
      type: 'vite',
      vitePlugins: [
        dynamicSafeImportsPlugin(),
        surfaceReactComponentPolyfill(),
      ],
    },
    publicPath: './',
    enableSourceMap: true,
    esnextModules: [
      '@nutui/nutui-react-taro',
      '@nutui/icons-react-taro',
      '@nutui/touch-emulator',
    ],
    compile: {
      include: [
        '@nutui/nutui-react-taro',
        '@nutui/icons-react-taro',
        path.resolve(__dirname, '../../../src'),
      ],
    },
    postcss: {
      deduplicate: false,
      cssModules: {
        enable: true,
        config: {
          namingPattern: 'module',
          generateScopedName: '[name]__[local]___[hash:base64:5]',
        },
      },
    },
    jsMinimizer: 'esbuild',
    devServer: {
      allowedHosts: true,
    },
    ...(dynamicOpenAppUrl
      ? {
          debug: {
            openAppUrl: dynamicOpenAppUrl,
          },
        }
      : {}),
  },
  // harmony 相关配置
  harmony: {
    // 将编译方式设置为使用 Vite 编译
    compiler: { type: 'vite' },
    // 【必填】鸿蒙主应用的绝对路径，例如：
    projectPath: path.resolve(
      process.cwd(),
      isHarmony
        ? '../nutui-harmony'
        : isHarmonycpp
          ? '../nutui-jdharmonycpp'
          : '../nutui-jdharmony'
    ),
    // 【可选】HAP 的名称，默认为 'entry'
    hapName: isHarmony ? 'entry' : 'library',
    useNesting: true,
    postcss: {
      pxtransform: {
        enable: true,
        // 包含 `nut-` 的类名选择器中的 px 单位不会被解析
        // config: { selectorBlackList: ['nut-', 'demo', 'index', 'page'] },
      },
      url: {
        enable: true,
        config: {
          limit: 1024, // 设定转换尺寸上限
        },
      },
      cssModules: {
        enable: false, // 默认为 false，如需使用 css modules 功能，则设为 true
        config: {
          namingPattern: 'module', // 转换模式，取值为 global/module
          generateScopedName: '[name]__[local]___[hash:base64:5]',
        },
      },
    },
  },
  mini: {
    compile: {
      include: [path.resolve(__dirname, '../../../src')],
    },
    miniCssExtractPluginOption: {
      ignoreOrder: true,
    },
    postcss: {
      pxtransform: {
        enable: true,
        // 包含 `nut-` 的类名选择器中的 px 单位不会被解析
        config: { selectorBlackList: ['nut-', 'demo', 'index', 'page'] },
      },
      url: {
        enable: true,
        config: {
          limit: 1024, // 设定转换尺寸上限
        },
      },
      cssModules: {
        enable: false, // 默认为 false，如需使用 css modules 功能，则设为 true
        config: {
          namingPattern: 'module', // 转换模式，取值为 global/module
          generateScopedName: '[name]__[local]___[hash:base64:5]',
        },
      },
    },
  },
  h5: {
    compile: {
      include: [path.resolve(__dirname, '../../../src')],
    },
    publicPath: '/',
    staticDirectory: 'static',
    useHtmlComponents: useHtml === '1',
    postcss: {
      pxtransform: {
        enable: true,
        // 包含 `nut-` 的类名选择器中的 px 单位不会被解析
        config: {
          selectorBlackList: ['nut-', 'demo', 'index', 'flex-', 'page'],
        },
      },
      url: {
        enable: true,
        config: {
          url: 'inline',
          limit: 1024, // 设定转换尺寸上限
        },
      },
      autoprefixer: {
        enable: true,
        config: {},
      },
      cssModules: {
        enable: false, // 默认为 false，如需使用 css modules 功能，则设为 true
        config: {
          namingPattern: 'module', // 转换模式，取值为 global/module
          generateScopedName: '[name]__[local]___[hash:base64:5]',
        },
      },
      // 自定义 Webpack 配置
      devServer: {
        client: {
          overlay: {
            errors: true,
            warnings: false,
          },
        },
      },
    },
    output: {
      environment: {
        asyncFunction: true,
      },
    },
  },
  isWatch: true,
}

module.exports = function (merge) {
  if (process.env.NODE_ENV === 'development') {
    return merge({}, config, require('./dev'))
  }
  return merge({}, config, require('./prod'))
}
