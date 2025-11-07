/** @type {import('jest').Config} */
module.exports = {
  // Test environment - use node for integration tests
  testEnvironment: 'node',
  
  // File patterns - only integration tests
  testMatch: [
    '<rootDir>/app/**/__tests__/**/*.integration.{ts,tsx,js}',
    '<rootDir>/app/**/*.integration.test.{ts,tsx,js}'
  ],
  
  // Setup files
  setupFilesAfterEnv: ['<rootDir>/jest.integration.setup.ts'],
  
  // Module resolution
  moduleNameMapper: {
    '^~/(.*)$': '<rootDir>/app/$1',
  },
  
  // Transform configuration
  transform: {
    '^.+\\.(ts|tsx)$': ['ts-jest', {
      tsconfig: {
        esModuleInterop: true,
        allowSyntheticDefaultImports: true,
      }
    }]
  },
  
  // Don't mock modules for integration tests
  clearMocks: false,
  resetMocks: false,
  restoreMocks: false,
  
  // Disable automatic mocking
  automock: false,
  
  // Longer timeout for integration tests
  testTimeout: 30000,
  
  // Run tests serially to avoid database conflicts
  maxWorkers: 1,
  
  // Environment variables for testing
  testEnvironmentOptions: {
    url: 'http://localhost:3000'
  },
};
