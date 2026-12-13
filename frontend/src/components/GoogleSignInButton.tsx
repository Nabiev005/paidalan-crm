import { useEffect, useRef } from 'react';

/** Google Identity Services'тин бизге керектүү бөлүгү гана */
interface GoogleId {
  initialize(opts: { client_id: string; callback: (r: { credential: string }) => void; ux_mode?: 'popup' }): void;
  renderButton(el: HTMLElement, opts: Record<string, unknown>): void;
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

const SCRIPT_SRC = 'https://accounts.google.com/gsi/client';
let scriptPromise: Promise<void> | null = null;

/** Google скрипти бир гана жолу жүктөлөт */
function loadScript() {
  scriptPromise ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SCRIPT_SRC;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      scriptPromise = null;
      reject(new Error('Google script failed to load'));
    };
    document.head.appendChild(s);
  });
  return scriptPromise;
}

/** «Google менен кирүү» баскычы. Google тастыктаган ID-токенди (credential) onCredential'га берет. */
export function GoogleSignInButton({
  clientId,
  locale,
  onCredential,
  onError,
}: {
  clientId: string;
  locale: string;
  onCredential: (credential: string) => void;
  onError?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // Callback ар бир рендерде жаңы болушу мүмкүн; Google бир гана жолу инициализацияланат
  const handler = useRef(onCredential);
  handler.current = onCredential;

  useEffect(() => {
    let cancelled = false;
    loadScript()
      .then(() => {
        const el = ref.current;
        if (cancelled || !el || !window.google) return;
        window.google.accounts.id.initialize({ client_id: clientId, callback: (r) => handler.current(r.credential), ux_mode: 'popup' });
        el.innerHTML = '';
        window.google.accounts.id.renderButton(el, {
          theme: 'outline',
          size: 'large',
          text: 'signin_with',
          shape: 'rectangular',
          logo_alignment: 'center',
          width: Math.min(400, Math.round(el.getBoundingClientRect().width) || 320),
          locale,
        });
      })
      .catch(() => onError?.());
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId, locale]);

  return <div ref={ref} className="google-btn" />;
}
