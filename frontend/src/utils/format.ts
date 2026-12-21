/** Бардык суммалар серверден тыйын менен келет */

const TZ = 'Asia/Bishkek';

export function formatMoney(tyiyn: number | null | undefined, withCurrency = true): string {
  const value = Math.round(tyiyn ?? 0);
  const negative = value < 0;
  const abs = Math.abs(value);
  const som = Math.floor(abs / 100);
  const rest = abs % 100;
  const grouped = String(som).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const frac = rest ? `,${String(rest).padStart(2, '0')}` : '';
  return `${negative ? '−' : ''}${grouped}${frac}${withCurrency ? ' сом' : ''}`;
}

/** Колдонуучу киргизген сом (сап) → тыйын. "31 900,5" → 3190050 */
export function parseSom(input: string | number): number {
  if (typeof input === 'number') return Math.round(input * 100);
  const cleaned = input.replace(/[\s ]/g, '').replace(',', '.');
  if (!cleaned) return 0;
  const n = Number(cleaned);
  return Number.isFinite(n) ? Math.round(n * 100) : NaN;
}

/** Талаа бош болсо, «0» деп эсептебейбиз: акча саналганын адам өзү жазышы керек */
export const typedSom = (v: string) => (v.trim() ? parseSom(v) : NaN);

/** Эки убакыттын ортосу, мүнөт менен */
export function minutesBetween(from: string | Date, to: string | Date | number): number {
  return Math.max(0, Math.floor((new Date(to).getTime() - new Date(from).getTime()) / 60_000));
}

/** Тыйын → инпут үчүн сом сабы */
export function toSomInput(tyiyn: number | null | undefined): string {
  if (!tyiyn) return '';
  return String(tyiyn / 100);
}

function parts(date: Date | string) {
  const d = typeof date === 'string' ? new Date(date) : date;
  const f = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(d);
  const get = (type: string) => f.find((p) => p.type === type)?.value ?? '';
  return { dd: get('day'), mm: get('month'), yyyy: get('year'), hh: get('hour') === '24' ? '00' : get('hour'), mi: get('minute') };
}

/** 12.12.2026 */
export function formatDate(date: Date | string | null | undefined): string {
  if (!date) return '—';
  const p = parts(date);
  return `${p.dd}.${p.mm}.${p.yyyy}`;
}

/** 12.12.2026 14:30 */
export function formatDateTime(date: Date | string | null | undefined): string {
  if (!date) return '—';
  const p = parts(date);
  return `${p.dd}.${p.mm}.${p.yyyy} ${p.hh}:${p.mi}`;
}

export function formatTime(date: Date | string): string {
  const p = parts(date);
  return `${p.hh}:${p.mi}`;
}

/** Бишкек убактысы менен бүгүнкү дата "YYYY-MM-DD" */
export function todayKey(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86400000);
  const p = parts(d);
  return `${p.yyyy}-${p.mm}-${p.dd}`;
}

/** "09" (саат), "2026-12" же "2026-12-05" ачкычын кыска белгиге айлантат */
export function formatKey(key: string, monthNames: string[]): string {
  if (key.length === 2) return `${key}:00`;
  if (key.length === 7) {
    const [, m] = key.split('-');
    return monthNames[Number(m) - 1] ?? key;
  }
  const [, m, d] = key.split('-');
  return `${d}.${m}`;
}

export function formatNumber(n: number): string {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export function formatPhone(phone: string | null | undefined): string {
  if (!phone) return '—';
  const kg = phone.match(/^\+996(\d{3})(\d{3})(\d{3})$/);
  if (kg) return `+996 ${kg[1]} ${kg[2]} ${kg[3]}`;
  const seven = phone.match(/^\+7(\d{3})(\d{3})(\d{2})(\d{2})$/);
  return seven ? `+7 ${seven[1]} ${seven[2]} ${seven[3]} ${seven[4]}` : phone;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
}

/** Бишкек убактысы менен datetime-local инпуту үчүн маани: "2026-12-12T14:30" */
export function toDateTimeInput(date: Date | string): string {
  const p = parts(date);
  return `${p.yyyy}-${p.mm}-${p.dd}T${p.hh}:${p.mi}`;
}

/** datetime-local мааниси (Бишкек убактысы) → ISO */
export function fromDateTimeInput(value: string): string {
  return new Date(`${value}:00+06:00`).toISOString();
}

/** Бүгүндөн тартып N күндөн кийинки саат (Бишкек убактысы) → ISO */
export function atLocalTime(daysFromToday: number, hour: number, minute = 0): string {
  return fromDateTimeInput(`${todayKey(daysFromToday)}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`);
}

/** Канча күн өттү (0 — бүгүн) */
export function daysSince(date: Date | string): number {
  return Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 86_400_000));
}

/**
 * Админ тандаган өтө караңгы түс (мис. #141A33) караңгы режимде фонго сиңип кетпеши үчүн
 * ачыгыраак кылынат. Жарык режимде түс өзгөрбөйт (--dark-lift: 0%).
 */
export function onDark(hex: string): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const lum = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return lum < 0.06 ? `color-mix(in srgb, ${hex}, #c5cbe6 var(--dark-lift))` : hex;
}

/** Тексттеги түс (#RRGGBB) үчүн жарык фон */
export function tint(hex: string, alpha = 0.12): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return 'var(--color-brand-soft)';
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
