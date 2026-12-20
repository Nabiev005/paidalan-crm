import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cashApi } from '../services';
import { setShiftRequiredHandler } from '../services/api';
import { useAuth } from './useAuth';
import { Modal } from '../components/ui/Modal';
import { OpenShiftForm } from '../components/shift/OpenShiftForm';
import type { CurrentShift } from '../utils/types';

/**
 * Учурдагы колдонуучунун сменасы. Сатуучу сменасын ачмайынча эч нерсе өзгөртө албайт:
 * ensure(action) смена ачык болсо аракетти дароо аткарат, болбосо адегенде сменаны ачтырат.
 * Чечүүчү текшерүү серверде (backend/src/middleware/requireShift.ts).
 */
interface ShiftValue extends CurrentShift {
  /** Сатуучунун сменасы ачыла элек */
  blocked: boolean;
  loaded: boolean;
  reload: () => Promise<void>;
  ensure: (action: () => void) => void;
  openDialog: () => void;
}

const EMPTY: CurrentShift = { shift: null, last: null };
const Ctx = createContext<ShiftValue | null>(null);

export function ShiftProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [data, setData] = useState<CurrentShift>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [dialog, setDialog] = useState(false);
  const pending = useRef<(() => void) | null>(null);
  const allowed = !!user?.permissions.includes('cash.manage');

  const reload = useCallback(async () => {
    if (!allowed) return;
    try {
      setData(await cashApi.current());
      setLoaded(true);
    } catch {
      /* байланыш жок болсо, мурунку абал калат: чечимди баары бир сервер чыгарат */
    }
  }, [allowed]);

  useEffect(() => {
    reload();
    // Админ сменаны башка жерден жаап койгон болушу мүмкүн
    const onFocus = () => reload();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [reload]);

  const openDialog = useCallback(() => setDialog(true), []);

  useEffect(() => {
    setShiftRequiredHandler(() => {
      reload();
      setDialog(true);
    });
    return () => setShiftRequiredHandler(null);
  }, [reload]);

  const blocked = user?.role === 'SELLER' && loaded && !data.shift;

  const ensure = useCallback(
    (action: () => void) => {
      if (!blocked) return action();
      pending.current = action;
      setDialog(true);
    },
    [blocked],
  );

  const close = () => {
    pending.current = null;
    setDialog(false);
  };

  const opened = async () => {
    const action = pending.current;
    close();
    await reload();
    action?.();
  };

  const value = useMemo(() => ({ ...data, blocked, loaded, reload, ensure, openDialog }), [data, blocked, loaded, reload, ensure, openDialog]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <Modal open={dialog} onClose={close} width={480} title={t('cash.open')}>
        <OpenShiftForm last={data.last} onDone={opened} />
      </Modal>
    </Ctx.Provider>
  );
}

export function useShift() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useShift must be used inside ShiftProvider');
  return ctx;
}

/** Ар мүнөт жаңыланган убакыт: иштеген сааттар экранда токтоп калбайт */
export function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  return now;
}
