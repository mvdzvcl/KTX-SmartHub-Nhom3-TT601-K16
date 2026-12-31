import { useEffect, useRef, useState } from 'react';
import { turnstileKey } from '../../lib/authProviders';

type Widget = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  remove: (id: string) => void;
};

let loading: Promise<Widget> | undefined;
function loadWidget() {
  if (!loading) {
    loading = new Promise<Widget>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.onload = () => {
        const api = (window as Window & { turnstile?: Widget }).turnstile;
        if (api) resolve(api);
        else reject();
      };
      script.onerror = () => reject();
      document.head.appendChild(script);
    });
    loading.catch(() => { loading = undefined; });
  }
  return loading;
}

export function AuthChallenge({ onToken }: { onToken: (token: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    let remove: (() => void) | undefined;
    onToken('');
    setFailed(false);
    const fail = () => { if (active) { onToken(''); setFailed(true); } };
    loadWidget().then(api => {
      if (!active || !ref.current) return;
      const id = api.render(ref.current, {
        sitekey: turnstileKey, size: 'flexible', language: 'vi',
        callback: (token: string) => { if (active) { setFailed(false); onToken(token); } },
        'expired-callback': fail, 'error-callback': fail,
      });
      remove = () => api.remove(id);
    }).catch(fail);
    return () => { active = false; remove?.(); };
  }, [attempt, onToken]);
  return <div><div ref={ref} />{failed && <button type="button" className="text-sm text-blue-700 underline"
    onClick={() => setAttempt(n => n + 1)}>Thử lại xác minh chống spam</button>}</div>;
}
