import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { ClientDrawer } from '../components/client/ClientDrawer';

/**
 * Кардардын карточкасы каалаган барактан ачылат (воронка, тизме, задачалар, башкы бет).
 * version — карточкада бир нерсе өзгөргөндө чоңоёт; барактар аны көз карандылыкка кошуп, маалыматын жаңылайт.
 */
interface ClientCardValue {
  open: (id: string) => void;
  version: number;
  bump: () => void;
}

const Ctx = createContext<ClientCardValue>({ open: () => {}, version: 0, bump: () => {} });

export function ClientCardProvider({ children }: { children: ReactNode }) {
  const [id, setId] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const bump = useCallback(() => setVersion((v) => v + 1), []);
  const value = useMemo(() => ({ open: setId, version, bump }), [version, bump]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <ClientDrawer id={id} onClose={() => setId(null)} onChanged={bump} />
    </Ctx.Provider>
  );
}

export const useClientCard = () => useContext(Ctx);
