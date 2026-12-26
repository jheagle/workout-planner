// The preset comes with js-build-tools, so it's looked up from there
const typescript = require.resolve('@babel/preset-typescript', { paths: [require.resolve('js-build-tools/babel.config')] })

module.exports = {
  // core/, web/ and sync/ have their own Vitest tests (.github/workflows/web.yml)
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/core/', '<rootDir>/web/', '<rootDir>/sync/'],
  transform: {
    '^.+\\.js$': 'babel-jest',
    // core/'s files, which the old code imports as #core/...
    '^.+\\.ts$': ['babel-jest', { presets: [typescript] }]
  }
}
