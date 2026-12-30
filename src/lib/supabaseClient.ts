import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const RUNTIME_CONFIG_KEY = 'ktx_tt601_k16_supabase_cfg_v1';

export type SupabaseConfigSource = 'none' | 'env' | 'runtime';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  source: SupabaseConfigSource;
}

export interface SupabaseConnectionResult {
  ok: boolean;
  missingSchema?: boolean;
  hasData?: boolean;
  buildingsCount?: number;
  error?: string;
}

interface StoredRuntimeConfig {
  url: string;
  anonKey: string;
}

let cachedClientKey = '';
let cachedClient: SupabaseClient | null = null;

function normalizeUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '');
}

export function isValidSupabaseUrl(url: string): boolean {
  try {
    const parsed = new URL(normalizeUrl(url));
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getEnvSupabaseConfig(): { url: string; anonKey: string } | null {
  const url = normalizeUrl(import.meta.env.VITE_SUPABASE_URL ?? '');
  const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

export function getRuntimeSupabaseConfig(): StoredRuntimeConfig | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(RUNTIME_CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredRuntimeConfig>;
    if (!parsed?.url || !parsed?.anonKey) return null;
    return {
      url: normalizeUrl(parsed.url),
      anonKey: parsed.anonKey.trim(),
    };
  } catch {
    return null;
  }
}

export function getSupabaseConfig(): SupabaseConfig {
  const runtime = getRuntimeSupabaseConfig();
  if (runtime && isValidSupabaseUrl(runtime.url) && runtime.anonKey) {
    return { ...runtime, source: 'runtime' };
  }

  const envCfg = getEnvSupabaseConfig();
  if (envCfg && isValidSupabaseUrl(envCfg.url) && envCfg.anonKey) {
    return { ...envCfg, source: 'env' };
  }

  return { url: '', anonKey: '', source: 'none' };
}

export function saveRuntimeSupabaseConfig(url: string, anonKey: string): void {
  if (typeof window === 'undefined') return;
  const payload: StoredRuntimeConfig = {
    url: normalizeUrl(url),
    anonKey: anonKey.trim(),
  };
  window.localStorage.setItem(RUNTIME_CONFIG_KEY, JSON.stringify(payload));
  cachedClient = null;
  cachedClientKey = '';
}

export function clearRuntimeSupabaseConfig(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(RUNTIME_CONFIG_KEY);
  cachedClient = null;
  cachedClientKey = '';
}

export function getSupabaseClient(override?: {
  url: string;
  anonKey: string;
}): SupabaseClient | null {
  const url = normalizeUrl(override?.url ?? getSupabaseConfig().url);
  const anonKey = (override?.anonKey ?? getSupabaseConfig().anonKey).trim();

  if (!url || !anonKey || !isValidSupabaseUrl(url)) {
    return null;
  }

  const cacheKey = `${url}::${anonKey}`;
  if (cachedClient && cachedClientKey === cacheKey) {
    return cachedClient;
  }

  cachedClient = createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  });
  cachedClientKey = cacheKey;
  return cachedClient;
}

export interface AdminAuthResult {
  ok: boolean;
  user?: {
    id: string;
    email: string;
    fullName: string;
  };
  error?: string;
}

export async function signInAdminWithSupabase(
  email: string,
  password: string
): Promise<AdminAuthResult> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      ok: false,
      error:
        'Chưa kết nối máy chủ xác thực. Chỉ tài khoản Quản trị viên được cấu hình trên máy chủ mới có thể đăng nhập.',
    };
  }

  try {
    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error || !data.user) {
      const msg = (error?.message ?? '').toLowerCase();
      return {
        ok: false,
        error:
          msg.includes('invalid login credentials') || msg.includes('invalid')
            ? 'Email hoặc mật khẩu Quản trị không chính xác.'
            : msg.includes('email not confirmed')
              ? 'Email Quản trị chưa được xác nhận trên máy chủ.'
              : error?.message || 'Đăng nhập Quản trị thất bại.',
      };
    }

    const { data: adminRow, error: roleError } = await client
      .from('admin_users')
      .select('user_id, email, full_name')
      .eq('user_id', data.user.id)
      .maybeSingle();

    if (roleError || !adminRow) {
      await client.auth.signOut();
      return {
        ok: false,
        error: 'Tài khoản này chưa được cấp quyền Ban Quản lý KTX trên máy chủ.',
      };
    }

    return {
      ok: true,
      user: {
        id: adminRow.user_id,
        email: adminRow.email,
        fullName: adminRow.full_name || 'Ban Quản lý KTX',
      },
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Lỗi kết nối xác thực: ${err.message}`
          : 'Không thể kết nối máy chủ xác thực.',
    };
  }
}

export async function verifyAdminSession(): Promise<AdminAuthResult> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false };
  }

  try {
    const { data: sessionData, error: sessionErr } = await client.auth.getSession();
    const sessionUser = sessionData?.session?.user;
    if (sessionErr || !sessionUser) {
      return { ok: false };
    }

    const { data: adminRow, error: roleError } = await client
      .from('admin_users')
      .select('user_id, email, full_name')
      .eq('user_id', sessionUser.id)
      .maybeSingle();

    if (roleError || !adminRow) {
      await client.auth.signOut();
      return { ok: false };
    }

    return {
      ok: true,
      user: {
        id: adminRow.user_id,
        email: adminRow.email,
        fullName: adminRow.full_name || 'Ban Quản lý KTX',
      },
    };
  } catch {
    return { ok: false };
  }
}

export async function signOutAdminSession(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  try {
    await client.auth.signOut();
  } catch {
    // Ignore network sign-out errors so local logout always completes
  }
}

function isMissingTableError(code?: string, message?: string): boolean {
  const msg = (message ?? '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table') ||
    msg.includes('schema cache')
  );
}

export async function testSupabaseConnection(override?: {
  url: string;
  anonKey: string;
}): Promise<SupabaseConnectionResult> {
  const client = getSupabaseClient(override);
  if (!client) {
    return {
      ok: false,
      error: 'Project URL hoặc Anon Key chưa hợp lệ. URL phải bắt đầu bằng https://...',
    };
  }

  try {
    const { count, error } = await client
      .from('buildings')
      .select('id', { count: 'exact', head: true });

    if (error) {
      if (isMissingTableError(error.code, error.message)) {
        return {
          ok: false,
          missingSchema: true,
          error:
            'Kết nối tới Supabase thành công nhưng chưa có bảng dữ liệu. Hãy chạy file supabase/schema.sql trong SQL Editor của Supabase trước.',
        };
      }
      return {
        ok: false,
        error: `Lỗi Supabase (${error.code ?? 'AUTH'}): ${error.message}`,
      };
    }

    // Also verify the last table exists so partial schema runs are caught early
    const revCheck = await client
      .from('revenue_history')
      .select('month', { count: 'exact', head: true });

    if (revCheck.error) {
      if (isMissingTableError(revCheck.error.code, revCheck.error.message)) {
        return {
          ok: false,
          missingSchema: true,
          error:
            'Schema chưa đầy đủ (thiếu bảng revenue_history). Vui lòng chạy lại toàn bộ supabase/schema.sql.',
        };
      }
      return {
        ok: false,
        error: `Lỗi kiểm tra bảng: ${revCheck.error.message}`,
      };
    }

    const buildingsCount = count ?? 0;
    return {
      ok: true,
      hasData: buildingsCount > 0,
      buildingsCount,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Không thể kết nối mạng tới Supabase.';
    return {
      ok: false,
      error: `Không thể kết nối tới Supabase: ${message}`,
    };
  }
}
