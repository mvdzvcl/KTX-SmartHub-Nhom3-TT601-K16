import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Building2,
  FileBarChart2,
  Info,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  ShieldCheck,
  Sparkles,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useDorm } from '../../context/DormContext';
import type { PageId } from '../../types';
import { cn } from '../../utils/format';
import { TRANSITION_MENU } from '../motion/MotionPrimitives';
import { CtechLogo } from '../ui/CtechLogo';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItemConfig {
  id: PageId;
  group: 'overview' | 'operations' | 'meta';
  adminLabel: string;
  studentLabel: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number | string }>;
  count?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) => {
  const {
    user,
    currentStudent,
    activePage,
    setActivePage,
    registrations,
    invoices,
    maintenanceRequests,
    getRoomById,
  } = useDorm();

  const isAdmin = user?.role === 'admin';
  const studentRoom = currentStudent?.roomId ? getRoomById(currentStudent.roomId) : undefined;

  const pendingRegistrationsCount = registrations.filter(
    (r) => r.status === 'pending'
  ).length;

  const unpaidInvoicesCount = isAdmin
    ? invoices.filter((inv) => inv.status !== 'paid').length
    : invoices.filter(
        (inv) =>
          inv.status !== 'paid' &&
          currentStudent &&
          (inv.roomId === currentStudent.roomId || inv.studentId === currentStudent.id)
      ).length;

  const openMaintenanceCount = isAdmin
    ? maintenanceRequests.filter((m) => m.status !== 'resolved').length
    : maintenanceRequests.filter(
        (m) =>
          m.status !== 'resolved' &&
          currentStudent &&
          (m.studentId === currentStudent.id ||
            (currentStudent.roomId && m.roomId === currentStudent.roomId))
      ).length;

  const navItems: NavItemConfig[] = [
    {
      id: 'dashboard',
      group: 'overview',
      adminLabel: 'Tổng quan',
      studentLabel: 'Tổng quan',
      icon: LayoutDashboard,
    },
    {
      id: 'rooms',
      group: 'operations',
      adminLabel: 'Tòa nhà & phòng ở',
      studentLabel: 'Phòng ở của tôi',
      icon: Building2,
    },
    {
      id: 'students',
      group: 'operations',
      adminLabel: 'Sinh viên & hợp đồng',
      studentLabel: 'Hồ sơ & hợp đồng',
      icon: Users,
      count: isAdmin ? pendingRegistrationsCount : 0,
    },
    {
      id: 'billing',
      group: 'operations',
      adminLabel: 'Điện nước & hóa đơn',
      studentLabel: 'Hóa đơn & thanh toán',
      icon: Receipt,
      count: unpaidInvoicesCount,
    },
    {
      id: 'operations',
      group: 'operations',
      adminLabel: 'Sự cố & thông báo',
      studentLabel: 'Báo hỏng & hỗ trợ',
      icon: Wrench,
      count: openMaintenanceCount,
    },
    ...(isAdmin
      ? [
          {
            id: 'reports' as PageId,
            group: 'operations' as const,
            adminLabel: 'Báo cáo & thống kê',
            studentLabel: 'Báo cáo & thống kê',
            icon: FileBarChart2,
          },
        ]
      : [
          {
            id: 'campus' as PageId,
            group: 'operations' as const,
            adminLabel: 'Tiện ích & Cộng đồng',
            studentLabel: 'Tiện ích & Cộng đồng',
            icon: Sparkles,
          },
        ]),
    {
      id: 'about',
      group: 'meta',
      adminLabel: 'Giới thiệu Nhóm 3',
      studentLabel: 'Giới thiệu Nhóm 3',
      icon: Info,
    },
  ];

  const handleSelect = (page: PageId) => {
    setActivePage(page);
    onCloseMobile();
  };

  const renderGroup = (
    title: string,
    items: NavItemConfig[],
    isCompact: boolean,
    isFirst: boolean
  ) => (
    <div className={cn(!isFirst && 'pt-6')}>
      {!isCompact && (
        <p className="px-3 pb-2 text-xs font-normal text-[#6b7487] dark:text-[#7a8296]">
          {title}
        </p>
      )}
      <div className="space-y-0.5">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          const label = isAdmin ? item.adminLabel : item.studentLabel;
          const count = item.count ?? 0;

          return (
            <button
              key={item.id}
              type="button"
              title={isCompact ? label : undefined}
              onClick={() => handleSelect(item.id)}
              className={cn(
                'relative flex h-9 w-full items-center gap-2.5 rounded-lg px-3 text-sm transition-[background-color,color,transform] duration-150 ease-unslop focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/40',
                isCompact && 'justify-center px-0',
                !isAdmin
                  ? isActive
                    ? 'font-medium text-white'
                    : 'font-normal text-[#3b475c] hover:bg-[#1d4ed8]/[0.07] hover:text-[#1d4ed8] dark:text-[#a3b1cc] dark:hover:bg-[#4f7cff]/[0.10] dark:hover:text-[#eef0f5]'
                  : isActive
                    ? 'bg-white font-medium text-[#111827] shadow-sm ring-1 ring-[#111827]/[0.07] dark:bg-[#1a1e28] dark:text-[#eef0f5] dark:ring-[#eef0f5]/[0.08] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.09)]'
                    : 'font-normal text-[#4b5565] hover:bg-[#111827]/[0.04] hover:text-[#111827] dark:text-[#a3a9b8] dark:hover:bg-[#eef0f5]/[0.04] dark:hover:text-[#eef0f5]'
              )}
            >
              {/* Gliding electric gradient pill exclusively for Student active nav */}
              {!isAdmin && isActive && (
                <motion.span
                  layoutId="student-sidebar-active-pill"
                  transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                  className="pointer-events-none absolute inset-0 rounded-lg bg-gradient-to-r from-[#1d4ed8] via-[#2563eb] to-[#0284c7] shadow-[0_8px_20px_-6px_rgba(37,99,235,0.75)]"
                />
              )}

              <span className="relative z-10 flex w-4 shrink-0 items-center justify-center">
                <Icon
                  className={cn(
                    'h-4 w-4',
                    !isAdmin && isActive
                      ? 'text-white'
                      : isActive
                        ? 'text-[#1d4ed8] dark:text-[#eef0f5]'
                        : 'text-[#6b7487] dark:text-[#7a8296]'
                  )}
                  strokeWidth={1.5}
                />
              </span>

              {!isCompact && (
                <span className="relative z-10 flex-1 truncate text-left">{label}</span>
              )}

              {!isCompact && count > 0 && (
                <span
                  className={cn(
                    'relative z-10 font-mono text-xs tabular-nums',
                    !isAdmin && isActive
                      ? 'rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-semibold text-white'
                      : !isAdmin
                        ? 'rounded-full bg-[#1d4ed8]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#1d4ed8] dark:bg-[#4f7cff]/20 dark:text-[#93b4ff]'
                        : 'text-[#6b7487] dark:text-[#7a8296]'
                  )}
                >
                  {count}
                </span>
              )}

              {isCompact && count > 0 && (
                <span className="absolute right-2.5 top-2 z-10 h-1.5 w-1.5 rounded-full bg-[#1d4ed8] dark:bg-[#60a5fa]" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );

  const renderNavContent = (isCompact: boolean) => (
    <div
      className={cn(
        'flex h-full flex-col text-[#111827] dark:text-[#eef0f5]',
        !isAdmin
          ? 'bg-gradient-to-b from-[#edf3fd] via-[#eff4fc] to-[#e7eefb] dark:from-[#080d1a] dark:via-[#070b15] dark:to-[#050810]'
          : 'bg-[#eef1f5] dark:bg-[#07080d]'
      )}
    >
      {/* Brand header — height 56px matches Header */}
      <div
        className={cn(
          'flex h-14 shrink-0 items-center border-b border-[#111827]/[0.08] px-4 dark:border-[#eef0f5]/[0.08]',
          isCompact ? 'justify-center' : 'justify-between'
        )}
      >
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="flex items-center gap-2.5 text-left focus-visible:outline-none"
        >
          <CtechLogo size="sm" />
          {!isCompact && (
            <div className="min-w-0">
              <span className="block truncate text-base font-semibold leading-none text-[#111827] dark:text-[#eef0f5]">
                {isAdmin ? 'KTX Admin' : 'KTX SmartHub'}
              </span>
              <span
                className={cn(
                  'mt-0.5 inline-flex items-center gap-1 text-[10px] font-medium',
                  !isAdmin
                    ? 'text-[#1d4ed8] dark:text-[#7da3ff]'
                    : 'text-[#4338ca] dark:text-[#a5b4fc]'
                )}
              >
                {!isAdmin ? (
                  <>
                    <Sparkles className="h-2.5 w-2.5" />
                    CTECH · Student Portal
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-2.5 w-2.5" />
                    CTECH · Ban Quản lý
                  </>
                )}
              </span>
            </div>
          )}
        </button>

        {!isCompact && !mobileOpen && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Thu gọn thanh bên"
            aria-label="Thu gọn thanh bên"
            className="hidden h-7 w-7 items-center justify-center rounded-[6px] text-[#6b7487] transition-colors duration-150 hover:bg-[#111827]/[0.06] hover:text-[#111827] lg:inline-flex dark:text-[#7a8296] dark:hover:bg-[#eef0f5]/[0.06] dark:hover:text-[#eef0f5]"
          >
            <PanelLeftClose className="h-4 w-4" strokeWidth={1.5} />
          </button>
        )}

        {mobileOpen && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Đóng thanh điều hướng"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#6b7487] hover:bg-[#111827]/[0.06] hover:text-[#111827] lg:hidden dark:text-[#7a8296] dark:hover:bg-[#eef0f5]/[0.06] dark:hover:text-[#eef0f5]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        )}
      </div>

      {/* Navigation groups */}
      <nav
        className="flex-1 overflow-y-auto px-3 py-4"
        aria-label="Điều hướng chính"
      >
        {renderGroup(
          'Điều hành',
          navItems.filter((i) => i.group === 'overview'),
          isCompact,
          true
        )}
        {renderGroup(
          'Nghiệp vụ nội trú',
          navItems.filter((i) => i.group === 'operations'),
          isCompact,
          false
        )}
        {renderGroup(
          'Đồ án',
          navItems.filter((i) => i.group === 'meta'),
          isCompact,
          false
        )}
      </nav>

      {/* Bottom academic role & expand button */}
      <div className="shrink-0 border-t border-[#111827]/[0.08] p-4 dark:border-[#eef0f5]/[0.08]">
        {isCompact ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Mở rộng thanh bên"
            aria-label="Mở rộng thanh bên"
            className="hidden h-8 w-full items-center justify-center rounded-lg text-[#6b7487] transition-colors duration-150 hover:bg-[#111827]/[0.06] hover:text-[#111827] lg:flex dark:text-[#7a8296] dark:hover:bg-[#eef0f5]/[0.06] dark:hover:text-[#eef0f5]"
          >
            <PanelLeftOpen className="h-4 w-4" strokeWidth={1.5} />
          </button>
        ) : !isAdmin ? (
          <motion.button
            type="button"
            whileHover={{ y: -2, scale: 1.01 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => handleSelect('dashboard')}
            className="w-full overflow-hidden rounded-xl border border-[#4f7cff]/25 bg-gradient-to-br from-[#0e1b3d] via-[#132554] to-[#0a132c] p-3 text-left text-white shadow-[0_12px_26px_-10px_rgba(15,23,42,0.55)]"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                </span>
                <span className="text-[11px] font-medium text-sky-200">
                  Sinh viên nội trú
                </span>
              </div>
              <span className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                {studentRoom?.code ?? 'KTX'}
              </span>
            </div>

            <div className="mt-2 flex items-center justify-between text-[10px] text-slate-300">
              <span className="font-mono">Đề tài 3 · TT601-K16</span>
              <span className="font-mono">Nhóm 3</span>
            </div>
          </motion.button>
        ) : (
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#1d4ed8] dark:bg-[#60a5fa]" />
              <p className="truncate text-xs font-medium text-[#111827] dark:text-[#eef0f5]">
                Ban quản lý KTX
              </p>
            </div>
            <p className="font-mono text-xs text-[#6b7487] dark:text-[#7a8296]">
              Đề tài 3 · TT601-K16 · Nhóm 3
            </p>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar — no animated width (unslop Motion rule) */}
      <aside
        className={cn(
          'no-print sticky top-0 hidden h-screen shrink-0 border-r border-[#111827]/[0.08] lg:block dark:border-[#eef0f5]/[0.08]',
          collapsed ? 'w-[68px]' : 'w-64'
        )}
      >
        {renderNavContent(collapsed)}
      </aside>

      {/* Mobile slide-over drawer — transform & opacity only */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="no-print fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="fixed inset-0 bg-[#07080d]/55 backdrop-blur-[2px]"
              onClick={onCloseMobile}
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={TRANSITION_MENU}
              className="fixed inset-y-0 left-0 z-10 w-64 max-w-[85vw] border-r border-[#111827]/[0.08] dark:border-[#eef0f5]/[0.08]"
            >
              {renderNavContent(false)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
