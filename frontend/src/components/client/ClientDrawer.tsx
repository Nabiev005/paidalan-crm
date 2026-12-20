import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  Columns3,
  CalendarPlus,
  Check,
  CheckCircle2,
  Circle,
  ClipboardList,
  MessageCircle,
  Pencil,
  Phone,
  PhoneCall,
  ShoppingBag,
  StickyNote,
  Trash2,
  UserCheck,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { Drawer } from '../ui/Drawer';
import { ConfirmDialog } from '../ui/Modal';
import { Skeleton } from '../ui/Skeleton';
import { Tabs } from '../ui/Form';
import { EmptyState } from '../ui/EmptyState';
import { SourceBadge, StageBadge } from '../ui/StatusBadges';
import { clientsApi, purchasesApi, tasksApi } from '../../services';
import { useAsync } from '../../hooks/useAsync';
import { useReference } from '../../hooks/useReference';
import { usePermissions } from '../../hooks/usePermissions';
import { useAuth } from '../../hooks/useAuth';
import { useShift } from '../../hooks/useShift';
import { useToast } from '../../hooks/useToast';
import { daysSince, formatDate, formatDateTime, formatMoney, formatPhone, formatTime, tint } from '../../utils/format';
import { formatFieldValue } from './FieldInput';
import { ClientFormModal } from './ClientFormModal';
import { CompleteTaskModal, MoveStageModal, PurchaseModal, TaskFormModal } from './ClientModals';
import { ContactModal } from './ContactModal';
import { OutcomeBadge, statusOf } from './Outcome';
import { TaskTypeIcon } from './TaskTypeIcon';
import type { Activity, ClientDetail, Stage, Task } from '../../utils/types';
import './client.css';
import { tn } from '../../i18n';

type Tab = 'history' | 'tasks' | 'purchases';

/** wa.me үчүн номер: +996700123456 → 996700123456 */
export const whatsappLink = (phone: string) => `https://wa.me/${phone.replace(/\D/g, '')}`;

export function ClientDrawer({ id, onClose, onChanged }: { id: string | null; onClose: () => void; onChanged: () => void }) {
  const { t } = useTranslation();
  const { data: client, loading, reload } = useAsync(() => (id ? clientsApi.get(id) : Promise.resolve(null)), [id]);

  const changed = () => {
    reload();
    onChanged();
  };

  return (
    <Drawer
      open={!!id}
      onClose={onClose}
      width={600}
      title={client?.name ?? t('common.loading')}
      subtitle={
        client && (
          <span className="row" style={{ gap: 12 }}>
            <a className="phone-link num" href={`tel:${client.phone}`}>
              {formatPhone(client.phone)}
            </a>
            {client.phone2 && (
              <a className="phone-link num" href={`tel:${client.phone2}`}>
                {formatPhone(client.phone2)}
              </a>
            )}
          </span>
        )
      }
    >
      {loading && !client ? <Skeleton height={18} count={8} /> : client ? <ClientCard client={client} onChanged={changed} onDeleted={() => { onChanged(); onClose(); }} /> : null}
    </Drawer>
  );
}

function ClientCard({ client, onChanged, onDeleted }: { client: ClientDetail; onChanged: () => void; onDeleted: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { user } = useAuth();
  const { can } = usePermissions();
  const { ensure } = useShift();
  const { stagesOf, activePipelines, activeFields, sellers } = useReference();
  const [tab, setTab] = useState<Tab>('history');
  const [editOpen, setEditOpen] = useState(false);
  const [moveTarget, setMoveTarget] = useState<Stage | null>(null);
  const [taskOpen, setTaskOpen] = useState<{ task?: Task } | null>(null);
  const [completeTask, setCompleteTask] = useState<Task | null>(null);
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [note, setNote] = useState('');

  const isRegistrar = user?.role === 'REGISTRAR';
  const mine = !client.owner || client.owner.id === user?.id || user?.role === 'ADMIN';
  const canWork = can('pipeline.move') && mine;
  const openTasks = client.tasks.filter((x) => !x.doneAt);
  const modelField = activeFields.find((f) => f.type === 'TEXT');

  const move = async (stage: Stage) => {
    if (stage.id === client.stage.id || !canWork) return;
    if (stage.kind !== 'OPEN') return setMoveTarget(stage);
    try {
      await clientsApi.move(client.id, { stageId: stage.id });
      toast.success(t('client.movedTo', { stage: tn(stage.name) }));
      onChanged();
    } catch (e) {
      toast.error(e);
    }
  };

  const assign = async (ownerId: string | null) => {
    try {
      await clientsApi.assign(client.id, ownerId);
      toast.success(t('client.assigned'));
      onChanged();
    } catch (e) {
      toast.error(e);
    }
  };

  const addNote = async () => {
    if (!note.trim()) return;
    try {
      await clientsApi.addNote(client.id, note.trim());
      setNote('');
      onChanged();
    } catch (e) {
      toast.error(e);
    }
  };

  const reopen = async (task: Task) => {
    try {
      await tasksApi.reopen(task.id);
      onChanged();
    } catch (e) {
      toast.error(e);
    }
  };

  const removePurchase = async (pid: string) => {
    try {
      await purchasesApi.remove(pid);
      toast.success(t('common.deleted'));
      onChanged();
    } catch (e) {
      toast.error(e);
    }
  };

  const remove = async () => {
    try {
      await clientsApi.remove(client.id);
      toast.success(t('common.deleted'));
      onDeleted();
    } catch (e) {
      toast.error(e);
    }
  };

  const pipelineStages = stagesOf(client.stage.pipelineId);
  const openStages = pipelineStages.filter((s) => s.kind === 'OPEN');
  const closedStages = pipelineStages.filter((s) => s.kind !== 'OPEN');

  /** Башка воронкага: ошол воронканын биринчи ачык этабына өтөт */
  const changePipeline = (pipelineId: string) => {
    const first = stagesOf(pipelineId).find((s) => s.kind === 'OPEN');
    if (first) move(first);
  };
  const currentIndex = openStages.findIndex((s) => s.id === client.stage.id);

  return (
    <div className="stack client-card">
      {/* Воронка (бир нечеө болсо) */}
      {activePipelines.length > 1 && (
        <label className="pipeline-switch">
          <Columns3 size={16} />
          <span className="small muted">{t('client.pipeline')}</span>
          <select
            className="select select-sm"
            value={client.stage.pipelineId}
            disabled={!canWork}
            onChange={(e) => {
              const next = e.target.value;
              ensure(() => changePipeline(next));
            }}
            aria-label={t('client.pipeline')}
          >
            {activePipelines.map((p) => (
              <option key={p.id} value={p.id}>
                {tn(p.name)}
              </option>
            ))}
          </select>
        </label>
      )}
      {/* Этаптар */}
      <div className="stage-steps" role="group" aria-label={t('client.stage')}>
        {openStages.map((s, i) => {
          const active = s.id === client.stage.id;
          const passed = client.stage.kind === 'OPEN' ? i < currentIndex : client.stage.kind === 'WON';
          return (
            <button
              key={s.id}
              type="button"
              className={`stage-step ${active ? 'active' : ''} ${passed ? 'passed' : ''}`}
              style={active || passed ? { background: active ? s.color : tint(s.color, 0.16), color: active ? '#fff' : 'var(--color-text)' } : undefined}
              disabled={!canWork}
              onClick={() => ensure(() => move(s))}
              title={tn(s.name)}
            >
              <span className="ellipsis">{tn(s.name)}</span>
            </button>
          );
        })}
      </div>
      {canWork && (
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {closedStages.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`btn btn-sm ${s.kind === 'WON' ? 'btn-success-soft' : 'btn-danger-soft'} ${client.stage.id === s.id ? 'is-current' : ''}`}
              onClick={() => ensure(() => move(s))}
              disabled={client.stage.id === s.id}
            >
              {s.kind === 'WON' ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
              {tn(s.name)}
            </button>
          ))}
        </div>
      )}
      {!canWork && <StageBadge stage={client.stage} />}
      {client.stage.kind === 'LOST' && client.lostReason && (
        <div className="alert alert-danger">
          <XCircle size={18} />
          <span>
            {t('client.lostReason')}: {tn(client.lostReason)}
          </span>
        </div>
      )}

      {/* Тез байланыш */}
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        {canWork && (
          <button className="btn btn-primary btn-sm" onClick={() => ensure(() => setContactOpen(true))}>
            <PhoneCall size={16} /> {t('contact.log')}
          </button>
        )}
        <a className="btn btn-secondary btn-sm" href={`tel:${client.phone}`}>
          <Phone size={16} /> {t('client.call')}
        </a>
        <a className="btn btn-secondary btn-sm" href={whatsappLink(client.phone)} target="_blank" rel="noreferrer">
          <MessageCircle size={16} /> WhatsApp
        </a>
        {can('clients.edit') && mine && (
          <button className="btn btn-secondary btn-sm" onClick={() => ensure(() => setEditOpen(true))}>
            <Pencil size={16} /> {t('common.edit')}
          </button>
        )}
        {can('tasks.manage') && mine && (
          <button className="btn btn-secondary btn-sm" onClick={() => ensure(() => setTaskOpen({}))}>
            <CalendarPlus size={16} /> {t('task.add')}
          </button>
        )}
        {can('purchases.manage') && mine && (
          <button className="btn btn-secondary btn-sm" onClick={() => ensure(() => setPurchaseOpen(true))}>
            <ShoppingBag size={16} /> {t('purchase.add')}
          </button>
        )}
        {can('clients.delete') && (
          <button className="btn btn-ghost btn-sm btn-icon" onClick={() => setConfirmDelete(true)} title={t('common.delete')} aria-label={t('common.delete')}>
            <Trash2 size={16} />
          </button>
        )}
      </div>

      {/* Маалымат */}
      <dl className="dl">
        {!isRegistrar && (
          <>
            <dt>{t('base.status')}</dt>
            <dd>
              <OutcomeBadge status={statusOf(client.stage.kind, client.lastOutcome)} />
            </dd>
          </>
        )}
        <dt>{t('client.source')}</dt>
        <dd>
          <SourceBadge source={client.source} />
        </dd>
        <dt>{t('client.owner')}</dt>
        <dd>
          {can('clients.assign') ? (
            <select className="select select-sm" value={client.owner?.id ?? ''} onChange={(e) => assign(e.target.value || null)}>
              <option value="">{t('client.unassigned')}</option>
              {sellers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          ) : client.owner ? (
            client.owner.name
          ) : user?.role === 'SELLER' ? (
            <button className="btn btn-primary btn-sm" onClick={() => ensure(() => assign(user.id))}>
              <UserPlus size={16} /> {t('client.takeMine')}
            </button>
          ) : (
            <span className="muted">{t('client.unassigned')}</span>
          )}
        </dd>
        <dt>{t('client.registered')}</dt>
        <dd>
          {formatDateTime(client.createdAt)} · {client.createdBy.name}
        </dd>
        {!isRegistrar && (
          <>
            <dt>{t('client.inStage')}</dt>
            <dd>{t('client.daysCount', { count: daysSince(client.stageChangedAt) })}</dd>
          </>
        )}
        {activeFields.map((f) => (
          <FieldRow key={f.id} label={tn(f.label)} value={formatFieldValue(f, client.fields[f.id], t('common.yes'))} />
        ))}
        {client.note && (
          <>
            <dt>{t('client.note')}</dt>
            <dd style={{ whiteSpace: 'pre-wrap' }}>{client.note}</dd>
          </>
        )}
      </dl>

      {!isRegistrar && (
        <>
          <Tabs
            value={tab}
            onChange={setTab}
            options={[
              { value: 'history', label: t('client.tabs.history') },
              { value: 'tasks', label: `${t('client.tabs.tasks')}${openTasks.length ? ` (${openTasks.length})` : ''}` },
              { value: 'purchases', label: `${t('client.tabs.purchases')}${client.purchases.length ? ` (${client.purchases.length})` : ''}` },
            ]}
          />

          {tab === 'history' && (
            <div className="stack">
              {can('clients.edit') && mine && (
                <div className="note-composer">
                  <textarea
                    className="textarea"
                    rows={2}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={t('client.notePlaceholder')}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) ensure(addNote);
                    }}
                  />
                  <button className="btn btn-primary btn-sm" onClick={() => ensure(addNote)} disabled={!note.trim()}>
                    <StickyNote size={16} /> {t('client.addNote')}
                  </button>
                </div>
              )}
              <ul className="timeline">
                {client.activities.map((a) => (
                  <TimelineItem key={a.id} a={a} />
                ))}
              </ul>
            </div>
          )}

          {tab === 'tasks' &&
            (client.tasks.length ? (
              <ul className="task-list">
                {client.tasks.map((task) => {
                  const overdue = !task.doneAt && new Date(task.dueAt) < new Date();
                  return (
                    <li key={task.id} className={`task-item ${task.doneAt ? 'done' : ''}`}>
                      <button
                        type="button"
                        className="task-check"
                        onClick={() => ensure(() => (task.doneAt ? reopen(task) : setCompleteTask(task)))}
                        aria-label={task.doneAt ? t('task.reopen') : t('task.markDone')}
                        disabled={!can('tasks.manage')}
                      >
                        {task.doneAt ? <CheckCircle2 size={20} /> : <Circle size={20} />}
                      </button>
                      <div className="grow">
                        <div className="row" style={{ gap: 6 }}>
                          <TaskTypeIcon icon={task.type?.icon} />
                          <span className="task-title">{task.title}</span>
                        </div>
                        <div className={`small ${overdue ? 'overdue-text' : 'muted'}`}>
                          {formatDateTime(task.dueAt)} · {task.assignee.name}
                          {overdue && ` · ${t('task.overdue')}`}
                        </div>
                        {task.result && <div className="small" style={{ marginTop: 2 }}>{task.result}</div>}
                      </div>
                      {!task.doneAt && can('tasks.manage') && (
                        <button className="btn btn-ghost btn-icon btn-sm" onClick={() => ensure(() => setTaskOpen({ task }))} aria-label={t('common.edit')}>
                          <Pencil size={16} />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <EmptyState icon={<ClipboardList size={24} />} title={t('task.empty')} />
            ))}

          {tab === 'purchases' &&
            (client.purchases.length ? (
              <ul className="list-plain stack-sm">
                {client.purchases.map((p) => (
                  <li key={p.id} className="purchase-item">
                    <div className="grow">
                      <div style={{ fontWeight: 500 }}>{p.product}</div>
                      <div className="small muted">
                        {formatDate(p.purchasedAt)} · {p.seller.name}
                        {p.paymentMethod && ` · ${tn(p.paymentMethod)}`}
                      </div>
                      {p.note && <div className="small">{p.note}</div>}
                    </div>
                    <div className="num" style={{ fontWeight: 600 }}>{formatMoney(p.amount)}</div>
                    {can('clients.delete') && (
                      <button className="btn btn-ghost btn-icon btn-sm" onClick={() => removePurchase(p.id)} aria-label={t('common.delete')}>
                        <Trash2 size={16} />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={<ShoppingBag size={24} />} title={t('purchase.empty')} />
            ))}
        </>
      )}

      <ClientFormModal open={editOpen} onClose={() => setEditOpen(false)} client={client} onSaved={onChanged} />
      <MoveStageModal
        open={!!moveTarget}
        onClose={() => setMoveTarget(null)}
        clientId={client.id}
        clientName={client.name}
        target={moveTarget}
        suggestedProduct={modelField ? String(client.fields[modelField.id] ?? '') : ''}
        onDone={onChanged}
      />
      <TaskFormModal open={!!taskOpen} onClose={() => setTaskOpen(null)} clientId={client.id} task={taskOpen?.task} ownerId={client.owner?.id} onDone={onChanged} />
      <CompleteTaskModal task={completeTask} onClose={() => setCompleteTask(null)} onDone={onChanged} />
      <ContactModal client={contactOpen ? client : null} onClose={() => setContactOpen(false)} onDone={onChanged} />
      <PurchaseModal open={purchaseOpen} onClose={() => setPurchaseOpen(false)} clientId={client.id} onDone={onChanged} />
      <ConfirmDialog open={confirmDelete} onClose={() => setConfirmDelete(false)} onConfirm={remove} danger title={t('client.deleteTitle')} text={t('client.deleteText', { name: client.name })} confirmText={t('common.delete')} />
    </div>
  );
}

function FieldRow({ label, value }: { label: string; value: string }) {
  if (value === '—') return null;
  return (
    <>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </>
  );
}

const ACTIVITY_ICON = {
  CREATED: UserPlus,
  UPDATED: Pencil,
  STAGE_CHANGED: ArrowRight,
  ASSIGNED: UserCheck,
  NOTE: StickyNote,
  TASK_CREATED: CalendarPlus,
  TASK_DONE: Check,
  PURCHASE: ShoppingBag,
  CONTACT: PhoneCall,
} as const;

/** Тарыхтагы бир окуя. client берилсе (база барагында), кардардын аты да көрсөтүлөт */
export function TimelineItem({ a, client, onOpen }: { a: Activity; client?: { name: string }; onOpen?: () => void }) {
  const { t } = useTranslation();
  const Icon = ACTIVITY_ICON[a.type];
  const d = (a.data ?? {}) as Record<string, string | number | null>;
  let body: React.ReactNode;
  switch (a.type) {
    case 'CREATED':
      body = t('activity.created', { source: tn(String(d.source ?? '—')) });
      break;
    case 'UPDATED':
      body = t('activity.updated');
      break;
    case 'STAGE_CHANGED':
      body = (
        <span className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <StageBadge stage={{ name: String(d.from ?? '—'), color: String(d.fromColor ?? '#8a91ad') }} />
          <ArrowRight size={14} className="muted" />
          <StageBadge stage={{ name: String(d.to ?? '—'), color: String(d.toColor ?? '#5170ff') }} />
        </span>
      );
      break;
    case 'ASSIGNED':
      body = d.owner ? t('activity.assigned', { owner: d.owner }) : t('activity.unassigned');
      break;
    case 'NOTE':
      body = <span style={{ whiteSpace: 'pre-wrap' }}>{a.text}</span>;
      break;
    case 'CONTACT':
      body = (
        <div className="stack-sm">
          <span>{a.outcome && <OutcomeBadge status={a.outcome} />}</span>
          {a.text && <span className="said">{a.outcome === 'REFUSED' ? tn(a.text) : a.text}</span>}
        </div>
      );
      break;
    case 'TASK_CREATED':
      body = t('activity.taskCreated', { title: a.text });
      break;
    case 'TASK_DONE':
      body = t('activity.taskDone', { title: a.text });
      break;
    case 'PURCHASE':
      body = (
        <span>
          {t('activity.purchase', { product: a.text })} — <strong className="num">{formatMoney(Number(d.amount ?? 0))}</strong>
        </span>
      );
      break;
  }
  return (
    <li className={`timeline-item type-${a.type.toLowerCase()}`}>
      <span className="timeline-icon">
        <Icon size={14} />
      </span>
      <div className="grow">
        {client && (
          <button type="button" className="timeline-client" onClick={onOpen}>
            {client.name}
          </button>
        )}
        <div>{body}</div>
        {a.type === 'STAGE_CHANGED' && a.text && <div className="small muted">{tn(a.text)}</div>}
        <div className="small muted">
          {client ? formatTime(a.createdAt) : formatDateTime(a.createdAt)}
          {a.user && ` · ${a.user.name}`}
        </div>
      </div>
    </li>
  );
}
