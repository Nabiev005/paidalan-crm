import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, ArrowDownLeft, ArrowUpRight, Banknote, CreditCard, Lock, Receipt, Trash2, Unlock } from 'lucide-react';
import { cashApi } from '../../services';
import { useAsync } from '../../hooks/useAsync';
import { useAuth } from '../../hooks/useAuth';
import { useClientCard } from '../../hooks/useClientCard';
import { useToast } from '../../hooks/useToast';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { Drawer } from '../../components/ui/Drawer';
import { EmptyState } from '../../components/ui/EmptyState';
import { Field, MoneyInput } from '../../components/ui/Form';
import { ConfirmDialog, Modal } from '../../components/ui/Modal';
import { Skeleton } from '../../components/ui/Skeleton';
import { formatDate, formatDateTime, formatMoney, formatTime, parseSom, toSomInput } from '../../utils/format';
import type { CashMovement, Shift, ShiftRow } from '../../utils/types';
import './CashPage.css';

const PAGE_SIZE = 15;
const QUICK = { EXPENSE: ['delivery', 'household', 'salary', 'owner'], INCOME: ['change', 'debt'] } as const;

/** Талаа бош болсо, «0» деп эсептебейбиз: акча саналганын адам өзү жазышы керек */
const typedSom = (v: string) => (v.trim() ? parseSom(v) : NaN);

export default function CashPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const card = useClientCard();
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [movement, setMovement] = useState<'INCOME' | 'EXPENSE' | null>(null);
  const [closing, setClosing] = useState(false);
  const [removing, setRemoving] = useState<CashMovement | null>(null);
  const [viewId, setViewId] = useState<string | null>(null);
  const { data, loading } = useAsync(() => cashApi.current(), [version, card.version]);
  const history = useAsync(() => cashApi.shifts({ page, pageSize: PAGE_SIZE }), [page, version]);
  const reload = () => setVersion((v) => v + 1);
  const shift = data?.shift ?? null;

  const remove = async () => {
    if (!removing) return;
    try {
      await cashApi.removeMovement(removing.id);
      toast.success(t('common.deleted'));
      setRemoving(null);
      reload();
    } catch (e) {
      toast.error(e);
    }
  };

  const columns: Column<ShiftRow>[] = [
    {
      key: 'shift',
      header: t('cash.cols.shift'),
      render: (s) => (
        <div>
          <div style={{ fontWeight: 500 }}>{t('cash.shift', { number: s.number })}</div>
          <div className="small muted num">
            {formatDateTime(s.openedAt)}–{formatDate(s.openedAt) === formatDate(s.closedAt) ? formatTime(s.closedAt!) : formatDateTime(s.closedAt)}
          </div>
        </div>
      ),
    },
    { key: 'staff', header: t('cash.cols.staff'), render: (s) => (s.closedBy && s.closedBy.id !== s.openedBy.id ? `${s.openedBy.name} / ${s.closedBy.name}` : s.openedBy.name) },
    { key: 'expected', header: t('cash.cols.expected'), align: 'right', render: (s) => <span className="num">{formatMoney(s.expectedCash)}</span> },
    { key: 'counted', header: t('cash.cols.counted'), align: 'right', render: (s) => <strong className="num">{formatMoney(s.countedCash)}</strong> },
    { key: 'difference', header: t('cash.cols.difference'), align: 'right', render: (s) => <Difference value={s.difference ?? 0} /> },
    { key: 'note', header: t('cash.cols.note'), render: (s) => s.closeNote ?? <span className="muted">—</span> },
  ];

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>{t('cash.title')}</h1>
          <p className="page-subtitle">{t('cash.subtitle')}</p>
        </div>
      </div>

      {!data ? (
        loading && <Skeleton height={120} count={2} />
      ) : shift ? (
        <div className="cash-grid">
          <section className="card cash-ledger">
            <ShiftLedger shift={shift} />
            <button className="btn btn-primary btn-block" onClick={() => setClosing(true)}>
              <Lock size={18} /> {t('cash.close')}
            </button>
          </section>
          <section className="card">
            <div className="card-header cash-feed-head">
              <span className="card-title">{t('cash.movements')}</span>
              <div className="row wrap" style={{ gap: 8 }}>
                <button className="btn btn-secondary btn-sm" onClick={() => setMovement('INCOME')}>
                  <ArrowDownLeft size={16} /> {t('cash.addIncome')}
                </button>
                <button className="btn btn-secondary btn-sm" onClick={() => setMovement('EXPENSE')}>
                  <ArrowUpRight size={16} /> {t('cash.addExpense')}
                </button>
              </div>
            </div>
            <div className="card-body">
              <ShiftFeed shift={shift} onClient={card.open} onRemove={setRemoving} />
            </div>
          </section>
        </div>
      ) : (
        <OpenShift lastCash={data.lastCash} onDone={reload} />
      )}

      <section className="card">
        <div className="card-header" style={{ paddingBottom: 16 }}>
          <span className="card-title">{t('cash.history')}</span>
        </div>
        <DataTable
          columns={columns}
          rows={history.data?.items ?? []}
          rowKey={(s) => s.id}
          loading={history.loading}
          onRowClick={(s) => setViewId(s.id)}
          empty={<EmptyState icon={<Receipt size={26} />} title={t('cash.historyEmpty')} />}
          page={page}
          pageSize={PAGE_SIZE}
          total={history.data?.total}
          onPageChange={setPage}
        />
      </section>

      <MovementModal kind={movement} onClose={() => setMovement(null)} onDone={reload} />
      {closing && shift && <CloseModal shift={shift} onClose={() => setClosing(false)} onDone={reload} />}
      <ConfirmDialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        onConfirm={remove}
        danger
        title={t('cash.removeTitle')}
        text={removing ? t('cash.removeText', { note: removing.note, amount: formatMoney(removing.amount) }) : undefined}
        confirmText={t('common.delete')}
      />
      <ShiftDrawer id={viewId} onClose={() => setViewId(null)} onClient={card.open} />
    </div>
  );
}

function Difference({ value }: { value: number }) {
  return <span className={`num ${value < 0 ? 'text-danger' : value > 0 ? 'cash-over' : 'text-success'}`}>{value > 0 ? `+${formatMoney(value)}` : formatMoney(value)}</span>;
}

/** Кассанын чеги: башындагы акча, кошулганы, алынганы жана акырында канча болушу керек */
function ShiftLedger({ shift }: { shift: Shift }) {
  const { t } = useTranslation();
  const s = shift.totals;
  const stale = !shift.closedAt && formatDate(shift.openedAt) !== formatDate(new Date());
  return (
    <>
      <div>
        <h2>{t('cash.shift', { number: shift.number })}</h2>
        <p className="small muted">{t('cash.openedBy', { name: shift.openedBy.name, time: formatDateTime(shift.openedAt) })}</p>
      </div>
      {stale && (
        <div className="cash-warn">
          <AlertTriangle size={18} /> <span>{t('cash.staleWarning')}</span>
        </div>
      )}
      <dl className="cash-lines">
        <dt>{t('cash.opening')}</dt>
        <dd className="num">{formatMoney(shift.openingCash)}</dd>
        <dt>{t('cash.cashSales')}</dt>
        <dd className="num">+ {formatMoney(s.cashSales)}</dd>
        <dt>{t('cash.income')}</dt>
        <dd className="num">+ {formatMoney(s.income)}</dd>
        <dt>{t('cash.expense')}</dt>
        <dd className="num">− {formatMoney(s.expense)}</dd>
      </dl>
      <div className="cash-total">
        <span>{t('cash.inCash')}</span>
        <strong className="num">{formatMoney(s.expected)}</strong>
      </div>
      <div className="cash-aside">
        <div className="row-between">
          <span>{t('cash.nonCash')}</span>
          <span className="num">{formatMoney(s.nonCashSales)}</span>
        </div>
        <p className="small muted">{t('cash.nonCashHint')}</p>
      </div>
      {s.unknownSales > 0 && (
        <div className="cash-warn">
          <AlertTriangle size={18} /> <span>{t('cash.unknown', { amount: formatMoney(s.unknownSales) })}</span>
        </div>
      )}
    </>
  );
}

/** Сатуулар менен кирим-чыгым бир тизмеде, убактысы боюнча */
function ShiftFeed({ shift, onClient, onRemove }: { shift: Shift; onClient: (id: string) => void; onRemove?: (m: CashMovement) => void }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const rows = useMemo(
    () => [...shift.purchases.map((p) => ({ type: 'sale' as const, at: p.createdAt, p })), ...shift.movements.map((m) => ({ type: 'move' as const, at: m.createdAt, m }))].sort((a, b) => b.at.localeCompare(a.at)),
    [shift],
  );
  if (!rows.length) return <EmptyState icon={<Receipt size={26} />} title={t('cash.movementsEmpty')} />;
  return (
    <ul className="cash-feed">
      {rows.map((r) =>
        r.type === 'sale' ? (
          <li key={r.p.id}>
            <span className={`cash-icon ${r.p.isCash ? 'in' : ''}`}>{r.p.isCash ? <Banknote size={18} /> : <CreditCard size={18} />}</span>
            <div className="grow">
              <div className="cash-feed-title">{r.p.product}</div>
              <div className="small muted">
                <button type="button" className="cash-link" onClick={() => onClient(r.p.client.id)}>
                  {t('cash.saleTo', { client: r.p.client.name })}
                </button>
                , {r.p.seller.name}, {formatTime(r.at)}
              </div>
            </div>
            <div className="cash-feed-sum">
              <span className={`num ${r.p.isCash ? 'text-success' : ''}`}>
                {r.p.isCash ? '+ ' : ''}
                {formatMoney(r.p.amount)}
              </span>
              <span className="small muted">{r.p.paymentMethod ?? t('summary.noPayment')}</span>
            </div>
          </li>
        ) : (
          <li key={r.m.id}>
            <span className={`cash-icon ${r.m.kind === 'INCOME' ? 'in' : 'out'}`}>{r.m.kind === 'INCOME' ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}</span>
            <div className="grow">
              <div className="cash-feed-title">{r.m.note}</div>
              <div className="small muted">
                {r.m.user.name}, {formatTime(r.at)}
              </div>
            </div>
            <div className="cash-feed-sum">
              <span className={`num ${r.m.kind === 'INCOME' ? 'text-success' : 'text-danger'}`}>
                {r.m.kind === 'INCOME' ? '+' : '−'} {formatMoney(r.m.amount)}
              </span>
              <span className="small muted">{t(r.m.kind === 'INCOME' ? 'cash.income' : 'cash.expense')}</span>
            </div>
            {onRemove && (user?.role === 'ADMIN' || user?.id === r.m.user.id) && (
              <button className="btn btn-ghost btn-icon btn-sm" onClick={() => onRemove(r.m)} aria-label={t('common.delete')}>
                <Trash2 size={16} />
              </button>
            )}
          </li>
        ),
      )}
    </ul>
  );
}

function OpenShift({ lastCash, onDone }: { lastCash: number | null; onDone: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [amount, setAmount] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const value = typedSom(amount);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setShowErrors(true);
    if (!Number.isFinite(value)) return;
    setSaving(true);
    try {
      await cashApi.open({ openingCash: value });
      toast.success(t('cash.opened'));
    } catch (err) {
      toast.error(err);
    } finally {
      setSaving(false);
      onDone();
    }
  };

  return (
    <form className="card cash-open" onSubmit={submit}>
      <div>
        <h2>{t('cash.openTitle')}</h2>
        <p className="muted" style={{ marginTop: 6 }}>
          {t('cash.openText')}
        </p>
      </div>
      <div className="stack">
        <Field label={t('cash.openingCash')} error={showErrors && !Number.isFinite(value) ? t('errors.required') : undefined}>
          <MoneyInput value={amount} onChange={setAmount} placeholder="0" />
        </Field>
        {lastCash !== null && (
          <button type="button" className="chip" style={{ alignSelf: 'flex-start' }} onClick={() => setAmount(toSomInput(lastCash) || '0')}>
            {t('cash.lastCash', { amount: formatMoney(lastCash) })}
          </button>
        )}
        <button className="btn btn-primary" disabled={saving}>
          <Unlock size={18} /> {t('cash.open')}
        </button>
      </div>
    </form>
  );
}

function MovementModal({ kind, onClose, onDone }: { kind: 'INCOME' | 'EXPENSE' | null; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setAmount('');
    setNote('');
    setShowErrors(false);
  }, [kind]);

  if (!kind) return null;
  const value = typedSom(amount);
  const amountOk = Number.isFinite(value) && value > 0;

  const submit = async () => {
    setShowErrors(true);
    if (!amountOk || note.trim().length < 2) return;
    setSaving(true);
    try {
      await cashApi.addMovement({ kind, amount: value, note: note.trim() });
      toast.success(t('cash.movementSaved'));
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
      width={480}
      title={t(kind === 'INCOME' ? 'cash.addIncome' : 'cash.addExpense')}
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
        <Field label={t('cash.amount')} error={showErrors && !amountOk ? t('errors.invalidAmount') : undefined}>
          <MoneyInput value={amount} onChange={setAmount} autoFocus />
        </Field>
        <Field label={t(kind === 'INCOME' ? 'cash.whatIncome' : 'cash.what')} error={showErrors && note.trim().length < 2 ? t('errors.required') : undefined}>
          <input className="input" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <div className="chips" style={{ flexWrap: 'wrap' }}>
          {QUICK[kind].map((k) => {
            const label = t(`cash.${kind === 'INCOME' ? 'quickIncome' : 'quickExpense'}.${k}`);
            return (
              <button key={k} type="button" className={`chip ${note === label ? 'active' : ''}`} onClick={() => setNote(label)}>
                {label}
              </button>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}

/** Нөөмөттү жабуу: саналган акча эсеп менен дароо салыштырылат */
function CloseModal({ shift, onClose, onDone }: { shift: Shift; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const counted = typedSom(amount);
  const diff = Number.isFinite(counted) ? counted - shift.totals.expected : null;

  const submit = async () => {
    setShowErrors(true);
    if (diff === null || (diff !== 0 && !note.trim())) return;
    setSaving(true);
    try {
      await cashApi.close({ countedCash: counted, note: note.trim() || null });
      toast.success(t('cash.closed'));
      onClose();
    } catch (e) {
      toast.error(e);
    } finally {
      setSaving(false);
      // Ката болсо да жаңыртабыз: терезе ачык турганда жаңы сатуу кошулган болушу мүмкүн
      onDone();
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      width={480}
      title={t('cash.close')}
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={saving}>
            {t('cash.close')}
          </button>
        </>
      }
    >
      <div className="stack">
        <div className="cash-total flat">
          <span>{t('cash.inCash')}</span>
          <strong className="num">{formatMoney(shift.totals.expected)}</strong>
        </div>
        <Field label={t('cash.counted')} error={showErrors && diff === null ? t('errors.required') : undefined}>
          <MoneyInput value={amount} onChange={setAmount} autoFocus />
        </Field>
        {diff !== null && (
          <div className={`cash-diff ${diff === 0 ? 'ok' : diff < 0 ? 'short' : 'over'}`} role="status">
            {diff === 0 ? t('cash.match') : t(diff < 0 ? 'cash.short' : 'cash.over', { amount: formatMoney(Math.abs(diff)) })}
          </div>
        )}
        <Field label={t(diff ? 'cash.closeNoteRequired' : 'cash.closeNote')} error={showErrors && !!diff && !note.trim() ? t('errors.required') : undefined}>
          <textarea className="textarea" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}

function ShiftDrawer({ id, onClose, onClient }: { id: string | null; onClose: () => void; onClient: (id: string) => void }) {
  const { t } = useTranslation();
  const { data } = useAsync(() => (id ? cashApi.shift(id) : Promise.resolve(null)), [id]);
  const shift = data && data.id === id ? data : null;
  return (
    <Drawer
      open={!!id}
      onClose={onClose}
      title={t('cash.title')}
      subtitle={shift?.closedAt && `${formatDateTime(shift.openedAt)} – ${formatDateTime(shift.closedAt)}`}
    >
      {!shift ? (
        <Skeleton height={20} count={6} />
      ) : (
        <div className="stack">
          <ShiftLedger shift={shift} />
          {shift.countedCash !== null && (
            <dl className="cash-lines">
              <dt>{t('cash.cols.counted')}</dt>
              <dd className="num">{formatMoney(shift.countedCash)}</dd>
              <dt>{t('cash.cols.difference')}</dt>
              <dd>
                <Difference value={shift.difference ?? 0} />
              </dd>
            </dl>
          )}
          {shift.closeNote && <p className="said">{shift.closeNote}</p>}
          <h3 style={{ marginTop: 8 }}>{t('cash.movements')}</h3>
          <ShiftFeed
            shift={shift}
            onClient={(c) => {
              onClose();
              onClient(c);
            }}
          />
        </div>
      )}
    </Drawer>
  );
}
