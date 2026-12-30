function readPackage(pkg, context) {
  if(pkg.name == '@nutui/nutui-react-taro') {
    // console.log(pkg)
    // delete pkg.devDependencies[]
    // delete pkg.dependencies[]
  }
  if (pkg.name === '@nutui/nutui-taro-demo') {
    delete pkg.dependencies['@jdtaro/plugin-platform-jdhybrid']
    delete pkg.dependencies['@jdtaro/taro-platform-jdharmony']
    delete pkg.dependencies['@jdtaro/plugin-platform-jdharmony-cpp']
    delete pkg.dependencies['@jdtaro/ui']
    delete pkg.dependencies['@dongdesign/inject-jd-platform-styles']
    if (pkg.devDependencies) {
      delete pkg.devDependencies['@jdtaro/plugin-platform-dynamic']
      delete pkg.devDependencies['@jdtaro/dynamic-types']
      delete pkg.devDependencies['@jdtaro/taro-pilot']
      delete pkg.devDependencies['@jdtaro/taro-pilot-plugin']
    }
  }
  return pkg;
}

module.exports = {
  hooks: {
    readPackage,
  },
}

