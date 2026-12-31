import React, { lazy, Suspense, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  BedDouble,
  BookOpen,
  Box,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileSignature,
  Headphones,
  Home,
  Info,
  LogIn,
  LogOut,
  Megaphone,
  Moon,
  QrCode,
  Receipt,
  ScanLine,
  Send,
  Sparkles,
  Users,
  WashingMachine,
  Wrench,
} from 'lucide-react';
import type { CampusBuilding3DInfo } from './Student3DCampusModel';
import { DormKeycard } from '../ui/DormKeycard';
import { CtechLogo } from '../ui/CtechLogo';
import type {
  Announcement,
  Building,
  Contract,
  GateCheckIn,
  Invoice,
  MaintenanceRequest,
  PageId,
  Room,
  RoomNote,
  Student,
} from '../../types';
import { cn, formatCurrency, formatDate } from '../../utils/format';

const LazyStudent3DCampusModel = lazy(() =>
  import('./Student3DCampusModel').then((m) => ({
    default: m.Student3DCampusModel,
  }))
);

interface StudentMobileAppViewProps {
  greeting: string;
  userName: string;
  currentStudent?: Student;
  myRoom?: Room;
  myBuilding?: Building;
  myContract?: Contract;
  contractPct: number;
  contractDaysLeft: number;
  orderedOccupants: Student[];
  bedCapacity: number;
  myDebt: number;
  myPersonalDebt: number;
  myUnpaidInvoices: Invoice[];
  myMaintenance: MaintenanceRequest[];
  openMaintenanceCount: number;
  myGateLogs: GateCheckIn[];
  announcements: Announcement[];
  campus3DBuildings: CampusBuilding3DInfo[];
  roomMood: 'in_room' | 'studying' | 'quiet' | 'out';
  onChangeMood: (mood: 'in_room' | 'studying' | 'quiet' | 'out', label: string) => void;
  choreDoneToday: boolean;
  onToggleChore: () => void;
  roomNotes: RoomNote[];
  noteDraft: string;
  onNoteDraftChange: (v: string) => void;
  onAddNote: (e: React.FormEvent) => void;
  onQuickGateScan: (direction: 'in' | 'out') => void;
  onNavigate: (page: PageId) => void;
  onNotify: (title: string, message: string) => void;
}

const MobileCurfewBadge: React.FC = React.memo(() => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const h = now.getHours();
  const m = now.getMinutes();
  const currentSec = h * 3600 + m * 60 + now.getSeconds();
  const curfewSec = 23 * 3600;
  const past = currentSec >= curfewSec || h < 5;
  const remH = Math.floor(Math.max(0, curfewSec - currentSec) / 3600);
  const remM = Math.floor((Math.max(0, curfewSec - currentSec) % 3600) / 60);

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[10px] font-bold tabular-nums',
        past
          ? 'bg-rose-500/15 text-rose-600 dark:bg-rose-500/20 dark:text-rose-200'
          : remH < 1
            ? 'bg-amber-500/15 text-amber-700 dark:bg-amber-500/20 dark:text-amber-200'
            : 'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200'
      )}
    >
      {past ? <Moon className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
      {past ? '23:00–05:00' : `Còn ${String(remH).padStart(2, '0')}g${String(remM).padStart(2, '0')}p`}
    </span>
  );
});
MobileCurfewBadge.displayName = 'MobileCurfewBadge';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[parts.length - 2][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Dedicated Native-Style Student Mobile App View (`< md` ONLY).
 * Deliberately distinct from Desktop's wide SaaS dashboard:
 * - Apple Wallet × MoMo-style Student Pass card (with ONLY `Tia Sáng` rays backdrop)
 * - Clean `Lần quét gần nhất` row (zero streak widgets anywhere)
 * - 2x4 squircle SuperApp launcher grid for thumb-first navigation
 * - Compact 2x2 rounded status tiles + collapsible Blender 3D Tòa N02 showcase
 * - Native grouped Activity Feed & Roommate Check-in sheet
 */
export const StudentMobileAppView: React.FC<StudentMobileAppViewProps> = ({
  greeting,
  userName,
  currentStudent,
  myRoom,
  myBuilding,
  myContract,
  contractPct,
  contractDaysLeft,
  orderedOccupants,
  bedCapacity,
  myDebt,
  myPersonalDebt,
  myUnpaidInvoices,
  myMaintenance,
  openMaintenanceCount,
  myGateLogs,
  announcements,
  campus3DBuildings,
  roomMood,
  onChangeMood,
  choreDoneToday,
  onToggleChore,
  roomNotes,
  noteDraft,
  onNoteDraftChange,
  onAddNote,
  onQuickGateScan,
  onNavigate,
  onNotify,
}) => {
  const [show3D, setShow3D] = useState(false);
  const [feedTab, setFeedTab] = useState<'gate' | 'fix'>('gate');
  const latestAnn = announcements[0];
  const latestGate = myGateLogs[0];

  const firstName = (currentStudent?.fullName ?? userName).trim().split(/\s+/).pop() ?? 'Bạn';

  const launcherItems: Array<{
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number | string }>;
    tileCls: string;
    badge?: number;
    onClick: () => void;
  }> = [
    {
      id: 'room3d',
      label: 'Phòng 3D',
      icon: BedDouble,
      tileCls: 'bg-sky-500/[0.12] text-sky-600 dark:bg-sky-400/20 dark:text-sky-300',
      onClick: () => onNavigate('rooms'),
    },
    {
      id: 'qr',
      label: 'VietQR',
      icon: QrCode,
      tileCls: 'bg-emerald-500/[0.12] text-emerald-600 dark:bg-emerald-400/20 dark:text-emerald-300',
      badge: myUnpaidInvoices.length,
      onClick: () => onNavigate('billing'),
    },
    {
      id: 'fix',
      label: 'Báo hỏng',
      icon: Wrench,
      tileCls: 'bg-amber-500/[0.12] text-amber-600 dark:bg-amber-400/20 dark:text-amber-300',
      badge: openMaintenanceCount,
      onClick: () => onNavigate('operations'),
    },
    {
      id: 'pass',
      label: 'Xin phép',
      icon: Moon,
      tileCls: 'bg-indigo-500/[0.12] text-indigo-600 dark:bg-indigo-400/20 dark:text-indigo-300',
      onClick: () => onNavigate('operations'),
    },
    {
      id: 'laundry',
      label: 'Giặt sấy',
      icon: WashingMachine,
      tileCls: 'bg-cyan-500/[0.12] text-cyan-600 dark:bg-cyan-400/20 dark:text-cyan-300',
      onClick: () => onNavigate('campus'),
    },
    {
      id: 'campus',
      label: 'Tiện ích',
      icon: Sparkles,
      tileCls: 'bg-violet-500/[0.12] text-violet-600 dark:bg-violet-400/20 dark:text-violet-300',
      onClick: () => onNavigate('campus'),
    },
    {
      id: 'profile',
      label: 'Hợp đồng',
      icon: FileSignature,
      tileCls: 'bg-blue-500/[0.12] text-blue-600 dark:bg-blue-400/20 dark:text-blue-300',
      onClick: () => onNavigate('students'),
    },
    {
      id: 'about',
      label: 'Nhóm 3',
      icon: Info,
      tileCls: 'bg-slate-500/[0.12] text-slate-600 dark:bg-slate-400/20 dark:text-slate-300',
      onClick: () => onNavigate('about'),
    },
  ];

const MOBILE_EASE = [0.22, 1, 0.36, 1] as const;

  return (
    <div className="md:hidden space-y-4 pb-6">
      {/* 1. Native App Greeting Header (clean, light, airy — nothing like Desktop!) */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: MOBILE_EASE }}
        className="flex items-start justify-between gap-2 px-0.5 pt-0.5"
      >
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#64748b] dark:text-[#94a3b8]">
            {greeting}
          </p>
          <h1 className="mt-0.5 truncate text-[22px] font-bold tracking-[-0.02em] text-[#0f172a] dark:text-white">
            {firstName} ·{' '}
            <span className="font-mono text-[#1d4ed8] dark:text-[#38bdf8]">
              {myRoom?.code ?? 'KTX'}
            </span>
          </h1>
          <p className="mt-0.5 truncate text-[11px] text-[#64748b] dark:text-[#8ea0bd]">
            {myBuilding?.name ?? 'Ký túc xá CTECH'} · Tầng {myRoom?.floor ?? 1} · MSSV{' '}
            <span className="font-mono font-semibold text-[#334155] dark:text-slate-200">
              {currentStudent?.studentCode ?? 'TT601001'}
            </span>
          </p>
        </div>
        <MobileCurfewBadge />
      </motion.div>

      {/* 2. Compact Notice Strip */}
      {latestAnn && (
        <button
          type="button"
          onClick={() => onNavigate('operations')}
          className="flex w-full items-center gap-2.5 rounded-2xl border border-[#1d4ed8]/15 bg-white px-3 py-2.5 text-left shadow-sm active:scale-[0.99] transition-transform dark:border-sky-400/20 dark:bg-[#0f172a]"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#1d4ed8] text-white">
            <Megaphone className="h-3.5 w-3.5" />
          </span>
          <span className="min-w-0 flex-1 truncate text-xs font-semibold text-[#0f172a] dark:text-slate-100">
            {latestAnn.title}
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-[#94a3b8]" />
        </button>
      )}

      {/* 3. Digital Student Wallet Card — ONLY `Tia Sáng` conic rays + `Lần quét gần nhất` */}
      <motion.section
        initial={{ opacity: 0, y: 12, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.34, delay: 0.04, ease: MOBILE_EASE }}
        className="relative overflow-hidden rounded-[28px] border border-sky-300/30 bg-[#060f26] p-4 text-white shadow-[0_22px_48px_-20px_rgba(3,12,38,0.75)]"
      >
        {/* Silky 60fps GPU-composited `Tia Sáng` light rays drift (zero JS frames!) */}
        <div
          aria-hidden="true"
          className="mobile-tiasang-rays pointer-events-none absolute -inset-6"
          style={{
            backgroundImage:
              'conic-gradient(from 195deg at 50% -18%, transparent 0deg, rgba(56,189,248,0.44) 22deg, transparent 52deg, rgba(99,102,241,0.34) 84deg, transparent 118deg, rgba(16,185,129,0.24) 142deg, transparent 170deg), radial-gradient(95% 75% at 50% 0%, rgba(14,165,233,0.34), transparent 62%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-sky-300/75 to-transparent"
        />

        <div className="relative z-10 space-y-3.5">
          {/* Official CTECH Student ID Card */}
          <DormKeycard
            interactive
            onQuickScan={() => onQuickGateScan('in')}
            studentName={currentStudent?.fullName ?? userName}
            studentCode={currentStudent?.studentCode ?? 'TT601001'}
            classNameLabel={currentStudent?.className ?? 'TT601-K16'}
            dateOfBirth={currentStudent?.dateOfBirth}
            faculty={currentStudent?.faculty}
            roomCode={myRoom?.code ?? 'Chưa xếp'}
            buildingName={myBuilding?.name ?? 'KTX SmartHub'}
            validUntil={myContract ? formatDate(myContract.endDate) : '30/06/2027'}
            statusTone={myDebt > 0 ? 'warning' : 'available'}
            statusLabel={myDebt > 0 ? 'Còn hóa đơn' : 'Ổn định'}
          />

          {/* Clean single `Lần quét gần nhất` row (zero streak widgets!) */}
          <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/[0.08] px-3.5 py-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-400/20 text-sky-300 ring-1 ring-sky-300/35">
              <ScanLine className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-medium text-sky-200">Lần quét gần nhất</p>
              <p className="truncate font-mono text-xs font-bold text-white">
                {latestGate?.timestamp ?? 'Chưa có lượt quét'}
              </p>
              <p className="truncate text-[10px] text-slate-300">
                {latestGate?.gateName ?? 'Chưa xác định'} ·{' '}
                {!latestGate ? '' : latestGate?.direction === 'out' ? 'Đã ra ngoài' : 'Đang trong KTX'}
              </p>
            </div>
          </div>

          {/* Thumb-First Primary Action Pair */}
          <div className="grid grid-cols-2 gap-2.5">
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={() => onQuickGateScan('in')}
              className="flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#0ea5e9] via-[#2563eb] to-[#4f46e5] text-xs font-bold text-white shadow-[0_10px_24px_-6px_rgba(37,99,235,0.8)]"
            >
              <ScanLine className="h-4 w-4" />
              <span>{myRoom?.occupiedCount === undefined ? 'Quét mẫu' : 'Thẻ ra vào'}</span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={() => onNavigate('billing')}
              className="relative flex h-11 items-center justify-center gap-1.5 rounded-2xl border border-emerald-300/35 bg-emerald-500/20 text-xs font-bold text-emerald-100"
            >
              <QrCode className="h-4 w-4 text-emerald-300" />
              <span>VietQR</span>
              {myUnpaidInvoices.length > 0 && (
                <span className="ml-0.5 rounded-full bg-rose-500 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white">
                  {myUnpaidInvoices.length}
                </span>
              )}
            </motion.button>
          </div>
        </div>
      </motion.section>

      {/* 4. Native 2x4 Squircle SuperApp Launcher */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, delay: 0.09, ease: MOBILE_EASE }}
        className="rounded-[26px] border border-[#1d4ed8]/[0.09] bg-white p-3.5 shadow-sm dark:border-white/[0.08] dark:bg-[#0f172a]"
      >
        <div className="grid grid-cols-4 gap-y-3.5 gap-x-2">
          {launcherItems.map((item) => {
            const Icon = item.icon;
            return (
              <motion.button
                key={item.id}
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={item.onClick}
                className="flex flex-col items-center gap-1.5"
              >
                <span
                  className={cn(
                    'relative flex h-12 w-12 items-center justify-center rounded-[18px]',
                    item.tileCls
                  )}
                >
                  <Icon className="h-5 w-5" strokeWidth={1.9} />
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 font-mono text-[9px] font-bold text-white ring-2 ring-white dark:ring-[#0f172a]">
                      {item.badge > 9 ? '9+' : item.badge}
                    </span>
                  )}
                </span>
                <span className="text-[11px] font-semibold text-[#1e293b] dark:text-slate-200">
                  {item.label}
                </span>
              </motion.button>
            );
          })}
        </div>
      </motion.section>

      {/* 5. Compact 2x2 Native Status Bento (not Desktop's wide 4-col prism row!) */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, delay: 0.14, ease: MOBILE_EASE }}
        className="grid grid-cols-2 gap-2.5"
      >
        <button
          type="button"
          onClick={() => onNavigate('billing')}
          className="flex flex-col justify-between rounded-[22px] border border-[#111827]/[0.07] bg-white p-3.5 text-left shadow-sm active:scale-[0.98] transition-transform dark:border-white/[0.08] dark:bg-[#0f172a]"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#64748b] dark:text-slate-400">
              Công nợ
            </span>
            <Receipt
              className={cn(
                'h-4 w-4',
                myDebt > 0 ? 'text-amber-500' : 'text-emerald-500'
              )}
            />
          </div>
          <p
            className={cn(
              'mt-2 font-mono text-lg font-bold leading-tight tabular-nums',
              myDebt > 0
                ? 'text-amber-600 dark:text-amber-300'
                : 'text-emerald-600 dark:text-emerald-300'
            )}
          >
            {formatCurrency(myDebt)}
          </p>
          <p className="mt-1 text-[10px] text-[#64748b] dark:text-slate-400">
            {myDebt > 0 ? `Phần bạn ~${formatCurrency(myPersonalDebt)}` : 'Đã thanh toán đủ'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('students')}
          className="flex flex-col justify-between rounded-[22px] border border-[#111827]/[0.07] bg-white p-3.5 text-left shadow-sm active:scale-[0.98] transition-transform dark:border-white/[0.08] dark:bg-[#0f172a]"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#64748b] dark:text-slate-400">
              Hợp đồng
            </span>
            <FileSignature className="h-4 w-4 text-sky-500" />
          </div>
          <p className="mt-2 font-mono text-lg font-bold leading-tight text-[#0f172a] dark:text-white">
            {myContract ? `${contractDaysLeft} ngày` : 'Chưa có'}
          </p>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-500 to-blue-600"
              style={{ width: `${Math.max(6, Math.min(100, contractPct))}%` }}
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('rooms')}
          className="flex flex-col justify-between rounded-[22px] border border-[#111827]/[0.07] bg-white p-3.5 text-left shadow-sm active:scale-[0.98] transition-transform dark:border-white/[0.08] dark:bg-[#0f172a]"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#64748b] dark:text-slate-400">
              Bạn cùng phòng
            </span>
            <Users className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2 flex items-center justify-between">
            <div className="flex -space-x-2">
              {orderedOccupants.slice(0, 3).map((st) => (
                <span
                  key={st.id}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 font-mono text-[9px] font-bold text-white ring-2 ring-white dark:ring-[#0f172a]"
                >
                  {getInitials(st.fullName)}
                </span>
              ))}
            </div>
            <span className="font-mono text-sm font-bold text-[#0f172a] dark:text-white">
              {myRoom?.occupiedCount ?? orderedOccupants.length}/{bedCapacity} SV
            </span>
          </div>
          <p className="mt-1 truncate text-[10px] text-[#64748b] dark:text-slate-400">
            Phòng {myRoom?.code ?? 'KTX'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('operations')}
          className="flex flex-col justify-between rounded-[22px] border border-[#111827]/[0.07] bg-white p-3.5 text-left shadow-sm active:scale-[0.98] transition-transform dark:border-white/[0.08] dark:bg-[#0f172a]"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#64748b] dark:text-slate-400">
              Báo hỏng
            </span>
            <Wrench
              className={cn(
                'h-4 w-4',
                openMaintenanceCount > 0 ? 'text-amber-500' : 'text-emerald-500'
              )}
            />
          </div>
          <p className="mt-2 font-mono text-lg font-bold leading-tight text-[#0f172a] dark:text-white">
            {openMaintenanceCount > 0 ? `${openMaintenanceCount} đang mở` : 'Ổn định'}
          </p>
          <p className="mt-1 text-[10px] text-[#64748b] dark:text-slate-400">
            Chạm để gửi yêu cầu sửa
          </p>
        </button>
      </motion.section>

      {/* 6. Featured Blender 3D Tòa N02 Card (1-tap launch keeps Android WebView instant 60fps!) */}
      {!show3D ? (
        <section className="relative overflow-hidden rounded-[26px] border border-emerald-400/35 bg-gradient-to-br from-[#042419] via-[#073a29] to-[#051d1a] p-4 text-white shadow-[0_18px_38px_-18px_rgba(2,24,16,0.85)]">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white p-1.5 shadow-md">
              <CtechLogo size="sm" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-2 py-0.5 font-mono text-[9px] font-bold text-emerald-200">
                <Box className="h-3 w-3" />
                Blender 3D · Logo CTECH
              </span>
              <h2 className="mt-1 truncate text-sm font-bold text-white">
                Tòa nhà và phòng ở 3D
              </h2>
            </div>
          </div>

          <p className="mt-2.5 text-xs leading-relaxed text-emerald-100/85">
            Xoay 360° ngắm Quảng trường Biểu tượng Logo CTECH 3D, bật Đêm Neon và bước thẳng vào Phòng 3D có quạt trần quay.
          </p>

          <button
            type="button"
            onClick={() => setShow3D(true)}
            className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#10b981] to-[#059669] py-2.5 text-xs font-bold text-white shadow-[0_10px_22px_-8px_rgba(16,185,129,0.75)] active:scale-[0.98] transition-transform"
          >
            <Box className="h-4 w-4" />
            <span>Mở mô hình 3D Tòa N02</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </section>
      ) : (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setShow3D(false)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-[#06281c] px-3 py-1.5 text-xs font-semibold text-emerald-100"
          >
            Thu gọn 3D (tiết kiệm pin)
          </button>
          <Suspense
            fallback={
              <div className="flex h-[340px] items-center justify-center rounded-2xl border border-emerald-400/30 bg-[#062219] text-xs text-emerald-100">
                Đang nạp Tòa N02 Blender 3D...
              </div>
            }
          >
            <LazyStudent3DCampusModel
              compact
              heightClassName="h-[360px]"
              buildings={campus3DBuildings}
              myBuildingCode={myBuilding?.code ?? 'A1'}
              myRoomCode={myRoom?.code ?? 'A1-101'}
              myFloor={myRoom?.floor ?? 1}
              onOpenRoomsPage={() => onNavigate('rooms')}
              onSelectBuilding={(code) =>
                onNotify(`Đang xem Tòa ${code}`, 'Chọn tầng T1–T4 để xem phòng chi tiết.')
              }
            />
          </Suspense>
        </div>
      )}

      {/* 7. Quick Room Status Mood Chips + Chore Check */}
      <section className="rounded-[24px] border border-[#111827]/[0.07] bg-white p-3.5 shadow-sm dark:border-white/[0.08] dark:bg-[#0f172a]">
        <div className="flex items-center justify-between gap-2 pb-2.5">
          <p className="text-xs font-bold text-[#0f172a] dark:text-white">
            Trạng thái phòng {myRoom?.code ?? ''}
          </p>
          <button
            type="button"
            onClick={onToggleChore}
            className={cn(
              'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold transition-colors',
              choreDoneToday
                ? 'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200'
                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
            )}
          >
            <CheckCircle2 className="h-3 w-3" />
            {choreDoneToday ? 'Đã trực nhật' : 'Trực nhật hôm nay'}
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {(
            [
              { id: 'in_room' as const, label: 'Ở phòng', icon: Home },
              { id: 'studying' as const, label: 'Tự học', icon: BookOpen },
              { id: 'quiet' as const, label: 'Yên tĩnh', icon: Headphones },
              { id: 'out' as const, label: 'Ra ngoài', icon: LogOut },
            ]
          ).map((m) => {
            const Icon = m.icon;
            const active = roomMood === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangeMood(m.id, m.label)}
                className={cn(
                  'flex flex-col items-center gap-1 rounded-xl py-2 text-[10px] font-semibold transition-all active:scale-95',
                  active
                    ? 'bg-[#1d4ed8] text-white shadow-sm'
                    : 'bg-slate-50 text-slate-600 dark:bg-slate-800/70 dark:text-slate-300'
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>

        {/* Compact Room Sticky Note Form */}
        <form onSubmit={onAddNote} className="mt-3 flex items-center gap-2">
          <input
            type="text"
            value={noteDraft}
            onChange={(e) => onNoteDraftChange(e.target.value)}
            placeholder={`Nhắn nhanh cho phòng ${myRoom?.code ?? ''}...`}
            className="h-9 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-[#0f172a] placeholder:text-slate-400 focus:border-[#1d4ed8] focus:outline-none dark:border-slate-700 dark:bg-slate-800/70 dark:text-white"
          />
          <button
            type="submit"
            aria-label="Gửi ghi chú phòng"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1d4ed8] text-white active:scale-95"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </form>
        {roomNotes.length > 0 && (
          <div className="mt-2.5 space-y-1.5">
            {roomNotes.slice(0, 2).map((n) => (
              <div
                key={n.id}
                className="flex items-start justify-between gap-2 rounded-xl bg-sky-50/80 px-2.5 py-1.5 text-[11px] dark:bg-sky-500/10"
              >
                <p className="text-slate-700 dark:text-slate-200">
                  <strong className="text-[#1d4ed8] dark:text-sky-300">{n.author}:</strong>{' '}
                  {n.text}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 8. Native Grouped Activity Feed (Gate Check-in & Maintenance) */}
      <section className="rounded-[24px] border border-[#111827]/[0.07] bg-white p-3.5 shadow-sm dark:border-white/[0.08] dark:bg-[#0f172a]">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 p-0.5 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setFeedTab('gate')}
              className={cn(
                'rounded-lg px-3 py-1 text-[11px] font-bold transition-colors',
                feedTab === 'gate'
                  ? 'bg-white text-[#1d4ed8] shadow-sm dark:bg-[#1e293b] dark:text-sky-300'
                  : 'text-slate-500 dark:text-slate-400'
              )}
            >
              Lịch sử cổng
            </button>
            <button
              type="button"
              onClick={() => setFeedTab('fix')}
              className={cn(
                'rounded-lg px-3 py-1 text-[11px] font-bold transition-colors',
                feedTab === 'fix'
                  ? 'bg-white text-[#1d4ed8] shadow-sm dark:bg-[#1e293b] dark:text-sky-300'
                  : 'text-slate-500 dark:text-slate-400'
              )}
            >
              Sửa chữa ({myMaintenance.length})
            </button>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('operations')}
            className="text-[11px] font-semibold text-[#1d4ed8] dark:text-sky-300"
          >
            Tất cả
          </button>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          <AnimatePresence mode="wait">
          {feedTab === 'gate' ? (
            <motion.div
              key="mob-gate-feed"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: MOBILE_EASE }}
              className="divide-y divide-slate-100 dark:divide-slate-800/80"
            >
            {myGateLogs.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-400">
                Chưa có lượt quét cổng nào.
              </p>
            ) : (
              myGateLogs.slice(0, 4).map((g) => (
                <div key={g.id} className="flex items-center gap-3 py-2.5">
                  <span
                    className={cn(
                      'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl',
                      g.direction === 'in'
                        ? 'bg-emerald-500/[0.12] text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300'
                        : 'bg-sky-500/[0.12] text-sky-600 dark:bg-sky-500/20 dark:text-sky-300'
                    )}
                  >
                    {g.direction === 'in' ? (
                      <LogIn className="h-3.5 w-3.5" />
                    ) : (
                      <LogOut className="h-3.5 w-3.5" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-[#0f172a] dark:text-white">
                      {g.direction === 'in' ? 'Vào cổng KTX' : 'Rời cổng KTX'}
                    </p>
                    <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                      {g.gateName}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                    {g.timestamp.split(' ')[1] ?? g.timestamp}
                  </span>
                </div>
              ))
            )}
            </motion.div>
          ) : (
            <motion.div
              key="mob-fix-feed"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: MOBILE_EASE }}
              className="divide-y divide-slate-100 dark:divide-slate-800/80"
            >
            {myMaintenance.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-400">
              Không có yêu cầu sửa chữa nào.
            </p>
          ) : (
            myMaintenance.slice(0, 4).map((m) => (
              <div key={m.id} className="flex items-center justify-between gap-2 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-[#0f172a] dark:text-white">
                    {m.title}
                  </p>
                  <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                    {m.category} · {formatDate(m.updatedAt)}
                  </p>
                </div>
                <span
                  className={cn(
                    'shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold',
                    m.status === 'resolved'
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : m.status === 'in_progress'
                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                  )}
                >
                  {m.status === 'resolved'
                    ? 'Xong'
                    : m.status === 'in_progress'
                      ? 'Đang sửa'
                      : 'Chờ duyệt'}
                </span>
              </div>
            ))
            )}
            </motion.div>
          )}
          </AnimatePresence>
        </div>
      </section>
    </div>
  );
};
