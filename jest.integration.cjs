/**
 * Jest configuration for real Supabase integration tests.
 *
 * Runs against the locally started Supabase CLI instance.
 * Does NOT mock @supabase/supabase-js — tests talk to a real DB.
 *
 * Usage: npm run test:integration
 * Prerequisites: npx supabase start
 */

/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',

  testMatch: [
    '<rootDir>/app/**/__integration_tests__/**/*.test.{ts,tsx}',
  ],

  // Use the same Babel transform as unit tests so import.meta.env is handled
  transform: {
    '^.+\\.(ts|tsx)$': 'babel-jest',
  },

  moduleNameMapper: {
    '^~/(.*)$': '<rootDir>/app/$1',
  },

  // Load integration env vars before any test file
  setupFiles: ['<rootDir>/jest.integration.setup.ts'],

  // Prevent the root-level __mocks__/@supabase/supabase-js.js from being
  // auto-applied — integration tests need the REAL client to hit local Supabase.
  unmockedModulePathPatterns: ['@supabase/supabase-js'],
  automock: false,

  // DB operations can be slow; give each test up to 30 s
  testTimeout: 30000,

  // No coverage for integration tests
  collectCoverage: false,

  // Show individual test names
  verbose: true,
};
