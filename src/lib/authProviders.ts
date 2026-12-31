import { getSupabaseClient, getSupabaseConfig, sanitizeRedirectTo } from './supabaseClient';

export const turnstileKey = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim() || '';

export async function googleAvailable(signal: AbortSignal) {
  const { url, anonKey } = getSupabaseConfig();
  if (!url || !anonKey || !getSupabaseClient()) return false;
  const res = await fetch(url + '/auth/v1/settings', { headers: { apikey: anonKey }, signal });
  return res.ok && (await res.json()).external?.google === true;
}

export async function startGoogle() {
  const client = getSupabaseClient();
  const redirectTo = sanitizeRedirectTo(import.meta.env.BASE_URL);
  if (!client || !redirectTo) throw new Error('Google chưa khả dụng.');
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, queryParams: { prompt: 'select_account' } },
  });
  if (error) throw error;
}

export async function resendConfirmation(email: string, captchaToken?: string) {
  const client = getSupabaseClient();
  if (!client) throw new Error('Chưa kết nối Supabase');
  const { error } = await client.auth.resend({
    type: 'signup', email: email.trim(),
    options: { emailRedirectTo: sanitizeRedirectTo(import.meta.env.BASE_URL), captchaToken },
  });
  return error;
}
