import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  BedDouble,
  Check,
  CheckCircle2,
  Copy,
  DoorOpen,
  GraduationCap,
  Home,
  Layers,
  MapPin,
  Minus,
  Phone,
  Plus,
  Snowflake,
  Sparkles,
  Users,
  Wifi,
  Wind,
} from 'lucide-react';
import { useDorm } from '../../context/DormContext';
import type { Building, RoomType } from '../../types';
import { cn, formatCurrency } from '../../utils/format';
import {
  AnimatedBar,
  AnimatedNumber,
  EASE_UNSLOP,
  SlidingTabs,
  StaggerGroup,
  StaggerItem,
  TRANSITION_FAST,
  TRANSITION_MENU,
} from '../motion/MotionPrimitives';
import {
  AnimatedBorderCard,
  RadarPulseBadge,
  SpotlightTile,
  StudentPageBanner,
} from './StudentFx';
import { ThreeUIButton, ThreeUISpringToggle } from './ThreeUIShowcaseKit';

const LazyStudent3DCampusModel = lazy(() =>
  import('./Student3DCampusModel').then((m) => ({
    default: m.Student3DCampusModel,
  }))
);
import { Badge, Button, Card, EmptyState } from '../ui';
import { RoomKeyTag } from '../ui/RoomKeyTag';

interface BuildingSummaryItem {
  building: Building;
  totalRooms: number;
  emptyBeds: number;
  rate: number;
}

export const StudentRoomsExperience: React.FC<{
  buildingSummaries: BuildingSummaryItem[];
}> = ({ buildingSummaries }) => {
  const {
    currentStudent,
    rooms,
    roomIotStates,
    updateRoomIotState,
    setActivePage,
    getRoomOccupants,
    getRoomEffectiveStatus,
    getBuildingById,
    getRoomById,
    addToast,
  } = useDorm();

  const myRoom = currentStudent?.roomId ? getRoomById(currentStudent.roomId) : undefined;
  const myBuilding = myRoom ? getBuildingById(myRoom.buildingId) : undefined;
  const rawOccupants = useMemo(
    () => (myRoom ? getRoomOccupants(myRoom.id) : []),
    [myRoom, getRoomOccupants]
  );

  const occupants = useMemo(() => {
    if (!currentStudent) return rawOccupants;
    return [
      ...rawOccupants.filter((s) => s.id === currentStudent.id),
      ...rawOccupants.filter((s) => s.id !== currentStudent.id),
    ];
  }, [rawOccupants, currentStudent]);

  const myRoomStatus = myRoom ? getRoomEffectiveStatus(myRoom) : null;

  // Interactive Smart Room controls (Synced live with Supabase room_iot_states!)
  const [blueprintView, setBlueprintView] = useState<'2d' | '3d'>('2d');
  const [selectedBedIdx, setSelectedBedIdx] = useState<number>(0);
  const activeRoomId = myRoom?.id ?? 'r-a1-101';
  const myRoomIot = useMemo(
    () => roomIotStates.find((s) => s.roomId === activeRoomId),
    [roomIotStates, activeRoomId]
  );
  const acTemp = myRoomIot?.acTemp ?? 26;
  const acPower = myRoomIot?.acOn ?? true;
  const setAcTemp = (updater: number | ((prev: number) => number)) => {
    const next = typeof updater === 'function' ? updater(acTemp) : updater;
    updateRoomIotState(activeRoomId, { acTemp: next });
  };
  const setAcPower = (updater: boolean | ((prev: boolean) => boolean)) => {
    const next = typeof updater === 'function' ? updater(acPower) : updater;
    updateRoomIotState(activeRoomId, { acOn: next });
  };
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);
  const [buildingGenderFilter, setBuildingGenderFilter] = useState<string>('all');

  const capacity = myRoom?.capacity ?? 4;
  const safeSelectedBed = Math.min(selectedBedIdx, Math.max(0, capacity - 1));
  const occupied = myRoom?.occupiedCount ?? occupants.length;
  const selectedOccupant = occupants[safeSelectedBed];

  const filteredBuildings = useMemo(() => {
    if (buildingGenderFilter === 'all') return buildingSummaries;
    return buildingSummaries.filter((b) => b.building.gender === buildingGenderFilter);
  }, [buildingSummaries, buildingGenderFilter]);

  const handleCopy = (key: string, text: string, label: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedKey(key);
    addToast({
      type: 'info',
      title: `Đã sao chép ${label}`,
      message: text,
    });
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopiedKey(null), 1600);
  };

  return (
    <div className="space-y-6 pb-4">
      <StudentPageBanner
        theme="sapphire"
        shader="rays"
        badge="Không gian phòng nội trú 2D & 3D"
        title={myRoom ? `Phòng ${myRoom.code} & bạn cùng phòng` : 'Phòng ở & khu nội trú KTX'}
        subtitle="Khám phá bản vẽ mặt bằng phòng 2D trực quan, điều khiển tiện ích mô phỏng, kết nối bạn cùng phòng và so sánh các tòa nhà"
        stats={[
          { label: 'Phòng hiện tại', value: myRoom?.code ?? 'Chưa xếp' },
          { label: 'Tòa nhà', value: myBuilding?.name ?? 'KTX SmartHub' },
          {
            label: 'Sinh viên trong phòng',
            value: myRoom ? `${occupied}/${myRoom.capacity} giường` : '0',
          },
        ]}
        rightSlot={
          <ThreeUIButton
            variant="trochil"
            trailingIcon={<ArrowRight className="h-4 w-4" strokeWidth={1.7} />}
            onClick={() => setActivePage('students')}
          >
            Đăng ký / xin chuyển phòng
          </ThreeUIButton>
        }
      />

      {myRoom && myBuilding && myRoomStatus ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* ================= LEFT (7 COLS): INTERACTIVE 2D ARCHITECTURAL FLOORPLAN ================= */}
          <AnimatedBorderCard tone="blue" className="xl:col-span-7" innerClassName="p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="text-lg font-semibold text-[#111827] dark:text-[#eef0f5]">
                    {blueprintView === '2d' ? 'Mặt bằng 2D' : 'Mô hình 3D'} Phòng {myRoom.code}
                  </h2>
                  <RoomKeyTag
                    code={myRoom.code}
                    tone={
                      myRoomStatus === 'available'
                        ? 'available'
                        : myRoomStatus === 'almost_full'
                          ? 'warning'
                          : 'danger'
                    }
                  />
                </div>
                <p className="mt-0.5 text-xs text-[#6b7487] dark:text-[#7a8296]">
                  Chạm từng giường để xem hồ sơ sinh viên · Tương tác trực tiếp thiết bị điều hòa &amp; Wifi 6
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <SlidingTabs
                  layoutId="student-room-2d-3d"
                  activeTab={blueprintView}
                  onChange={setBlueprintView}
                  noWrap
                  tabs={[
                    { id: '2d', label: 'Mặt bằng 2D' },
                    {
                      id: '3d',
                      label: 'Mô hình 3D',
                      icon: <Layers className="h-3.5 w-3.5 shrink-0" />,
                    },
                  ]}
                />
                <Badge variant="indigo">
                  <AnimatedNumber value={myRoom.pricePerMonth} formatter={formatCurrency} /> / tháng
                </Badge>
              </div>
            </div>

            {blueprintView === '3d' ? (
              <div className="mt-5">
                <Suspense
                  fallback={
                    <div className="flex h-[320px] sm:h-[370px] items-center justify-center rounded-2xl bg-[#060d24] text-xs text-sky-200">
                      Đang tải mô hình 3D...
                    </div>
                  }
                >
                  <LazyStudent3DCampusModel
                    compact
                    heightClassName="h-[320px] sm:h-[370px]"
                    buildings={buildingSummaries.map((b) => ({
                      id: b.building.id,
                      code: b.building.code,
                      name: b.building.name,
                      floors: b.building.floors,
                      rooms: rooms.filter(r => r.buildingId === b.building.id).map(r => ({
                          ...r, status: getRoomEffectiveStatus(r), occupied: r.occupiedCount ?? getRoomOccupants(r.id).length,
                        })),
                        occupiedRooms: rooms.filter(r => r.buildingId === b.building.id && getRoomOccupants(r.id).length).length,
                      totalRooms: b.totalRooms,
                      emptyBeds: b.emptyBeds,
                    }))}
                    myBuildingCode={myBuilding.code}
                    myRoomCode={myRoom.code}
                    initialBed={safeSelectedBed + 1}
                    onBedChange={n => setSelectedBedIdx(n - 1)}
                    myFloor={myRoom.floor}
                  />
                </Suspense>
              </div>
            ) : (
            /* Interactive 2D Blueprint Canvas */
            <div className="relative mt-5 overflow-hidden rounded-2xl border-2 border-[#1d4ed8]/20 bg-gradient-to-br from-[#eff6ff] via-[#f8fbff] to-[#eef2ff] p-4 sm:p-5 dark:border-[#4f7cff]/25 dark:from-[#0b1328] dark:via-[#0e1730] dark:to-[#0a1020]">
              {/* Subtle Blueprint Grid */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-35 dark:opacity-20"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(37,99,235,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(37,99,235,0.14) 1px, transparent 1px)',
                  backgroundSize: '24px 24px',
                }}
              />

              {/* Live Cool Airflow Waves from Inverter AC when ON */}
              <AnimatePresence>
                {acPower && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    aria-hidden="true"
                    className="pointer-events-none absolute left-6 top-[74px] z-10 flex gap-3"
                  >
                    {[0, 1, 2].map((waveIdx) => (
                      <motion.span
                        key={waveIdx}
                        animate={{
                          y: [0, 18, 30],
                          opacity: [0, 0.65, 0],
                          scaleX: [0.85, 1.15, 0.9],
                        }}
                        transition={{
                          duration: 2.1,
                          delay: waveIdx * 0.45,
                          repeat: Infinity,
                          ease: 'easeOut',
                        }}
                        className="h-5 w-1 rounded-full bg-gradient-to-b from-sky-400/75 to-transparent blur-[0.5px]"
                      />
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Top Architectural Wall: Balcony + Smart AC + Wifi 6 */}
              <div className="relative z-10 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {/* Interactive Smart AC Inverter Control */}
                <div className="flex items-center justify-between gap-2 rounded-xl border border-sky-400/30 bg-white/90 px-3 py-2.5 shadow-xs backdrop-blur-sm dark:border-sky-400/25 dark:bg-[#111a33]/90">
                  <div className="flex items-center gap-2.5">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.92 }}
                      onClick={() => setAcPower((p) => !p)}
                      className={cn(
                        'flex h-9 w-9 items-center justify-center rounded-lg transition-colors',
                        acPower
                          ? 'bg-sky-500 text-white shadow-[0_0_14px_rgba(14,165,233,0.5)]'
                          : 'bg-slate-200 text-slate-500 dark:bg-slate-800'
                      )}
                      title="Bật / Tắt điều hòa mô phỏng"
                    >
                      <Snowflake className={cn('h-4 w-4', acPower && 'animate-spin')} style={{ animationDuration: '9s' }} />
                    </motion.button>
                    <div>
                      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Điều hòa Inverter
                      </p>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-sm font-bold text-[#111827] dark:text-white">
                          {acPower ? `${acTemp}°C` : 'Đang tắt'}
                        </span>
                        {acPower && acTemp >= 25 && (
                          <span className="whitespace-nowrap rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-700 dark:text-emerald-300">
                            Eco
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {acPower && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setAcTemp((t) => Math.max(18, t - 1))}
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          aria-label="Giảm nhiệt độ"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setAcTemp((t) => Math.min(28, t + 1))}
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          aria-label="Tăng nhiệt độ"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                    <ThreeUISpringToggle
                      checked={acPower}
                      onChange={setAcPower}
                      ariaLabel="Bật tắt điều hòa Inverter"
                    />
                  </div>
                </div>

                {/* Live Wifi 6 Access Point + 1-Click Copy Password */}
                <div className="flex items-center justify-between gap-2 rounded-xl border border-indigo-400/30 bg-white/90 px-3 py-2.5 shadow-xs backdrop-blur-sm dark:border-indigo-400/25 dark:bg-[#111a33]/90">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
                      <Wifi className="h-4 w-4" />
                      <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Wifi 6 · 500 Mbps
                      </p>
                      <p className="truncate font-mono text-xs font-semibold text-[#111827] dark:text-white">
                        KTX-{myRoom.code}-5G
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy('wifi', `KTX_${myRoom.code.replace('-', '')}_2026`, 'mật khẩu Wifi 6')
                    }
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#1d4ed8]/10 px-2.5 py-1.5 text-[11px] font-medium text-[#1d4ed8] transition-colors hover:bg-[#1d4ed8]/20 dark:bg-[#4f7cff]/20 dark:text-[#93b4ff]"
                  >
                    {copiedKey === 'wifi' ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-500" />
                        <span>Đã chép</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Chép pass</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Spatial Bed Floorplan Layout */}
              <div className="relative z-10 mt-4 grid grid-cols-2 gap-3.5 sm:gap-4">
                {Array.from({ length: capacity }).map((_, idx) => {
                  const occ = occupants[idx];
                  const isMe = occ?.id === currentStudent?.id;
                  const isSelected = safeSelectedBed === idx;

                  return (
                    <motion.button
                      key={idx}
                      type="button"
                      onClick={() => setSelectedBedIdx(idx)}
                      whileHover={{ y: -3, scale: 1.02 }}
                      whileTap={{ scale: 0.97 }}
                      className={cn(
                        'relative flex flex-col justify-between rounded-2xl border-2 p-3.5 text-left transition-all',
                        isSelected
                          ? 'border-[#1d4ed8] bg-white shadow-[0_12px_28px_-10px_rgba(37,99,235,0.45)] dark:border-[#60a5fa] dark:bg-[#152242]'
                          : occ
                            ? 'border-[#1d4ed8]/20 bg-white/85 hover:border-[#1d4ed8]/45 dark:border-[#4f7cff]/20 dark:bg-[#111a33]/85'
                            : 'border-dashed border-emerald-400/60 bg-emerald-50/50 hover:border-emerald-500 dark:border-emerald-500/40 dark:bg-emerald-950/20'
                      )}
                    >
                      {isSelected && (
                        <motion.span
                          layoutId="blueprint-active-bed"
                          transition={TRANSITION_MENU}
                          className="pointer-events-none absolute -inset-[2px] rounded-2xl ring-2 ring-[#2563eb] dark:ring-[#60a5fa]"
                        />
                      )}

                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 rounded-lg px-2 py-0.5 font-mono text-[11px] font-semibold',
                            isMe
                              ? 'bg-gradient-to-r from-[#1d4ed8] to-[#0284c7] text-white'
                              : occ
                                ? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
                                : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          )}
                        >
                          <BedDouble className="h-3.5 w-3.5" />
                          Giường G{idx + 1}
                        </span>
                        {isMe && <RadarPulseBadge active tone="blue" />}
                      </div>

                      <div className="mt-3">
                        <p className="truncate text-sm font-semibold text-[#111827] dark:text-white">
                          {occ ? occ.fullName : idx < occupied ? 'Đã có sinh viên' : 'Giường đang trống'}
                        </p>
                        <p className="mt-0.5 truncate font-mono text-[11px] text-[#6b7487] dark:text-[#94a3b8]">
                          {isMe
                            ? `Vị trí của bạn · ${occ.studentCode}`
                            : occ
                              ? `${occ.studentCode} · ${occ.className}`
                              : idx < occupied ? 'Thông tin riêng tư' : 'Sẵn sàng tiếp nhận sinh viên'}
                        </p>
                      </div>
                    </motion.button>
                  );
                })}
              </div>

              {/* Center Walkway & Door Indicator */}
              <div className="relative z-10 mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-[#1d4ed8]/25 bg-white/75 px-3.5 py-2 text-xs text-[#4b5565] dark:border-[#4f7cff]/25 dark:bg-[#0e162c]/75 dark:text-[#a3a9b8]">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <DoorOpen className="h-4 w-4 text-[#1d4ed8] dark:text-[#7da3ff]" />
                  Cửa ra vào khóa thẻ từ NFC · Tầng {myRoom.floor}
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px]">
                  <Wind className="h-3.5 w-3.5 text-sky-500" />
                  Ban công thoáng mát · Hướng Đông Nam
                </span>
              </div>
            </div>
            )}
          </AnimatedBorderCard>

          {/* ================= RIGHT (5 COLS): LIVE ROOMMATE INSPECTOR & AMENITIES ================= */}
          <div className="xl:col-span-5 flex flex-col gap-5">
            <SpotlightTile className="p-6" spotlightColor="rgba(37, 99, 235, 0.14)">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#1d4ed8] dark:text-[#7da3ff]" />
                  <h2 className="text-base font-medium text-[#111827] dark:text-[#eef0f5]">
                    Chi tiết Giường G{safeSelectedBed + 1}
                  </h2>
                </div>
                <Badge variant="indigo">
                  {occupied}/{capacity} sinh viên
                </Badge>
              </div>

              <AnimatePresence mode="wait">
                {selectedOccupant ? (
                  <motion.div
                    key={selectedOccupant.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={TRANSITION_MENU}
                    className="space-y-4"
                  >
                    <div className="flex items-center gap-3.5 rounded-2xl border border-[#1d4ed8]/15 bg-gradient-to-r from-[#eff6ff] to-white p-4 dark:border-[#4f7cff]/20 dark:from-[#14203e] dark:to-[#11141c]">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#1d4ed8] to-[#0284c7] font-mono text-sm font-bold text-white shadow-md">
                        {selectedOccupant.fullName
                          .split(' ')
                          .slice(-2)
                          .map((w) => w[0])
                          .join('')
                          .toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="truncate text-base font-semibold text-[#111827] dark:text-white">
                            {selectedOccupant.fullName}
                          </p>
                          {selectedOccupant.id === currentStudent?.id && (
                            <Badge variant="indigo">Bạn</Badge>
                          )}
                        </div>
                        <p className="font-mono text-xs font-medium text-[#1d4ed8] dark:text-[#7da3ff]">
                          MSSV: {selectedOccupant.studentCode}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 text-xs">
                      <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 dark:bg-[#161a24]">
                        <span className="inline-flex items-center gap-1.5 text-[#6b7487] dark:text-[#7a8296]">
                          <GraduationCap className="h-3.5 w-3.5" />
                          Lớp &amp; Khoa
                        </span>
                        <span className="font-medium text-[#111827] dark:text-[#eef0f5]">
                          {selectedOccupant.className} · {selectedOccupant.faculty}
                        </span>
                      </div>
                      <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 dark:bg-[#161a24]">
                        <span className="inline-flex items-center gap-1.5 text-[#6b7487] dark:text-[#7a8296]">
                          <MapPin className="h-3.5 w-3.5" />
                          Quê quán
                        </span>
                        <span className="font-medium text-[#111827] dark:text-[#eef0f5]">
                          {selectedOccupant.hometown}
                        </span>
                      </div>
                      <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 dark:bg-[#161a24]">
                        <span className="inline-flex items-center gap-1.5 text-[#6b7487] dark:text-[#7a8296]">
                          <Phone className="h-3.5 w-3.5" />
                          Điện thoại
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(
                              `phone-${selectedOccupant.id}`,
                              selectedOccupant.phone,
                              `SĐT ${selectedOccupant.fullName}`
                            )
                          }
                          className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#1d4ed8] hover:underline dark:text-[#7da3ff]"
                        >
                          <span>{selectedOccupant.phone}</span>
                          {copiedKey === `phone-${selectedOccupant.id}` ? (
                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="empty-bed-inspector"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="rounded-2xl border border-dashed border-emerald-400/50 bg-emerald-50/40 p-5 text-center dark:bg-emerald-950/20"
                  >
                    <BedDouble className="mx-auto h-7 w-7 text-emerald-600 dark:text-emerald-400" />
                    <p className="mt-2 text-sm font-semibold text-[#111827] dark:text-white">
                      Giường G{safeSelectedBed + 1} {safeSelectedBed < occupied ? 'đã có sinh viên' : 'hiện đang trống'}
                    </p>
                    <p className="mt-1 text-xs text-[#6b7487] dark:text-[#7a8296]">
                      {safeSelectedBed < occupied ? 'Thông tin riêng tư' : 'Có thể đăng ký nguyện vọng tại phòng ' + myRoom.code}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </SpotlightTile>

            {/* Room Amenities & Building Manager Card */}
            <SpotlightTile className="p-5" spotlightColor="rgba(16, 185, 129, 0.12)">
              <div className="flex items-center justify-between mb-3">
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#111827] dark:text-white">
                  <Sparkles className="h-4 w-4 text-emerald-500" />
                  Trang thiết bị trong phòng ({myRoom.amenities.length})
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {myRoom.amenities.map((item, idx) => (
                  <motion.span
                    key={item}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.25, delay: idx * 0.04, ease: EASE_UNSLOP }}
                    whileHover={{ y: -2, scale: 1.03 }}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/20 bg-emerald-500/[0.06] px-2.5 py-1 text-xs font-medium text-emerald-800 dark:text-emerald-300"
                  >
                    <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                    {item}
                  </motion.span>
                ))}
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-[#111827]/[0.06] pt-3 text-xs dark:border-[#eef0f5]/[0.08]">
                <span className="text-[#6b7487] dark:text-[#7a8296]">Cán bộ quản lý tòa:</span>
                <span className="font-semibold text-[#111827] dark:text-white">
                  {myBuilding.managerName}
                </span>
              </div>
            </SpotlightTile>
          </div>
        </div>
      ) : (
        <Card>
          <EmptyState
            icon={<Home className="h-8 w-8 text-blue-600" />}
            title="Bạn chưa được xếp phòng nội trú"
            description="Hãy tham khảo bảng giá các tòa nhà bên dưới và gửi đơn đăng ký nội trú để Ban quản lý xét duyệt."
            action={
              <Button variant="primary" onClick={() => setActivePage('students')}>
                Gửi đơn đăng ký ngay
              </Button>
            }
          />
        </Card>
      )}

      {/* ================= BUILDING DIRECTORY WITH GENDER FILTER ================= */}
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#111827] dark:text-[#eef0f5]">
              Khám phá Tòa nhà &amp; So sánh biểu phí KTX
            </h2>
            <p className="text-xs text-[#6b7487] dark:text-[#7a8296]">
              Lọc nhanh theo phân khu để chọn phòng nguyện vọng khi gia hạn hoặc chuyển phòng
            </p>
          </div>
          <SlidingTabs
            layoutId="student-building-filter"
            activeTab={buildingGenderFilter}
            onChange={setBuildingGenderFilter}
            noWrap
            tabs={[
              { id: 'all', label: 'Tất cả' },
              { id: 'Nam', label: 'Khu Nam' },
              { id: 'Nữ', label: 'Khu Nữ' },
              { id: 'Hỗn hợp', label: 'CLC' },
            ]}
          />
        </div>

        <StaggerGroup className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {filteredBuildings.map(({ building, totalRooms, emptyBeds, rate }) => {
            const bRooms = rooms.filter((r) => r.buildingId === building.id);
            const typesSummary = ([4, 6, 8, 10] as RoomType[])
              .map((type) => {
                const typeRooms = bRooms.filter((r) => r.type === type);
                if (typeRooms.length === 0) return null;
                const minPrice = Math.min(...typeRooms.map((r) => r.pricePerMonth));
                const freeBedsForType = typeRooms.reduce((sum, r) => {
                  if (getRoomEffectiveStatus(r) === 'maintenance') return sum;
                  return sum + Math.max(0, r.capacity - (r.occupiedCount ?? getRoomOccupants(r.id).length));
                }, 0);
                return { type, count: typeRooms.length, minPrice, freeBedsForType };
              })
              .filter(Boolean) as Array<{
              type: RoomType;
              count: number;
              minPrice: number;
              freeBedsForType: number;
            }>;

            return (
              <StaggerItem key={building.id}>
                <SpotlightTile
                  className="flex h-full flex-col justify-between p-5"
                  spotlightColor="rgba(37, 99, 235, 0.14)"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#1d4ed8] to-[#0284c7] font-mono text-sm font-bold text-white shadow-sm">
                          {building.code}
                        </div>
                        <div>
                          <h3 className="text-base font-semibold text-[#111827] dark:text-white">
                            {building.name}
                          </h3>
                          <p className="text-xs text-[#6b7487] dark:text-[#7a8296]">
                            {building.floors} tầng · {totalRooms} phòng
                          </p>
                        </div>
                      </div>
                      <Badge
                        variant={
                          building.gender === 'Nam'
                            ? 'info'
                            : building.gender === 'Nữ'
                              ? 'indigo'
                              : 'success'
                        }
                      >
                        Khu {building.gender}
                      </Badge>
                    </div>

                    <p className="mt-3 text-xs text-[#4b5565] dark:text-[#a3a9b8]">
                      {building.description}
                    </p>

                    <div className="mt-3.5 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[#6b7487] dark:text-[#7a8296]">Tỷ lệ lấp đầy</span>
                        <span className="font-mono font-semibold text-[#111827] dark:text-white">
                          <AnimatedNumber value={rate} formatter={(n) => `${Math.round(n)}%`} />
                        </span>
                      </div>
                      <AnimatedBar
                        percent={rate}
                        className="bg-gradient-to-r from-[#1d4ed8] to-[#0ea5e9]"
                      />
                    </div>

                    <div className="mt-4 space-y-2">
                      {typesSummary.map((ts) => (
                        <motion.div
                          key={ts.type}
                          whileHover={{ x: 3 }}
                          transition={TRANSITION_FAST}
                          className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-[#161a24]"
                        >
                          <div>
                            <span className="font-medium text-[#111827] dark:text-white">
                              Phòng {ts.type} người
                            </span>
                            <span className="ml-1.5 text-[#6b7487]">({ts.count} phòng)</span>
                          </div>
                          <div className="text-right">
                            <p className="font-mono font-semibold text-[#1d4ed8] dark:text-[#7da3ff]">
                              {formatCurrency(ts.minPrice)}
                            </p>
                            <p className="text-[11px] text-emerald-600 dark:text-emerald-400">
                              Còn {ts.freeBedsForType} giường
                            </p>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[#111827]/[0.06] pt-3 dark:border-[#eef0f5]/[0.08]">
                    <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      <AnimatedNumber value={emptyBeds} /> giường trống
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setActivePage('students')}
                    >
                      Đăng ký tòa này
                    </Button>
                  </div>
                </SpotlightTile>
              </StaggerItem>
            );
          })}
        </StaggerGroup>
      </div>
    </div>
  );
};
