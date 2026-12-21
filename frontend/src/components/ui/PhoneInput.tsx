import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { COUNTRIES, formatLocal, joinPhone, splitPhone, type Country } from '../../utils/phone';
import './PhoneInput.css';

interface Props {
  /** Толук номер: +996700123456 же бош */
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  autoFocus?: boolean;
}

/** Өлкөнү тандап, номерди терүү. Демейки өлкө Кыргызстан (+996) */
export function PhoneInput({ value, onChange, onBlur, autoFocus }: Props) {
  const { t } = useTranslation();
  const [country, setCountry] = useState<Country>(() => splitPhone(value).country);
  const [text, setText] = useState(() => formatLocal(country, splitPhone(value).local));
  const emitted = useRef(value);

  // Сырттан келген маани (мисалы, түзөтүү үчүн ачылган кардар)
  useEffect(() => {
    if (value === emitted.current) return;
    const p = splitPhone(value);
    emitted.current = value;
    setCountry(p.country);
    setText(formatLocal(p.country, p.local));
  }, [value]);

  const emit = (c: Country, local: string) => {
    const next = joinPhone(c, local);
    emitted.current = next;
    onChange(next);
  };

  const type = (raw: string) => {
    const p = splitPhone(raw, country);
    // Толук номер чапталса же өлкө өзгөрсө, текст дароо тартипке келтирилет
    const pasted = p.country !== country || raw.replace(/\D/g, '').length > p.local.length;
    setCountry(p.country);
    setText(pasted ? formatLocal(p.country, p.local) : raw.replace(/[^\d\s]/g, ''));
    emit(p.country, p.local);
  };

  const pick = (c: Country) => {
    const local = text.replace(/\D/g, '').slice(0, COUNTRIES.find((x) => x.id === c)!.len);
    setCountry(c);
    setText(formatLocal(c, local));
    emit(c, local);
  };

  const meta = COUNTRIES.find((c) => c.id === country)!;
  return (
    <div className="phone-input">
      <select className="input phone-country" value={country} onChange={(e) => pick(e.target.value as Country)} aria-label={t('phone.country')}>
        {COUNTRIES.map((c) => (
          <option key={c.id} value={c.id} title={t(`phone.${c.id}`)}>
            {c.flag} +{c.code}
          </option>
        ))}
      </select>
      <input
        className="input num"
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        autoFocus={autoFocus}
        value={text}
        placeholder={meta.placeholder}
        aria-label={t('phone.number')}
        onChange={(e) => type(e.target.value)}
        onBlur={() => {
          setText(formatLocal(country, text.replace(/\D/g, '')));
          onBlur?.();
        }}
      />
    </div>
  );
}
