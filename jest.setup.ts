import '@testing-library/jest-dom';

// Use manual mock for Supabase across all tests
jest.mock('@supabase/supabase-js');

// Add TextEncoder/TextDecoder polyfill for Jest (required by React Router 7)
const { TextEncoder, TextDecoder } = require('util');

if (!global.TextEncoder) {
  global.TextEncoder = TextEncoder;
}

if (!global.TextDecoder) {
  global.TextDecoder = TextDecoder;
}

// Polyfill crypto.randomUUID for jsdom (used by org-service.ts)
if (typeof globalThis.crypto === 'undefined') {
  const { webcrypto } = require('crypto');
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto });
} else if (typeof globalThis.crypto.randomUUID !== 'function') {
  const { randomUUID } = require('crypto');
  globalThis.crypto.randomUUID = randomUUID;
}

// Polyfill window.matchMedia for jsdom (required by react-bootstrap Offcanvas)
if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

// Mock environment variables for testing
process.env.VITE_SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'http://localhost:54321';
process.env.VITE_SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0';

// Determine DEV mode for tests: only true when NODE_ENV === 'development'
const IS_DEV = (process.env.NODE_ENV || 'test') === 'development';

// Mock import.meta.env for Vite environment variables in Jest (backwards compatibility)
Object.defineProperty(globalThis, 'import', {
  value: {
    meta: {
      env: {
        DEV: IS_DEV,
        BASE_URL: '/',
        VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL,
        VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY,
      }
    }
  },
  configurable: true
});

// Also expose a stable global that our Babel plugin will replace import.meta.env with
// @ts-ignore
globalThis.__IMPORT_META_ENV__ = {
  DEV: IS_DEV,
  BASE_URL: '/',
  VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL,
  VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY,
};

// Setup fake timers for testing real-time features
beforeEach(() => {
  jest.clearAllMocks();
});

afterEach(() => {
  jest.clearAllTimers();
});

// Console error suppression for known React testing warnings
const originalError = console.error;
beforeAll(() => {
  console.error = (...args: any[]) => {
    if (
      typeof args[0] === 'string' &&
      args[0].includes('Warning: ReactDOM.render is no longer supported')
    ) {
      return;
    }
    originalError.call(console, ...args);
  };
});

afterAll(() => {
  console.error = originalError;
});