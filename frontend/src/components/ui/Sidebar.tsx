import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LogOut, Laptop, X, KeyRound } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useMenu } from '../../hooks/useMenu';
import { setLanguage } from '../../i18n';
import { initials } from '../../utils/format';
import { ChangePasswordModal } from '../ChangePasswordModal';

export function Logo({ compact }: { compact?: boolean }) {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  return (
    <div className="logo">
      {!failed ? (
        <img src="/logo.png" alt={t('app.name')} onError={() => setFailed(true)} />
      ) : (
        <span className="logo-fallback">
          <span className="logo-mark">
            <Laptop size={18} />
          </span>
          {!compact && (
            <span>
              <strong>Paidalan</strong> Techno
            </span>
          )}
        </span>
      )}
    </div>
  );
}

export function Sidebar({ open, collapsed = false, onClose }: { open: boolean; collapsed?: boolean; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const { user, logout } = useAuth();
  const { visible } = useMenu();
  const [pwOpen, setPwOpen] = useState(false);
  if (!user) return null;

  return (
    <>
      {open && <div className="overlay sidebar-overlay" onClick={onClose} />}
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="sidebar-top">
          <Logo />
          <img className="logo-mini" src="/favicon.png" alt={t('app.name')} width={36} height={36} />
          <button className="btn btn-ghost btn-icon btn-sm sidebar-close" onClick={onClose} aria-label={t('common.close')}>
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label={t('nav.menu')}>
          {visible.map((item) => (
            <NavLink key={item.key} to={item.path} end={item.path === '/'} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={onClose} title={collapsed ? item.label : undefined}>
              <item.icon size={20} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-user">
          <div className="lang-switch" role="group" aria-label={t('nav.language')}>
            {(['ky', 'ru'] as const).map((l) => (
              <button key={l} className={i18n.language === l ? 'active' : ''} onClick={() => setLanguage(l)}>
                {l === 'ky' ? 'KG' : 'RU'}
              </button>
            ))}
          </div>
          <div className="user-card">
            <div className="avatar" title={collapsed ? user.name : undefined}>{initials(user.name)}</div>
            <div className="grow">
              <div className="ellipsis" style={{ fontWeight: 600 }}>{user.name}</div>
              <div className="small muted">{t(`roles.${user.role}`)}</div>
            </div>
            <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setPwOpen(true)} title={t('nav.changePassword')} aria-label={t('nav.changePassword')}>
              <KeyRound size={18} />
            </button>
            <button className="btn btn-ghost btn-icon btn-sm" onClick={logout} title={t('nav.logout')} aria-label={t('nav.logout')}>
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </aside>
      <ChangePasswordModal open={pwOpen} onClose={() => setPwOpen(false)} />
    </>
  );
}
