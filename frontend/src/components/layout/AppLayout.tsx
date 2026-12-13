import { useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { BookOpen, Menu, Moon, Sun, UserPlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Logo, Sidebar } from '../ui/Sidebar';
import { ClientCardProvider, useClientCard } from '../../hooks/useClientCard';
import { useAuth } from '../../hooks/useAuth';
import { usePermissions } from '../../hooks/usePermissions';
import { useTheme } from '../../hooks/useTheme';
import { ClientFormModal } from '../client/ClientFormModal';
import { NotificationBell } from './NotificationBell';
import './layout.css';

export function AppLayout() {
  const [open, setOpen] = useState(false);
  return (
    <ClientCardProvider>
      <div className="app-shell">
        <Sidebar open={open} onClose={() => setOpen(false)} />
        <div className="app-main">
          <Topbar onMenu={() => setOpen(true)} />
          <main className="app-content">
            <Outlet />
          </main>
        </div>
      </div>
    </ClientCardProvider>
  );
}

/** Ар бир барактын үстүндөгү тилке: эскертүүлөр жана «Жаңы кардар» баскычы ар дайым колдун астында */
function Topbar({ onMenu }: { onMenu: () => void }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { can } = usePermissions();
  const card = useClientCard();
  const { theme, toggle } = useTheme();
  const [newOpen, setNewOpen] = useState(false);
  // Воронканын бетинде турса, жаңы кардар ошол воронкага түшөт
  const currentPipeline = useLocation().pathname.match(/^\/pipeline\/([^/]+)/)?.[1] ?? null;

  return (
    <header className="app-topbar">
      <button className="btn btn-ghost btn-icon topbar-menu" onClick={onMenu} aria-label={t('nav.menu')}>
        <Menu size={22} />
      </button>
      <div className="topbar-logo">
        <Logo compact />
      </div>
      <div className="grow" />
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
        <button className="btn btn-primary topbar-new" onClick={() => setNewOpen(true)} title={t('nav.newClient')}>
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
