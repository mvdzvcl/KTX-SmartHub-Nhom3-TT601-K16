import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { DatabaseModal } from './components/database/DatabaseModal';
import { MainLayout } from './components/layout/MainLayout';
import { TRANSITION_MENU } from './components/motion/MotionPrimitives';
import { ToastContainer } from './components/ui';
import {
  ACTIVE_PORTAL_MODE,
  DEFAULT_PORTAL_ROLE,
  IS_PORTAL_BUILD_LOCKED,
  PORTAL_BRAND,
} from './config/portalConfig';
import { DormProvider, useDorm } from './context/DormContext';

import { LoginPage } from './pages/LoginPage';
import type { UserRole } from './types';
import { registerNativeBackHandler, syncNativeStatusBar } from './utils/nativeAndroid';

const LandingPage =
  import.meta.env.VITE_APP_PORTAL === 'student' ||
  import.meta.env.VITE_APP_PORTAL === 'admin'
    ? null
    : lazy(() => import('./pages/LandingPage').then((m) => ({ default: m.LandingPage })));

const DashboardPage = lazy(() => import('./pages/DashboardPage').then(m => ({ default: m.DashboardPage })));
const RoomsPage = lazy(() =>
  import('./pages/RoomsPage').then((m) => ({ default: m.RoomsPage }))
);
const StudentsPage = lazy(() =>
  import('./pages/StudentsPage').then((m) => ({ default: m.StudentsPage }))
);
const BillingPage = lazy(() =>
  import('./pages/BillingPage').then((m) => ({ default: m.BillingPage }))
);
const OperationsPage = lazy(() =>
  import('./pages/OperationsPage').then((m) => ({ default: m.OperationsPage }))
);
const ReportsPage =
  import.meta.env.VITE_APP_PORTAL === 'student'
    ? null
    : lazy(() => import('./pages/ReportsPage').then((m) => ({ default: m.ReportsPage })));
const StudentCampusPage =
  import.meta.env.VITE_APP_PORTAL === 'admin'
    ? null
    : lazy(() =>
        import('./pages/StudentCampusPage').then((m) => ({ default: m.StudentCampusPage }))
      );
const StudentAssistantWidget =
  import.meta.env.VITE_APP_PORTAL === 'admin'
    ? null
    : lazy(() =>
        import('./components/student/StudentAssistantWidget').then((m) => ({
          default: m.StudentAssistantWidget,
        }))
      );
const AboutPage = lazy(() =>
  import('./pages/AboutPage').then((m) => ({ default: m.AboutPage }))
);

const PageFallback: React.FC = () => (
  <div className="flex min-h-[42vh] items-center justify-center">
    <div className="flex items-center gap-2.5 rounded-2xl border border-[#111827]/[0.08] bg-white/95 px-4 py-2.5 text-xs font-medium text-[#4b5565] shadow-sm dark:border-[#eef0f5]/[0.08] dark:bg-[#11141c]/95 dark:text-[#a3a9b8]">
      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#1d4ed8] border-t-transparent" />
      <span>Đang tải phân hệ...</span>
    </div>
  </div>
);

const AppShell: React.FC = () => {
  const { user, activePage, setActivePage, theme, isPasswordRecovery } = useDorm();
  const activePageRef = useRef(activePage);
  activePageRef.current = activePage;

  const canShowWebLanding = !IS_PORTAL_BUILD_LOCKED && ACTIVE_PORTAL_MODE === 'all';
  const [showLanding, setShowLanding] = useState<boolean>(canShowWebLanding);
  const [preferredLoginRole, setPreferredLoginRole] =
    useState<UserRole>(DEFAULT_PORTAL_ROLE);

  const handleOpenLoginFromLanding = (role?: UserRole) => {
    if (role) {
      setPreferredLoginRole(role);
    }
    setShowLanding(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  const handleBackToLanding = () => {
    setShowLanding(true);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  useEffect(() => {
    document.title = `${PORTAL_BRAND.name} — ${PORTAL_BRAND.subtitle}`;
  }, []);

  useEffect(() => {
    syncNativeStatusBar(theme, user?.role);
  }, [theme, user?.role]);

  useEffect(() => {
    return registerNativeBackHandler(() => activePageRef.current, setActivePage);
  }, [setActivePage]);

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return <DashboardPage />;
      case 'rooms':
        return <RoomsPage />;
      case 'students':
        return <StudentsPage />;
      case 'billing':
        return <BillingPage />;
      case 'operations':
        return <OperationsPage />;
      case 'reports':
        return user?.role === 'admin' && ReportsPage ? <ReportsPage /> : <DashboardPage />;
      case 'campus':
        return user?.role === 'student' && StudentCampusPage ? (
          <StudentCampusPage />
        ) : (
          <DashboardPage />
        );
      case 'about':
        return <AboutPage />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait">
        {!user || isPasswordRecovery ? (
          showLanding && LandingPage && !isPasswordRecovery ? (
            <motion.div
              key="landing-view"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={TRANSITION_MENU}
            >
              <Suspense fallback={<PageFallback />}>
                <LandingPage onOpenLogin={handleOpenLoginFromLanding} />
              </Suspense>
            </motion.div>
          ) : (
            <motion.div
              key="auth-view"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={TRANSITION_MENU}
            >
              <LoginPage
                initialRole={preferredLoginRole}
                onBackToLanding={canShowWebLanding ? handleBackToLanding : undefined}
              />
            </motion.div>
          )
        ) : (
          <motion.div
            key="app-view"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={TRANSITION_MENU}
          >
            <MainLayout>
              <Suspense fallback={<PageFallback />}>{renderPage()}</Suspense>
            </MainLayout>
          </motion.div>
        )}
      </AnimatePresence>
      <DatabaseModal />
      {StudentAssistantWidget && user?.role === 'student' && (
        <Suspense fallback={null}>
          <StudentAssistantWidget />
        </Suspense>
      )}
      <ToastContainer />
    </MotionConfig>
  );
};

export const App: React.FC = () => {
  return (
    <DormProvider>
      <AppShell />
    </DormProvider>
  );
};

export default App;
