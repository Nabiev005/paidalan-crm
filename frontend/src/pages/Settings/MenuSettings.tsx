import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowDown, ArrowUp, Columns3, Eye, EyeOff, FilePlus2, Lock, RotateCcw } from 'lucide-react';
import { settingsApi } from '../../services';
import { useReference } from '../../hooks/useReference';
import { useMenuPages, type MenuPage } from '../../hooks/useMenu';
import { useToast } from '../../hooks/useToast';
import { newWidget } from '../../components/widgets/catalog';
import type { Role } from '../../utils/types';

const ROLES: Role[] = ['ADMIN', 'SELLER', 'REGISTRAR'];

/** Меню: беттердин аты, ирети, жашырылышы жана кайсы ролдор көрөрү */
export function MenuSettings({ onAddPipeline }: { onAddPipeline: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const { reload, layout } = useReference();
  const pages = useMenuPages();
  const [rows, setRows] = useState<MenuPage[]>(pages);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  // Сакталбаган өзгөртүү жок болсо — жаңы маалыматты алабыз
  useEffect(() => {
    if (!dirty) setRows(pages);
  }, [pages, dirty]);

  const change = (key: string, patch: Partial<MenuPage>) => {
    setRows((list) => list.map((r) => (r.key === key ? { ...r, ...patch } : r)));
    setDirty(true);
  };
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= rows.length) return;
    const next = [...rows];
    [next[i], next[j]] = [next[j], next[i]];
    setRows(next);
    setDirty(true);
  };
  const toggleRole = (row: MenuPage, role: Role) => {
    const roles = row.roles.includes(role) ? row.roles.filter((r) => r !== role) : [...row.roles, role];
    change(row.key, { roles: ROLES.filter((r) => roles.includes(r)) });
  };

  const run = async (fn: () => Promise<unknown>, done = t('common.saved')) => {
    setSaving(true);
    try {
      await fn();
      setDirty(false);
      await reload();
      toast.success(done);
    } catch (e) {
      toast.error(e);
    } finally {
      setSaving(false);
    }
  };

  const save = () =>
    run(() =>
      settingsApi.saveMenu(
        rows.map((r) => ({ key: r.key, label: r.label.trim() && r.label.trim() !== r.defaultLabel ? r.label.trim() : null, hidden: r.hidden, roles: r.roles })),
      ),
    );

  const addReport = async () => {
    setSaving(true);
    try {
      const created = await settingsApi.createReportPage({
        name: t('report.newName'),
        filters: {},
        widgets: [newWidget('kpi_newClients'), newWidget('kpi_sales'), newWidget('kpi_revenue'), newWidget('kpi_conversion'), newWidget('trend_newClients')],
      });
      await reload();
      toast.success(t('report.created'));
      navigate(`/r/${created.id}`);
    } catch (e) {
      toast.error(e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="card">
      <div className="card-header" style={{ alignItems: 'flex-start' }}>
        <div>
          <div className="card-title">{t('settings.menuTitle')}</div>
          <p className="small muted" style={{ marginTop: 4, maxWidth: 620 }}>{t('settings.menuHint')}</p>
        </div>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-secondary btn-sm" onClick={onAddPipeline} disabled={saving}>
            <Columns3 size={16} /> {t('settings.addPipeline')}
          </button>
          <button className="btn btn-secondary btn-sm" onClick={addReport} disabled={saving}>
            <FilePlus2 size={16} /> {t('report.add')}
          </button>
        </div>
      </div>
      <div className="card-body">
        <ul className="menu-list">
          {rows.map((row, i) => {
            const Icon = row.icon;
            return (
              <li key={row.key} className={`menu-row ${row.hidden ? 'hidden-page' : ''}`}>
                <div className="settings-order">
                  <button className="btn btn-ghost btn-icon btn-sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label={t('settings.moveUp')}>
                    <ArrowUp size={16} />
                  </button>
                  <button className="btn btn-ghost btn-icon btn-sm" disabled={i === rows.length - 1} onClick={() => move(i, 1)} aria-label={t('settings.moveDown')}>
                    <ArrowDown size={16} />
                  </button>
                </div>
                <span className="menu-icon" title={t(`settings.menuKind.${row.kind}`)}>
                  <Icon size={18} />
                </span>
                <input
                  className="input"
                  value={row.label}
                  placeholder={row.defaultLabel}
                  maxLength={40}
                  onChange={(e) => change(row.key, { label: e.target.value })}
                  aria-label={t('settings.menuLabel', { name: row.defaultLabel })}
                />
                <div className="menu-roles" role="group" aria-label={t('settings.menuRoles')}>
                  {ROLES.filter((r) => row.allowedRoles.includes(r)).map((role) => {
                    const locked = row.lockedRoles.includes(role);
                    const on = row.roles.includes(role);
                    return (
                      <label key={role} className={`${on ? 'on' : ''} ${locked ? 'locked' : ''}`} title={locked ? t('settings.menuLocked') : undefined}>
                        <input type="checkbox" checked={on} disabled={locked} onChange={() => toggleRole(row, role)} />
                        {t(`roles.${role}`)}
                      </label>
                    );
                  })}
                </div>
                {row.lockedRoles.length ? (
                  <span className="btn btn-ghost btn-icon btn-sm" title={t('settings.menuLocked')} aria-label={t('settings.menuLocked')}>
                    <Lock size={16} />
                  </span>
                ) : (
                  <button
                    className="btn btn-ghost btn-icon btn-sm"
                    onClick={() => change(row.key, { hidden: !row.hidden })}
                    aria-pressed={row.hidden}
                    aria-label={row.hidden ? t('settings.menuShow') : t('settings.menuHide')}
                    title={row.hidden ? t('settings.menuShow') : t('settings.menuHide')}
                  >
                    {row.hidden ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        <div className="menu-toolbar">
          <button className="btn btn-ghost btn-sm" onClick={() => run(() => settingsApi.resetMenu(), t('settings.menuResetDone'))} disabled={saving || (!layout.menu && !dirty)}>
            <RotateCcw size={16} /> {t('settings.menuReset')}
          </button>
          <div className="row" style={{ gap: 8 }}>
            {dirty && (
              <button className="btn btn-secondary" onClick={() => { setDirty(false); setRows(pages); }} disabled={saving}>
                {t('common.cancel')}
              </button>
            )}
            <button className="btn btn-primary" onClick={save} disabled={saving || !dirty}>
              {t('common.save')}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
