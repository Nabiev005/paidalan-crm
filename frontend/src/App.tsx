import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from './hooks/useAuth';
import { useMenu } from './hooks/useMenu';
import { useReference } from './hooks/useReference';
import { AppLayout } from './components/layout/AppLayout';
import { EmptyState } from './components/ui/EmptyState';
import { Skeleton } from './components/ui/Skeleton';
import LoginPage from './pages/Login/LoginPage';

const DashboardPage = lazy(() => import('./pages/Dashboard/DashboardPage'));
const PipelinePage = lazy(() => import('./pages/Pipeline/PipelinePage'));
const ClientsPage = lazy(() => import('./pages/Clients/ClientsPage'));
const PurchasedPage = lazy(() => import('./pages/Purchased/PurchasedPage'));
const TasksPage = lazy(() => import('./pages/Tasks/TasksPage'));
const ReportsPage = lazy(() => import('./pages/Reports/ReportsPage'));
const BasePage = lazy(() => import('./pages/Base/BasePage'));
const CashPage = lazy(() => import('./pages/Cash/CashPage'));
const SummaryPage = lazy(() => import('./pages/Summary/SummaryPage'));
const SettingsPage = lazy(() => import('./pages/Settings/SettingsPage'));
const UsersPage = lazy(() => import('./pages/Users/UsersPage'));
const LandingPage = lazy(() => import('./pages/Landing/LandingPage'));
const PrivacyPage = lazy(() => import('./pages/Privacy/PrivacyPage'));
const ReportPageView = lazy(() => import('./pages/ReportPage/ReportPageView'));

function FullPageLoader() {
  return (
    <div style={{ padding: 32, maxWidth: 480 }}>
      <Skeleton height={20} count={4} />
    </div>
  );
}

function Forbidden() {
  const { t } = useTranslation();
  return <EmptyState icon={<ShieldAlert size={26} />} title={t('errors.forbidden')} />;
}

/**
 * Бет менюда бул колдонуучуга көрүнсө гана ачылат (укук + админдин меню жөндөөсү).
 * pageKey функция болсо — URL параметринен эсептелет (мисалы, pipeline:<id>).
 */
function Guard({ page, children }: { page: string | ((id: string) => string); children: ReactNode }) {
  const { loaded } = useReference();
  const { canOpen } = useMenu();
  const params = useParams();
  const key = typeof page === 'function' ? page(params.id ?? '') : page;
  if (!loaded) return <FullPageLoader />;
  if (!canOpen(key)) return <Forbidden />;
  return <>{children}</>;
}

/** Башкы бет жашырылса же ролго жабык болсо — менюдагы биринчи бетке */
function HomeRedirect() {
  const { loaded } = useReference();
  const { canOpen, visible } = useMenu();
  if (!loaded) return <FullPageLoader />;
  if (canOpen('dashboard')) return <DashboardPage />;
  const first = visible.find((p) => p.path !== '/');
  return first ? <Navigate to={first.path} replace /> : <Forbidden />;
}

/** /pipeline — көрүнгөн биринчи воронкага */
function PipelineRedirect() {
  const { loaded } = useReference();
  const { visible } = useMenu();
  if (!loaded) return <FullPageLoader />;
  const first = visible.find((p) => p.kind === 'pipeline');
  return first ? <Navigate to={first.path} replace /> : <Forbidden />;
}

export default function App() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const { t } = useTranslation();

  if (loading) return <FullPageLoader />;

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<Suspense fallback={<FullPageLoader />}><LandingPage /></Suspense>} />
        <Route path="/guide" element={<Suspense fallback={<FullPageLoader />}><LandingPage /></Suspense>} />
        <Route path="/privacy" element={<Suspense fallback={<FullPageLoader />}><PrivacyPage /></Suspense>} />
        <Route path="*" element={<Navigate to="/login" replace state={{ from: location.pathname }} />} />
      </Routes>
    );
  }

  return (
    <Suspense fallback={<FullPageLoader />}>
      <Routes>
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route path="/guide" element={<LandingPage />} />
        <Route path="/privacy" element={<Suspense fallback={<FullPageLoader />}><PrivacyPage /></Suspense>} />
        <Route element={<AppLayout />}>
          <Route index element={<HomeRedirect />} />
          <Route path="pipeline" element={<PipelineRedirect />} />
          <Route path="pipeline/:id" element={<Guard page={(id) => `pipeline:${id}`}><PipelinePage /></Guard>} />
          <Route path="r/:id" element={<Guard page={(id) => `report:${id}`}><ReportPageView /></Guard>} />
          <Route path="clients" element={<Guard page="clients"><ClientsPage /></Guard>} />
          <Route path="base" element={<Guard page="base"><BasePage /></Guard>} />
          <Route path="cash" element={<Guard page="cash"><CashPage /></Guard>} />
          <Route path="summary" element={<Guard page="summary"><SummaryPage /></Guard>} />
          <Route path="purchased" element={<Guard page="purchased"><PurchasedPage /></Guard>} />
          <Route path="tasks" element={<Guard page="tasks"><TasksPage /></Guard>} />
          <Route path="reports" element={<Guard page="reports"><ReportsPage /></Guard>} />
          <Route path="users" element={<Guard page="users"><UsersPage /></Guard>} />
          <Route path="settings" element={<Guard page="settings"><SettingsPage /></Guard>} />
          <Route path="*" element={<EmptyState title={t('errors.notFoundPage')} />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
