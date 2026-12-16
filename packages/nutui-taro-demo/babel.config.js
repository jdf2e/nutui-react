// babel-preset-taro 更多选项和默认值：
// https://github.com/NervJS/taro/blob/next/packages/babel-preset-taro/README.md
const replaceIcons = require('@nutui/replace-icons')
const projectID = process.env.VITE_APP_PROJECT_ID

const taroBabelConfig = {
  framework: 'react',
  ts: true,
}

let overrides

if (process.env.TARO_ENV === 'dynamic') {
  taroBabelConfig['compiler'] = 'vite'
  taroBabelConfig['dynamic-import-node'] = false
  taroBabelConfig['targets'] = [
    'defaults and fully supports es6-module',
    'maintained node versions',
  ]
  overrides = [
    {
      test: /\.tsx$/,
      plugins: [
        [
          '@babel/plugin-transform-typescript',
          { isTSX: true, allowDeclareFields: true },
        ],
      ],
    },
    {
      test: /\.ts$/,
      plugins: [
        ['@babel/plugin-transform-typescript', { allowDeclareFields: true }],
      ],
    },
  ]
}

module.exports = {
  presets: [['taro', taroBabelConfig]],
  plugins: [
    process.env.TARO_ENV !== 'dynamic' && [
      '@babel/plugin-transform-typescript',
      { allowDeclareFields: true },
    ],
    projectID === 'jmapp' && [
      replaceIcons({
        sourceLibrary: ['@nutui/icons-react-taro', '@nutui/icons-react'],
        targetLibrary: '@nutui/jdesign-icons-react-taro',
      }),
    ],
  ].filter(Boolean),
  ...(overrides ? { overrides } : {}),
}
