import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  BedDouble,
  Building2,
  FileBarChart2,
  Megaphone,
  Pin,
  Receipt,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  AnimatedBar,
  AnimatedNumber,
  EASE_UNSLOP,
  SlidingTabs,
  TRANSITION_MENU,
} from '../motion/MotionPrimitives';
import { Badge } from '../ui';
import { RoomKeyTag, type RoomKeyTone } from '../ui/RoomKeyTag';
import type {
  Announcement,
  Building,
  MaintenanceRequest,
  MaintenanceStatus,
  MonthlyRevenuePoint,
  PageId,
  RegistrationApplication,
  Room,
  RoomStatus,
} from '../../types';
import { cn, formatCurrency, formatDate } from '../../utils/format';

type FeedTab = 'registrations' | 'maintenance' | 'announcements';

interface AdminMobileCockpitProps {
  monthText: string;
  yearText: string;
  buildingsCount: number;
  roomsCount: number;
  monthlyRevenue: number;
  latestHistoryRevenue: number;
  revenueDeltaPct: string | null;
  paidThisMonthCount: number;
  currentMonthInvoiceCount: number;
  unpaidCount: number;
  overdueCount: number;
  totalUnpaidAmount: number;
  occupancyRate: number;
  totalOccupied: number;
  totalCapacity: number;
  availableRoomsCount: number;
  activeStudentsCount: number;
  pendingRegistrations: RegistrationApplication[];
  recentMaintenance: MaintenanceRequest[];
  openMaintenanceCount: number;
  highlightedAnnouncements: Announcement[];
  liveRevenueData: MonthlyRevenuePoint[];
  buildingRows: Array<{
    id: string;
    code: string;
    name: string;
    occupied: number;
    capacity: number;
    rate: number;
  }>;
  roomStatusRows: Array<{
    status: RoomStatus;
    label: string;
    dotClass: string;
    count: number;
    pct: number;
  }>;
  getBuildingById: (id: string) => Building | undefined;
  getRoomById: (id: string) => Room | undefined;
  onNavigate: (page: PageId) => void;
}

function getMaintenanceTone(status: MaintenanceStatus): { label: string; tone: RoomKeyTone } {
  switch (status) {
    case 'resolved':
      return { label: 'Hoàn thành', tone: 'available' };
    case 'in_progress':
      return { label: 'Đang xử lý', tone: 'warning' };
    case 'pending':
      return { label: 'Chờ tiếp nhận', tone: 'danger' };
  }
}

export const AdminMobileCockpit: React.FC<AdminMobileCockpitProps> = ({
  monthText,
  yearText,
  buildingsCount,
  roomsCount,
  monthlyRevenue,
  revenueDeltaPct,
  paidThisMonthCount,
  currentMonthInvoiceCount,
  unpaidCount,
  overdueCount,
  totalUnpaidAmount,
  occupancyRate,
  totalOccupied,
  totalCapacity,
  availableRoomsCount,
  activeStudentsCount,
  pendingRegistrations,
  recentMaintenance,
  openMaintenanceCount,
  highlightedAnnouncements,
  liveRevenueData,
  buildingRows,
  roomStatusRows,
  getBuildingById,
  getRoomById,
  onNavigate,
}) => {
  const [feedTab, setFeedTab] = useState<FeedTab>('registrations');

  const gaugeRadius = 32;
  const gaugeCirc = 2 * Math.PI * gaugeRadius;
  const gaugeOffset = gaugeCirc * (1 - Math.max(0, Math.min(100, occupancyRate)) / 100);

  const maxRev = Math.max(1, ...liveRevenueData.map((d) => d.revenue));

  return (
    <div className="space-y-4 pb-2 md:hidden">
      {/* ================= 1. EXECUTIVE DARK-INDIGO COMMAND HERO ================= */}
      <motion.section
        initial={{ opacity: 0, y: 12, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.34, ease: EASE_UNSLOP }}
        className="relative overflow-hidden rounded-[26px] border border-indigo-400/25 bg-gradient-to-br from-[#0e102c] via-[#1c1d52] to-[#11255a] p-5 text-white shadow-[0_22px_48px_-18px_rgba(30,27,75,0.7)]"
      >
        {/* Static Zero-CPU Luminous Mesh */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(240px circle at 92% 10%, rgba(99,102,241,0.45), transparent 62%), radial-gradient(200px circle at 8% 92%, rgba(16,185,129,0.28), transparent 60%)',
          }}
        />

        {/* Top Status Pills */}
        <div className="relative flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-200">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            BQL KTX · Trực tuyến
          </span>
          <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 font-mono text-[11px] font-medium text-indigo-100">
            {monthText} · {yearText}
          </span>
        </div>

        {/* Main Metric + Circular Occupancy Ring */}
        <div className="relative mt-4 flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-indigo-200/90">
              Doanh thu đã thu kỳ này
            </p>
            <p className="mt-1 text-[26px] font-bold leading-tight tracking-tight tabular-nums text-white">
              <AnimatedNumber value={monthlyRevenue} formatter={formatCurrency} />
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {revenueDeltaPct && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-200">
                  <TrendingUp className="h-3 w-3" />
                  {Number(revenueDeltaPct) >= 0 ? '+' : ''}
                  {revenueDeltaPct}%
                </span>
              )}
              <span className="font-mono text-[11px] text-indigo-200/80">
                {paidThisMonthCount}/{currentMonthInvoiceCount} hóa đơn
              </span>
            </div>
          </div>

          {/* Animated SVG Occupancy Gauge */}
          <button
            type="button"
            onClick={() => onNavigate('rooms')}
            className="relative flex h-[84px] w-[84px] shrink-0 flex-col items-center justify-center rounded-2xl border border-white/15 bg-white/[0.08] active:scale-95 transition-transform"
          >
            <svg className="h-[74px] w-[74px] -rotate-90" viewBox="0 0 76 76">
              <circle
                cx="38"
                cy="38"
                r={gaugeRadius}
                fill="none"
                stroke="rgba(255,255,255,0.14)"
                strokeWidth="5.5"
              />
              <motion.circle
                cx="38"
                cy="38"
                r={gaugeRadius}
                fill="none"
                stroke="url(#adminMobileGauge)"
                strokeWidth="5.5"
                strokeLinecap="round"
                strokeDasharray={gaugeCirc}
                initial={{ strokeDashoffset: gaugeCirc }}
                animate={{ strokeDashoffset: gaugeOffset }}
                transition={{ duration: 0.9, ease: EASE_UNSLOP }}
              />
              <defs>
                <linearGradient id="adminMobileGauge" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#38bdf8" />
                  <stop offset="100%" stopColor="#34d399" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-sm font-bold leading-none text-white">
                {occupancyRate}%
              </span>
              <span className="mt-0.5 text-[9px] font-medium text-sky-200">Lấp đầy</span>
            </div>
          </button>
        </div>

        {/* Live Actionable Alert Chips */}
        <div className="relative mt-4 grid grid-cols-3 gap-2 border-t border-white/[0.14] pt-3.5">
          <button
            type="button"
            onClick={() => onNavigate('students')}
            className="rounded-xl bg-white/[0.08] px-2.5 py-2 text-left transition-transform active:scale-95"
          >
            <p className="font-mono text-base font-bold leading-none text-amber-300">
              {pendingRegistrations.length}
            </p>
            <p className="mt-1 text-[10px] font-medium leading-tight text-indigo-100/85">
              Đơn chờ duyệt
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('billing')}
            className="rounded-xl bg-white/[0.08] px-2.5 py-2 text-left transition-transform active:scale-95"
          >
            <p className="font-mono text-base font-bold leading-none text-rose-300">
              {overdueCount}
            </p>
            <p className="mt-1 text-[10px] font-medium leading-tight text-indigo-100/85">
              Hóa đơn quá hạn
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('operations')}
            className="rounded-xl bg-white/[0.08] px-2.5 py-2 text-left transition-transform active:scale-95"
          >
            <p className="font-mono text-base font-bold leading-none text-sky-300">
              {openMaintenanceCount}
            </p>
            <p className="mt-1 text-[10px] font-medium leading-tight text-indigo-100/85">
              Sự cố đang mở
            </p>
          </button>
        </div>
      </motion.section>

      {/* ================= 2. 2x2 TACTILE QUICK-COMMAND BENTO ================= */}
      <section className="grid grid-cols-2 gap-2.5">
        {[
          {
            id: 'approve',
            title: 'Duyệt đơn nội trú',
            sub: `${pendingRegistrations.length} hồ sơ mới`,
            icon: UserCheck,
            badge: pendingRegistrations.length,
            orb: 'from-amber-400 via-orange-500 to-rose-500',
            surface:
              'border-amber-200/70 bg-gradient-to-br from-amber-50/90 via-white to-orange-50/50 dark:border-amber-400/20 dark:from-[#21191d] dark:via-[#141726] dark:to-[#1e1824]',
            page: 'students' as PageId,
          },
          {
            id: 'utility',
            title: 'Ghi điện nước',
            sub: `${unpaidCount} hóa đơn chưa thu`,
            icon: Zap,
            badge: unpaidCount,
            orb: 'from-blue-500 via-indigo-500 to-violet-600',
            surface:
              'border-indigo-200/70 bg-gradient-to-br from-indigo-50/90 via-white to-blue-50/50 dark:border-indigo-400/20 dark:from-[#131836] dark:via-[#121629] dark:to-[#181736]',
            page: 'billing' as PageId,
          },
          {
            id: 'rooms',
            title: 'Xếp & chuyển phòng',
            sub: `${availableRoomsCount}/${roomsCount} phòng trống`,
            icon: BedDouble,
            badge: 0,
            orb: 'from-emerald-400 via-teal-500 to-cyan-600',
            surface:
              'border-emerald-200/70 bg-gradient-to-br from-emerald-50/90 via-white to-teal-50/50 dark:border-emerald-400/20 dark:from-[#0c2128] dark:via-[#111926] dark:to-[#0f222a]',
            page: 'rooms' as PageId,
          },
          {
            id: 'reports',
            title: 'Báo cáo 5 nhóm',
            sub: '11 biểu mẫu · Excel/In',
            icon: FileBarChart2,
            badge: 0,
            orb: 'from-slate-600 via-indigo-700 to-slate-900',
            surface:
              'border-slate-200/80 bg-gradient-to-br from-slate-100/80 via-white to-indigo-50/50 dark:border-slate-500/25 dark:from-[#151a2e] dark:via-[#111524] dark:to-[#171d33]',
            page: 'reports' as PageId,
          },
        ].map((item, idx) => {
          const Icon = item.icon;
          return (
            <motion.button
              key={item.id}
              type="button"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, delay: 0.05 + idx * 0.045, ease: EASE_UNSLOP }}
              whileTap={{ scale: 0.94 }}
              onClick={() => onNavigate(item.page)}
              className={cn(
                'relative flex flex-col justify-between overflow-hidden rounded-2xl border p-3.5 text-left shadow-sm transition-shadow',
                item.surface
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <span
                  className={cn(
                    'flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-md',
                    item.orb
                  )}
                >
                  <Icon className="h-4 w-4" strokeWidth={2} />
                </span>
                {item.badge > 0 ? (
                  <span className="rounded-full bg-rose-500 px-2 py-0.5 font-mono text-[10px] font-bold text-white shadow-sm">
                    {item.badge}
                  </span>
                ) : (
                  <ArrowRight className="h-3.5 w-3.5 text-[#94a3b8]" />
                )}
              </div>
              <div className="mt-3">
                <p className="text-[13px] font-semibold leading-tight text-[#0f172a] dark:text-[#eef0f5]">
                  {item.title}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                  {item.sub}
                </p>
              </div>
            </motion.button>
          );
        })}
      </section>

      {/* ================= 3. SWIPEABLE DEEP-GLASS TELEMETRY DECK ================= */}
      <section className="space-y-2">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#64748b] dark:text-[#94a3b8]">
            Thẻ chỉ số trực tiếp · Vuốt ngang
          </h2>
          <span className="font-mono text-[10px] text-[#64748b] dark:text-[#94a3b8]">
            {buildingsCount} tòa · {activeStudentsCount} SV
          </span>
        </div>

        <div className="-mx-3.5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-3.5 pb-1.5 no-scrollbar">
          {/* Swipe Card 1: 6-month revenue sparkbars */}
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="w-[78vw] max-w-[290px] shrink-0 snap-center rounded-2xl border border-indigo-400/20 bg-gradient-to-br from-[#12163b] via-[#1a2254] to-[#0f1738] p-4 text-left text-white shadow-lg active:scale-[0.98] transition-transform"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-200">
                <Receipt className="h-3.5 w-3.5 text-sky-300" />
                Xu hướng thu 6 tháng
              </span>
              <span className="rounded-full bg-white/10 px-2 py-0.5 font-mono text-[10px] text-sky-200">
                Báo cáo →
              </span>
            </div>
            <div className="mt-3.5 flex h-16 items-end gap-2">
              {liveRevenueData.map((pt, idx) => {
                const hPct = Math.max(18, Math.round((pt.revenue / maxRev) * 100));
                const isLast = idx === liveRevenueData.length - 1;
                return (
                  <div key={pt.month} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                    <div className="flex w-full flex-1 items-end">
                      <div
                        className={cn(
                          'w-full rounded-t-md transition-[height] duration-300',
                          isLast
                            ? 'bg-gradient-to-t from-sky-500 to-cyan-300'
                            : 'bg-white/20'
                        )}
                        style={{ height: `${hPct}%` }}
                      />
                    </div>
                    <span className="font-mono text-[9px] leading-none text-indigo-200/80">
                      {pt.month.slice(0, 2)}
                    </span>
                  </div>
                );
              })}
            </div>
          </button>

          {/* Swipe Card 2: Debt & Overdue Watch */}
          <button
            type="button"
            onClick={() => onNavigate('billing')}
            className="w-[78vw] max-w-[290px] shrink-0 snap-center rounded-2xl border border-rose-400/25 bg-gradient-to-br from-[#2b1025] via-[#36142e] to-[#1a0d21] p-4 text-left text-white shadow-lg active:scale-[0.98] transition-transform"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-200">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-300" />
                Công nợ chưa thu
              </span>
              <span className="rounded-full bg-rose-500/25 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-200">
                {overdueCount} quá hạn
              </span>
            </div>
            <p className="mt-3 font-mono text-2xl font-bold tabular-nums text-white">
              {formatCurrency(totalUnpaidAmount)}
            </p>
            <p className="mt-2 text-xs text-rose-100/80">
              Tổng {unpaidCount} hóa đơn cần đôn đốc thanh toán VietQR
            </p>
          </button>

          {/* Swipe Card 3: Room Status Breakdown */}
          <button
            type="button"
            onClick={() => onNavigate('rooms')}
            className="w-[78vw] max-w-[290px] shrink-0 snap-center rounded-2xl border border-emerald-400/25 bg-gradient-to-br from-[#072629] via-[#0c353a] to-[#071b24] p-4 text-left text-white shadow-lg active:scale-[0.98] transition-transform"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-200">
                <Building2 className="h-3.5 w-3.5 text-emerald-300" />
                Trạng thái {roomsCount} phòng
              </span>
              <span className="font-mono text-[11px] text-emerald-200">
                {totalOccupied}/{totalCapacity} giường
              </span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-1.5">
              {roomStatusRows.map((r) => (
                <div
                  key={r.status}
                  className="flex items-center justify-between rounded-lg bg-white/10 px-2 py-1 text-[11px]"
                >
                  <span className="truncate text-slate-200">{r.label}</span>
                  <span className="font-mono font-bold text-white">{r.count}</span>
                </div>
              ))}
            </div>
          </button>
        </div>
      </section>

      {/* ================= 4. BUILDING CAPACITY STRIP ================= */}
      <section className="rounded-2xl border border-[#111827]/[0.08] bg-white p-4 shadow-sm dark:border-[#eef0f5]/[0.08] dark:bg-[#111625]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-sm font-semibold text-[#0f172a] dark:text-[#eef0f5]">
              Công suất theo tòa nhà
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('rooms')}
            className="text-xs font-semibold text-[#1d4ed8] dark:text-[#7dd3fc]"
          >
            Xem sơ đồ →
          </button>
        </div>

        <div className="mt-3.5 space-y-3">
          {buildingRows.map((b) => (
            <div key={b.id} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#1e293b] dark:text-[#e2e8f0]">{b.name}</span>
                <span className="font-mono font-semibold tabular-nums text-[#475569] dark:text-[#94a3b8]">
                  {b.occupied}/{b.capacity} · {b.rate}%
                </span>
              </div>
              <AnimatedBar
                percent={b.rate}
                className="bg-gradient-to-r from-[#312e81] via-[#2563eb] to-[#06b6d4]"
              />
            </div>
          ))}
        </div>
      </section>

      {/* ================= 5. TABBED LIVE OPERATIONS FEED ================= */}
      <section className="rounded-2xl border border-[#111827]/[0.08] bg-white p-4 shadow-sm dark:border-[#eef0f5]/[0.08] dark:bg-[#111625]">
        <SlidingTabs
          layoutId="admin-mobile-feed-tab"
          activeTab={feedTab}
          onChange={setFeedTab}
          className="grid w-full grid-cols-3"
          tabs={[
            {
              id: 'registrations',
              label: `Đơn (${pendingRegistrations.length})`,
              icon: <UserCheck className="h-3.5 w-3.5" />,
            },
            {
              id: 'maintenance',
              label: `Sự cố (${openMaintenanceCount})`,
              icon: <Wrench className="h-3.5 w-3.5" />,
            },
            {
              id: 'announcements',
              label: 'Bản tin',
              icon: <Megaphone className="h-3.5 w-3.5" />,
            },
          ]}
        />

        <div className="mt-3 min-h-[140px]">
          <AnimatePresence mode="wait">
            {feedTab === 'registrations' && (
              <motion.div
                key="tab-regs"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={TRANSITION_MENU}
                className="divide-y divide-[#111827]/[0.06] dark:divide-[#eef0f5]/[0.06]"
              >
                {pendingRegistrations.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#64748b] dark:text-[#94a3b8]">
                    Đã duyệt toàn bộ đơn đăng ký mới!
                  </p>
                ) : (
                  pendingRegistrations.slice(0, 4).map((app) => {
                    const prefB = getBuildingById(app.preferredBuildingId);
                    return (
                      <button
                        key={app.id}
                        type="button"
                        onClick={() => onNavigate('students')}
                        className="flex w-full items-center justify-between gap-2 py-2.5 text-left active:opacity-75"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#0f172a] dark:text-[#eef0f5]">
                            {app.fullName}
                          </p>
                          <p className="mt-0.5 text-xs text-[#64748b] dark:text-[#94a3b8]">
                            <span className="font-mono">{app.studentCode}</span> ·{' '}
                            {prefB?.code ?? '—'} · Phòng {app.preferredRoomType} người
                          </p>
                        </div>
                        <span className="shrink-0 rounded-lg bg-amber-500/[0.14] px-2 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                          Duyệt
                        </span>
                      </button>
                    );
                  })
                )}
              </motion.div>
            )}

            {feedTab === 'maintenance' && (
              <motion.div
                key="tab-maint"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={TRANSITION_MENU}
                className="divide-y divide-[#111827]/[0.06] dark:divide-[#eef0f5]/[0.06]"
              >
                {recentMaintenance.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#64748b] dark:text-[#94a3b8]">
                    Cơ sở vật chất KTX đang hoạt động ổn định.
                  </p>
                ) : (
                  recentMaintenance.map((req) => {
                    const room = getRoomById(req.roomId);
                    const st = getMaintenanceTone(req.status);
                    return (
                      <button
                        key={req.id}
                        type="button"
                        onClick={() => onNavigate('operations')}
                        className="block w-full py-2.5 text-left active:opacity-75"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-semibold text-[#0f172a] dark:text-[#eef0f5]">
                            {req.title}
                          </p>
                          <Badge
                            variant={
                              req.priority === 'high'
                                ? 'danger'
                                : req.priority === 'medium'
                                  ? 'warning'
                                  : 'neutral'
                            }
                          >
                            {req.priority === 'high'
                              ? 'Khẩn cấp'
                              : req.priority === 'medium'
                                ? 'Trung bình'
                                : 'Thấp'}
                          </Badge>
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-xs">
                          <RoomKeyTag code={room?.code ?? '—'} tone={st.tone} />
                          <span className="text-[#64748b] dark:text-[#94a3b8]">{st.label}</span>
                        </div>
                      </button>
                    );
                  })
                )}
              </motion.div>
            )}

            {feedTab === 'announcements' && (
              <motion.div
                key="tab-ann"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={TRANSITION_MENU}
                className="divide-y divide-[#111827]/[0.06] dark:divide-[#eef0f5]/[0.06]"
              >
                {highlightedAnnouncements.map((ann) => (
                  <button
                    key={ann.id}
                    type="button"
                    onClick={() => onNavigate('operations')}
                    className="block w-full py-2.5 text-left active:opacity-75"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                      <span className="inline-flex items-center gap-1 font-medium">
                        {ann.pinned && <Pin className="h-3 w-3 text-[#1d4ed8] dark:text-[#60a5fa]" />}
                        {ann.category}
                      </span>
                      <span className="font-mono">{formatDate(ann.createdAt)}</span>
                    </div>
                    <p className="mt-0.5 truncate text-sm font-semibold text-[#0f172a] dark:text-[#eef0f5]">
                      {ann.title}
                    </p>
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>
    </div>
  );
};
