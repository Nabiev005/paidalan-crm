import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Field } from '../ui/Form';
import { clientsApi } from '../../services';
import { fieldErrors } from '../../services/api';
import { useReference } from '../../hooks/useReference';
import { usePermissions } from '../../hooks/usePermissions';
import { useToast } from '../../hooks/useToast';
import { FieldInput, fromDraft, toDraft, type FieldDraft } from './FieldInput';
import type { ClientDetail, ClientListItem } from '../../utils/types';
import { tn } from '../../i18n';

interface Props {
  open: boolean;
  onClose: () => void;
  /** Берилсе — түзөтүү, болбосо — жаңы кардар */
  client?: ClientDetail | null;
  onSaved: (client: ClientListItem) => void;
  /** Жаңы кардар кайсы воронкага түшөт (мисалы, ачык турган воронка) */
  defaultPipelineId?: string | null;
}

const empty = { name: '', phone: '', phone2: '', sourceId: '', ownerId: '', note: '', pipelineId: '' };

export function ClientFormModal({ open, onClose, client, onSaved, defaultPipelineId }: Props) {
  const { t } = useTranslation();
  const toast = useToast();
  const { can } = usePermissions();
  const { activeSources, activeFields, sellers, settings, activePipelines } = useReference();
  const [form, setForm] = useState(empty);
  const [draft, setDraft] = useState<FieldDraft>({});
  const [showPhone2, setShowPhone2] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dup, setDup] = useState<{ name?: string; owner?: string | null } | null>(null);
  const [saving, setSaving] = useState(false);
  const editing = !!client;

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setDup(null);
    if (client) {
      setForm({ name: client.name, phone: client.phone, phone2: client.phone2 ?? '', sourceId: client.source?.id ?? '', ownerId: '', note: client.note ?? '', pipelineId: '' });
      setDraft(toDraft(activeFields, client.fields));
      setShowPhone2(!!client.phone2);
    } else {
      const pipe = activePipelines.find((p) => p.id === defaultPipelineId) ?? activePipelines[0];
      setForm({ ...empty, pipelineId: pipe?.id ?? '' });
      setDraft({});
      setShowPhone2(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, client, activeFields]);

  const set = (k: keyof typeof empty) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  /** Номер терилип бүткөндө: мындай кардар барбы */
  const checkDuplicate = async () => {
    const digits = form.phone.replace(/\D/g, '');
    if (digits.length < 9 || (client && client.phone.endsWith(digits.slice(-9)))) return setDup(null);
    try {
      const r = await clientsApi.checkPhone(form.phone);
      setDup(r.exists ? r : null);
    } catch {
      setDup(null);
    }
  };

  const submit = async () => {
    const errs: Record<string, string> = {};
    if (form.name.trim().length < 2) errs.name = t('errors.required');
    if (!form.phone.trim()) errs.phone = t('errors.required');
    if (!form.sourceId) errs.sourceId = t('client.sourceRequired');
    for (const f of activeFields) {
      const v = draft[f.id];
      if (f.required && (v === undefined || v === '' || v === false)) errs[`fields.${f.id}`] = t('errors.required');
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setSaving(true);
    try {
      const body = {
        name: form.name.trim(),
        phone: form.phone,
        phone2: form.phone2.trim() ? form.phone2 : null,
        sourceId: form.sourceId,
        fields: fromDraft(activeFields, draft),
        note: form.note.trim() || null,
      };
      const saved = editing
        ? await clientsApi.update(client!.id, body)
        : await clientsApi.create({ ...body, ...(form.pipelineId ? { pipelineId: form.pipelineId } : {}), ...(can('clients.assign') && form.ownerId ? { ownerId: form.ownerId === 'none' ? null : form.ownerId } : {}) });
      toast.success(editing ? t('common.saved') : t('client.created'));
      onSaved(saved);
      onClose();
    } catch (e) {
      setErrors(fieldErrors(e));
      toast.error(e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      width={640}
      title={editing ? t('client.editTitle') : t('client.newTitle')}
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={saving}>
            {editing ? t('common.save') : t('client.register')}
          </button>
        </>
      }
    >
      <div className="stack">
        <div className="form-grid">
          <Field label={t('client.name')} error={errors.name} className="span-2">
            <input className="input" value={form.name} onChange={(e) => set('name')(e.target.value)} autoFocus placeholder={t('client.namePlaceholder')} />
          </Field>
          <Field label={t('client.phone')} error={errors.phone}>
            <input
              className="input num"
              type="tel"
              inputMode="tel"
              value={form.phone}
              onChange={(e) => {
                set('phone')(e.target.value);
                setDup(null);
              }}
              onBlur={checkDuplicate}
              placeholder="0700 123 456"
            />
          </Field>
          <Field label={showPhone2 ? t('client.phone2') : ' '} error={errors.phone2}>
            {showPhone2 ? (
              <input className="input num" type="tel" inputMode="tel" value={form.phone2} onChange={(e) => set('phone2')(e.target.value)} />
            ) : (
              <button type="button" className="btn btn-ghost" style={{ justifyContent: 'flex-start' }} onClick={() => setShowPhone2(true)}>
                + {t('client.addPhone2')}
              </button>
            )}
          </Field>
        </div>

        {dup && (
          <div className="alert alert-warning">
            <AlertTriangle size={18} />
            <span>{t('client.duplicateWarning', { name: dup.name, owner: dup.owner ?? '—' })}</span>
          </div>
        )}

        <div className="field">
          <span className="field-label">{t('client.source')}</span>
          <div className="source-picker" role="radiogroup" aria-label={t('client.source')}>
            {activeSources.map((s) => (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={form.sourceId === s.id}
                className={`source-option ${form.sourceId === s.id ? 'active' : ''}`}
                style={form.sourceId === s.id ? { borderColor: s.color, boxShadow: `inset 0 0 0 1px ${s.color}` } : undefined}
                onClick={() => set('sourceId')(s.id)}
              >
                <span className="source-dot" style={{ background: s.color }} />
                {tn(s.name)}
              </button>
            ))}
          </div>
          {errors.sourceId && <span className="field-error">{errors.sourceId}</span>}
        </div>

        {!editing && activePipelines.length > 1 && (
          <div className="field">
            <span className="field-label">{t('client.pipeline')}</span>
            <div className="chips">
              {activePipelines.map((p) => (
                <button key={p.id} type="button" className={`chip ${form.pipelineId === p.id ? 'active' : ''}`} onClick={() => set('pipelineId')(p.id)}>
                  {tn(p.name)}
                </button>
              ))}
            </div>
          </div>
        )}

        {!editing && can('clients.assign') && (
          <Field label={t('client.owner')} hint={settings.autoAssign ? t('client.autoAssignHint') : undefined}>
            <select className="select" value={form.ownerId} onChange={(e) => set('ownerId')(e.target.value)}>
              <option value="">{settings.autoAssign ? t('client.autoAssign') : t('client.unassigned')}</option>
              {settings.autoAssign && <option value="none">{t('client.unassigned')}</option>}
              {sellers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
        )}

        {activeFields.length > 0 && (
          <div className="form-grid">
            {activeFields.map((f) => (
              <Field
                key={f.id}
                label={
                  <>
                    {tn(f.label)}
                    {f.required && <span className="required-mark"> *</span>}
                  </>
                }
                error={errors[`fields.${f.id}`]}
                className={f.type === 'TEXTAREA' ? 'span-2' : undefined}
              >
                <FieldInput field={f} value={draft[f.id]} onChange={(v) => setDraft((d) => ({ ...d, [f.id]: v }))} />
              </Field>
            ))}
          </div>
        )}

        <Field label={t('client.note')}>
          <textarea className="textarea" rows={2} value={form.note} onChange={(e) => set('note')(e.target.value)} placeholder={t('client.notePlaceholder')} />
        </Field>
      </div>
    </Modal>
  );
}
