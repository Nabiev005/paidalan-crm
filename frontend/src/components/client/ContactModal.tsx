import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal } from '../ui/Modal';
import { Field } from '../ui/Form';
import { clientsApi } from '../../services';
import { useReference } from '../../hooks/useReference';
import { useToast } from '../../hooks/useToast';
import { atLocalTime, fromDateTimeInput, toDateTimeInput } from '../../utils/format';
import type { BaseStatus, ContactOutcome, Stage } from '../../utils/types';
import { LOST_REASONS, MoveStageModal } from './ClientModals';
import { STATUS_ICON } from './Outcome';

const CHOICES: BaseStatus[] = ['NO_ANSWER', 'CALL_LATER', 'THINKING', 'WILL_COME', 'SOLD', 'REFUSED'];

const DUE: { key: string; at: () => string }[] = [
  { key: 'in1h', at: () => new Date(Date.now() + 3_600_000).toISOString() },
  { key: 'tomorrow10', at: () => atLocalTime(1, 10) },
  { key: 'in3days', at: () => atLocalTime(3, 10) },
  { key: 'nextWeek', at: () => atLocalTime(7, 10) },
];

interface Props {
  client: { id: string; name: string; stage: Pick<Stage, 'kind' | 'pipelineId'> } | null;
  onClose: () => void;
  onDone: () => void;
}

/** Сүйлөшүүнү жазуу: жыйынтыгы, кардар эмне деди, кийин качан чалуу керек */
export function ContactModal({ client, onClose, onDone }: Props) {
  const { t } = useTranslation();
  const toast = useToast();
  const { stagesOf } = useReference();
  const [outcome, setOutcome] = useState<ContactOutcome | null>(null);
  const [text, setText] = useState('');
  const [due, setDue] = useState('');
  const [selling, setSelling] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setOutcome(null);
    setText('');
    setDue('');
    setSelling(false);
    setShowErrors(false);
  }, [client?.id]);

  if (!client) return null;

  const won = stagesOf(client.stage.pipelineId).find((s) => s.kind === 'WON') ?? null;
  // Сатып алган кардарга кийин да чалса болот, бирок аны «сатылды» же «албай койду» деп кайра белгилебейбиз
  const choices = CHOICES.filter((c) => (c === 'SOLD' ? client.stage.kind !== 'WON' && won : c === 'REFUSED' ? client.stage.kind !== 'WON' : true));

  if (selling) return <MoveStageModal open onClose={onClose} clientId={client.id} clientName={client.name} target={won} onDone={onDone} />;

  const refused = outcome === 'REFUSED';
  const submit = async () => {
    setShowErrors(true);
    if (!outcome || (refused && !text.trim())) return;
    setSaving(true);
    try {
      await clientsApi.addContact(client.id, {
        outcome,
        text: text.trim() || null,
        ...(due && !refused ? { followUp: { title: t('contact.followUpTitle'), dueAt: fromDateTimeInput(due) } } : {}),
      });
      toast.success(t('contact.saved'));
      onDone();
      onClose();
    } catch (e) {
      toast.error(e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      width={580}
      title={t('contact.title', { name: client.name })}
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={saving}>
            {t('common.save')}
          </button>
        </>
      }
    >
      <div className="stack">
        <div className="field" role="group" aria-label={t('contact.result')}>
          <span className="field-label">{t('contact.result')}</span>
          <div className="outcome-picker">
            {choices.map((c) => {
              const Icon = STATUS_ICON[c];
              return (
                <button key={c} type="button" aria-pressed={outcome === c} className={`outcome-option oc-${c} ${outcome === c ? 'active' : ''}`} onClick={() => (c === 'SOLD' ? setSelling(true) : setOutcome(c as ContactOutcome))}>
                  <Icon size={18} />
                  {t(`outcome.${c}`)}
                </button>
              );
            })}
          </div>
          {showErrors && !outcome && <span className="field-error">{t('contact.chooseResult')}</span>}
        </div>

        {refused && (
          <div className="chips" style={{ flexWrap: 'wrap' }}>
            {LOST_REASONS.map((r) => {
              const label = t(`lostReason.${r}`);
              return (
                <button key={r} type="button" className={`chip ${text === label ? 'active' : ''}`} onClick={() => setText(label)}>
                  {label}
                </button>
              );
            })}
          </div>
        )}
        <Field label={refused ? t('contact.whyRefused') : t('contact.said')} error={showErrors && refused && !text.trim() ? t('errors.required') : undefined}>
          <textarea className="textarea" rows={3} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('contact.saidPlaceholder')} />
        </Field>

        {outcome && !refused && (
          <div className="stack-sm">
            <Field label={t('contact.followUp')} hint={t('contact.followUpHint')}>
              <input className="input" type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} />
            </Field>
            <div className="chips" style={{ flexWrap: 'wrap' }}>
              {DUE.map((d) => (
                <button key={d.key} type="button" className="chip" onClick={() => setDue(toDateTimeInput(d.at()))}>
                  {t(`task.quick.${d.key}`)}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
