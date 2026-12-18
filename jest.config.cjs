module.exports = {
  // core/ and web/ have their own Vitest tests (.github/workflows/web.yml)
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/core/', '<rootDir>/web/'],
  transform: {
    '^.+\\.js$': 'babel-jest'
  }
}
