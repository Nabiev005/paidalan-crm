import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Unlock } from 'lucide-react';
import { cashApi } from '../../services';
import { useToast } from '../../hooks/useToast';
import { Field, MoneyInput } from '../ui/Form';
import { formatMoney, toSomInput, typedSom } from '../../utils/format';
import type { CurrentShift } from '../../utils/types';

/** Сменаны ачуу: кассадагы акча саналып жазылат */
export function OpenShiftForm({ last, onDone }: { last: CurrentShift['last']; onDone: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [amount, setAmount] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const value = typedSom(amount);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    // Форма башка форманын үстүндөгү терезеде ачылышы мүмкүн
    e.stopPropagation();
    setShowErrors(true);
    if (!Number.isFinite(value)) return;
    setSaving(true);
    try {
      await cashApi.open({ openingCash: value });
      toast.success(t('cash.opened'));
    } catch (err) {
      toast.error(err);
      return;
    } finally {
      setSaving(false);
    }
    onDone();
  };

  return (
    <form className="stack" onSubmit={submit}>
      <p className="muted">{t('cash.openText')}</p>
      <Field label={t('cash.openingCash')} error={showErrors && !Number.isFinite(value) ? t('errors.required') : undefined}>
        <MoneyInput value={amount} onChange={setAmount} placeholder="0" autoFocus />
      </Field>
      {last && (
        <button type="button" className="chip" style={{ alignSelf: 'flex-start', height: 'auto', minHeight: 36, whiteSpace: 'normal', textAlign: 'left' }} onClick={() => setAmount(toSomInput(last.cash) || '0')}>
          {t('cash.lastCash', { name: last.name, amount: formatMoney(last.cash) })}
        </button>
      )}
      <button className="btn btn-primary" disabled={saving}>
        <Unlock size={18} /> {t('cash.open')}
      </button>
    </form>
  );
}
