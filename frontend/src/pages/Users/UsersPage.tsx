import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowRightLeft, Ban, Briefcase, ClipboardPen, Crown, LockOpen, Pencil, Plus, Search, ShieldCheck, UserCheck, Users } from 'lucide-react';
import { settingsApi } from '../../services';
import { fieldErrors } from '../../services/api';
import { useAsync } from '../../hooks/useAsync';
import { useAuth } from '../../hooks/useAuth';
import { useReference } from '../../hooks/useReference';
import { useToast } from '../../hooks/useToast';
import { Field } from '../../components/ui/Form';
import { DataTable } from '../../components/ui/DataTable';
import { Modal, ConfirmDialog } from '../../components/ui/Modal';
import { Drawer } from '../../components/ui/Drawer';
import { Badge, type Tone } from '../../components/ui/Badge';
import { KpiCard } from '../../components/ui/KpiCard';
import { Skeleton } from '../../components/ui/Skeleton';
import { formatDate, formatDateTime, formatNumber, initials } from '../../utils/format';
import type { Role, StaffUser, StaffUserWithStats } from '../../utils/types';
import './UsersPage.css';

const ROLES: Role[] = ['ADMIN', 'SELLER', 'REGISTRAR'];
const ROLE_TONE: Record<Role, Tone> = { ADMIN: 'brand', SELLER: 'success', REGISTRAR: 'info' };
const ROLE_ICON = { ADMIN: Crown, SELLER: Briefcase, REGISTRAR: ClipboardPen } as const;

const isLocked = (u: StaffUser) => !!u.lockedUntil && new Date(u.lockedUntil) > new Date();

export default function UsersPage() {
  const { t } = useTranslation();
  const { user: me } = useAuth();
  const { reload: reloadRef } = useReference();
  const { data, loading, reload } = useAsync(() => settingsApi.users(), []);
  const [q, setQ] = useState('');
  const [role, setRole] = useState<Role | ''>('');
  const [showBlocked, setShowBlocked] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Partial<StaffUser> | null>(null);

  const users = data ?? [];
  const selected = users.find((u) => u.id === selectedId) ?? null;
  const active = users.filter((u) => u.isActive);
  const blockedCount = users.length - active.length;

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return users.filter(
      (u) =>
        (showBlocked || u.isActive) &&
        (!role || u.role === role) &&
        (!term || u.name.toLowerCase().includes(term) || u.username.includes(term)),
    );
  }, [users, q, role, showBlocked]);

  const refresh = () => {
    reload();
    reloadRef();
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>{t('users.title')}</h1>
          <p className="page-subtitle">{t('users.subtitle')}</p>
        </div>
        <button className="btn btn-primary" onClick={() => setEditing({})}>
          <Plus size={18} /> {t('users.add')}
        </button>
      </div>

      <div className="kpi-grid">
        <KpiCard
          label={t('users.kpiActive')}
          value={formatNumber(active.length)}
          icon={<Users size={20} />}
          loading={loading && !data}
          hint={blockedCount > 0 ? `${t('users.kpiBlocked')}: ${blockedCount}` : undefined}
        />
        {ROLES.map((r) => {
          const Icon = ROLE_ICON[r];
          return (
            <KpiCard
              key={r}
              label={t(`roles.${r}`)}
              value={formatNumber(active.filter((u) => u.role === r).length)}
              icon={<Icon size={20} />}
              tone={r === 'ADMIN' ? 'brand' : r === 'SELLER' ? 'success' : 'warning'}
              loading={loading && !data}
            />
          );
        })}
      </div>

      <section className="card">
        <div className="card-body users-toolbar">
          <div className="toolbar">
            <div className="input-icon">
              <Search size={18} />
              <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('users.searchPlaceholder')} />
            </div>
            <div className="chips">
              <button className={`chip ${role === '' ? 'active' : ''}`} onClick={() => setRole('')}>
                {t('users.allRoles')}
              </button>
              {ROLES.map((r) => (
                <button key={r} className={`chip ${role === r ? 'active' : ''}`} onClick={() => setRole(r)}>
                  {t(`roles.${r}`)}
                </button>
              ))}
            </div>
            {blockedCount > 0 && (
              <label className="checkbox">
                <input type="checkbox" checked={showBlocked} onChange={(e) => setShowBlocked(e.target.checked)} /> {t('users.showBlocked')} ({blockedCount})
              </label>
            )}
          </div>
        </div>
        <DataTable
          rows={rows}
          loading={loading && !data}
          rowKey={(u) => u.id}
          onRowClick={(u) => setSelectedId(u.id)}
          selectedKey={selectedId}
          columns={[
            {
              key: 'user',
              header: t('users.user'),
              render: (u) => (
                <div className="row" style={{ gap: 12 }}>
                  <span className={`avatar ${u.isActive ? '' : 'avatar-off'}`}>{initials(u.name)}</span>
                  <div style={{ minWidth: 0 }}>
                    <div className="row" style={{ gap: 6 }}>
                      <strong style={{ fontWeight: 500 }}>{u.name}</strong>
                      {u.id === me?.id && <Badge tone="neutral">{t('users.you')}</Badge>}
                    </div>
                    <div className="small muted">@{u.username}{u.email ? ` · ${u.email}` : ''}</div>
                  </div>
                </div>
              ),
            },
            { key: 'role', header: t('settings.role'), render: (u) => <Badge tone={ROLE_TONE[u.role]}>{t(`roles.${u.role}`)}</Badge> },
            { key: 'load', header: t('users.load'), render: (u) => <LoadCell u={u} /> },
            {
              key: 'month',
              header: t('users.thisMonth'),
              align: 'right',
              render: (u) => (
                <span className="num">
                  {u.role === 'REGISTRAR' ? (
                    <span title={t('users.registeredMonth')}>{u.stats.registeredThisMonth}</span>
                  ) : (
                    <span title={t('users.wonMonth')}>{u.stats.wonThisMonth}</span>
                  )}
                </span>
              ),
            },
            {
              key: 'last',
              header: t('users.lastLogin'),
              render: (u) => <span className="small num">{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : <span className="muted">{t('users.never')}</span>}</span>,
            },
            { key: 'status', header: t('common.status'), render: (u) => <StatusBadges u={u} /> },
          ]}
        />
      </section>

      <section className="card">
        <div className="card-header">
          <span className="card-title">{t('users.rolesTitle')}</span>
        </div>
        <div className="card-body">
          <div className="role-cards">
            {ROLES.map((r) => (
              <div key={r} className="role-card">
                <div className="row" style={{ gap: 8 }}>
                  <ShieldCheck size={18} />
                  <strong>{t(`roles.${r}`)}</strong>
                </div>
                <p className="small muted">{t(`roleHint.${r}`)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <UserDrawer
        user={selected}
        users={users}
        isMe={selected?.id === me?.id}
        onClose={() => setSelectedId(null)}
        onEdit={(u) => setEditing(u)}
        onChanged={refresh}
      />
      <UserFormModal
        editing={editing}
        onClose={() => setEditing(null)}
        onSaved={(u) => {
          setEditing(null);
          refresh();
          if (u) setSelectedId(u.id);
        }}
      />
    </div>
  );
}

function LoadCell({ u }: { u: StaffUserWithStats }) {
  const { t } = useTranslation();
  if (u.role === 'REGISTRAR') return <span className="muted small">—</span>;
  return (
    <div className="small">
      <div>
        <span className="num">{u.stats.openClients}</span> <span className="muted">{t('users.openClients').toLowerCase()}</span>
      </div>
      <div>
        <span className="num">{u.stats.openTasks}</span> <span className="muted">{t('users.openTasks').toLowerCase()}</span>
        {u.stats.overdueTasks > 0 && (
          <span className="overdue-text">
            {' '}
            · {u.stats.overdueTasks} {t('users.overdueTasks').toLowerCase()}
          </span>
        )}
      </div>
    </div>
  );
}

function StatusBadges({ u }: { u: StaffUser }) {
  const { t } = useTranslation();
  return (
    <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
      <Badge tone={u.isActive ? 'success' : 'neutral'} dot>
        {u.isActive ? t('users.active') : t('users.blocked')}
      </Badge>
      {isLocked(u) && <Badge tone="danger">{t('users.locked')}</Badge>}
      {u.isOwner && (
        <Badge tone="info">
          <Crown size={12} /> {t('users.owner')}
        </Badge>
      )}
      {u.isDemo && <Badge tone="warning">{t('users.demo')}</Badge>}
    </div>
  );
}

function UserDrawer({
  user,
  users,
  isMe,
  onClose,
  onEdit,
  onChanged,
}: {
  user: StaffUserWithStats | null;
  users: StaffUserWithStats[];
  isMe: boolean;
  onClose: () => void;
  onEdit: (u: StaffUser) => void;
  onChanged: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const userId = user?.id;
  const { data: audit, loading: auditLoading, reload: reloadAudit } = useAsync(
    () => (userId ? settingsApi.audit({ page: 1, pageSize: 12, userId }) : Promise.resolve(null)),
    [userId],
  );
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!user) return null;
  const s = user.stats;
  const canTransfer = s.openClients + s.openTasks > 0;
  // Башкы админди өзүнөн башка эч ким өзгөртө албайт (сервер да текшерет)
  const protectedOwner = user.isOwner && !isMe;

  const run = async (fn: () => Promise<unknown>, message: string) => {
    setBusy(true);
    try {
      await fn();
      toast.success(message);
      onChanged();
      reloadAudit();
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer
      open
      onClose={onClose}
      width={520}
      title={user.name}
      subtitle={`@${user.username}`}
      footer={
        <div className="row users-actions">
          {protectedOwner ? (
            <span className="small muted">{t('users.ownerHint')}</span>
          ) : (
            <button className="btn btn-secondary" onClick={() => onEdit(user)}>
              <Pencil size={16} /> {t('common.edit')}
            </button>
          )}
          {canTransfer && (
            <button className="btn btn-secondary" onClick={() => setTransferOpen(true)}>
              <ArrowRightLeft size={16} /> {t('users.transfer')}
            </button>
          )}
          {isLocked(user) && (
            <button className="btn btn-secondary" disabled={busy} onClick={() => run(() => settingsApi.unlockUser(user.id), t('users.unlocked'))}>
              <LockOpen size={16} /> {t('users.unlock')}
            </button>
          )}
          {!isMe &&
            !protectedOwner &&
            (user.isActive ? (
              <button className="btn btn-danger" onClick={() => setConfirmBlock(true)}>
                <Ban size={16} /> {t('users.block')}
              </button>
            ) : (
              <button className="btn btn-secondary" disabled={busy} onClick={() => run(() => settingsApi.updateUser(user.id, { isActive: true }), t('common.saved'))}>
                <UserCheck size={16} /> {t('users.unblock')}
              </button>
            ))}
        </div>
      }
    >
      <div className="users-drawer">
        <div className="row" style={{ gap: 14 }}>
          <span className={`avatar avatar-lg ${user.isActive ? '' : 'avatar-off'}`}>{initials(user.name)}</span>
          <div className="stack" style={{ gap: 6 }}>
            <Badge tone={ROLE_TONE[user.role]}>{t(`roles.${user.role}`)}</Badge>
            <StatusBadges u={user} />
          </div>
        </div>

        <div>
          <div className="section-title">{t('users.stats')}</div>
          <div className="users-stats">
            {user.role !== 'REGISTRAR' && (
              <>
                <Stat label={t('users.openClients')} value={s.openClients} />
                <Stat label={t('users.wonMonth')} value={s.wonThisMonth} />
                <Stat label={t('users.openTasks')} value={s.openTasks} />
                <Stat label={t('users.overdueTasks')} value={s.overdueTasks} danger={s.overdueTasks > 0} />
              </>
            )}
            <Stat label={t('users.registeredMonth')} value={s.registeredThisMonth} />
          </div>
        </div>

        <div>
          <div className="section-title">{t('users.info')}</div>
          <dl className="dl" style={{ marginTop: 10 }}>
            <dt>{t('settings.username')}</dt>
            <dd>@{user.username}</dd>
            <dt>{t('users.googleEmail')}</dt>
            <dd>{user.email ?? '—'}</dd>
            <dt>{t('common.phone')}</dt>
            <dd>{user.phone ?? '—'}</dd>
            <dt>{t('users.createdAt')}</dt>
            <dd className="num">{formatDate(user.createdAt)}</dd>
            <dt>{t('users.lastLogin')}</dt>
            <dd className="num">{user.lastLoginAt ? formatDateTime(user.lastLoginAt) : t('users.never')}</dd>
            <dt>{t('users.lastAction')}</dt>
            <dd className="num">{s.lastActionAt ? formatDateTime(s.lastActionAt) : '—'}</dd>
          </dl>
        </div>

        <div>
          <div className="section-title">{t('users.recent')}</div>
          {auditLoading && !audit ? (
            <Skeleton count={4} style={{ marginTop: 10 }} />
          ) : !audit?.items.length ? (
            <p className="small muted" style={{ marginTop: 10 }}>
              {t('users.noActions')}
            </p>
          ) : (
            <ul className="users-audit">
              {audit.items.map((a) => (
                <li key={a.id}>
                  <span>{t(`auditAction.${a.action}`, { defaultValue: a.action })}</span>
                  <span className="small muted num">{formatDateTime(a.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmBlock}
        onClose={() => setConfirmBlock(false)}
        danger
        loading={busy}
        title={t('users.blockTitle')}
        text={t('users.blockText', { name: user.name })}
        confirmText={t('users.block')}
        onConfirm={async () => {
          await run(() => settingsApi.updateUser(user.id, { isActive: false }), t('common.saved'));
          setConfirmBlock(false);
        }}
      />
      <TransferModal open={transferOpen} user={user} users={users} onClose={() => setTransferOpen(false)} onDone={() => { setTransferOpen(false); onChanged(); reloadAudit(); }} />
    </Drawer>
  );
}

function Stat({ label, value, danger }: { label: string; value: number; danger?: boolean }) {
  return (
    <div className="users-stat">
      <span className={`users-stat-value num ${danger ? 'overdue-text' : ''}`}>{formatNumber(value)}</span>
      <span className="small muted">{label}</span>
    </div>
  );
}

function TransferModal({
  open,
  user,
  users,
  onClose,
  onDone,
}: {
  open: boolean;
  user: StaffUserWithStats;
  users: StaffUserWithStats[];
  onClose: () => void;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const targets = users.filter((u) => u.id !== user.id && u.isActive && (u.role === 'SELLER' || u.role === 'ADMIN'));
  const [to, setTo] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setTo('');
  }, [open]);

  const submit = async () => {
    if (!to) return;
    setSaving(true);
    try {
      const r = await settingsApi.transferClients(user.id, to);
      toast.success(r.clients + r.tasks > 0 ? t('users.transferDone', r) : t('users.nothingToTransfer'));
      onDone();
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
      title={t('users.transferTitle')}
      width={480}
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={!to || saving}>
            {t('users.transfer')}
          </button>
        </>
      }
    >
      <div className="stack" style={{ gap: 16 }}>
        <p className="small">{t('users.transferText', { name: user.name, clients: user.stats.openClients, tasks: user.stats.openTasks })}</p>
        <Field label={t('users.transferTo')}>
          <select className="select" value={to} onChange={(e) => setTo(e.target.value)} autoFocus>
            <option value="">{t('common.select')}</option>
            {targets.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} · {t(`roles.${u.role}`)} ({u.stats.openClients})
              </option>
            ))}
          </select>
        </Field>
      </div>
    </Modal>
  );
}

/** kgtube004@gmail.com → kgtube004 (логинге уруксат берилген белгилер гана) */
const usernameFrom = (email: string) => email.split('@')[0].toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 50);

function UserFormModal({ editing, onClose, onSaved }: { editing: Partial<StaffUser> | null; onClose: () => void; onSaved: (u?: StaffUser) => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [form, setForm] = useState({ name: '', username: '', email: '', password: '', role: 'SELLER' as Role, phone: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const isEdit = !!editing?.id;

  useEffect(() => {
    if (!editing) return;
    setErrors({});
    setForm({ name: editing.name ?? '', username: editing.username ?? '', email: editing.email ?? '', password: '', role: editing.role ?? 'SELLER', phone: editing.phone ?? '' });
  }, [editing]);

  const save = async () => {
    setErrors({});
    setSaving(true);
    try {
      let u: StaffUser;
      if (editing?.id) {
        u = await settingsApi.updateUser(editing.id, { name: form.name, role: form.role, phone: form.phone || null, email: form.email.trim() || null, ...(form.password ? { password: form.password } : {}) });
      } else {
        u = await settingsApi.createUser({
          name: form.name,
          username: form.username,
          role: form.role,
          phone: form.phone || null,
          ...(form.email.trim() ? { email: form.email.trim() } : {}),
          ...(form.password ? { password: form.password } : {}),
        });
      }
      toast.success(t('common.saved'));
      onSaved(isEdit ? undefined : u);
    } catch (e) {
      setErrors(fieldErrors(e));
      toast.error(e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={!!editing}
      onClose={onClose}
      title={isEdit ? t('users.edit') : t('users.add')}
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button className="btn btn-primary" onClick={save} disabled={saving}>
            {t('common.save')}
          </button>
        </>
      }
    >
      <div className="form-grid">
        <Field label={t('common.name')} error={errors.name} className="span-2">
          <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
        </Field>
        <Field label={t('users.googleEmail')} error={errors.email} className="span-2" hint={t('users.googleEmailHint')}>
          <input
            className="input"
            type="email"
            value={form.email}
            autoComplete="off"
            placeholder="name@gmail.com"
            onChange={(e) => {
              const email = e.target.value;
              // Жаңы колдонуучуда логин бош болсо, email'ден толтурабыз
              const auto = !isEdit && (!form.username || form.username === usernameFrom(form.email));
              setForm({ ...form, email, ...(auto ? { username: usernameFrom(email) } : {}) });
            }}
          />
        </Field>
        <Field label={t('settings.username')} error={errors.username}>
          <input className="input" value={form.username} disabled={isEdit} autoComplete="off" onChange={(e) => setForm({ ...form, username: e.target.value })} />
        </Field>
        <Field
          label={isEdit ? t('settings.newPassword') : t('settings.password')}
          error={errors.password}
          hint={isEdit ? t('settings.resetPasswordHint') : form.email.trim() ? t('users.passwordOptionalHint') : t('settings.passwordHint')}
        >
          <input className="input" type="password" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </Field>
        <Field label={t('settings.role')} className="span-2" hint={isEdit ? t('users.roleChangeHint') : undefined}>
          <div className="role-picker">
            {ROLES.map((r) => {
              const Icon = ROLE_ICON[r];
              return (
                <button key={r} type="button" className={`role-option ${form.role === r ? 'active' : ''}`} onClick={() => setForm({ ...form, role: r })}>
                  <span className="row" style={{ gap: 8 }}>
                    <Icon size={18} />
                    <strong>{t(`roles.${r}`)}</strong>
                  </span>
                  <span className="small muted">{t(`roleHint.${r}`)}</span>
                </button>
              );
            })}
          </div>
        </Field>
        <Field label={t('common.phone')} error={errors.phone} className="span-2">
          <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+996" />
        </Field>
      </div>
    </Modal>
  );
}
