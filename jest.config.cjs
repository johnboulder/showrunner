/** @type {import('jest').Config} */
module.exports = {
  // Test environment
  testEnvironment: 'jsdom',
  
  // File patterns — exclude __integration_tests__/ (covered by jest.integration.cjs)
  testMatch: [
    '<rootDir>/app/**/__tests__/**/*.{ts,tsx,js}',
    '<rootDir>/app/**/*.{spec,test}.{ts,tsx,js}'
  ],
  testPathIgnorePatterns: [
    '/node_modules/',
    '/__integration_tests__/',
  ],
  
  // Setup files
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  
  // Module resolution
  moduleNameMapper: {
    '^~/(.*)$': '<rootDir>/app/$1',
    '\\.(css|less|scss|sass)$': 'identity-obj-proxy',
    '\\.(jpg|jpeg|png|gif|eot|otf|webp|svg|ttf|woff|woff2|mp4|webm|wav|mp3|m4a|aac|oga)$': '<rootDir>/__mocks__/fileMock.js'
  },
  
  // Transform configuration: use babel-jest for TS/TSX so our custom Babel plugin can replace import.meta.env
  transform: {
    '^.+\\.(ts|tsx)$': 'babel-jest'
  },
  
  // Coverage configuration
  collectCoverageFrom: [
    'app/**/*.{ts,tsx}',
    '!app/**/*.d.ts',
    '!app/**/index.ts',
    '!app/**/__tests__/**',
    '!app/**/*.test.{ts,tsx}',
    '!app/**/*.spec.{ts,tsx}',
    // Exclude generated/config files
    '!app/root.tsx', // App shell, minimal logic
    '!app/routes.ts', // Route configuration
    '!app/entry.*.ts' // Entry points
  ],
  
  // Coverage thresholds (enforcing high coverage)
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80
    }
  },
  
  // Mock configuration
  clearMocks: true,
  restoreMocks: true,
  
  // Environment variables for testing
  testEnvironmentOptions: {
    url: 'http://localhost:3000'
  },

  coveragePathIgnorePatterns : [
    'app/routes/route.ts',
  ]
};