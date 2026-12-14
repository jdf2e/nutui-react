const path = require('path')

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

let plugins = !['harmony', 'jdharmony'].includes(process.env.TARO_ENV)
  ? ['@tarojs/plugin-html']
  : []

if (process.env.TARO_ENV === 'harmony') {
  plugins.push('@tarojs/plugin-platform-harmony-ets')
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
    sassOptions: {
      silenceDeprecations: ['import', 'legacy-js-api'],
    },
  },
  defineConstants: {
    'process.env.SKYLINE': JSON.stringify(process.env.SKYLINE || ''),
  },
  copy: {
    patterns: [],
    options: {},
  },
  framework: 'react',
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
    devServer: {
      client: {
        overlay: {
          errors: true,
          warnings: false,
        },
      },
    },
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
    },
    output: {
      environment: {
        asyncFunction: true,
      },
    },
  },
  isWatch: true,
}

const addResolveModules = (chain) => {
  chain.resolve.modules
    .add('node_modules')
    .add(path.resolve(__dirname, '../node_modules'))
    .add(path.resolve(__dirname, '../../../node_modules'))
}

class PatchTextareaCursorColorPlugin {
  constructor(webpack) {
    this.webpack = webpack
  }

  apply(compiler) {
    const { Compilation, sources } = this.webpack
    compiler.hooks.thisCompilation.tap(
      'PatchTextareaCursorColorPlugin',
      (compilation) => {
        compilation.hooks.processAssets.tap(
          {
            name: 'PatchTextareaCursorColorPlugin',
            stage: Compilation.PROCESS_ASSETS_STAGE_REPORT,
          },
          (assets) => {
            Object.keys(assets).forEach((assetName) => {
              if (!/(^|[\\/])base\.wxml$/.test(assetName)) return
              const raw = assets[assetName].source()
              const source = Buffer.isBuffer(raw) ? raw.toString('utf8') : raw
              if (typeof source !== 'string') return
              const patched = source.replace(
                /<textarea(?=\s)(?![^>]*\bcursor-color=)/g,
                '<textarea cursor-color="{{i.cursorColor}}"'
              )
              if (patched !== source) {
                assets[assetName] = new sources.RawSource(patched)
              }
            })
          }
        )
      }
    )
  }
}

module.exports = function (merge) {
  const envConfig =
    process.env.NODE_ENV === 'development'
      ? require('./dev')
      : require('./prod')
  const merged = merge({}, config, envConfig)
  const originalMiniWebpackChain = merged.mini?.webpackChain
  merged.mini = {
    ...merged.mini,
    webpackChain(chain, webpack) {
      addResolveModules(chain)
      if (process.env.TARO_ENV === 'weapp') {
        chain
          .plugin('patch-textarea-cursor-color')
          .use(PatchTextareaCursorColorPlugin, [webpack])
      }
      if (typeof originalMiniWebpackChain === 'function') {
        originalMiniWebpackChain(chain, webpack)
      }
    },
  }
  return merged
}
