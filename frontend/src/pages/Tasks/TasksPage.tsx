import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Circle, ClipboardList, Phone, RotateCcw } from 'lucide-react';
import { tasksApi } from '../../services';
import { useAsync } from '../../hooks/useAsync';
import { useReference } from '../../hooks/useReference';
import { usePermissions } from '../../hooks/usePermissions';
import { useClientCard } from '../../hooks/useClientCard';
import { useShift } from '../../hooks/useShift';
import { useToast } from '../../hooks/useToast';
import { Chips } from '../../components/ui/Form';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { StageBadge } from '../../components/ui/StatusBadges';
import { TaskTypeIcon } from '../../components/client/TaskTypeIcon';
import { CompleteTaskModal } from '../../components/client/ClientModals';
import { formatDateTime, formatPhone } from '../../utils/format';
import type { Task } from '../../utils/types';
import './TasksPage.css';
import { tn } from '../../i18n';

type Status = 'overdue' | 'today' | 'upcoming' | 'done';
const STATUSES: Status[] = ['overdue', 'today', 'upcoming', 'done'];
const PAGE_SIZE = 30;

export default function TasksPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const { can } = usePermissions();
  const card = useClientCard();
  const { ensure } = useShift();
  const { activeTaskTypes, sellers } = useReference();
  const [params, setParams] = useSearchParams();
  const initial = params.get('status') as Status | null;
  const [status, setStatus] = useState<Status>(initial && STATUSES.includes(initial) ? initial : 'today');
  const [assignee, setAssignee] = useState(can('clients.assign') ? 'all' : 'me');
  const [typeId, setTypeId] = useState('');
  const [page, setPage] = useState(1);
  const [completing, setCompleting] = useState<Task | null>(null);

  useEffect(() => {
    setPage(1);
    setParams(status === 'today' ? {} : { status }, { replace: true });
  }, [status, assignee, typeId, setParams]);

  const { data, loading, reload } = useAsync(() => tasksApi.list({ status, assignee, typeId, page, pageSize: PAGE_SIZE }), [status, assignee, typeId, page, card.version]);

  // Мөөнөтү өткөн задача жок болсо — бүгүнкүгө өтөбүз
  useEffect(() => {
    if (!initial && data && status === 'today' && data.counts.today === 0 && data.counts.overdue > 0) setStatus('overdue');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.counts.overdue]);

  const reopen = async (task: Task) => {
    try {
      await tasksApi.reopen(task.id);
      reload();
      card.bump();
    } catch (e) {
      toast.error(e);
    }
  };

  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>{t('tasks.title')}</h1>
          <p className="page-subtitle">{t('tasks.subtitle')}</p>
        </div>
      </div>

      <section className="card">
        <div className="card-body stack">
          <Chips value={status} onChange={setStatus} options={STATUSES.map((s) => ({ value: s, label: t(`tasks.status.${s}`), count: data?.counts[s] }))} />
          <div className="toolbar" style={{ flexWrap: 'wrap' }}>
            {can('clients.assign') && (
              <select className="select" style={{ width: 220 }} value={assignee} onChange={(e) => setAssignee(e.target.value)} aria-label={t('task.assignee')}>
                <option value="all">{t('tasks.allAssignees')}</option>
                <option value="me">{t('tasks.mine')}</option>
                {sellers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
            <select className="select" style={{ width: 200 }} value={typeId} onChange={(e) => setTypeId(e.target.value)} aria-label={t('task.type')}>
              <option value="">{t('tasks.allTypes')}</option>
              {activeTaskTypes.map((tt) => (
                <option key={tt.id} value={tt.id}>
                  {tn(tt.name)}
                </option>
              ))}
            </select>
          </div>

          {loading && !data ? (
            <Skeleton height={56} count={5} />
          ) : data?.items.length ? (
            <ul className="tasks-board">
              {data.items.map((task) => {
                const overdue = !task.doneAt && new Date(task.dueAt) < new Date();
                return (
                  <li key={task.id} className={`tasks-row ${task.doneAt ? 'done' : ''} ${overdue ? 'is-overdue' : ''}`}>
                    <button
                      type="button"
                      className="task-check"
                      onClick={() => ensure(() => (task.doneAt ? reopen(task) : setCompleting(task)))}
                      aria-label={task.doneAt ? t('task.reopen') : t('task.markDone')}
                      title={task.doneAt ? t('task.reopen') : t('task.markDone')}
                    >
                      {task.doneAt ? <CheckCircle2 size={22} /> : <Circle size={22} />}
                    </button>
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="row" style={{ gap: 6 }}>
                        <TaskTypeIcon icon={task.type?.icon} />
                        <span className="task-title ellipsis">{task.title}</span>
                      </div>
                      <div className={`small ${overdue ? 'overdue-text' : 'muted'}`}>
                        {formatDateTime(task.dueAt)}
                        {overdue && ` · ${t('task.overdue')}`}
                        {can('clients.assign') && ` · ${task.assignee.name}`}
                      </div>
                      {task.result && <div className="small" style={{ marginTop: 2 }}>{task.result}</div>}
                    </div>
                    {task.client && (
                      <button type="button" className="tasks-client" onClick={() => card.open(task.client!.id)}>
                        <span style={{ fontWeight: 500 }} className="ellipsis">{task.client.name}</span>
                        <span className="small muted num">{formatPhone(task.client.phone)}</span>
                        {task.client.stage && <StageBadge stage={task.client.stage} />}
                      </button>
                    )}
                    {task.client && !task.doneAt && (
                      <a className="btn btn-secondary btn-icon btn-sm" href={`tel:${task.client.phone}`} aria-label={t('client.call')} title={t('client.call')}>
                        <Phone size={16} />
                      </a>
                    )}
                    {task.doneAt && (
                      <button className="btn btn-ghost btn-icon btn-sm" onClick={() => ensure(() => reopen(task))} aria-label={t('task.reopen')} title={t('task.reopen')}>
                        <RotateCcw size={16} />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState icon={<ClipboardList size={26} />} title={t(`tasks.empty.${status}`)} />
          )}

          {data && data.total > PAGE_SIZE && (
            <div className="table-footer">
              <span className="small muted">{t('common.page', { page, pages })}</span>
              <div className="row" style={{ gap: 8 }}>
                <button className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                  {t('common.prev')}
                </button>
                <button className="btn btn-secondary btn-sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>
                  {t('common.nextPage')}
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      <CompleteTaskModal
        task={completing}
        onClose={() => setCompleting(null)}
        onDone={() => {
          reload();
          card.bump();
        }}
      />
    </div>
  );
}
