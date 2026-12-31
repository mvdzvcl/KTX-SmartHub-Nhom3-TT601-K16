import { todayVN } from '../../utils/calendar';
import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  BedDouble,
  Bell,
  BookOpen,
  CheckCircle2,
  Clock,
  Droplets,
  FileSignature,
  GraduationCap,
  Headphones,
  Home,
  LogIn,
  LogOut,
  MessageSquarePlus,
  Moon,
  Phone,
  Pin,
  QrCode,
  Receipt,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Users,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AnimatedBar,
  AnimatedNumber,
  EASE_UNSLOP,
  SlidingTabs,
  StaggerGroup,
  StaggerItem,
  TRANSITION_MENU,
} from '../motion/MotionPrimitives';
import {
  AnimatedBorderCard,
  AuroraHeroStage,
  ConfettiBurst,
  LiveAnnouncementTicker,
  MiniSparkline,
  RadarPulseBadge,
  ScrollRevealSection,
  SpotlightTile,
} from './StudentFx';
import {
  ThreeUIButton,
  ThreeUISpringToggle,
} from './ThreeUIShowcaseKit';
import type { CampusBuilding3DInfo } from './Student3DCampusModel';
import { StudentMobileAppView } from './StudentMobileAppView';
import { StudentSmartDeskWidget } from './StudentSmartDeskWidget';

const LazyStudent3DCampusModel = lazy(() =>
  import('./Student3DCampusModel').then((m) => ({
    default: m.Student3DCampusModel,
  }))
);
import {
  AnimeDraggableStage,
  AnimeScrambleCode,
  AnimeSplitHeadline,
  useAnimeLaunchpadWave,
} from './AnimeV5Kit';
import Magnet from '../reactbits/Magnet';
import ShinyText from '../reactbits/ShinyText';
import { Badge, Card, EmptyState } from '../ui';
import { DormKeycard } from '../ui/DormKeycard';
import { RoomKeyTag } from '../ui/RoomKeyTag';
import { useDorm } from '../../context/DormContext';
import type { InvoiceStatus, MaintenanceStatus } from '../../types';
import { cn, formatCurrency, formatDate, formatMonthLabel } from '../../utils/format';

type ChartMetric = 'total' | 'electricity' | 'water';
type SplitMode = 'personal' | 'room';
type ActivityTab = 'gate' | 'maintenance';

function getInvoiceBadge(status: InvoiceStatus) {
  switch (status) {
    case 'paid':
      return (
        <Badge variant="success" dot>
          Đã thanh toán
        </Badge>
      );
    case 'unpaid':
      return (
        <Badge variant="warning" dot>
          Chờ thanh toán
        </Badge>
      );
    case 'overdue':
      return (
        <Badge variant="danger" dot>
          Quá hạn
        </Badge>
      );
  }
}

function getMaintenanceStepIndex(status: MaintenanceStatus): number {
  switch (status) {
    case 'pending':
      return 0;
    case 'in_progress':
      return 1;
    case 'resolved':
      return 2;
  }
}

function formatShortVnd(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}tr`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}k`;
  return String(value);
}

function computeContractProgress(startDate?: string, endDate?: string): {
  pct: number;
  daysLeft: number;
} {
  if (!startDate || !endDate) return { pct: 0, daysLeft: 0 };
  const start = new Date(startDate).getTime();
  const end = new Date(endDate).getTime();
  const now = new Date(todayVN()).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) {
    return { pct: 65, daysLeft: 180 };
  }
  const total = end - start;
  const elapsed = Math.max(0, Math.min(total, now - start));
  const pct = Math.round((elapsed / total) * 100);
  const daysLeft = Math.max(0, Math.ceil((end - now) / (1000 * 60 * 60 * 24)));
  return { pct: Math.max(8, Math.min(100, pct)), daysLeft };
}

function getGreetingLabel(): string {
  const hours = new Date().getHours();
  return hours < 12 ? 'Chào buổi sáng' : hours < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
}

/**
 * Isolated 1-second curfew clock pills so ticking every second NEVER re-renders
 * the 2,000+ line StudentDashboardView tree on mobile WebView.
 */
const LiveCurfewClockPills: React.FC = React.memo(() => {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const hours = now.getHours();
  const minutes = now.getMinutes();
  const seconds = now.getSeconds();
  const timeStr = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(
    2,
    '0'
  )}:${String(seconds).padStart(2, '0')}`;

  const curfewSeconds = 23 * 3600;
  const currentSeconds = hours * 3600 + minutes * 60 + seconds;
  const isPastCurfew = currentSeconds >= curfewSeconds || hours < 5;

  let countdownLabel = '';
  let urgency: 'safe' | 'warning' | 'curfew' = 'safe';

  if (isPastCurfew) {
    countdownLabel = 'Đang giờ giới nghiêm (23:00 – 05:00)';
    urgency = 'curfew';
  } else {
    const diff = curfewSeconds - currentSeconds;
    const remH = Math.floor(diff / 3600);
    const remM = Math.floor((diff % 3600) / 60);
    const remS = diff % 60;
    countdownLabel = `Đóng cổng 23:00 · Còn ${String(remH).padStart(2, '0')}g ${String(
      remM
    ).padStart(2, '0')}p ${String(remS).padStart(2, '0')}s`;
    urgency = remH < 1 ? 'warning' : 'safe';
  }

  return (
    <>
      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.18] bg-white/[0.11] px-2.5 sm:px-3 py-1 font-mono text-xs tabular-nums text-slate-100 sm:backdrop-blur-md">
        <Clock className="h-3.5 w-3.5 text-sky-300" strokeWidth={1.6} />
        {timeStr}
      </span>

      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border px-2.5 sm:px-3 py-1 text-xs font-medium sm:backdrop-blur-md',
          urgency === 'curfew'
            ? 'border-rose-400/45 bg-rose-500/25 text-rose-100'
            : urgency === 'warning'
              ? 'border-amber-400/45 bg-amber-500/25 text-amber-100'
              : 'border-emerald-400/40 bg-emerald-500/20 text-emerald-100'
        )}
      >
        <Moon className="h-3.5 w-3.5" strokeWidth={1.6} />
        <span className="font-mono tabular-nums">{countdownLabel}</span>
      </span>
    </>
  );
});
LiveCurfewClockPills.displayName = 'LiveCurfewClockPills';

export const StudentDashboardView: React.FC<{
  monthText: string;
  yearText: string;
}> = ({ monthText, yearText }) => {
  const {
    user,
    currentStudent,
    theme,
    setActivePage,
    buildings,
    rooms,
    contracts,
    invoices,
    maintenanceRequests,
    announcements,
    gateCheckIns,
    passRequests,
    roomNotes: allRoomNotes,
    roomIotStates,
    recordGateCheckIn, dbSource,
    addRoomNote,
    updateRoomIotState,
    addToast,
    getRoomOccupants,
    getRoomEffectiveStatus,
    getBuildingById,
    getRoomById,
  } = useDorm();

  const isDark = theme === 'dark';
  const [chartMetric, setChartMetric] = useState<ChartMetric>('total');
  const [splitMode, setSplitMode] = useState<SplitMode>('personal');
  const [activityTab, setActivityTab] = useState<ActivityTab>('gate');
  const [selectedBedIndex, setSelectedBedIndex] = useState<number>(0);
  const [confettiKey, setConfettiKey] = useState<number>(0);
  const [confettiLabel, setConfettiLabel] = useState<string>('');
  const { containerRef: launchpadWaveRef, triggerWave: triggerLaunchpadWave } =
    useAnimeLaunchpadWave();

  // Interactive Room Status Broadcast + Room Weekly Chore & Sticky Notes (Synced to Supabase!)
  const [roomMood, setRoomMood] = useState<'in_room' | 'studying' | 'quiet' | 'out'>('in_room');
  const [noteDraft, setNoteDraft] = useState('');

  const greeting = useMemo(() => getGreetingLabel(), []);

  const myRoom = currentStudent?.roomId ? getRoomById(currentStudent.roomId) : undefined;
  const myBuilding = myRoom ? getBuildingById(myRoom.buildingId) : undefined;

  const activeRoomId = myRoom?.id ?? 'r-a1-101';
  const myRoomIot = useMemo(
    () => roomIotStates.find((s) => s.roomId === activeRoomId),
    [roomIotStates, activeRoomId]
  );
  const choreDoneToday = myRoomIot?.choreDoneToday ?? false;
  const roomNotes = useMemo(
    () => allRoomNotes.filter((n) => n.roomId === activeRoomId),
    [allRoomNotes, activeRoomId]
  );

  const campus3DBuildings = useMemo<CampusBuilding3DInfo[]>(() => {
    return buildings.map((b) => {
      const bRooms = rooms.filter((r) => r.buildingId === b.id);
      const emptyBeds = bRooms.reduce((sum, r) => {
        if (r.status === 'maintenance') return sum;
        return sum + Math.max(0, r.capacity - (r.occupiedCount ?? getRoomOccupants(r.id).length));
      }, 0);
      const occupiedRooms = bRooms.filter((r) => getRoomOccupants(r.id).length > 0).length;
      return {
        id: b.id,
        code: b.code,
        name: b.name,
        floors: b.floors,
        occupiedRooms,
        totalRooms: bRooms.length,
        emptyBeds,
        rooms: bRooms.map((r) => ({
          id: r.id,
          code: r.code,
          floor: r.floor,
          capacity: r.capacity,
          occupied: r.occupiedCount ?? getRoomOccupants(r.id).length,
          pricePerMonth: r.pricePerMonth,
          status: getRoomEffectiveStatus(r),
        })),
      };
    });
  }, [buildings, rooms, getRoomOccupants, getRoomEffectiveStatus]);
  const allOccupants = useMemo(
    () => (myRoom ? getRoomOccupants(myRoom.id) : []),
    [myRoom, getRoomOccupants]
  );

  const orderedOccupants = useMemo(() => {
    if (!currentStudent) return allOccupants;
    const me = allOccupants.find((s) => s.id === currentStudent.id);
    const others = allOccupants.filter((s) => s.id !== currentStudent.id);
    return me ? [me, ...others] : allOccupants;
  }, [allOccupants, currentStudent]);

  const myContract = currentStudent
    ? contracts.find((c) => c.studentId === currentStudent.id && c.status !== 'terminated')
    : undefined;

  const contractProgress = useMemo(
    () => computeContractProgress(myContract?.startDate, myContract?.endDate),
    [myContract?.startDate, myContract?.endDate]
  );

  const myInvoices = useMemo(
    () =>
      myRoom
        ? invoices
            .filter((inv) => inv.roomId === myRoom.id)
            .sort((a, b) => b.month.localeCompare(a.month))
        : [],
    [invoices, myRoom]
  );

  const myUnpaidInvoices = useMemo(
    () => myInvoices.filter((inv) => inv.status !== 'paid'),
    [myInvoices]
  );
  const myDebt = myUnpaidInvoices.reduce((sum, inv) => sum + inv.totalAmount, 0);
  const occupied = myRoom?.occupiedCount ?? orderedOccupants.length;
  const occupantDivisor = Math.max(1, occupied);
  const latestInvoice = myInvoices[0];
  const myPersonalDebt = Math.round(myDebt / occupantDivisor);

  const myMaintenance = useMemo(
    () =>
      currentStudent
        ? maintenanceRequests
            .filter(
              (m) =>
                m.studentId === currentStudent.id ||
                (currentStudent.roomId && m.roomId === currentStudent.roomId)
            )
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        : [],
    [maintenanceRequests, currentStudent]
  );

  const openMaintenanceCount = myMaintenance.filter((m) => m.status !== 'resolved').length;
  const featuredMaintenance = myMaintenance[0];

  const myGateLogs = useMemo(
    () =>
      currentStudent
        ? gateCheckIns.filter((g) => g.studentId === currentStudent.id)
        : [],
    [gateCheckIns, currentStudent]
  );

  const myPassRequests = useMemo(
    () =>
      currentStudent
        ? passRequests.filter((p) => p.studentId === currentStudent.id)
        : [],
    [passRequests, currentStudent]
  );

  const personalChartData = useMemo(() => {
    return [...myInvoices]
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-6)
      .map((inv) => ({
        id: inv.id,
        monthLabel: formatMonthLabel(inv.month).replace('Tháng ', ''),
        total: inv.totalAmount,
        electricity: inv.electricityUsage,
        water: inv.waterUsage,
        status: inv.status,
      }));
  }, [myInvoices]);

  const sortedAnnouncements = useMemo(() => {
    return [...announcements].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [announcements]);

  const tickerItems = useMemo(
    () =>
      sortedAnnouncements.slice(0, 5).map((a) => ({
        id: a.id,
        category: a.category,
        title: a.title,
        pinned: a.pinned,
      })),
    [sortedAnnouncements]
  );

  const handleQuickGateScan = (direction: 'in' | 'out' = 'in') => {
    if (!currentStudent || !myRoom) return;
    if (dbSource !== 'none') {
      addToast({ type: 'info', title: 'Quét tại cổng KTX', message: 'Xuất trình thẻ với nhân viên trực cổng.' });
      return;
    }
    recordGateCheckIn(
      currentStudent.id,
      myRoom.id,
      direction,
      `Cổng chính ${myBuilding?.code ?? 'A1'} · QR/NFC`
    );
    setActivityTab('gate');
    setConfettiLabel(
      direction === 'in'
        ? 'Điểm danh vào cổng KTX thành công!'
        : 'Đã ghi nhận rời cổng KTX'
    );
    setConfettiKey((k) => k + 1);
  };

  const handleToggleChoreDone = () => {
    const next = !choreDoneToday;
    updateRoomIotState(activeRoomId, { choreDoneToday: next });
    if (next) {
      setConfettiLabel(`Tuyệt vời! Đã hoàn thành trực nhật phòng ${myRoom?.code ?? ''}!`);
      setConfettiKey((k) => k + 1);
      addToast({
        type: 'success',
        title: 'Đã xác nhận trực nhật phòng',
        message: 'Trạng thái trực nhật đã được cập nhật cho cả phòng!',
      });
    }
  };

  const handleAddRoomNote = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = noteDraft.trim();
    if (!trimmed) return;
    addRoomNote(activeRoomId, currentStudent?.fullName ?? 'Bạn', trimmed);
    setNoteDraft('');
    addToast({
      type: 'info',
      title: `Đã ghim lời nhắn lên bảng phòng ${myRoom?.code ?? ''}`,
      message: trimmed,
    });
  };

  // SVG circular progress ring geometry for Contract card
  const ringRadius = 18;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - contractProgress.pct / 100);

  const selectedBedOccupant = orderedOccupants[selectedBedIndex];
  const bedCapacity = myRoom?.capacity ?? 4;

  // Roommate bill-split preview values
  const splitDivisor = splitMode === 'personal' ? occupantDivisor : 1;
  const splitTotal = latestInvoice ? Math.round(latestInvoice.totalAmount / splitDivisor) : 0;
  const splitRoomFee = latestInvoice ? Math.round(latestInvoice.roomFee / splitDivisor) : 0;
  const splitElecFee = latestInvoice
    ? Math.round(latestInvoice.electricityFee / splitDivisor)
    : 0;
  const splitWaterFee = latestInvoice ? Math.round(latestInvoice.waterFee / splitDivisor) : 0;
  const splitServiceFee = latestInvoice
    ? Math.round(latestInvoice.serviceFee / splitDivisor)
    : 0;

  return (
    <>
      {/* Confetti celebration portal (shared across Mobile & Desktop) */}
      <ConfettiBurst burstKey={confettiKey} label={confettiLabel} />

      {/* Dedicated Native-Style Mobile Student SuperApp (< md) */}
      <StudentMobileAppView
        greeting={greeting}
        userName={user?.name ?? 'Sinh viên'}
        currentStudent={currentStudent ?? undefined}
        myRoom={myRoom}
        myBuilding={myBuilding}
        myContract={myContract}
        contractPct={contractProgress.pct}
        contractDaysLeft={contractProgress.daysLeft}
        orderedOccupants={orderedOccupants}
        bedCapacity={bedCapacity}
        myDebt={myDebt}
        myPersonalDebt={myPersonalDebt}
        myUnpaidInvoices={myUnpaidInvoices}
        myMaintenance={myMaintenance}
        openMaintenanceCount={openMaintenanceCount}
        myGateLogs={myGateLogs}
        announcements={sortedAnnouncements}
        campus3DBuildings={campus3DBuildings}
        roomMood={roomMood}
        onChangeMood={(nextMood, label) => {
          setRoomMood(nextMood);
          addToast({
            type: 'info',
            title: `Trạng thái phòng ${myRoom?.code ?? ''}: ${label}`,
            message: 'Bạn cùng phòng đã nhận được trạng thái mới của bạn.',
          });
        }}
        choreDoneToday={choreDoneToday}
        onToggleChore={handleToggleChoreDone}
        roomNotes={roomNotes}
        noteDraft={noteDraft}
        onNoteDraftChange={setNoteDraft}
        onAddNote={handleAddRoomNote}
        onQuickGateScan={handleQuickGateScan}
        onNavigate={setActivePage}
        onNotify={(title, message) => addToast({ type: 'info', title, message })}
      />

      {/* Full Desktop Student Command Center (>= md) */}
      <div className="hidden md:block space-y-6 pb-4">

      {/* ================= 0. LIVE ANNOUNCEMENT MARQUEE TICKER ================= */}
      <LiveAnnouncementTicker
        items={tickerItems}
        onItemClick={() => setActivePage('operations')}
      />

      {/* ================= 1. LIVING `TIA SÁNG` HERO BANNER + 3D HOLO KEYCARD ================= */}
      <AuroraHeroStage shaderVariant="rays">
        {/* Top Live Status & Curfew Clock Row */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2.5 border-b border-white/[0.12] pb-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-sky-300/35 bg-sky-400/20 px-3 py-1 text-xs font-semibold text-sky-100 sm:backdrop-blur-md">
              <RadarPulseBadge active tone="emerald" />
              <ShinyText
                text="Cổng Sinh viên 3D thông minh"
                color="#bae6fd"
                shineColor="#ffffff"
                speed={2.8}
              />
            </span>

            <LiveCurfewClockPills />
          </div>
        </div>

        <div className="grid grid-cols-1 items-center gap-7 xl:grid-cols-12">
          {/* Left 7 cols: Live greeting, Curfew countdown, Smart Gate Check-in CTA */}
          <div className="xl:col-span-7 space-y-5">
            {/* Expressive Headline — Anime.js v5.1 SplitText + ScrambleText */}
            <div>
              <p className="text-sm font-medium text-sky-200/90">
                {greeting}, {currentStudent?.fullName ?? user?.name}
              </p>
              <h1 className="mt-1 text-3xl sm:text-4xl font-semibold tracking-[-0.025em] leading-[1.14] text-white">
                <AnimeSplitHeadline
                  text={myRoom ? `Phòng ${myRoom.code}` : 'Cổng nội trú'}
                />{' '}
                <span className="bg-gradient-to-r from-sky-300 via-blue-200 to-indigo-200 bg-clip-text font-normal text-transparent">
                  {monthText}, {yearText}
                </span>
              </h1>
              <p className="mt-2 text-sm text-slate-300/90">
                {myBuilding?.name ?? 'Ký túc xá TT601-K16'} · Tầng {myRoom?.floor ?? 1} · MSSV{' '}
                <AnimeScrambleCode
                  value={currentStudent?.studentCode ?? 'TT601001'}
                  className="font-mono font-semibold text-white"
                />{' '}
                · Lớp {currentStudent?.className ?? 'TT601-K16'}
              </p>
            </div>

            {/* Smart Gate Check-in — ONLY `Lần quét gần nhất` */}
            <div className="flex items-center gap-3 rounded-xl border border-white/[0.14] bg-white/[0.08] p-3.5 sm:backdrop-blur-md">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-400/20 text-sky-300 ring-1 ring-sky-300/35">
                <ScanLine className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1 text-xs text-slate-300">
                <p className="font-medium text-white">
                  Lần quét gần nhất:{' '}
                  <span className="font-mono text-sky-300">
                    {myGateLogs[0]?.timestamp ?? 'Chưa có lượt quét'}
                  </span>
                </p>
                <p className="mt-0.5 truncate text-slate-300/80">
                  {myGateLogs[0]?.gateName ?? 'Chưa xác định'} ·{' '}
                  {!myGateLogs.length ? '' : myGateLogs[0]?.direction === 'out' ? 'Đã ra ngoài' : 'Đang ở trong KTX'}
                </p>
              </div>
            </div>

            {/* Live Room Status Mood Broadcast Switcher — single-row scrollable on mobile */}
            <div className="flex max-w-full flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar sm:flex-wrap">
              <span className="mr-1 shrink-0 text-[11px] font-medium text-sky-200/80">
                Trạng thái:
              </span>
              {(
                [
                  { id: 'in_room' as const, label: 'Ở phòng', icon: Home },
                  { id: 'studying' as const, label: 'Đang tự học', icon: BookOpen },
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
                    onClick={() => {
                      setRoomMood(m.id);
                      addToast({
                        type: 'info',
                        title: `Trạng thái phòng ${myRoom?.code ?? ''}: ${m.label}`,
                        message: 'Bạn cùng phòng đã nhận được trạng thái mới của bạn.',
                      });
                    }}
                    className={cn(
                      'relative inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors',
                      active
                        ? 'text-white'
                        : 'border border-white/[0.12] bg-white/[0.05] text-slate-300 hover:bg-white/[0.12] hover:text-white'
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="student-room-mood"
                        transition={{ type: 'spring', stiffness: 360, damping: 26 }}
                        className="absolute inset-0 rounded-full bg-gradient-to-r from-[#2563eb] to-[#0ea5e9] shadow-[0_4px_14px_rgba(14,165,233,0.55)]"
                      />
                    )}
                    <Icon className="relative z-10 h-3 w-3" />
                    <span className="relative z-10">{m.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Hero Action Buttons — React Bits Magnet (desktop) + ThreeUI Meridian, Aster & Trochil */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Magnet
                disabled={typeof window !== 'undefined' && window.innerWidth < 768}
                padding={44}
                magnetStrength={3.2}
                tilt={5}
                scale={1.03}
              >
                <ThreeUIButton
                  variant="meridian"
                  icon={<ScanLine className="h-4 w-4" strokeWidth={1.85} />}
                  onClick={() => handleQuickGateScan('in')}
                >
                  {dbSource === 'none' ? 'Mô phỏng quét cổng' : 'Hướng dẫn tại cổng'}
                </ThreeUIButton>
              </Magnet>

              <ThreeUIButton
                variant="aster"
                icon={<QrCode className="h-4 w-4 text-sky-300" strokeWidth={1.7} />}
                trailingIcon={<ArrowRight className="h-3.5 w-3.5 text-sky-200" />}
                badge={
                  myUnpaidInvoices.length > 0 ? (
                    <span className="rounded-full bg-rose-500 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                      {myUnpaidInvoices.length}
                    </span>
                  ) : undefined
                }
                onClick={() => setActivePage('billing')}
              >
                Thanh toán VietQR
              </ThreeUIButton>

              <ThreeUIButton
                variant="trochil"
                icon={<Sparkles className="h-4 w-4 text-amber-300" strokeWidth={1.7} />}
                onClick={() => setActivePage('operations')}
              >
                Xin về muộn / Khách thăm
              </ThreeUIButton>
            </div>
          </div>

          {/* Right 5 cols: Spring-Physics Draggable 3D Holographic Keycard (Anime.js v5.1 createDraggable) */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.52, delay: 0.08, ease: EASE_UNSLOP }}
            className="xl:col-span-5"
          >
            <AnimeDraggableStage>
              <DormKeycard
                interactive
                onQuickScan={() => handleQuickGateScan('in')}
                studentName={currentStudent?.fullName ?? user?.name ?? 'Sinh viên'}
                studentCode={currentStudent?.studentCode ?? 'TT601001'}
                classNameLabel={currentStudent?.className ?? 'TT601-K16'}
                dateOfBirth={currentStudent?.dateOfBirth}
                faculty={currentStudent?.faculty}
                roomCode={myRoom?.code ?? 'Chưa xếp'}
                buildingName={myBuilding?.name ?? 'KTX SmartHub'}
                validUntil={myContract ? formatDate(myContract.endDate) : '30/06/2027'}
                statusTone={myDebt > 0 ? 'warning' : 'available'}
                statusLabel={myDebt > 0 ? 'Còn hóa đơn chưa thu' : 'Đang lưu trú ổn định'}
              />
            </AnimeDraggableStage>
          </motion.div>
        </div>
      </AuroraHeroStage>

      {/* ================= 1B. MOBILE SUPERAPP 4-ORB QUICK DOCK (< sm) ================= */}
      <div className="grid grid-cols-4 gap-2 sm:hidden">
        {[
          {
            id: 'scan',
            label: dbSource === 'none' ? 'Quét mẫu' : 'Tại cổng',
            icon: ScanLine,
            grad: 'from-sky-400 via-blue-500 to-indigo-600 shadow-[0_10px_20px_-6px_rgba(37,99,235,0.65)]',
            onClick: () => handleQuickGateScan('in'),
          },
          {
            id: 'pay',
            label: 'VietQR',
            icon: QrCode,
            badge: myUnpaidInvoices.length,
            grad: 'from-emerald-400 via-teal-500 to-cyan-600 shadow-[0_10px_20px_-6px_rgba(16,185,129,0.65)]',
            onClick: () => setActivePage('billing'),
          },
          {
            id: 'campus',
            label: 'Giặt & Sân',
            icon: Sparkles,
            grad: 'from-violet-400 via-indigo-500 to-blue-600 shadow-[0_10px_20px_-6px_rgba(99,102,241,0.65)]',
            onClick: () => setActivePage('campus'),
          },
          {
            id: 'fix',
            label: 'Báo hỏng',
            icon: Wrench,
            badge: openMaintenanceCount,
            grad: 'from-amber-400 via-orange-500 to-rose-500 shadow-[0_10px_20px_-6px_rgba(245,158,11,0.65)]',
            onClick: () => setActivePage('operations'),
          },
        ].map((q) => {
          const Icon = q.icon;
          return (
            <motion.button
              key={q.id}
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={q.onClick}
              className="flex flex-col items-center gap-1.5 rounded-2xl border border-[#1d4ed8]/[0.10] bg-white py-3 shadow-sm dark:border-sky-400/15 dark:bg-[#0e162b]"
            >
              <span
                className={cn(
                  'relative flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br text-white',
                  q.grad
                )}
              >
                <Icon className="h-4 w-4" strokeWidth={2} />
                {q.badge !== undefined && q.badge > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 font-mono text-[9px] font-bold text-white ring-2 ring-white dark:ring-[#0e162b]">
                    {q.badge}
                  </span>
                )}
              </span>
              <span className="text-[11px] font-semibold text-[#0f172a] dark:text-[#e2e8f0]">
                {q.label}
              </span>
            </motion.button>
          );
        })}
      </div>

      {/* ================= 2. DEEP-PRISM 3D VOLUMETRIC TELEMETRY KPI ROW (SWIPEABLE ON MOBILE) ================= */}
      <div className="flex items-center justify-between px-0.5 sm:hidden">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748b] dark:text-[#8ea0bd]">
          Chỉ số sinh viên · Vuốt ngang
        </p>
        <span className="font-mono text-[10px] font-semibold text-[#1d4ed8] dark:text-[#7dd3fc]">
          4 thẻ 3D →
        </span>
      </div>
      <StaggerGroup className="-mx-3.5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-3.5 pb-1.5 no-scrollbar sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0 xl:grid-cols-4">
        {/* KPI 1: Debt + personal share — Luminous Prism Telemetry Card */}
        <StaggerItem className="w-[78vw] max-w-[295px] shrink-0 snap-center sm:w-auto sm:max-w-none">
          <AnimatedBorderCard
            tone={myDebt > 0 ? 'amber' : 'emerald'}
            className="h-full shadow-[0_20px_44px_-16px_rgba(6,18,52,0.55)]"
            innerClassName="p-0 bg-[#0b1533]"
          >
            <SpotlightTile
              asButton
              disableLift
              roundedClassName="rounded-[14.5px]"
              onClick={() => setActivePage('billing')}
              spotlightColor={
                myDebt > 0 ? 'rgba(245, 158, 11, 0.28)' : 'rgba(16, 185, 129, 0.28)'
              }
              className={cn(
                'group h-full border-0 p-5 text-white shadow-none',
                myDebt > 0
                  ? 'bg-gradient-to-br from-[#1b1433] via-[#22163b] to-[#110d24]'
                  : 'bg-gradient-to-br from-[#071f26] via-[#0a2b34] to-[#061522]'
              )}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full"
                style={{
                  background:
                    myDebt > 0
                      ? 'radial-gradient(circle, rgba(245,158,11,0.34) 0%, transparent 70%)'
                      : 'radial-gradient(circle, rgba(52,211,153,0.34) 0%, transparent 70%)',
                }}
              />
              <div className="relative flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={cn(
                      'relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br text-white ring-1 ring-white/25',
                      myDebt > 0
                        ? 'from-amber-400 via-orange-500 to-rose-600 shadow-[0_8px_20px_-4px_rgba(245,158,11,0.7)]'
                        : 'from-emerald-400 via-teal-500 to-cyan-600 shadow-[0_8px_20px_-4px_rgba(16,185,129,0.7)]'
                    )}
                  >
                    <Receipt className="h-4 w-4" strokeWidth={2} />
                  </span>
                  <p className="text-xs font-semibold text-slate-200">
                    Công nợ phòng
                  </p>
                </div>
                {myDebt > 0 ? (
                  <RadarPulseBadge active tone="amber" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                )}
              </div>
              <div className="relative mt-4 flex items-end justify-between gap-2">
                <p
                  className={cn(
                    'text-2xl font-bold leading-none tabular-nums tracking-tight',
                    myDebt > 0 ? 'text-amber-300' : 'text-emerald-300'
                  )}
                >
                  <AnimatedNumber value={myDebt} formatter={formatCurrency} />
                </p>
                <MiniSparkline
                  points={[14, 18, 16, 17.5, 18.2]}
                  color={myDebt > 0 ? '#fbbf24' : '#34d399'}
                  className="w-16"
                />
              </div>
              <div className="relative mt-3.5 flex items-center justify-between border-t border-white/10 pt-2.5 text-xs">
                <span className="font-medium text-sky-200">
                  {myDebt > 0
                    ? `Phần bạn ~${formatCurrency(myPersonalDebt)}`
                    : 'Đã thanh toán đầy đủ'}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-sky-300 transition-transform group-hover:translate-x-1" />
              </div>
            </SpotlightTile>
          </AnimatedBorderCard>
        </StaggerItem>

        {/* KPI 2: Contract — Electric Sapphire 3D Glass Telemetry Card */}
        <StaggerItem className="w-[78vw] max-w-[295px] shrink-0 snap-center sm:w-auto sm:max-w-none">
          <AnimatedBorderCard
            tone="blue"
            className="h-full shadow-[0_20px_44px_-16px_rgba(6,18,52,0.55)]"
            innerClassName="p-0 bg-[#0b1533]"
          >
            <SpotlightTile
              asButton
              disableLift
              tilt3d
              roundedClassName="rounded-[14.5px]"
              onClick={() => setActivePage('students')}
              spotlightColor="rgba(56, 189, 248, 0.28)"
              className="group h-full border-0 bg-gradient-to-br from-[#09183c] via-[#0e2356] to-[#07112b] p-5 text-white shadow-none"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full"
                style={{
                  background: 'radial-gradient(circle, rgba(56,189,248,0.34) 0%, transparent 70%)',
                }}
              />
              <div className="relative flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600 text-white shadow-[0_8px_20px_-4px_rgba(56,189,248,0.75)] ring-1 ring-white/25">
                      <FileSignature className="h-4 w-4" strokeWidth={2} />
                    </span>
                    <p className="text-xs font-semibold text-slate-200">Hạn hợp đồng</p>
                  </div>
                  <p className="mt-3.5 font-mono text-xl font-bold leading-none tabular-nums text-white">
                    {myContract ? formatDate(myContract.endDate) : 'Chưa có'}
                  </p>
                </div>
                {myContract && (
                  <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
                    <svg className="h-12 w-12 -rotate-90" viewBox="0 0 44 44">
                      <circle
                        cx="22"
                        cy="22"
                        r={ringRadius}
                        fill="none"
                        stroke="rgba(255,255,255,0.14)"
                        strokeWidth="3.8"
                      />
                      <motion.circle
                        cx="22"
                        cy="22"
                        r={ringRadius}
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth="3.8"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        initial={{ strokeDashoffset: ringCircumference }}
                        animate={{ strokeDashoffset: ringOffset }}
                        transition={{ duration: 1.0, delay: 0.2, ease: EASE_UNSLOP }}
                      />
                    </svg>
                    <span className="absolute font-mono text-[10px] font-bold text-sky-200">
                      {contractProgress.pct}%
                    </span>
                  </div>
                )}
              </div>
              <div className="relative mt-3.5 flex items-center justify-between border-t border-white/10 pt-2.5 text-xs">
                <span className="text-slate-300">
                  {myContract ? `Còn ${contractProgress.daysLeft} ngày hiệu lực` : 'Gửi đơn đăng ký'}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-sky-300 transition-transform group-hover:translate-x-1" />
              </div>
            </SpotlightTile>
          </AnimatedBorderCard>
        </StaggerItem>

        {/* KPI 3: Room & Roommates — Practical Emerald 3D Glass Telemetry Card */}
        <StaggerItem className="w-[78vw] max-w-[295px] shrink-0 snap-center sm:w-auto sm:max-w-none">
          <AnimatedBorderCard
            tone="emerald"
            className="h-full shadow-[0_20px_44px_-16px_rgba(6,18,52,0.55)]"
            innerClassName="p-0 bg-[#0b1533]"
          >
            <SpotlightTile
              asButton
              disableLift
              tilt3d
              roundedClassName="rounded-[14.5px]"
              onClick={() => setActivePage('rooms')}
              spotlightColor="rgba(52, 211, 153, 0.28)"
              className="group h-full border-0 bg-gradient-to-br from-[#06232a] via-[#09323a] to-[#061822] p-5 text-white shadow-none"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full"
                style={{
                  background: 'radial-gradient(circle, rgba(52,211,153,0.34) 0%, transparent 70%)',
                }}
              />
              <div className="relative flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 via-green-500 to-teal-600 text-white shadow-[0_8px_20px_-4px_rgba(16,185,129,0.75)] ring-1 ring-white/25">
                    <Users className="h-4 w-4" strokeWidth={2} />
                  </span>
                  <p className="text-xs font-semibold text-slate-200">Phòng ở &amp; Sinh viên</p>
                </div>
                <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-200">
                  {myRoom?.code ?? 'KTX'}
                </span>
              </div>
              <div className="relative mt-4 flex items-end justify-between gap-2">
                <p className="text-2xl font-bold leading-none tabular-nums text-white">
                  <AnimatedNumber value={occupied} />
                  <span className="text-sm font-medium text-emerald-300/80">
                    /{bedCapacity} sinh viên
                  </span>
                </p>
                <span className="font-mono text-[11px] text-emerald-200/85">
                  Tầng {myRoom?.floor ?? 1}
                </span>
              </div>
              <div className="relative mt-3.5 flex items-center justify-between border-t border-white/10 pt-2.5 text-xs">
                <span className="truncate font-medium text-emerald-300">
                  {myBuilding?.name ?? 'Ký túc xá CTECH'}
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-emerald-300 transition-transform group-hover:translate-x-1" />
              </div>
            </SpotlightTile>
          </AnimatedBorderCard>
        </StaggerItem>

        {/* KPI 4: Maintenance & Late/Visitor Passes — Cosmic Violet 3D Glass Telemetry Card */}
        <StaggerItem className="w-[78vw] max-w-[295px] shrink-0 snap-center sm:w-auto sm:max-w-none">
          <AnimatedBorderCard
            tone="violet"
            className="h-full shadow-[0_20px_44px_-16px_rgba(6,18,52,0.55)]"
            innerClassName="p-0 bg-[#0b1533]"
          >
            <SpotlightTile
              asButton
              disableLift
              tilt3d
              roundedClassName="rounded-[14.5px]"
              onClick={() => setActivePage('operations')}
              spotlightColor="rgba(129, 140, 248, 0.30)"
              className="group h-full border-0 bg-gradient-to-br from-[#14123b] via-[#1c1a54] to-[#0d0f29] p-5 text-white shadow-none"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full"
                style={{
                  background: 'radial-gradient(circle, rgba(129,140,248,0.34) 0%, transparent 70%)',
                }}
              />
              <div className="relative flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-400 via-violet-500 to-fuchsia-600 text-white shadow-[0_8px_20px_-4px_rgba(129,140,248,0.75)] ring-1 ring-white/25">
                    <ShieldCheck className="h-4 w-4" strokeWidth={2} />
                  </span>
                  <p className="text-xs font-semibold text-slate-200">Sửa chữa &amp; Cổng</p>
                </div>
                <RadarPulseBadge active tone="blue" />
              </div>
              <p className="relative mt-4 text-2xl font-bold leading-none tabular-nums text-white">
                <AnimatedNumber value={openMaintenanceCount + myPassRequests.length} />{' '}
                <span className="text-sm font-medium text-indigo-200/80">hồ sơ</span>
              </p>
              <div className="relative mt-3.5 flex items-center justify-between border-t border-white/10 pt-2.5 text-xs">
                <span className="text-indigo-200/90">
                  {openMaintenanceCount} sửa chữa · {myPassRequests.length} phiếu cổng
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-indigo-300 transition-transform group-hover:translate-x-1" />
              </div>
            </SpotlightTile>
          </AnimatedBorderCard>
        </StaggerItem>
      </StaggerGroup>

      {/* ================= 2B. 6-TILE 3D VOLUMETRIC LAUNCHPAD DECK (DESKTOP/TABLET — MOBILE USES 4-ORB SUPERAPP BAR) ================= */}
      <div ref={launchpadWaveRef} className="hidden sm:block">
      <StaggerGroup className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
        {[
          {
            id: 'qr',
            label: 'Đóng phí VietQR',
            sub: myUnpaidInvoices.length > 0 ? `${myUnpaidInvoices.length} hóa đơn chờ` : 'Đã đóng đủ',
            icon: QrCode,
            page: 'billing' as const,
            orb: 'from-blue-400 via-blue-600 to-indigo-700 shadow-[0_10px_22px_-5px_rgba(37,99,235,0.65)]',
            cardBg: 'from-blue-50/90 via-white to-indigo-50/70 border-blue-200/70 dark:from-[#0f1c3d] dark:via-[#0c1630] dark:to-[#111938] dark:border-blue-400/25',
            glow: 'rgba(37, 99, 235, 0.22)',
          },
          {
            id: 'campus',
            label: 'Tiện ích & Giặt sấy',
            sub: '3 máy trống · Chợ SV',
            icon: Sparkles,
            page: 'campus' as const,
            orb: 'from-cyan-400 via-sky-500 to-blue-600 shadow-[0_10px_22px_-5px_rgba(14,165,233,0.65)]',
            cardBg: 'from-sky-50/90 via-white to-cyan-50/70 border-sky-200/70 dark:from-[#0a2138] dark:via-[#0a182d] dark:to-[#0c1d38] dark:border-sky-400/25',
            glow: 'rgba(14, 165, 233, 0.22)',
          },
          {
            id: 'repair',
            label: 'Báo hỏng CSVC',
            sub: 'Điện · Nước · Wifi',
            icon: Wrench,
            page: 'operations' as const,
            orb: 'from-amber-400 via-orange-500 to-rose-500 shadow-[0_10px_22px_-5px_rgba(245,158,11,0.65)]',
            cardBg: 'from-amber-50/90 via-white to-orange-50/70 border-amber-200/70 dark:from-[#261a14] dark:via-[#191522] dark:to-[#22161c] dark:border-amber-400/25',
            glow: 'rgba(245, 158, 11, 0.22)',
          },
          {
            id: 'pass',
            label: 'Xin về muộn / Khách',
            sub: `${myPassRequests.length} phiếu đã gửi`,
            icon: Moon,
            page: 'operations' as const,
            orb: 'from-indigo-400 via-violet-500 to-purple-600 shadow-[0_10px_22px_-5px_rgba(124,58,237,0.65)]',
            cardBg: 'from-indigo-50/90 via-white to-violet-50/70 border-indigo-200/70 dark:from-[#18153d] dark:via-[#11142c] dark:to-[#1a153a] dark:border-indigo-400/25',
            glow: 'rgba(124, 58, 237, 0.22)',
          },
          {
            id: 'room',
            label: 'Phòng 2D/3D & bạn ở',
            sub: myRoom ? `Phòng ${myRoom.code}` : 'Xem tòa nhà',
            icon: BedDouble,
            page: 'rooms' as const,
            orb: 'from-emerald-400 via-teal-500 to-cyan-600 shadow-[0_10px_22px_-5px_rgba(16,185,129,0.65)]',
            cardBg: 'from-emerald-50/90 via-white to-teal-50/70 border-emerald-200/70 dark:from-[#092424] dark:via-[#0b1926] dark:to-[#0a2128] dark:border-emerald-400/25',
            glow: 'rgba(16, 185, 129, 0.22)',
          },
          {
            id: 'contract',
            label: 'Hợp đồng & hồ sơ',
            sub: 'In HĐ · Gia hạn',
            icon: FileSignature,
            page: 'students' as const,
            orb: 'from-slate-500 via-slate-700 to-slate-900 shadow-[0_10px_22px_-5px_rgba(71,85,105,0.65)]',
            cardBg: 'from-slate-100/90 via-white to-blue-50/60 border-slate-200/80 dark:from-[#161c2e] dark:via-[#111626] dark:to-[#181e30] dark:border-slate-500/30',
            glow: 'rgba(100, 116, 139, 0.22)',
          },
        ].map((item, idx) => {
          const Icon = item.icon;
          return (
            <StaggerItem key={item.id}>
              <div onMouseEnter={() => triggerLaunchpadWave(idx)}>
              <SpotlightTile
                asButton
                tilt3d
                onClick={() => setActivePage(item.page)}
                spotlightColor={item.glow}
                className={cn('group bg-gradient-to-br p-4', item.cardBg)}
              >
                <div className="flex items-center justify-between">
                  <span
                    data-anime-orb="true"
                    className={cn(
                      'relative flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br text-white ring-1 ring-white/40 will-change-transform',
                      item.orb
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-1 top-0.5 h-[42%] rounded-t-xl bg-gradient-to-b from-white/45 to-transparent"
                    />
                    <Icon className="relative z-10 h-5 w-5" strokeWidth={1.85} />
                  </span>
                  <ArrowRight
                    className="h-4 w-4 text-[#1d4ed8] opacity-55 transition-all duration-200 group-hover:translate-x-1 group-hover:opacity-100 dark:text-sky-300"
                    strokeWidth={1.8}
                  />
                </div>
                <div className="mt-3.5">
                  <p className="text-xs font-bold text-[#0f172a] dark:text-white">
                    {item.label}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] font-medium text-[#475569] dark:text-slate-300">
                    {item.sub}
                  </p>
                </div>
              </SpotlightTile>
              </div>
            </StaggerItem>
          );
        })}
      </StaggerGroup>
      </div>

      {/* ================= 2C. FLAGSHIP INTERACTIVE BLENDER 3D TÒA N02 ================= */}
      <div className="relative">
        <Suspense
          fallback={
            <div className="flex h-[440px] items-center justify-center rounded-2xl border border-emerald-400/25 bg-[#062219] text-xs text-emerald-100">
              Đang khởi tạo mô hình Blender 3D Tòa N02...
            </div>
          }
        >
          <LazyStudent3DCampusModel
            buildings={campus3DBuildings}
            myBuildingCode={myBuilding?.code ?? 'A1'}
            myRoomCode={myRoom?.code ?? 'A1-101'}
            myFloor={myRoom?.floor ?? 1}
            onOpenRoomsPage={() => setActivePage('rooms')}
            onSelectBuilding={(code) =>
              addToast({
                type: 'info',
                title: `Đang xem Tòa ${code} trên bản đồ 3D`,
                message: 'Danh sách phòng thực tế đã mở ngay góc phải mô hình 3D.',
              })
            }
          />
        </Suspense>
      </div>

      {/* ================= 2D. SMART ROOM IOT ENERGY METER & KTX POMODORO FOCUS STUDIO ================= */}
      <ScrollRevealSection>
        <StudentSmartDeskWidget
          roomId={activeRoomId}
          roomCode={myRoom?.code ?? 'A1-101'}
          onSessionComplete={(mins) => {
            setConfettiLabel(`Xuất sắc! Hoàn thành phiên tự học ${mins} phút tại phòng ${myRoom?.code ?? ''}!`);
            setConfettiKey((k) => k + 1);
            addToast({
              type: 'success',
              title: `Hoàn thành phiên tự học ${mins} phút!`,
              message: 'Tiếp tục duy trì phong độ học tập ấn tượng cùng phòng KTX nhé.',
            });
          }}
        />
      </ScrollRevealSection>

      {/* ================= 3. PERSONAL CHART (7 COLS) + ROOMMATE BILL-SPLIT WIDGET (5 COLS) ================= */}
      <ScrollRevealSection className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left (7 cols): Personal Bills & Utility Usage Chart */}
        <SpotlightTile className="xl:col-span-7 p-6" spotlightColor="rgba(37, 99, 235, 0.08)">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <h2 className="text-base font-medium text-[#111827] dark:text-[#eef0f5]">
                Biểu đồ chi phí &amp; điện nước phòng {myRoom?.code ?? ''}
              </h2>
              <p className="mt-0.5 text-xs text-[#6b7487] dark:text-[#7a8296]">
                Biến động tiền phòng, điện (kWh) và nước (m³) qua các kỳ
              </p>
            </div>

            <SlidingTabs
              layoutId="student-chart-metric"
              activeTab={chartMetric}
              onChange={setChartMetric}
              noWrap
              tabs={[
                {
                  id: 'total',
                  label: 'Chi phí',
                  icon: <Receipt className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />,
                },
                {
                  id: 'electricity',
                  label: 'Điện',
                  icon: <Zap className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />,
                },
                {
                  id: 'water',
                  label: 'Nước',
                  icon: <Droplets className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />,
                },
              ]}
            />
          </div>

          {personalChartData.length === 0 ? (
            <EmptyState
              title="Chưa có dữ liệu hóa đơn"
              description="Biểu đồ chi phí và chỉ số điện nước của phòng sẽ xuất hiện khi có hóa đơn."
            />
          ) : (
            <>
              <AnimatePresence mode="wait">
                <motion.div
                  key={chartMetric}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={TRANSITION_MENU}
                  className="h-[220px] w-full"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={personalChartData}
                      margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="2 4"
                        stroke={isDark ? 'rgba(238,240,245,0.06)' : 'rgba(17,24,39,0.07)'}
                        vertical={false}
                      />
                      <XAxis
                        dataKey="monthLabel"
                        stroke={isDark ? '#7a8296' : '#6b7487'}
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                        style={{ fontFamily: 'JetBrains Mono, monospace' }}
                      />
                      <YAxis
                        stroke={isDark ? '#7a8296' : '#6b7487'}
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                        width={46}
                        tickFormatter={(v) =>
                          chartMetric === 'total' ? formatShortVnd(Number(v)) : String(v)
                        }
                        style={{ fontFamily: 'JetBrains Mono, monospace' }}
                      />
                      <Tooltip
                        cursor={{
                          fill: isDark ? 'rgba(238,240,245,0.04)' : 'rgba(29,78,216,0.05)',
                        }}
                        contentStyle={{
                          backgroundColor: isDark ? '#1a1e28' : '#ffffff',
                          borderColor: isDark
                            ? 'rgba(238,240,245,0.12)'
                            : 'rgba(17,24,39,0.10)',
                          borderRadius: '10px',
                          color: isDark ? '#eef0f5' : '#111827',
                          fontSize: '12px',
                        }}
                        formatter={(value) => {
                          const num = Number(value ?? 0);
                          if (chartMetric === 'total') return [formatCurrency(num), 'Tổng hóa đơn'];
                          if (chartMetric === 'electricity') return [`${num} kWh`, 'Điện tiêu thụ'];
                          return [`${num} m³`, 'Nước tiêu thụ'];
                        }}
                      />
                      <Bar dataKey={chartMetric} radius={[8, 8, 2, 2]} maxBarSize={44}>
                        {personalChartData.map((entry, idx) => {
                          const isLatest = idx === personalChartData.length - 1;
                          const color =
                            chartMetric === 'electricity'
                              ? isLatest
                                ? '#d97706'
                                : isDark
                                  ? '#785a28'
                                  : '#fcd34d'
                              : chartMetric === 'water'
                                ? isLatest
                                  ? '#0284c7'
                                  : isDark
                                    ? '#1e4e6e'
                                    : '#7dd3fc'
                                : isLatest
                                  ? isDark
                                    ? '#60a5fa'
                                    : '#1d4ed8'
                                  : isDark
                                    ? '#2a3347'
                                    : '#cbd5e1';
                          return <Cell key={entry.id} fill={color} />;
                        })}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </motion.div>
              </AnimatePresence>

              {latestInvoice && (
                <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-[#111827]/[0.07] pt-4 sm:grid-cols-4 dark:border-[#eef0f5]/[0.08]">
                  <div className="rounded-lg bg-[#f5f7fa] p-2.5 dark:bg-[#161a24]">
                    <p className="text-[11px] text-[#6b7487] dark:text-[#7a8296]">Tiền phòng</p>
                    <p className="mt-1 font-mono text-xs font-medium tabular-nums text-[#111827] dark:text-[#eef0f5]">
                      {formatCurrency(latestInvoice.roomFee)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#f5f7fa] p-2.5 dark:bg-[#161a24]">
                    <p className="text-[11px] text-[#6b7487] dark:text-[#7a8296]">
                      Điện ({latestInvoice.electricityUsage} kWh)
                    </p>
                    <p className="mt-1 font-mono text-xs font-medium tabular-nums text-[#d97706] dark:text-[#eab308]">
                      {formatCurrency(latestInvoice.electricityFee)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#f5f7fa] p-2.5 dark:bg-[#161a24]">
                    <p className="text-[11px] text-[#6b7487] dark:text-[#7a8296]">
                      Nước ({latestInvoice.waterUsage} m³)
                    </p>
                    <p className="mt-1 font-mono text-xs font-medium tabular-nums text-[#0284c7] dark:text-[#38bdf8]">
                      {formatCurrency(latestInvoice.waterFee)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#f5f7fa] p-2.5 dark:bg-[#161a24]">
                    <p className="text-[11px] text-[#6b7487] dark:text-[#7a8296]">Dịch vụ &amp; Net</p>
                    <p className="mt-1 font-mono text-xs font-medium tabular-nums text-[#111827] dark:text-[#eef0f5]">
                      {formatCurrency(latestInvoice.serviceFee)}
                    </p>
                  </div>
                </div>
              )}
            </>
          )}
        </SpotlightTile>

        {/* Right (5 cols): Interactive Roommate Bill-Split Calculator with Rotating Prism Border */}
        <AnimatedBorderCard tone="blue" className="xl:col-span-5" innerClassName="p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#1d4ed8] dark:text-[#60a5fa]" strokeWidth={1.6} />
                <h2 className="text-base font-medium text-[#111827] dark:text-[#eef0f5]">
                  Chia tiền phòng tự động
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-[#6b7487] dark:text-[#7a8296]">
                Chia đều kỳ gần nhất cho {occupantDivisor} thành viên đang ở
              </p>
            </div>

            <SlidingTabs
              layoutId="student-bill-split"
              activeTab={splitMode}
              onChange={setSplitMode}
              noWrap
              tabs={[
                { id: 'personal', label: 'Phần bạn' },
                { id: 'room', label: 'Cả phòng' },
              ]}
            />
          </div>

          {latestInvoice ? (
            <div className="mt-5 space-y-4">
              {/* Highlighted animated amount */}
              <div className="rounded-xl border border-[#1d4ed8]/20 bg-gradient-to-br from-[#eff6ff] to-white p-4 dark:border-[#4f7cff]/25 dark:from-[#14203c] dark:to-[#11141c]">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#4b5565] dark:text-[#a3a9b8]">
                    {splitMode === 'personal'
                      ? `Mỗi sinh viên (${formatMonthLabel(latestInvoice.month)})`
                      : `Tổng hóa đơn phòng ${myRoom?.code}`}
                  </span>
                  {getInvoiceBadge(latestInvoice.status)}
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1d4ed8] dark:text-[#7da3ff]">
                  <AnimatedNumber value={splitTotal} formatter={formatCurrency} />
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px] text-[#4b5565] dark:text-[#a3a9b8]">
                  <span>
                    Phòng: <strong className="font-mono">{formatCurrency(splitRoomFee)}</strong>
                  </span>
                  <span>
                    Điện: <strong className="font-mono">{formatCurrency(splitElecFee)}</strong>
                  </span>
                  <span>
                    Nước: <strong className="font-mono">{formatCurrency(splitWaterFee)}</strong>
                  </span>
                  <span>
                    Dịch vụ: <strong className="font-mono">{formatCurrency(splitServiceFee)}</strong>
                  </span>
                </div>
              </div>

              {/* Roommate Contribution Progress */}
              <div>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-medium text-[#4b5565] dark:text-[#a3a9b8]">
                    Tình trạng đóng góp thành viên
                  </span>
                  <span className="font-mono text-[#16a34a] dark:text-[#4cc38a]">
                    {latestInvoice.status === 'paid'
                      ? `${occupantDivisor}/${occupantDivisor} đã góp`
                      : `${Math.max(1, occupantDivisor - 1)}/${occupantDivisor} đã góp`}
                  </span>
                </div>
                <AnimatedBar
                  percent={
                    latestInvoice.status === 'paid'
                      ? 100
                      : Math.round(((occupantDivisor - 1) / occupantDivisor) * 100)
                  }
                  className={
                    latestInvoice.status === 'paid'
                      ? 'bg-[#16a34a] dark:bg-[#4cc38a]'
                      : 'bg-[#2563eb] dark:bg-[#60a5fa]'
                  }
                />

                <div className="mt-3 space-y-2">
                  {orderedOccupants.map((mate) => {
                    const isMe = mate.id === currentStudent?.id;
                    const contributed = latestInvoice.status === 'paid' || !isMe;
                    return (
                      <motion.div
                        key={mate.id}
                        whileHover={{ x: 3 }}
                        className="flex items-center justify-between rounded-lg border border-[#111827]/[0.06] bg-[#f8fafc] px-3 py-2 text-xs dark:border-[#eef0f5]/[0.07] dark:bg-[#161a24]"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={cn(
                              'flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-[10px] font-medium',
                              isMe
                                ? 'bg-[#1d4ed8] text-white'
                                : 'bg-[#e2e8f0] text-[#334155] dark:bg-[#232938] dark:text-[#cbd5e1]'
                            )}
                          >
                            {mate.fullName.split(' ').slice(-1)[0].slice(0, 2).toUpperCase()}
                          </span>
                          <span className="truncate font-medium text-[#111827] dark:text-[#eef0f5]">
                            {mate.fullName} {isMe ? '(Bạn)' : ''}
                          </span>
                        </div>

                        <span
                          className={cn(
                            'shrink-0 font-medium',
                            contributed
                              ? 'text-[#16a34a] dark:text-[#4cc38a]'
                              : 'text-[#d97706] dark:text-[#eab308]'
                          )}
                        >
                          {contributed ? 'Đã góp đủ' : 'Chờ bạn đóng'}
                        </span>
                      </motion.div>
                    );
                  })}
                </div>
              </div>

              {latestInvoice.status !== 'paid' && (
                <ThreeUIButton
                  variant="lumen"
                  icon={<QrCode className="h-4 w-4" />}
                  onClick={() => setActivePage('billing')}
                  className="w-full"
                >
                  Mở mã VietQR thanh toán ngay
                </ThreeUIButton>
              )}
            </div>
          ) : (
            <EmptyState
              title="Chưa có hóa đơn để chia"
              description="Khi Ban quản lý lập hóa đơn tháng, hệ thống sẽ tự động chia đều theo số bạn cùng phòng."
            />
          )}
        </AnimatedBorderCard>
      </ScrollRevealSection>

      {/* ================= 3B. INTERACTIVE ROOM WEEKLY CHORE SCHEDULE & QUICK STICKY NOTES ================= */}
      <ScrollRevealSection delay={0.05}>
        <AnimatedBorderCard tone="emerald" innerClassName="p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <h2 className="text-base font-medium text-[#111827] dark:text-[#eef0f5]">
                  Lịch trực nhật &amp; Bảng nhắn phòng {myRoom?.code ?? ''}
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-[#6b7487] dark:text-[#7a8296]">
                Phân công vệ sinh tuần này &amp; ghim tin nhắn nhanh với bạn cùng phòng
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <ThreeUISpringToggle
                checked={choreDoneToday}
                onChange={() => handleToggleChoreDone()}
                ariaLabel="Đánh dấu hoàn thành trực nhật hôm nay"
              />
              <ThreeUIButton
                variant={choreDoneToday ? 'attune' : 'lumen'}
                icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                onClick={handleToggleChoreDone}
                className="h-9 px-3.5 text-xs"
              >
                {choreDoneToday ? 'Đã hoàn thành' : 'Xác nhận trực nhật'}
              </ThreeUIButton>
            </div>
          </div>

          {/* Weekly Duty Rotation Strip */}
          <div className="mt-4 grid grid-cols-3 gap-2.5">
            {[
              { days: 'Thứ 2 – Thứ 3', person: orderedOccupants[0]?.fullName ?? 'Chưa phân công', active: true },
              { days: 'Thứ 4 – Thứ 5', person: orderedOccupants[1]?.fullName ?? 'Chưa phân công', active: false },
              { days: 'Thứ 6 – CN', person: orderedOccupants[2]?.fullName ?? 'Chưa phân công', active: false },
            ].map((slot) => (
              <motion.div
                key={slot.days}
                whileHover={{ y: -2 }}
                className={cn(
                  'rounded-xl border p-2.5 text-xs',
                  slot.active
                    ? 'border-emerald-500/35 bg-emerald-500/[0.07] dark:border-emerald-400/30 dark:bg-emerald-500/10'
                    : 'border-[#111827]/[0.07] bg-[#f8fafc] dark:border-[#eef0f5]/[0.08] dark:bg-[#161a24]'
                )}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                    {slot.days}
                  </span>
                  {slot.active && (
                    <span className="rounded bg-emerald-500 px-1 py-0.5 text-[9px] font-semibold text-white">
                      Hôm nay
                    </span>
                  )}
                </div>
                <p className="mt-1 truncate font-medium text-[#111827] dark:text-[#eef0f5]">
                  {slot.person}
                </p>
              </motion.div>
            ))}
          </div>

          {/* Room Quick Sticky Note Board */}
          <div className="mt-4 space-y-2">
            {roomNotes.slice(0, 2).map((note) => (
              <motion.div
                key={note.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-start justify-between gap-2 rounded-xl border border-[#111827]/[0.06] bg-[#f8fafc] px-3 py-2 text-xs dark:border-[#eef0f5]/[0.07] dark:bg-[#161a24]"
              >
                <div className="min-w-0">
                  <span className="font-medium text-[#1d4ed8] dark:text-[#7da3ff]">
                    {note.author}:
                  </span>{' '}
                  <span className="text-[#334155] dark:text-[#cbd5e1]">{note.text}</span>
                </div>
                <span className="shrink-0 font-mono text-[10px] text-[#6b7487]">
                  {note.time}
                </span>
              </motion.div>
            ))}

            <form onSubmit={handleAddRoomNote} className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Ghim tin nhắn nhanh cho bạn cùng phòng..."
                className="flex-1 rounded-xl border border-[#111827]/[0.10] bg-white px-3 py-2 text-xs text-[#111827] outline-none focus:border-[#1d4ed8] dark:border-[#eef0f5]/[0.12] dark:bg-[#161a24] dark:text-[#eef0f5]"
              />
              <motion.button
                type="submit"
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
                className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-[#1d4ed8] px-3 text-xs font-medium text-white shadow-sm hover:bg-[#1e40af]"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                <span>Ghim</span>
              </motion.button>
            </form>
          </div>
        </AnimatedBorderCard>
      </ScrollRevealSection>

      {/* ================= 4. INTERACTIVE BED FLOORPLAN (6 COLS) + GATE CHECK-IN & MAINTENANCE STEPPER (6 COLS) ================= */}
      <ScrollRevealSection className="grid grid-cols-1 gap-6 xl:grid-cols-12" delay={0.05}>
        {/* Left (6 cols): Interactive Room Bed Floorplan */}
        <SpotlightTile className="xl:col-span-6 p-6" spotlightColor="rgba(37, 99, 235, 0.10)">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-medium text-[#111827] dark:text-[#eef0f5]">
                Sơ đồ giường phòng {myRoom?.code ?? ''}
              </h2>
              <p className="mt-0.5 text-xs text-[#6b7487] dark:text-[#7a8296]">
                Nhấn từng giường để xem nhanh thông tin thành viên cùng phòng
              </p>
            </div>
            <Badge variant="success" dot>
              {occupied}/{bedCapacity} giường
            </Badge>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {Array.from({ length: bedCapacity }).map((_, idx) => {
              const occupant = orderedOccupants[idx];
              const isMe = occupant?.id === currentStudent?.id;
              const isSelected = selectedBedIndex === idx;
              return (
                <motion.button
                  key={idx}
                  type="button"
                  whileHover={{ y: -3, scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setSelectedBedIndex(idx)}
                  className={cn(
                    'relative flex items-center gap-3 rounded-xl border p-3 text-left transition-all duration-150',
                    isSelected
                      ? 'border-[#1d4ed8] bg-[#1d4ed8]/[0.07] ring-2 ring-[#1d4ed8]/20 dark:border-[#60a5fa] dark:bg-[#4f7cff]/15 dark:ring-[#60a5fa]/25'
                      : occupant
                        ? 'border-[#111827]/[0.08] bg-[#f8fafc] hover:border-[#1d4ed8]/30 dark:border-[#eef0f5]/[0.08] dark:bg-[#161a24]'
                        : 'border-dashed border-[#16a34a]/40 bg-[#16a34a]/[0.04] dark:border-[#4cc38a]/35'
                  )}
                >
                  <div
                    className={cn(
                      'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-semibold',
                      isMe
                        ? 'bg-[#1d4ed8] text-white shadow-sm'
                        : occupant
                          ? 'bg-[#e2e8f0] text-[#111827] dark:bg-[#232938] dark:text-[#eef0f5]'
                          : 'bg-[#16a34a]/15 text-[#16a34a] dark:text-[#4cc38a]'
                    )}
                  >
                    {occupant ? `G${idx + 1}` : <BedDouble className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-[#111827] dark:text-[#eef0f5]">
                      {occupant ? occupant.fullName : idx < occupied ? 'Đã có sinh viên' : `Giường ${idx + 1} trống`}
                    </p>
                    <p className="truncate font-mono text-[11px] text-[#6b7487] dark:text-[#7a8296]">
                      {isMe ? 'Giường của bạn' : occupant ? occupant.studentCode : 'Sẵn sàng xếp'}
                    </p>
                  </div>
                </motion.button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={selectedBedOccupant?.id ?? `empty-${selectedBedIndex}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={TRANSITION_MENU}
              className="mt-4 rounded-xl border border-[#111827]/[0.07] bg-[#f5f7fa] p-3.5 dark:border-[#eef0f5]/[0.08] dark:bg-[#161a24]"
            >
              {selectedBedOccupant ? (
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-medium text-[#111827] dark:text-[#eef0f5]">
                        {selectedBedOccupant.fullName}
                      </p>
                      {selectedBedOccupant.id === currentStudent?.id && (
                        <Badge variant="indigo">Bạn</Badge>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6b7487] dark:text-[#7a8296]">
                      <span className="inline-flex items-center gap-1">
                        <GraduationCap className="h-3.5 w-3.5" />
                        {selectedBedOccupant.className}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Phone className="h-3.5 w-3.5" />
                        {selectedBedOccupant.phone}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActivePage('rooms')}
                    className="shrink-0 text-xs font-medium text-[#1d4ed8] hover:underline dark:text-[#7da3ff]"
                  >
                    Xem phòng →
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#4b5565] dark:text-[#a3a9b8]">
                    Giường G{selectedBedIndex + 1} {selectedBedIndex < occupied ? 'đã có sinh viên' : 'đang trống'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActivePage('rooms')}
                    className="shrink-0 font-medium text-[#1d4ed8] hover:underline dark:text-[#7da3ff]"
                  >
                    Chi tiết
                  </button>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </SpotlightTile>

        {/* Right (6 cols): Tabbed Gate Check-in Log + 3-Step Maintenance Stepper */}
        <SpotlightTile className="xl:col-span-6 p-6" spotlightColor="rgba(16, 185, 129, 0.10)">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-medium text-[#111827] dark:text-[#eef0f5]">
                Nhật ký cổng KTX &amp; Sửa chữa
              </h2>
              <p className="mt-0.5 text-xs text-[#6b7487] dark:text-[#7a8296]">
                Theo dõi lịch sử quét thẻ QR/NFC và tiến độ kỹ thuật
              </p>
            </div>

            <SlidingTabs
              layoutId="student-activity-tab"
              activeTab={activityTab}
              onChange={setActivityTab}
              noWrap
              tabs={[
                { id: 'gate', label: `Cổng (${myGateLogs.length})` },
                { id: 'maintenance', label: `Sửa chữa (${myMaintenance.length})` },
              ]}
            />
          </div>

          <AnimatePresence mode="wait">
            {activityTab === 'gate' ? (
              <motion.div
                key="gate-panel"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={TRANSITION_MENU}
                className="space-y-2.5"
              >
                <div className="flex flex-wrap items-center gap-2 pb-1">
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => handleQuickGateScan('in')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-emerald-700"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    Quét vào cổng
                  </motion.button>
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => handleQuickGateScan('out')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#111827]/[0.12] bg-white px-3 py-1.5 text-xs font-medium text-[#111827] hover:bg-slate-50 dark:border-[#eef0f5]/[0.14] dark:bg-[#1a1e28] dark:text-[#eef0f5]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Ghi nhận ra ngoài
                  </motion.button>
                </div>

                {myGateLogs.slice(0, 4).map((log, idx) => (
                  <motion.div
                    key={log.id}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.28, delay: idx * 0.04, ease: EASE_UNSLOP }}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#111827]/[0.06] bg-[#f8fafc] px-3.5 py-2.5 dark:border-[#eef0f5]/[0.07] dark:bg-[#161a24]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={cn(
                          'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                          log.direction === 'in'
                            ? 'bg-emerald-500/[0.12] text-emerald-600 dark:text-emerald-400'
                            : 'bg-sky-500/[0.12] text-sky-600 dark:text-sky-400'
                        )}
                      >
                        {log.direction === 'in' ? (
                          <LogIn className="h-4 w-4" />
                        ) : (
                          <LogOut className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-[#111827] dark:text-[#eef0f5]">
                          {log.direction === 'in' ? 'Quét vào KTX' : 'Rời khỏi KTX'} · {log.gateName}
                        </p>
                        <p className="font-mono text-[11px] text-[#6b7487] dark:text-[#7a8296]">
                          {log.timestamp}
                        </p>
                      </div>
                    </div>
                    <Badge variant={log.onTime ? 'success' : 'warning'}>
                      {log.onTime ? 'Đúng giờ' : 'Sau 23h'}
                    </Badge>
                  </motion.div>
                ))}
              </motion.div>
            ) : (
              <motion.div
                key="maint-panel"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={TRANSITION_MENU}
              >
                {featuredMaintenance ? (
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-medium text-[#1d4ed8] dark:text-[#7da3ff]">
                            {featuredMaintenance.code}
                          </span>
                          <Badge variant="indigo">{featuredMaintenance.category}</Badge>
                        </div>
                        <p className="mt-1 text-sm font-medium text-[#111827] dark:text-[#eef0f5]">
                          {featuredMaintenance.title}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActivePage('operations')}
                        className="shrink-0 text-xs font-medium text-[#1d4ed8] hover:underline dark:text-[#7da3ff]"
                      >
                        Chi tiết →
                      </button>
                    </div>

                    {/* Animated 3-step stepper */}
                    {(() => {
                      const activeStep = getMaintenanceStepIndex(featuredMaintenance.status);
                      const steps = ['Chờ tiếp nhận', 'Đang xử lý', 'Hoàn thành'];
                      return (
                        <div className="grid grid-cols-3 gap-2">
                          {steps.map((label, idx) => {
                            const done = idx < activeStep || activeStep === 2;
                            const current = idx === activeStep && activeStep < 2;
                            return (
                              <div key={label} className="space-y-2">
                                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                                  {(done || current) && (
                                    <motion.div
                                      initial={{ scaleX: 0 }}
                                      animate={{ scaleX: 1 }}
                                      transition={{
                                        duration: 0.45,
                                        delay: idx * 0.12,
                                        ease: EASE_UNSLOP,
                                      }}
                                      style={{ transformOrigin: '0% 50%' }}
                                      className={cn(
                                        'h-full w-full rounded-full',
                                        done ? 'bg-emerald-500' : 'bg-amber-500'
                                      )}
                                    />
                                  )}
                                </div>
                                <div className="flex items-center gap-1.5 text-[11px] font-medium">
                                  {done ? (
                                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                                  ) : current ? (
                                    <RadarPulseBadge active tone="amber" />
                                  ) : (
                                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                                  )}
                                  <span
                                    className={cn(
                                      done
                                        ? 'text-emerald-700 dark:text-emerald-400'
                                        : current
                                          ? 'text-amber-700 dark:text-amber-400'
                                          : 'text-slate-400'
                                    )}
                                  >
                                    {label}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}

                    {featuredMaintenance.assignee && (
                      <p className="rounded-xl bg-[#f5f7fa] px-3.5 py-2.5 text-xs text-[#4b5565] dark:bg-[#161a24] dark:text-[#a3a9b8]">
                        Phụ trách:{' '}
                        <strong className="text-[#111827] dark:text-[#eef0f5]">
                          {featuredMaintenance.assignee}
                        </strong>
                        {featuredMaintenance.resolutionNote
                          ? ` — ${featuredMaintenance.resolutionNote}`
                          : ''}
                      </p>
                    )}
                  </div>
                ) : (
                  <EmptyState
                    icon={<Wrench className="h-6 w-6" />}
                    title="Phòng hoạt động ổn định"
                    description="Chưa có yêu cầu sửa chữa CSVC nào đang chờ xử lý."
                  />
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </SpotlightTile>
      </ScrollRevealSection>

      {/* ================= 5. RECENT INVOICES & ANNOUNCEMENTS ================= */}
      <ScrollRevealSection className="grid grid-cols-1 gap-6 lg:grid-cols-2" delay={0.05}>
        <Card padding="lg">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-medium text-[#111827] dark:text-[#eef0f5]">
              Hóa đơn gần đây
            </h2>
            <button
              type="button"
              onClick={() => setActivePage('billing')}
              className="text-xs font-medium text-[#1d4ed8] hover:underline dark:text-[#7da3ff]"
            >
              Xem tất cả →
            </button>
          </div>
          {myInvoices.length === 0 ? (
            <EmptyState
              title="Chưa có hóa đơn"
              description="Bạn chưa có hóa đơn phòng hoặc điện nước nào được lập."
            />
          ) : (
            <div className="divide-y divide-[#111827]/[0.06] dark:divide-[#eef0f5]/[0.06]">
              {myInvoices.slice(0, 4).map((inv) => {
                const room = getRoomById(inv.roomId);
                return (
                  <motion.div
                    key={inv.id}
                    whileHover={{ x: 4 }}
                    onClick={() => setActivePage('billing')}
                    className="flex cursor-pointer items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-1"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-medium text-[#111827] dark:text-[#eef0f5]">
                          {inv.invoiceCode}
                        </span>
                        {room && (
                          <RoomKeyTag
                            code={room.code}
                            tone={
                              inv.status === 'paid'
                                ? 'available'
                                : inv.status === 'unpaid'
                                  ? 'warning'
                                  : 'danger'
                            }
                          />
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[#6b7487] dark:text-[#7a8296]">
                        {formatMonthLabel(inv.month)} · Hạn đóng {formatDate(inv.dueDate)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-mono text-sm font-semibold tabular-nums text-[#111827] dark:text-[#eef0f5]">
                        {formatCurrency(inv.totalAmount)}
                      </p>
                      <div className="mt-1 flex items-center justify-end gap-1.5">
                        {getInvoiceBadge(inv.status)}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </Card>

        <Card padding="lg">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#1d4ed8] dark:text-[#7da3ff]" strokeWidth={1.6} />
              <h2 className="text-base font-medium text-[#111827] dark:text-[#eef0f5]">
                Thông báo từ Ban quản lý
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('operations')}
              className="text-xs font-medium text-[#1d4ed8] hover:underline dark:text-[#7da3ff]"
            >
              Xem tất cả →
            </button>
          </div>
          <div className="divide-y divide-[#111827]/[0.06] dark:divide-[#eef0f5]/[0.06]">
            {sortedAnnouncements.slice(0, 4).map((ann) => (
              <motion.div
                key={ann.id}
                whileHover={{ x: 4 }}
                onClick={() => setActivePage('operations')}
                className="cursor-pointer py-3 first:pt-1 last:pb-1"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-[#6b7487] dark:text-[#7a8296]">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#1d4ed8] dark:text-[#7da3ff]">
                    {ann.pinned && <Pin className="h-3 w-3" strokeWidth={1.6} />}
                    {ann.category}
                  </span>
                  <span className="font-mono text-[11px] tabular-nums">
                    {formatDate(ann.createdAt)}
                  </span>
                </div>
                <p className="mt-1 text-sm font-medium text-[#111827] dark:text-[#eef0f5]">
                  {ann.title}
                </p>
                <p className="mt-0.5 line-clamp-1 text-xs text-[#4b5565] dark:text-[#a3a9b8]">
                  {ann.content}
                </p>
              </motion.div>
            ))}
          </div>
        </Card>
      </ScrollRevealSection>
      </div>
    </>
  );
};
