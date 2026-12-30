import React, { lazy, Suspense, useEffect, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { useDorm } from '../../context/DormContext';
import { PageReveal } from '../motion/MotionPrimitives';
import { Header } from './Header';
import { MobileBottomNav } from './MobileBottomNav';
import { Sidebar } from './Sidebar';

const LazyClickSpark =
  import.meta.env.VITE_APP_PORTAL === 'admin'
    ? null
    : lazy(() => import('../reactbits/ClickSpark'));

interface MainLayoutProps {
  children: React.ReactNode;
}

export const MainLayout: React.FC<MainLayoutProps> = ({ children }) => {
  const { activePage, user } = useDorm();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isFinePointer, setIsFinePointer] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(pointer: fine)').matches && window.innerWidth >= 768
      : true
  );

  useEffect(() => {
    const updatePointer = () => {
      setIsFinePointer(
        window.matchMedia('(pointer: fine)').matches && window.innerWidth >= 768
      );
    };
    window.addEventListener('resize', updatePointer, { passive: true });
    return () => window.removeEventListener('resize', updatePointer);
  }, []);

  const isStudent = user?.role === 'student';

  return (
    <div
      className={
        isStudent
          ? 'relative flex min-h-screen bg-[#eff4fc] text-[#111827] dark:bg-[#080c17] dark:text-[#eef0f5]'
          : 'relative flex min-h-screen bg-[#f3f5fa] text-[#111827] dark:bg-[#0b0d14] dark:text-[#eef0f5]'
      }
    >
      {/* Zero-CPU Static Radial Ambient Backdrop — Desktop ONLY (zero full-screen fixed overdraw on mobile!) */}
      {isStudent && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 hidden overflow-hidden md:block"
          style={{
            backgroundImage:
              'radial-gradient(620px circle at 92% 6%, rgba(59,130,246,0.12), transparent 62%), radial-gradient(560px circle at 18% 84%, rgba(6,182,212,0.09), transparent 62%), radial-gradient(480px circle at 76% 52%, rgba(99,102,241,0.08), transparent 60%)',
          }}
        />
      )}

      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <Header onOpenMobileMenu={() => setMobileMenuOpen(true)} />

        <main className="flex-1 px-3.5 py-4 pb-28 sm:px-6 sm:py-6 lg:px-8 lg:py-8 md:pb-8">
          {isStudent && isFinePointer && LazyClickSpark ? (
            <Suspense
              fallback={
                <div className="mx-auto w-full max-w-[1440px]">{children}</div>
              }
            >
              <LazyClickSpark
                sparkColor={['#38bdf8', '#60a5fa', '#818cf8', '#34d399']}
                shape="star"
                sparkCount={9}
                sparkSize={10}
                sparkRadius={26}
                duration={420}
                easing="ease-out"
                ring
                className="mx-auto w-full max-w-[1440px]"
              >
                <AnimatePresence mode="wait">
                  <PageReveal
                    key={`${activePage}-${user?.role}-${user?.studentId ?? 'admin'}`}
                  >
                    {children}
                  </PageReveal>
                </AnimatePresence>
              </LazyClickSpark>
            </Suspense>
          ) : (
            <div className="mx-auto w-full max-w-[1440px]">
              <AnimatePresence mode="wait">
                <PageReveal
                  key={`${activePage}-${user?.role}-${user?.studentId ?? 'admin'}`}
                >
                  {children}
                </PageReveal>
              </AnimatePresence>
            </div>
          )}
        </main>
      </div>

      {/* Floating Glass Island Mobile Dock (< 768px) */}
      <MobileBottomNav />
    </div>
  );
};
