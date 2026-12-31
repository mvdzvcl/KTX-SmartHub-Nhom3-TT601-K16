import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockState = vi.hoisted(() => {
  const client = {
    auth: {
      signInWithPassword: vi.fn(),
      signInWithOAuth: vi.fn(async () => ({ error: null })),
      resend: vi.fn(async () => ({ error: null })),
      signOut: vi.fn(async () => ({ error: null })),
      getSession: vi.fn(),
      signUp: vi.fn(),
      resetPasswordForEmail: vi.fn(),
      updateUser: vi.fn(),
    },
    from: vi.fn(),
  };
  const createClient = vi.fn(() => client);
  return { client, createClient };
});

vi.mock('@supabase/supabase-js', () => ({
  createClient: mockState.createClient,
}));

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
    clear: () => map.clear(),
  };
}

describe('supabaseClient (mocked auth & storage)', () => {
  let storage: ReturnType<typeof createMemoryStorage>;

  beforeEach(() => {
    vi.resetModules();
    storage = createMemoryStorage();
    vi.stubGlobal('window', {
      localStorage: storage,
      location: { origin: 'https://ktx.example.edu.vn' },
    });
    mockState.createClient.mockClear();
    mockState.client.auth.signInWithPassword.mockReset();
    mockState.client.auth.signOut.mockReset().mockResolvedValue({ error: null });
    mockState.client.auth.getSession.mockReset();
    mockState.client.auth.signUp.mockReset();
    mockState.client.auth.resetPasswordForEmail.mockReset();
    mockState.client.auth.updateUser.mockReset();
    mockState.client.from.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('checks Google availability and redirects to this site', async () => {
    const mod = await import('../src/lib/supabaseClient');
    mod.saveRuntimeSupabaseConfig('https://mock.supabase.co', 'mock-key');
    const providers = await import('../src/lib/authProviders');
    const signal = new AbortController().signal;
    for (const google of [false, true]) {
      vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => ({ external: { google } }) }));
      expect(await providers.googleAvailable(signal)).toBe(google);
    }
    await providers.startGoogle();
    expect(mockState.client.auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google', options: expect.objectContaining({ redirectTo: 'https://ktx.example.edu.vn/' }),
    });
  });

  it('passes a challenge to resend and translates quota errors', async () => {
    const mod = await import('../src/lib/supabaseClient');
    mod.saveRuntimeSupabaseConfig('https://mock.supabase.co', 'mock-key');
    const { resendConfirmation } = await import('../src/lib/authProviders');
    await resendConfirmation(' test@example.com ', 'challenge');
    expect(mockState.client.auth.resend).toHaveBeenCalledWith({
      type: 'signup', email: 'test@example.com', options: expect.objectContaining({ captchaToken: 'challenge' }),
    });
    const { authProblem } = await import('../src/lib/authProblem');
    expect(authProblem({ code: 'over_email_send_rate_limit', status: 429 })).toContain('giới hạn gửi email');
    expect(authProblem({ status: 429 })).toContain('Quá nhiều');
  });

  function mockAdminLookup(row: { user_id: string; email: string; full_name: string } | null, error: unknown = null) {
    mockState.client.from.mockImplementation((table: string) => {
      if (table === 'admin_users') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: row, error }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table lookup: ${table}`);
    });
  }

  it('validates Supabase URLs and rejects unsafe schemes', async () => {
    const mod = await import('../src/lib/supabaseClient');
    expect(mod.isValidSupabaseUrl('https://demo.supabase.co')).toBe(true);
    expect(mod.isValidSupabaseUrl('https://demo.supabase.co/')).toBe(true);
    expect(mod.isValidSupabaseUrl('http://localhost:54321')).toBe(true);
    expect(mod.isValidSupabaseUrl('http://127.0.0.1:54321')).toBe(true);
    expect(mod.isValidSupabaseUrl('http://[::1]:54321')).toBe(true);
    expect(mod.isValidSupabaseUrl('http://demo.supabase.co')).toBe(false);
    expect(mod.isValidSupabaseUrl('https://user:pass@demo.supabase.co')).toBe(false);
    expect(mod.isValidSupabaseUrl('https://demo.supabase.co?foo=bar')).toBe(false);
    expect(mod.isValidSupabaseUrl('https://demo.supabase.co#frag')).toBe(false);
    expect(mod.isValidSupabaseUrl('https://169.254.169.254/latest/meta-data')).toBe(false);
    expect(mod.isValidSupabaseUrl('https://metadata.google.internal')).toBe(false);
    expect(mod.isValidSupabaseUrl('javascript:alert(1)')).toBe(false);
    expect(mod.isValidSupabaseUrl('data:text/html,xss')).toBe(false);
    expect(mod.isValidSupabaseUrl('ftp://example.com')).toBe(false);
    expect(mod.isValidSupabaseUrl('')).toBe(false);
    expect(mod.isValidSupabaseUrl('not-a-url')).toBe(false);
  });

  it('blocks service_role and secret keys via isLikelyServiceRoleKey', async () => {
    const mod = await import('../src/lib/supabaseClient');
    const b64 = (obj: object) =>
      Buffer.from(JSON.stringify(obj)).toString('base64url');
    const fakeServiceJwt = [b64({ alg: 'HS256' }), b64({ role: 'service_role' }), 'sig'].join('.');
    const fakeAnonJwt = [b64({ alg: 'HS256' }), b64({ role: 'anon' }), 'sig'].join('.');

    expect(mod.isLikelyServiceRoleKey('sb_secret_' + 'dummy')).toBe(true);
    expect(mod.isLikelyServiceRoleKey('sbp_' + 'dummy')).toBe(true);
    expect(mod.isLikelyServiceRoleKey(fakeServiceJwt)).toBe(true);
    expect(mod.isLikelyServiceRoleKey(fakeAnonJwt)).toBe(false);
    expect(mod.isLikelyServiceRoleKey('sb_publishable_demo')).toBe(false);
    expect(() =>
      mod.saveRuntimeSupabaseConfig('https://mock.supabase.co', fakeServiceJwt)
    ).toThrow();
  });

  it('sanitizes auth redirectTo against open redirects and dangerous schemes', async () => {
    const mod = await import('../src/lib/supabaseClient');
    expect(mod.sanitizeRedirectTo('https://ktx.example.edu.vn/reset')).toBe(
      'https://ktx.example.edu.vn/reset'
    );
    expect(mod.sanitizeRedirectTo('/callback/')).toBe('https://ktx.example.edu.vn/callback/');
    expect(mod.sanitizeRedirectTo('https://evil.example.com')).toBeUndefined();
    expect(mod.sanitizeRedirectTo('//evil.example.com')).toBeUndefined();
    expect(mod.sanitizeRedirectTo('javascript:alert(1)')).toBeUndefined();
    expect(mod.sanitizeRedirectTo('data:text/html,hi')).toBeUndefined();
  });

  it('redacts tokens, bearer headers, and stack traces in sanitizeSupabaseError', async () => {
    const mod = await import('../src/lib/supabaseClient');
    const fakeTok = ['eyJaaa', 'bbb', 'ccc'].join('.');
    const cleaned = mod.sanitizeSupabaseError(
      `Boom Bearer abc.def ${fakeTok} at foo.ts:10\nsecond line`
    );
    expect(cleaned).not.toContain('abc.def');
    expect(cleaned).not.toContain(fakeTok);
    expect(cleaned).not.toContain('second line');
    expect(cleaned).not.toContain('foo.ts');
  });

  it('fails closed in signInUnifiedWithSupabase when admin_users lookup errors', async () => {
    const mod = await import('../src/lib/supabaseClient');
    mod.saveRuntimeSupabaseConfig('https://mock.supabase.co', 'mock-key');
    mockState.client.auth.signInWithPassword.mockResolvedValueOnce({
      data: { user: { id: 'u-1', email: 'u@example.com' } },
      error: null,
    });
    mockAdminLookup(null, { message: 'db timeout' });

    const res = await mod.signInUnifiedWithSupabase('u@example.com', 'pass');
    expect(res.ok).toBe(false);
    expect(mockState.client.auth.signOut).toHaveBeenCalledTimes(1);
  });

  it('validates URLs and rejects invalid schemes in saveRuntimeSupabaseConfig', async () => {
    const mod = await import('../src/lib/supabaseClient');
    expect(() =>
      mod.saveRuntimeSupabaseConfig('http://insecure.supabase.co', 'mock-key')
    ).toThrow();
  });

  it('saves, reads, and clears runtime config cleanly', async () => {
    const mod = await import('../src/lib/supabaseClient');
    mod.saveRuntimeSupabaseConfig('https://mock.supabase.co///', '  mock-anon-key  ');
    expect(mod.getRuntimeSupabaseConfig()).toEqual({
      url: 'https://mock.supabase.co',
      anonKey: 'mock-anon-key',
    });
    expect(mod.getSupabaseConfig()).toEqual({
      url: 'https://mock.supabase.co',
      anonKey: 'mock-anon-key',
      source: 'runtime',
    });
    mod.clearRuntimeSupabaseConfig();
    expect(mod.getRuntimeSupabaseConfig()).toBeNull();
  });

  it('rejects wrong Admin password and returns Vietnamese error', async () => {
    const mod = await import('../src/lib/supabaseClient');
    mod.saveRuntimeSupabaseConfig('https://mock.supabase.co', 'mock-key');
    mockState.client.auth.signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: { message: 'Invalid login credentials' },
    });

    const res = await mod.signInAdminWithSupabase('admin@example.com', 'wrong');
    expect(res.ok).toBe(false);
    expect(res.error).toContain('không chính xác');
  });

  it('signs out non-admin user trying to use Admin sign-in', async () => {
    const mod = await import('../src/lib/supabaseClient');
    mod.saveRuntimeSupabaseConfig('https://mock.supabase.co', 'mock-key');
    mockState.client.auth.signInWithPassword.mockResolvedValue({
      data: { user: { id: 'u-sv', email: 'sv@example.com' } },
      error: null,
    });
    mockAdminLookup(null);

    const res = await mod.signInAdminWithSupabase('sv@example.com', 'pass123');
    expect(res.ok).toBe(false);
    expect(mockState.client.auth.signOut).toHaveBeenCalledTimes(1);
  });

  it('accepts verified Admin user from public.admin_users', async () => {
    const mod = await import('../src/lib/supabaseClient');
    mod.saveRuntimeSupabaseConfig('https://mock.supabase.co', 'mock-key');
    mockState.client.auth.signInWithPassword.mockResolvedValue({
      data: { user: { id: 'u-admin', email: 'admin@example.com' } },
      error: null,
    });
    mockAdminLookup({
      user_id: 'u-admin',
      email: 'admin@example.com',
      full_name: 'Ban Quản lý KTX',
    });

    const res = await mod.signInAdminWithSupabase('admin@example.com', 'valid-pass');
    expect(res.ok).toBe(true);
    expect(res.user).toEqual({
      id: 'u-admin',
      email: 'admin@example.com',
      fullName: 'Ban Quản lý KTX',
    });
  });

  it('verifyAdminSession signs out session if user is not in admin_users', async () => {
    const mod = await import('../src/lib/supabaseClient');
    mod.saveRuntimeSupabaseConfig('https://mock.supabase.co', 'mock-key');
    mockState.client.auth.getSession.mockResolvedValue({
      data: { session: { user: { id: 'u-sv' } } },
      error: null,
    });
    mockAdminLookup(null);

    const res = await mod.verifyAdminSession();
    expect(res.ok).toBe(false);
    expect(mockState.client.auth.signOut).toHaveBeenCalledTimes(1);
  });

  it('routes unified login to admin when present in admin_users and student otherwise', async () => {
    const mod = await import('../src/lib/supabaseClient');
    mod.saveRuntimeSupabaseConfig('https://mock.supabase.co', 'mock-key');

    // Admin case
    mockState.client.auth.signInWithPassword.mockResolvedValueOnce({
      data: { user: { id: 'u-admin', email: 'admin@example.com' } },
      error: null,
    });
    mockAdminLookup({
      user_id: 'u-admin',
      email: 'admin@example.com',
      full_name: 'BQL',
    });
    const adminRes = await mod.signInUnifiedWithSupabase('admin@example.com', 'secret');
    expect(adminRes.ok).toBe(true);
    expect(adminRes.role).toBe('admin');

    // Student case
    mockState.client.auth.signInWithPassword.mockResolvedValueOnce({
      data: {
        user: {
          id: 'u-sv',
          email: 'sv@example.edu.vn',
          user_metadata: {
            full_name: 'Nguyễn Sinh Viên',
            student_code: 'TT601099',
            class_name: 'TT601-K16',
          },
        },
      },
      error: null,
    });
    mockAdminLookup(null);
    const svRes = await mod.signInUnifiedWithSupabase('sv@example.edu.vn', 'secret');
    expect(svRes.ok).toBe(true);
    expect(svRes.role).toBe('student');
    expect(svRes.user?.studentCode).toBe('TT601099');

    // Invalid password case
    mockState.client.auth.signInWithPassword.mockResolvedValueOnce({
      data: { user: null },
      error: { message: 'Invalid login credentials' },
    });
    const badRes = await mod.signInUnifiedWithSupabase('sv@example.edu.vn', 'wrong');
    expect(badRes.ok).toBe(false);
    expect(badRes.invalidCredentials).toBe(true);
  });

  it('handles register, reset password, and update password errors cleanly', async () => {
    const mod = await import('../src/lib/supabaseClient');
    mod.saveRuntimeSupabaseConfig('https://mock.supabase.co', 'mock-key');

    mockState.client.auth.signUp.mockResolvedValueOnce({
      data: { user: { id: 'new-1', email: 'new@edu.vn' }, session: null },
      error: null,
    });
    const okReg = await mod.registerStudentWithSupabase({
      email: 'new@edu.vn',
      password: 'Password123',
      fullName: 'Sinh Viên Mới',
    });
    expect(okReg.ok).toBe(true);
    expect(okReg.needsEmailConfirm).toBe(true);

    mockState.client.auth.signUp.mockResolvedValueOnce({
      data: { user: null },
      error: { message: 'User already registered' },
    });
    const dupReg = await mod.registerStudentWithSupabase({
      email: 'dup@edu.vn',
      password: 'Password123',
      fullName: 'SV Trùng',
    });
    expect(dupReg.ok).toBe(false);
    expect(dupReg.error).toContain('đã được đăng ký');

    mockState.client.auth.resetPasswordForEmail.mockResolvedValueOnce({ error: null });
    expect((await mod.requestPasswordResetWithSupabase('a@b.com')).ok).toBe(true);

    mockState.client.auth.updateUser.mockResolvedValueOnce({
      error: { message: 'Password should be at least 6 characters' },
    });
    const updErr = await mod.updatePasswordWithSupabase('123');
    expect(updErr.ok).toBe(false);
    expect(updErr.error).toContain('6 ký tự');
  });

  it('detects missing schema and partial schema in testSupabaseConnection', async () => {
    const mod = await import('../src/lib/supabaseClient');

    // Missing buildings table
    mockState.client.from.mockImplementationOnce(() => ({
      select: async () => ({ count: null, error: { code: '42P01', message: 'relation does not exist' } }),
    }));
    const missing = await mod.testSupabaseConnection({
      url: 'https://mock.supabase.co',
      anonKey: 'mock-key',
    });
    expect(missing.ok).toBe(false);
    expect(missing.missingSchema).toBe(true);

    // Buildings exists, revenue_history missing
    mockState.client.from
      .mockImplementationOnce(() => ({
        select: async () => ({ count: 3, error: null }),
      }))
      .mockImplementationOnce(() => ({
        select: async () => ({ count: null, error: { code: 'PGRST205', message: 'could not find the table' } }),
      }));
    const partial = await mod.testSupabaseConnection({
      url: 'https://mock.supabase.co',
      anonKey: 'mock-key',
    });
    expect(partial.ok).toBe(false);
    expect(partial.missingSchema).toBe(true);

    // Both exist with data
    mockState.client.from
      .mockImplementationOnce(() => ({
        select: async () => ({ count: 4, error: null }),
      }))
      .mockImplementationOnce(() => ({
        select: async () => ({ count: 6, error: null }),
      }));
    const ok = await mod.testSupabaseConnection({
      url: 'https://mock.supabase.co',
      anonKey: 'mock-key',
    });
    expect(ok).toEqual({ ok: true, hasData: true, buildingsCount: 4 });
  });
});
