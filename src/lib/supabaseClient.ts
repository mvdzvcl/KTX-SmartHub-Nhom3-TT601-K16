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
      detectSessionInUrl: true,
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

export interface UnifiedAuthResult {
  ok: boolean;
  role?: 'admin' | 'student';
  invalidCredentials?: boolean;
  user?: {
    id: string;
    email: string;
    fullName: string;
    studentCode?: string;
    className?: string;
    phone?: string;
  };
  error?: string;
}

export interface RegisterAuthResult {
  ok: boolean;
  needsEmailConfirm?: boolean;
  user?: {
    id: string;
    email: string;
    fullName: string;
    studentCode?: string;
    className?: string;
    phone?: string;
  };
  error?: string;
}

export async function signInUnifiedWithSupabase(
  email: string,
  password: string
): Promise<UnifiedAuthResult> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      ok: false,
      error: 'Chưa kết nối máy chủ xác thực.',
    };
  }

  try {
    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error || !data.user) {
      const msg = (error?.message ?? '').toLowerCase();
      const isInvalid =
        msg.includes('invalid login credentials') || msg.includes('invalid');
      return {
        ok: false,
        invalidCredentials: isInvalid,
        error: isInvalid
          ? 'Email/mã sinh viên hoặc mật khẩu không chính xác.'
          : msg.includes('email not confirmed')
            ? 'Email của bạn chưa được xác nhận. Vui lòng kiểm tra hộp thư.'
            : error?.message || 'Đăng nhập thất bại.',
      };
    }

    const { data: adminRow } = await client
      .from('admin_users')
      .select('user_id, email, full_name')
      .eq('user_id', data.user.id)
      .maybeSingle();

    if (adminRow) {
      return {
        ok: true,
        role: 'admin',
        user: {
          id: adminRow.user_id,
          email: adminRow.email,
          fullName: adminRow.full_name || 'Ban Quản lý KTX',
        },
      };
    }

    const meta = (data.user.user_metadata ?? {}) as Record<string, unknown>;
    return {
      ok: true,
      role: 'student',
      user: {
        id: data.user.id,
        email: data.user.email ?? email.trim(),
        fullName:
          typeof meta.full_name === 'string' && meta.full_name.trim()
            ? meta.full_name.trim()
            : (data.user.email ?? email.trim()).split('@')[0],
        studentCode:
          typeof meta.student_code === 'string' ? meta.student_code.trim() : undefined,
        className:
          typeof meta.class_name === 'string' ? meta.class_name.trim() : undefined,
        phone: typeof meta.phone === 'string' ? meta.phone.trim() : undefined,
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

export async function registerStudentWithSupabase(payload: {
  email: string;
  password: string;
  fullName: string;
  studentCode?: string;
  className?: string;
  phone?: string;
}): Promise<RegisterAuthResult> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      ok: false,
      error: 'Chưa kết nối máy chủ xác thực để tạo tài khoản.',
    };
  }

  try {
    const emailRedirectTo =
      typeof window !== 'undefined' ? window.location.origin : undefined;

    const { data, error } = await client.auth.signUp({
      email: payload.email.trim(),
      password: payload.password,
      options: {
        emailRedirectTo,
        data: {
          full_name: payload.fullName.trim(),
          student_code: payload.studentCode?.trim() ?? '',
          class_name: payload.className?.trim() ?? '',
          phone: payload.phone?.trim() ?? '',
        },
      },
    });

    if (error || !data.user) {
      const msg = (error?.message ?? '').toLowerCase();
      return {
        ok: false,
        error: msg.includes('already registered') || msg.includes('already exists')
          ? 'Email này đã được đăng ký. Vui lòng đăng nhập hoặc bấm Quên mật khẩu.'
          : msg.includes('password')
            ? 'Mật khẩu cần tối thiểu 6 ký tự.'
            : msg.includes('rate limit')
              ? 'Gửi yêu cầu quá nhanh, vui lòng thử lại sau ít phút.'
              : error?.message || 'Không thể tạo tài khoản.',
      };
    }

    return {
      ok: true,
      needsEmailConfirm: !data.session,
      user: {
        id: data.user.id,
        email: data.user.email ?? payload.email.trim(),
        fullName: payload.fullName.trim(),
        studentCode: payload.studentCode?.trim() || undefined,
        className: payload.className?.trim() || undefined,
        phone: payload.phone?.trim() || undefined,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Lỗi kết nối: ${err.message}`
          : 'Không thể kết nối máy chủ.',
    };
  }
}

export async function requestPasswordResetWithSupabase(
  email: string
): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      ok: false,
      error: 'Chưa kết nối máy chủ xác thực để gửi email đặt lại mật khẩu.',
    };
  }

  try {
    const redirectTo =
      typeof window !== 'undefined' ? window.location.origin : undefined;
    const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
      redirectTo,
    });
    if (error) {
      const msg = (error.message ?? '').toLowerCase();
      return {
        ok: false,
        error: msg.includes('rate limit')
          ? 'Bạn vừa gửi yêu cầu gần đây. Vui lòng thử lại sau vài phút.'
          : msg.includes('invalid')
            ? 'Địa chỉ email chưa hợp lệ.'
            : error.message || 'Không thể gửi email đặt lại mật khẩu.',
      };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Lỗi kết nối: ${err.message}`
          : 'Không thể kết nối máy chủ.',
    };
  }
}

export async function updatePasswordWithSupabase(
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      ok: false,
      error: 'Chưa kết nối máy chủ xác thực.',
    };
  }

  try {
    const { error } = await client.auth.updateUser({ password: newPassword });
    if (error) {
      const msg = (error.message ?? '').toLowerCase();
      return {
        ok: false,
        error: msg.includes('password')
          ? 'Mật khẩu mới cần tối thiểu 6 ký tự và khác mật khẩu cũ.'
          : error.message || 'Không thể cập nhật mật khẩu.',
      };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Lỗi kết nối: ${err.message}`
          : 'Không thể kết nối máy chủ.',
    };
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
