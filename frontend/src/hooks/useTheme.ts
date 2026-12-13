import { useCallback, useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';

const KEY = 'theme';
const media = () => window.matchMedia('(prefers-color-scheme: dark)');

/** Колдонуучу өзү тандаса ошол, тандабаса системанын (телефон/компьютер) режими */
function current(): Theme {
  const saved = localStorage.getItem(KEY);
  if (saved === 'light' || saved === 'dark') return saved;
  return media().matches ? 'dark' : 'light';
}

function apply() {
  document.documentElement.dataset.theme = current();
}

const listeners = new Set<() => void>();
function notify() {
  apply();
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  const m = media();
  m.addEventListener('change', notify);
  return () => {
    listeners.delete(l);
    m.removeEventListener('change', notify);
  };
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, current);
  const toggle = useCallback(() => {
    localStorage.setItem(KEY, current() === 'dark' ? 'light' : 'dark');
    notify();
  }, []);
  return { theme, toggle };
}
