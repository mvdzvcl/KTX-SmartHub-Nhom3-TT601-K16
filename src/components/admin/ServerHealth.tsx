import { useState } from 'react';
import { useDorm } from '../../context/DormContext';
import { getSupabaseClient } from '../../lib/supabaseClient';

export function ServerHealth() {
  const { dbStatus, lastSyncedAt, dbSource } = useDorm();
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState('');
  if (dbSource === 'none') return null;
  async function check() {
    setChecking(true);
    const start = performance.now();
    try {
      const client = getSupabaseClient();
      if (!client) throw new Error();
      const { error } = await client.rpc('dorm_catalogue').abortSignal(AbortSignal.timeout(10000));
      if (error) throw error;
      setResult('Danh mục phòng phản hồi trong ' + Math.round(performance.now() - start) + ' ms lúc ' + new Date().toLocaleTimeString('vi-VN'));
    } catch {
      setResult('Không đọc được danh mục. Hãy kiểm tra mạng và Supabase.');
    } finally { setChecking(false); }
  }
  const labels = { local: 'Cục bộ', connecting: 'Đang kết nối', connected: 'Đã kết nối', syncing: 'Đang đồng bộ', error: 'Lỗi đồng bộ' };
  return (
    <details className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
      <summary className="cursor-pointer font-semibold">Supabase · {labels[dbStatus]}</summary>
      <p className="mt-2">Lần đồng bộ gần nhất · {lastSyncedAt ? new Date(lastSyncedAt).toLocaleString('vi-VN') : 'Chưa có'}</p>
      <button type="button" disabled={checking} className="my-2 font-medium text-blue-700" onClick={check}>
        {checking ? 'Đang đo…' : 'Kiểm tra kết nối'}
      </button>
      <p role="status">{result}</p>
    </details>
  );
}
