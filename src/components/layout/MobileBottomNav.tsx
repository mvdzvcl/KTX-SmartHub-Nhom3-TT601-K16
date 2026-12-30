import React from 'react';
import { motion } from 'framer-motion';
import {
  Building2,
  FileBarChart2,
  LayoutDashboard,
  Receipt,
  Sparkles,
  Users,
  Wrench,
} from 'lucide-react';
import { useDorm } from '../../context/DormContext';
import type { PageId } from '../../types';
import { cn } from '../../utils/format';

interface MobileTabItem {
  id: PageId;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number | string }>;
  badge?: number;
}

export const MobileBottomNav: React.FC = () => {
  const {
    user,
    currentStudent,
    activePage,
    setActivePage,
    invoices,
    maintenanceRequests,
    registrations,
  } = useDorm();

  if (!user) return null;
  const isAdmin = user.role === 'admin';

  const unpaidCount = isAdmin
    ? invoices.filter((inv) => inv.status !== 'paid').length
    : invoices.filter(
        (inv) =>
          inv.status !== 'paid' &&
          currentStudent &&
          (inv.roomId === currentStudent.roomId || inv.studentId === currentStudent.id)
      ).length;

  const openMaintCount = isAdmin
    ? maintenanceRequests.filter((m) => m.status !== 'resolved').length
    : maintenanceRequests.filter(
        (m) =>
          m.status !== 'resolved' &&
          currentStudent &&
          (m.studentId === currentStudent.id ||
            (currentStudent.roomId && m.roomId === currentStudent.roomId))
      ).length;

  const pendingRegs = registrations.filter((r) => r.status === 'pending').length;

  const items: MobileTabItem[] = isAdmin
    ? [
        { id: 'dashboard', label: 'Điều hành', icon: LayoutDashboard },
        { id: 'rooms', label: 'Phòng ở', icon: Building2 },
        { id: 'students', label: 'Sinh viên', icon: Users, badge: pendingRegs },
        { id: 'billing', label: 'Hóa đơn', icon: Receipt, badge: unpaidCount },
        { id: 'reports', label: 'Báo cáo', icon: FileBarChart2 },
      ]
    : [
        { id: 'dashboard', label: 'Trang chủ', icon: LayoutDashboard },
        { id: 'rooms', label: 'Phòng 3D', icon: Building2 },
        { id: 'campus', label: 'Tiện ích', icon: Sparkles },
        { id: 'billing', label: 'Hóa đơn', icon: Receipt, badge: unpaidCount },
        { id: 'operations', label: 'Hỗ trợ', icon: Wrench, badge: openMaintCount },
      ];

  return (
    <div className="no-print safe-pb pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pb-2.5 md:hidden">
      <nav
        aria-label="Thanh điều hướng di động"
        className={cn(
          'mobile-glass-dock pointer-events-auto mx-auto max-w-md rounded-[26px] border p-1.5',
          isAdmin
            ? 'border-indigo-500/[0.18] bg-white dark:border-indigo-400/[0.22] dark:bg-[#0e1326]'
            : 'border-sky-500/[0.22] bg-white dark:border-sky-400/[0.22] dark:bg-[#0a1429]'
        )}
      >
        <div className="grid grid-cols-5 gap-0.5">
          {items.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <motion.button
                key={item.id}
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() => setActivePage(item.id)}
                className={cn(
                  'relative flex flex-col items-center justify-center gap-0.5 rounded-[20px] py-2 text-[10px] font-semibold transition-colors',
                  active
                    ? 'text-white'
                    : 'text-[#64748b] hover:text-[#0f172a] dark:text-[#94a3b8] dark:hover:text-white'
                )}
              >
                {active && (
                  <motion.span
                    layoutId={isAdmin ? 'mobile-admin-dock-pill' : 'mobile-student-dock-pill'}
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className={cn(
                      'pointer-events-none absolute inset-0 rounded-[20px]',
                      isAdmin
                        ? 'bg-gradient-to-br from-[#1e1b4b] via-[#312e81] to-[#1d4ed8] shadow-[0_8px_18px_-4px_rgba(49,46,129,0.65)]'
                        : 'bg-gradient-to-br from-[#2563eb] via-[#0ea5e9] to-[#06b6d4] shadow-[0_8px_18px_-4px_rgba(14,165,233,0.7)]'
                    )}
                  />
                )}

                <span className="relative z-10 flex h-5 w-5 items-center justify-center">
                  <Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2.2 : 1.75} />
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={cn(
                        'absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 font-mono text-[9px] font-bold shadow-sm',
                        active
                          ? 'bg-white text-[#1d4ed8]'
                          : 'bg-rose-500 text-white'
                      )}
                    >
                      {item.badge > 9 ? '9+' : item.badge}
                    </span>
                  )}
                </span>
                <span className="relative z-10 truncate leading-tight">{item.label}</span>
              </motion.button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
