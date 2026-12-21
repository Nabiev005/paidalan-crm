/** Телефон номерин терүү: Кыргызстан, Россия, Казакстан */
export type Country = 'KG' | 'RU' | 'KZ';

export const COUNTRIES: { id: Country; code: string; flag: string; len: number; placeholder: string }[] = [
  { id: 'KG', code: '996', flag: '🇰🇬', len: 9, placeholder: '700 123 456' },
  { id: 'RU', code: '7', flag: '🇷🇺', len: 10, placeholder: '912 345 67 89' },
  { id: 'KZ', code: '7', flag: '🇰🇿', len: 10, placeholder: '701 234 56 78' },
];
const byId = (id: Country) => COUNTRIES.find((c) => c.id === id)!;

/** +7 номерлеринин ичинен Казакстандыкы 7 менен башталат (700–708, 747, 771, 775–778 ж.б.) */
const sevenCountry = (local: string): Country => (local.startsWith('7') ? 'KZ' : 'RU');

/**
 * Терилген же чапталган текстти өлкө жана жергиликтүү номерге бөлөт.
 * Толук номер (+996…, 996…, 0…, +7…, 8…) чапталса, өлкө өзү тандалат.
 */
export function splitPhone(text: string, current: Country = 'KG'): { country: Country; local: string } {
  const digits = text.replace(/\D/g, '');
  const plus = text.trim().startsWith('+');
  if ((plus || digits.length === 12) && digits.startsWith('996')) return { country: 'KG', local: digits.slice(3, 12) };
  if ((plus || digits.length === 11) && /^[78]/.test(digits) && (plus ? digits.startsWith('7') : true)) {
    const local = digits.slice(1, 11);
    return { country: current !== 'KG' && local.length < 10 ? current : sevenCountry(local), local };
  }
  // 0 менен башталган 10 сандуу номер кыргыз номери гана болот (+7 номерлери 0дөн башталбайт)
  if (digits.length === 10 && digits.startsWith('0')) return { country: 'KG', local: digits.slice(1) };
  return { country: current, local: digits.slice(0, byId(current).len) };
}

/** Сакталуучу толук номер: +996700123456 */
export const joinPhone = (country: Country, local: string) => (local ? `+${byId(country).code}${local}` : '');

/** Жергиликтүү бөлүгүн окууга ыңгайлуу кылат: 700 123 456 же 912 345 67 89 */
export function formatLocal(country: Country, local: string): string {
  const parts = country === 'KG' ? [3, 3, 3] : [3, 3, 2, 2];
  const out: string[] = [];
  let i = 0;
  for (const n of parts) {
    if (i >= local.length) break;
    out.push(local.slice(i, i + n));
    i += n;
  }
  return out.join(' ');
}
