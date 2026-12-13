import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { settingsApi } from '../services';
import { useAuth } from './useAuth';
import type { Reference } from '../utils/types';

/** Админ жөндөгөн маалымдамалар: этаптар, булактар, задача түрлөрү, кошумча талаалар, кызматкерлер */
interface ReferenceValue extends Reference {
  loaded: boolean;
  reload: () => Promise<void>;
  activeStages: Reference['stages'];
  activePipelines: Reference['pipelines'];
  /** Воронканын активдүү этаптары (ирети менен) */
  stagesOf: (pipelineId: string | null | undefined) => Reference['stages'];
  activeSources: Reference['sources'];
  activeTaskTypes: Reference['taskTypes'];
  activeFields: Reference['fields'];
  sellers: Reference['staff'];
}

const EMPTY: Reference = {
  settings: { id: 1, companyName: 'Paidalan Techno', phone: null, address: null, autoAssign: false },
  layout: { menu: null, dashboard: [] },
  pipelines: [],
  reportPages: [],
  stages: [],
  sources: [],
  taskTypes: [],
  fields: [],
  staff: [],
};

const ReferenceContext = createContext<ReferenceValue | null>(null);

export function ReferenceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [data, setData] = useState<Reference>(EMPTY);
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(async () => {
    setData(await settingsApi.reference());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (user) reload().catch(() => {});
  }, [user, reload]);

  const value = useMemo<ReferenceValue>(
    () => ({
      ...data,
      loaded,
      reload,
      activeStages: data.stages.filter((s) => s.isActive),
      activePipelines: data.pipelines.filter((p) => p.isActive),
      stagesOf: (pipelineId) => data.stages.filter((s) => s.isActive && s.pipelineId === pipelineId),
      activeSources: data.sources.filter((s) => s.isActive),
      activeTaskTypes: data.taskTypes.filter((s) => s.isActive),
      activeFields: data.fields.filter((f) => f.isActive),
      // Кардар бекитүүгө боло турган кызматкерлер
      sellers: data.staff.filter((s) => s.isActive && (s.role === 'SELLER' || s.role === 'ADMIN')),
    }),
    [data, loaded, reload],
  );

  return <ReferenceContext.Provider value={value}>{children}</ReferenceContext.Provider>;
}

export function useReference() {
  const ctx = useContext(ReferenceContext);
  if (!ctx) throw new Error('useReference must be used inside ReferenceProvider');
  return ctx;
}
