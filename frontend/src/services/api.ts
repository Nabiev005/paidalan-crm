import axios, { AxiosError, type AxiosRequestConfig } from 'axios';
import i18n from '../i18n';

/**
 * Бардык API чакыруулар ушул axios нускасы аркылуу өтөт:
 * - access токен автоматтык түрдө кошулат;
 * - 401 болсо refresh токен менен бир жолу жаңыланып, сурам кайталанат;
 * - колдонуучунун тили Accept-Language аркылуу жөнөтүлөт (каталар ошол тилде келет).
 */

const ACCESS = 'pd_access';
const REFRESH = 'pd_refresh';
const REMEMBER = 'pd_remember';

export const tokenStore = {
  storage(): Storage {
    return localStorage.getItem(REMEMBER) === '1' ? localStorage : sessionStorage;
  },
  get access() {
    return this.storage().getItem(ACCESS);
  },
  get refresh() {
    return this.storage().getItem(REFRESH);
  },
  set(access: string, refresh: string, remember?: boolean) {
    if (remember !== undefined) {
      localStorage.setItem(REMEMBER, remember ? '1' : '0');
      (remember ? sessionStorage : localStorage).removeItem(ACCESS);
      (remember ? sessionStorage : localStorage).removeItem(REFRESH);
    }
    const s = this.storage();
    s.setItem(ACCESS, access);
    s.setItem(REFRESH, refresh);
  },
  clear() {
    for (const s of [localStorage, sessionStorage]) {
      s.removeItem(ACCESS);
      s.removeItem(REFRESH);
    }
  },
};

const NO_REFRESH = /^\/auth\/(login|google|refresh|logout)/;

export const api = axios.create({ baseURL: '/api', timeout: 30000 });

api.interceptors.request.use((config) => {
  const token = tokenStore.access;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  config.headers['Accept-Language'] = i18n.language === 'ru' ? 'ru' : 'ky';
  return config;
});

let refreshing: Promise<string> | null = null;
let onAuthLost: (() => void) | null = null;

export function setAuthLostHandler(fn: () => void) {
  onAuthLost = fn;
}

/** Сервер «адегенде сменаны ачыңыз» десе, сменаны ачуу терезеси чыгат (hooks/useShift.tsx) */
let onShiftRequired: (() => void) | null = null;

export function setShiftRequiredHandler(fn: (() => void) | null) {
  onShiftRequired = fn;
}

async function refreshAccessToken(): Promise<string> {
  const refreshToken = tokenStore.refresh;
  if (!refreshToken) throw new Error('no refresh token');
  const { data } = await axios.post('/api/auth/refresh', { refreshToken }, { headers: { 'Accept-Language': i18n.language } });
  tokenStore.set(data.accessToken, data.refreshToken);
  return data.accessToken as string;
}

api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const original = error.config as (AxiosRequestConfig & { _retry?: boolean }) | undefined;
    const url = original?.url ?? '';
    // Кирүү/жаңыртуу сурамдарынын 401'и: логин же сырсөз туура эмес, жаңыртуунун мааниси жок.
    // /auth/me болсо, жаңыртылат: эскирген токен менен ачылган сайт колдонуучуну чыгарып жибербесин
    if (error.response?.status === 401 && original && !original._retry && !NO_REFRESH.test(url)) {
      original._retry = true;
      try {
        refreshing ??= refreshAccessToken().finally(() => {
          refreshing = null;
        });
        const token = await refreshing;
        original.headers = { ...original.headers, Authorization: `Bearer ${token}` };
        return api(original);
      } catch {
        tokenStore.clear();
        onAuthLost?.();
      }
    }
    if ((error.response?.data as ApiErrorBody | undefined)?.error?.code === 'shift.required') onShiftRequired?.();
    return Promise.reject(error);
  },
);

interface ApiErrorBody {
  error?: { code: string; message: string; fields?: { path: string; message: string }[] };
}

/** Сервердин катасын колдонуучуга көрсөтүлүүчү текстке айлантат */
export function errorMessage(err: unknown, fallback?: string): string {
  const e = err as AxiosError<ApiErrorBody>;
  const body = e?.response?.data?.error;
  if (body?.fields?.length) return body.fields.map((f) => f.message).join('; ');
  if (body?.message) return body.message;
  if (e?.code === 'ERR_NETWORK') return i18n.t('errors.network');
  return fallback ?? i18n.t('errors.generic');
}

export function fieldErrors(err: unknown): Record<string, string> {
  const fields = (err as AxiosError<ApiErrorBody>)?.response?.data?.error?.fields ?? [];
  return Object.fromEntries(fields.map((f) => [f.path, f.message]));
}

/** Excel файлды жүктөп алуу (токен менен) */
export async function downloadFile(url: string, params: Record<string, unknown>, fallbackName: string) {
  const res = await api.get(url, { params, responseType: 'blob' });
  const disposition = String(res.headers['content-disposition'] ?? '');
  const match = disposition.match(/filename\*=UTF-8''([^;]+)/);
  const name = match ? decodeURIComponent(match[1]) : fallbackName;
  const href = URL.createObjectURL(res.data as Blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(href);
}
