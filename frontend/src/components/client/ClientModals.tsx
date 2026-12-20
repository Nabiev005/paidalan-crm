import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal } from '../ui/Modal';
import { Field, MoneyInput } from '../ui/Form';
import { clientsApi, tasksApi, type PurchaseBody } from '../../services';
import { useReference } from '../../hooks/useReference';
import { usePermissions } from '../../hooks/usePermissions';
import { useToast } from '../../hooks/useToast';
import { atLocalTime, fromDateTimeInput, parseSom, toDateTimeInput, todayKey } from '../../utils/format';
import type { Stage, Task } from '../../utils/types';
import { tn } from '../../i18n';

export const PAYMENT_METHODS = ['cash', 'card', 'qr', 'transfer', 'credit'] as const;

// ───────────── Сатып алуу формасы ─────────────

interface PurchaseDraft {
  product: string;
  amount: string;
  paymentMethod: string;
  purchasedAt: string;
  note: string;
}

const emptyPurchase = (product = ''): PurchaseDraft => ({ product, amount: '', paymentMethod: '', purchasedAt: todayKey(), note: '' });

function toPurchaseBody(d: PurchaseDraft, paymentLabel: (k: string) => string): PurchaseBody | null {
  const amount = parseSom(d.amount);
  if (d.product.trim().length < 2 || !Number.isFinite(amount) || amount <= 0) return null;
  return {
    product: d.product.trim(),
    amount,
    paymentMethod: d.paymentMethod ? paymentLabel(d.paymentMethod) : null,
    note: d.note.trim() || null,
    purchasedAt: d.purchasedAt || undefined,
  };
}

function PurchaseFields({ value, onChange, showErrors }: { value: PurchaseDraft; onChange: (v: PurchaseDraft) => void; showErrors: boolean }) {
  const { t } = useTranslation();
  const amountOk = Number.isFinite(parseSom(value.amount)) && parseSom(value.amount) > 0;
  return (
    <div className="form-grid">
      <Field label={t('purchase.product')} className="span-2" error={showErrors && value.product.trim().length < 2 ? t('errors.required') : undefined}>
        <input className="input" value={value.product} onChange={(e) => onChange({ ...value, product: e.target.value })} placeholder={t('purchase.productPlaceholder')} autoFocus />
      </Field>
      <Field label={t('purchase.amount')} error={showErrors && !amountOk ? t('errors.invalidAmount') : undefined}>
        <MoneyInput value={value.amount} onChange={(amount) => onChange({ ...value, amount })} />
      </Field>
      <Field label={t('purchase.date')}>
        <input className="input" type="date" value={value.purchasedAt} max={todayKey()} onChange={(e) => onChange({ ...value, purchasedAt: e.target.value })} />
      </Field>
      <Field label={t('purchase.payment')} className="span-2">
        <div className="chips">
          {PAYMENT_METHODS.map((m) => (
            <button key={m} type="button" className={`chip ${value.paymentMethod === m ? 'active' : ''}`} onClick={() => onChange({ ...value, paymentMethod: value.paymentMethod === m ? '' : m })}>
              {t(`payment.${m}`)}
            </button>
          ))}
        </div>
      </Field>
      <Field label={t('client.note')} className="span-2">
        <input className="input" value={value.note} onChange={(e) => onChange({ ...value, note: e.target.value })} />
      </Field>
    </div>
  );
}

// ───────────── Этапты алмаштыруу (Сатылды — сатып алуу, Баш тартты — себеп) ─────────────

export const LOST_REASONS = ['expensive', 'boughtElsewhere', 'noAnswer', 'notNow', 'noModel', 'creditDenied'] as const;

export function MoveStageModal({
  open,
  onClose,
  clientId,
  clientName,
  target,
  suggestedProduct,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  clientId: string;
  clientName: string;
  target: Stage | null;
  suggestedProduct?: string;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const [purchase, setPurchase] = useState<PurchaseDraft>(emptyPurchase());
  const [reason, setReason] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setPurchase(emptyPurchase(suggestedProduct));
      setReason('');
      setShowErrors(false);
    }
  }, [open, suggestedProduct]);

  if (!target) return null;

  const submit = async () => {
    setShowErrors(true);
    let body: Parameters<typeof clientsApi.move>[1] = { stageId: target.id };
    if (target.kind === 'WON') {
      const p = toPurchaseBody(purchase, (k) => t(`payment.${k}`));
      if (!p) return;
      body = { ...body, purchase: p };
    }
    if (target.kind === 'LOST') {
      if (!reason.trim()) return;
      body = { ...body, lostReason: reason.trim() };
    }
    setSaving(true);
    try {
      await clientsApi.move(clientId, body);
      toast.success(t('client.movedTo', { stage: tn(target.name) }));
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
      open={open}
      onClose={onClose}
      width={560}
      title={target.kind === 'WON' ? t('client.wonTitle', { name: clientName }) : t('client.lostTitle', { name: clientName })}
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button className={`btn ${target.kind === 'LOST' ? 'btn-danger' : 'btn-primary'}`} onClick={submit} disabled={saving}>
            {t('client.moveConfirm', { stage: tn(target.name) })}
          </button>
        </>
      }
    >
      {target.kind === 'WON' ? (
        <div className="stack">
          <p className="muted small">{t('client.wonHint')}</p>
          <PurchaseFields value={purchase} onChange={setPurchase} showErrors={showErrors} />
        </div>
      ) : (
        <div className="stack">
          <div className="chips">
            {LOST_REASONS.map((r) => {
              const label = t(`lostReason.${r}`);
              return (
                <button key={r} type="button" className={`chip ${reason === label ? 'active' : ''}`} onClick={() => setReason(label)}>
                  {label}
                </button>
              );
            })}
          </div>
          <Field label={t('client.lostReason')} error={showErrors && !reason.trim() ? t('errors.required') : undefined}>
            <textarea className="textarea" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
        </div>
      )}
    </Modal>
  );
}

// ───────────── Кошумча сатып алуу ─────────────

export function PurchaseModal({ open, onClose, clientId, onDone }: { open: boolean; onClose: () => void; clientId: string; onDone: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [purchase, setPurchase] = useState<PurchaseDraft>(emptyPurchase());
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setPurchase(emptyPurchase());
      setShowErrors(false);
    }
  }, [open]);

  const submit = async () => {
    setShowErrors(true);
    const body = toPurchaseBody(purchase, (k) => t(`payment.${k}`));
    if (!body) return;
    setSaving(true);
    try {
      await clientsApi.addPurchase(clientId, body);
      toast.success(t('purchase.saved'));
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
      open={open}
      onClose={onClose}
      width={560}
      title={t('purchase.addTitle')}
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
      <PurchaseFields value={purchase} onChange={setPurchase} showErrors={showErrors} />
    </Modal>
  );
}

// ───────────── Задача ─────────────

const QUICK_DUE: { key: string; at: () => string }[] = [
  { key: 'in1h', at: () => new Date(Date.now() + 3_600_000).toISOString() },
  { key: 'today18', at: () => atLocalTime(0, 18) },
  { key: 'tomorrow10', at: () => atLocalTime(1, 10) },
  { key: 'in3days', at: () => atLocalTime(3, 10) },
  { key: 'nextWeek', at: () => atLocalTime(7, 10) },
];

export function TaskFormModal({
  open,
  onClose,
  clientId,
  task,
  ownerId,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  clientId: string;
  task?: Task | null;
  ownerId?: string | null;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const { can } = usePermissions();
  const { activeTaskTypes, sellers } = useReference();
  const [typeId, setTypeId] = useState('');
  const [title, setTitle] = useState('');
  const [due, setDue] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setShowErrors(false);
    setTypeId(task?.type?.id ?? activeTaskTypes[0]?.id ?? '');
    setTitle(task?.title ?? '');
    setDue(toDateTimeInput(task?.dueAt ?? atLocalTime(1, 10)));
    setAssigneeId(task?.assignee.id ?? ownerId ?? '');
  }, [open, task, ownerId, activeTaskTypes]);

  const submit = async () => {
    setShowErrors(true);
    if (title.trim().length < 2 || !due) return;
    setSaving(true);
    try {
      const body = {
        typeId: typeId || null,
        title: title.trim(),
        dueAt: fromDateTimeInput(due),
        ...(can('clients.assign') && assigneeId ? { assigneeId } : {}),
      };
      if (task) await tasksApi.update(task.id, body);
      else await tasksApi.create({ clientId, ...body });
      toast.success(t('task.saved'));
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
      open={open}
      onClose={onClose}
      width={520}
      title={task ? t('task.editTitle') : t('task.newTitle')}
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
        <div className="chips">
          {activeTaskTypes.map((tt) => (
            <button
              key={tt.id}
              type="button"
              className={`chip ${typeId === tt.id ? 'active' : ''}`}
              onClick={() => {
                setTypeId(tt.id);
                if (!title.trim()) setTitle(tn(tt.name));
              }}
            >
              {tn(tt.name)}
            </button>
          ))}
        </div>
        <Field label={t('task.title')} error={showErrors && title.trim().length < 2 ? t('errors.required') : undefined}>
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('task.titlePlaceholder')} autoFocus />
        </Field>
        <Field label={t('task.due')}>
          <input className="input" type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} />
        </Field>
        <div className="chips">
          {QUICK_DUE.map((q) => (
            <button key={q.key} type="button" className="chip" onClick={() => setDue(toDateTimeInput(q.at()))}>
              {t(`task.quick.${q.key}`)}
            </button>
          ))}
        </div>
        {can('clients.assign') && (
          <Field label={t('task.assignee')}>
            <select className="select" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
              <option value="">{t('task.assigneeDefault')}</option>
              {sellers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
        )}
      </div>
    </Modal>
  );
}

/** Задачаны аткарылды деп белгилөө (натыйжасы менен) */
export function CompleteTaskModal({ task, onClose, onDone }: { task: Task | null; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [result, setResult] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => setResult(''), [task]);

  const submit = async () => {
    if (!task) return;
    setSaving(true);
    try {
      await tasksApi.complete(task.id, result.trim() || null);
      toast.success(t('task.completed'));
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
      open={!!task}
      onClose={onClose}
      width={480}
      title={t('task.completeTitle')}
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={saving}>
            {t('task.markDone')}
          </button>
        </>
      }
    >
      <div className="stack">
        <div style={{ fontWeight: 500 }}>{task?.title}</div>
        <Field label={t('task.result')}>
          <textarea className="textarea" rows={3} value={result} onChange={(e) => setResult(e.target.value)} placeholder={t('task.resultPlaceholder')} autoFocus />
        </Field>
      </div>
    </Modal>
  );
}
