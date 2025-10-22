// Supabase config env guard tests

// We rely on the global mock of @supabase/supabase-js from jest.setup.ts

describe('supabase config env guard', () => {
  const originalEnv = { ...process.env };
  const originalImportMeta = (globalThis as any).import?.meta?.env
    ? { ...(globalThis as any).import.meta.env }
    : undefined;
  const originalImportMetaStable = (globalThis as any).__IMPORT_META_ENV__
    ? { ...(globalThis as any).__IMPORT_META_ENV__ }
    : undefined;

  beforeEach(() => {
    jest.resetModules();
  });

  afterEach(() => {
    process.env = { ...originalEnv } as any;
    if (originalImportMeta) {
      Object.defineProperty(globalThis, 'import', {
        value: { meta: { env: { ...originalImportMeta } } },
        configurable: true,
      });
    } else {
      // Remove mocked import.meta.env if we added it
      Object.defineProperty(globalThis, 'import', {
        value: { meta: { env: {} } },
        configurable: true,
      });
    }

    if (originalImportMetaStable) {
      (globalThis as any).__IMPORT_META_ENV__ = { ...originalImportMetaStable };
    } else {
      delete (globalThis as any).__IMPORT_META_ENV__;
    }
  });

  it('throws when VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY are missing', async () => {
    // Remove from process.env
    delete (process.env as any).VITE_SUPABASE_URL;
    delete (process.env as any).VITE_SUPABASE_ANON_KEY;

    // Clear import.meta.env and the stable fallback used by our Babel plugin
    Object.defineProperty(globalThis, 'import', {
      value: { meta: { env: {} } },
      configurable: true,
    });
    delete (globalThis as any).__IMPORT_META_ENV__;

    await expect(import('../supabase')).rejects.toThrow('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY');
  });

  it('does not throw when variables are defined', async () => {
    process.env.VITE_SUPABASE_URL = 'http://localhost:54321';
    process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key-12345678901234567890';

    Object.defineProperty(globalThis, 'import', {
      value: {
        meta: {
          env: {
            VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL,
            VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY,
          },
        },
      },
      configurable: true,
    });
    (globalThis as any).__IMPORT_META_ENV__ = {
      VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL,
      VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY,
    };

    const mod = await import('../supabase');
    expect(mod.supabase).toBeDefined();
    expect(typeof mod.authHelpers.signIn).toBe('function');
  });
});
