import { useMemo, useState, type DragEvent } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlarmClock, Search, UserPlus } from 'lucide-react';
import { clientsApi } from '../../services';
import { useAsync } from '../../hooks/useAsync';
import { useDebounce } from '../../hooks/useDebounce';
import { useReference } from '../../hooks/useReference';
import { useMenuPages } from '../../hooks/useMenu';
import { usePermissions } from '../../hooks/usePermissions';
import { useAuth } from '../../hooks/useAuth';
import { useClientCard } from '../../hooks/useClientCard';
import { useShift } from '../../hooks/useShift';
import { useToast } from '../../hooks/useToast';
import { Skeleton } from '../../components/ui/Skeleton';
import { MoveStageModal } from '../../components/client/ClientModals';
import { formatFieldValue } from '../../components/client/FieldInput';
import { daysSince, formatDateTime, formatMoney, formatPhone, initials, tint } from '../../utils/format';
import type { Board, BoardClient, Stage } from '../../utils/types';
import './PipelinePage.css';
import { tn } from '../../i18n';

export default function PipelinePage() {
  const { t } = useTranslation();
  const toast = useToast();
  const { user } = useAuth();
  const { can } = usePermissions();
  const card = useClientCard();
  const { ensure } = useShift();
  const { activeSources, sellers, activeFields } = useReference();
  const [q, setQ] = useState('');
  const [sourceId, setSourceId] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const query = useDebounce(q, 300);
  const { id: pipelineId = '' } = useParams();
  const { data, loading, setData, reload } = useAsync(() => clientsApi.board({ pipelineId, q: query, sourceId, ownerId }), [pipelineId, query, sourceId, ownerId, card.version]);
  // Менюдагы аты (админ өзгөртсө — ошол), болбосо воронканын аты
  const menuLabel = useMenuPages().find((p) => p.key === `pipeline:${pipelineId}`)?.label;

  const [dragId, setDragId] = useState<string | null>(null);
  const [overStage, setOverStage] = useState<string | null>(null);
  const [pending, setPending] = useState<{ client: BoardClient; stage: Stage } | null>(null);

  // Тизмеде көрсөтүлүүчү кошумча талаалар (мисалы, бюджет)
  const listFields = useMemo(() => activeFields.filter((f) => f.showInList).slice(0, 2), [activeFields]);
  const modelField = activeFields.find((f) => f.type === 'TEXT');
  const canMove = can('pipeline.move');

  const findClient = (id: string) => {
    for (const col of data?.columns ?? []) {
      const c = col.clients.find((x) => x.id === id);
      if (c) return { client: c, from: col.stage };
    }
    return null;
  };

  /** Ачык этаптар үчүн карточканы дароо жылдырабыз (сервер жооп бергиче күтпөйбүз) */
  const moveLocally = (board: Board, clientId: string, toStageId: string): Board => {
    let moved: BoardClient | undefined;
    const columns = board.columns.map((col) => {
      const idx = col.clients.findIndex((c) => c.id === clientId);
      if (idx === -1) return col;
      moved = col.clients[idx];
      return { ...col, total: col.total - 1, clients: col.clients.filter((c) => c.id !== clientId) };
    });
    if (!moved) return board;
    const updated = { ...moved, stageChangedAt: new Date().toISOString(), owner: moved.owner ?? (user ? { id: user.id, name: user.name } : null) };
    return { ...board, columns: columns.map((col) => (col.stage.id === toStageId ? { ...col, total: col.total + 1, clients: [updated, ...col.clients] } : col)) };
  };

  const drop = (e: DragEvent, stage: Stage) => {
    e.preventDefault();
    setOverStage(null);
    const id = e.dataTransfer.getData('text/plain') || dragId;
    setDragId(null);
    if (!id || !data) return;
    const found = findClient(id);
    if (!found || found.from.id === stage.id) return;
    ensure(() => (stage.kind === 'OPEN' ? moveTo(data, id, stage.id) : setPending({ client: found.client, stage })));
  };

  const moveTo = async (before: Board, id: string, stageId: string) => {
    setData(moveLocally(before, id, stageId));
    try {
      await clientsApi.move(id, { stageId });
      card.bump();
    } catch (err) {
      setData(before);
      toast.error(err);
    }
  };

  return (
    <div className="page pipeline-page">
      <div className="page-header">
        <div>
          <h1>{menuLabel ?? (data && tn(data.pipeline.name)) ?? t('pipeline.title')}</h1>
          <p className="page-subtitle">{canMove ? t('pipeline.subtitle') : t('pipeline.subtitleReadonly')}</p>
        </div>
      </div>

      <div className="toolbar">
        <div className="input-icon">
          <Search size={18} />
          <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('clients.searchPlaceholder')} />
        </div>
        <select className="select" style={{ width: 200 }} value={sourceId} onChange={(e) => setSourceId(e.target.value)} aria-label={t('client.source')}>
          <option value="">{t('clients.allSources')}</option>
          {activeSources.map((s) => (
            <option key={s.id} value={s.id}>
              {tn(s.name)}
            </option>
          ))}
        </select>
        {can('clients.assign') && (
          <select className="select" style={{ width: 200 }} value={ownerId} onChange={(e) => setOwnerId(e.target.value)} aria-label={t('client.owner')}>
            <option value="">{t('clients.allOwners')}</option>
            <option value="none">{t('client.unassigned')}</option>
            {sellers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="board" role="list">
        {!data && loading
          ? Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="board-col">
                <Skeleton height={90} count={3} />
              </div>
            ))
          : data?.columns.map(({ stage, clients, total }) => {
              const sum = clients.reduce((s, c) => s + c.purchaseTotal, 0);
              return (
                <section
                  key={stage.id}
                  className={`board-col ${overStage === stage.id ? 'drag-over' : ''}`}
                  style={overStage === stage.id ? { background: tint(stage.color, 0.1), borderColor: stage.color } : undefined}
                  onDragOver={(e) => {
                    if (!canMove) return;
                    e.preventDefault();
                    setOverStage(stage.id);
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node)) setOverStage(null);
                  }}
                  onDrop={(e) => drop(e, stage)}
                  aria-label={tn(stage.name)}
                >
                  <header className="board-col-head">
                    <span className="board-col-bar" style={{ background: stage.color }} />
                    <div className="row-between">
                      <span className="board-col-title ellipsis">{tn(stage.name)}</span>
                      <span className="chip-count">{total}</span>
                    </div>
                    {stage.kind === 'WON' && <div className="small muted num">{formatMoney(sum)}</div>}
                    {stage.kind !== 'OPEN' && <div className="small muted">{t('pipeline.lastDays', { count: data.closedDays })}</div>}
                  </header>
                  <div className="board-cards">
                    {clients.map((c) => (
                      <article
                        key={c.id}
                        className={`deal-card ${dragId === c.id ? 'dragging' : ''}`}
                        draggable={canMove && (!c.owner || c.owner.id === user?.id || user?.role === 'ADMIN')}
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', c.id);
                          e.dataTransfer.effectAllowed = 'move';
                          setDragId(c.id);
                        }}
                        onDragEnd={() => {
                          setDragId(null);
                          setOverStage(null);
                        }}
                        onClick={() => card.open(c.id)}
                        tabIndex={0}
                        onKeyDown={(e) => e.key === 'Enter' && card.open(c.id)}
                      >
                        <div className="row-between" style={{ gap: 8, alignItems: 'flex-start' }}>
                          <div style={{ minWidth: 0 }}>
                            <div className="deal-name ellipsis">{c.name}</div>
                            <div className="small muted num">{formatPhone(c.phone)}</div>
                          </div>
                          {c.owner ? (
                            <span className="avatar avatar-xs" title={c.owner.name}>
                              {initials(c.owner.name)}
                            </span>
                          ) : (
                            <span className="avatar avatar-xs avatar-empty" title={t('client.unassigned')}>
                              <UserPlus size={12} />
                            </span>
                          )}
                        </div>
                        {listFields.map((f) => {
                          const v = formatFieldValue(f, c.fields[f.id], t('common.yes'));
                          return v !== '—' ? (
                            <div key={f.id} className="small deal-field ellipsis">
                              <span className="muted">{tn(f.label)}:</span> {v}
                            </div>
                          ) : null;
                        })}
                        {stage.kind === 'WON' && c.purchaseTotal > 0 && <div className="small num" style={{ fontWeight: 600, color: 'var(--color-success)' }}>{formatMoney(c.purchaseTotal)}</div>}
                        <div className="deal-foot">
                          {c.source && (
                            <span className="source-tag small">
                              <span className="source-dot" style={{ background: c.source.color }} />
                              {tn(c.source.name)}
                            </span>
                          )}
                          <span className="small muted" title={t('client.inStage')}>
                            {t('pipeline.daysShort', { count: daysSince(c.stageChangedAt) })}
                          </span>
                        </div>
                        {c.nextTask && stage.kind === 'OPEN' && (
                          <div className={`deal-task small ${c.overdue ? 'overdue' : ''}`}>
                            <AlarmClock size={13} />
                            <span className="ellipsis">
                              {formatDateTime(c.nextTask.dueAt)} · {c.nextTask.title}
                            </span>
                          </div>
                        )}
                        {!c.nextTask && stage.kind === 'OPEN' && <div className="deal-task small no-task">{t('pipeline.noTask')}</div>}
                      </article>
                    ))}
                    {!clients.length && <div className="board-empty small muted">{canMove ? t('pipeline.dropHere') : t('pipeline.empty')}</div>}
                    {total > clients.length && <div className="small muted" style={{ textAlign: 'center' }}>{t('pipeline.more', { count: total - clients.length })}</div>}
                  </div>
                </section>
              );
            })}
      </div>

      <MoveStageModal
        open={!!pending}
        onClose={() => setPending(null)}
        clientId={pending?.client.id ?? ''}
        clientName={pending?.client.name ?? ''}
        target={pending?.stage ?? null}
        suggestedProduct={modelField && pending ? String(pending.client.fields[modelField.id] ?? '') : ''}
        onDone={() => {
          reload();
          card.bump();
        }}
      />
    </div>
  );
}
