import { Suspense, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { BookOpen, Menu, Moon, PanelLeftClose, PanelLeftOpen, Sun, UserPlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Loader } from '../ui/Loader';
import { Logo, Sidebar } from '../ui/Sidebar';
import { ClientCardProvider, useClientCard } from '../../hooks/useClientCard';
import { useAuth } from '../../hooks/useAuth';
import { usePermissions } from '../../hooks/usePermissions';
import { ShiftProvider, useShift } from '../../hooks/useShift';
import { useTheme } from '../../hooks/useTheme';
import { ClientFormModal } from '../client/ClientFormModal';
import { ShiftBanner, ShiftChip } from '../shift/ShiftStatus';
import { NotificationBell } from './NotificationBell';
import './layout.css';

export function AppLayout() {
  const [open, setOpen] = useState(false);
  // Компьютерде менюну белгилер гана калган ичке тилкеге жыйнап коюуга болот; тандоо эсте калат
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('sidebar') === 'collapsed');
  const toggleCollapsed = () =>
    setCollapsed((c) => {
      localStorage.setItem('sidebar', c ? 'open' : 'collapsed');
      return !c;
    });
  return (
    <ShiftProvider>
    <ClientCardProvider>
      <div className={`app-shell ${collapsed ? 'collapsed' : ''}`}>
        <Sidebar open={open} collapsed={collapsed} onClose={() => setOpen(false)} />
        <div className="app-main">
          <Topbar onMenu={() => setOpen(true)} collapsed={collapsed} onCollapse={toggleCollapsed} />
          <main className="app-content">
            <ShiftBanner />
            {/* Жаңы бет жүктөлүп жатканда меню ордунда калат */}
            <Suspense fallback={<Loader />}>
              <Outlet />
            </Suspense>
          </main>
        </div>
      </div>
    </ClientCardProvider>
    </ShiftProvider>
  );
}

/** Ар бир барактын үстүндөгү тилке: эскертүүлөр жана «Жаңы кардар» баскычы ар дайым колдун астында */
function Topbar({ onMenu, collapsed, onCollapse }: { onMenu: () => void; collapsed: boolean; onCollapse: () => void }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { can } = usePermissions();
  const card = useClientCard();
  const { ensure } = useShift();
  const { theme, toggle } = useTheme();
  const [newOpen, setNewOpen] = useState(false);
  // Воронканын бетинде турса, жаңы кардар ошол воронкага түшөт
  const currentPipeline = useLocation().pathname.match(/^\/pipeline\/([^/]+)/)?.[1] ?? null;

  return (
    <header className="app-topbar">
      <button className="btn btn-ghost btn-icon topbar-menu" onClick={onMenu} aria-label={t('nav.menu')}>
        <Menu size={22} />
      </button>
      <button
        className="btn btn-ghost btn-icon topbar-collapse"
        onClick={onCollapse}
        title={t(collapsed ? 'nav.expandMenu' : 'nav.collapseMenu')}
        aria-label={t(collapsed ? 'nav.expandMenu' : 'nav.collapseMenu')}
        aria-expanded={!collapsed}
      >
        {collapsed ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}
      </button>
      <div className="topbar-logo">
        <Logo compact />
      </div>
      <div className="grow" />
      <ShiftChip />
      <Link to="/guide" className="btn btn-ghost btn-icon" title={t('landing.guide')} aria-label={t('landing.guide')}>
        <BookOpen size={20} />
      </Link>
      <button
        className="btn btn-ghost btn-icon"
        onClick={toggle}
        title={t(theme === 'dark' ? 'nav.themeLight' : 'nav.themeDark')}
        aria-label={t(theme === 'dark' ? 'nav.themeLight' : 'nav.themeDark')}
      >
        {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
      </button>
      <NotificationBell />
      {can('clients.create') && (
        <button className="btn btn-primary topbar-new" onClick={() => ensure(() => setNewOpen(true))} title={t('nav.newClient')}>
          <UserPlus size={18} />
          <span>{t('nav.newClient')}</span>
        </button>
      )}
      <ClientFormModal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        defaultPipelineId={currentPipeline}
        onSaved={(c) => {
          card.bump();
          if (user?.role !== 'REGISTRAR') card.open(c.id);
        }}
      />
    </header>
  );
}
