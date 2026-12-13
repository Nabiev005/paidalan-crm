import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { CheckCircle2, AlertCircle, Bell, X } from 'lucide-react';
import { errorMessage } from '../services/api';

type ToastKind = 'success' | 'error' | 'info';
interface Toast {
  id: number;
  kind: ToastKind;
  text: string;
  onClick?: () => void;
}

interface ToastContextValue {
  success: (text: string) => void;
  error: (errOrText: unknown) => void;
  /** Эскертүү (мисалы, задачанын убактысы келди). Басканда onClick иштейт */
  info: (text: string, onClick?: () => void) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);
let nextId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const dismiss = useCallback((id: number) => setToasts((list) => list.filter((t) => t.id !== id)), []);

  const push = useCallback(
    (kind: ToastKind, text: string, onClick?: () => void) => {
      const id = nextId++;
      setToasts((list) => [...list.slice(-3), { id, kind, text, onClick }]);
      setTimeout(() => dismiss(id), kind === 'success' ? 3500 : kind === 'error' ? 6000 : 9000);
    },
    [dismiss],
  );

  const value = useMemo<ToastContextValue>(
    () => ({
      success: (text) => push('success', text),
      error: (err) => push('error', typeof err === 'string' ? err : errorMessage(err)),
      info: (text, onClick) => push('info', text, onClick),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.kind}`}>
            {t.kind === 'success' ? <CheckCircle2 size={18} /> : t.kind === 'info' ? <Bell size={18} /> : <AlertCircle size={18} />}
            {t.onClick ? (
              <button
                className="grow toast-link"
                onClick={() => {
                  t.onClick?.();
                  dismiss(t.id);
                }}
              >
                {t.text}
              </button>
            ) : (
              <span className="grow">{t.text}</span>
            )}
            <button className="btn-ghost" style={{ border: 0, background: 'none', color: 'inherit', cursor: 'pointer', padding: 0 }} onClick={() => dismiss(t.id)} aria-label="close">
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
