/**
 * Setup for Jest integration tests.
 *
 * Loads .env.integration so SUPABASE_LOCAL_* variables are available,
 * then wires them into the globalThis.__IMPORT_META_ENV__ shim that the
 * Babel plugin uses to replace import.meta.env references.
 */
import * as dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '.env.integration') });

// Mirror what jest.setup.ts does for unit tests so performer-service.ts can
// import ~/config/supabase without crashing even though we override the client.
const url = process.env.SUPABASE_LOCAL_URL || 'http://127.0.0.1:54321';
const anonKey = process.env.SUPABASE_LOCAL_PUBLISHABLE_KEY || '';

process.env.VITE_SUPABASE_URL = url;
process.env.VITE_SUPABASE_ANON_KEY = anonKey;

// @ts-ignore
globalThis.__IMPORT_META_ENV__ = {
  DEV: false,
  VITE_SUPABASE_URL: url,
  VITE_SUPABASE_ANON_KEY: anonKey,
};
