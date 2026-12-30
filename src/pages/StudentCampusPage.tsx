import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Coffee,
  Copy,
  Dumbbell,
  Heart,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Stethoscope,
  Tag,
  Timer,
  Utensils,
  Wifi,
} from 'lucide-react';
import { useDorm } from '../context/DormContext';
import type { MarketPost } from '../types';
import {
  AnimatedNumber,
  EASE_UNSLOP,
  SlidingTabs,
  StaggerGroup,
  StaggerItem,
  TRANSITION_MENU,
} from '../components/motion/MotionPrimitives';
import {
  AnimatedBorderCard,
  ConfettiBurst,
  RadarPulseBadge,
  SpotlightTile,
  StudentPageBanner,
} from '../components/student/StudentFx';
import { ThreeUIButton } from '../components/student/ThreeUIShowcaseKit';
import { Badge, Button, Modal } from '../components/ui';
import { cn, formatCurrency } from '../utils/format';

type CampusTab = 'laundry' | 'booking' | 'market' | 'directory';

const CAMPUS_CONTACTS = [
  {
    id: 'c-sec',
    title: 'Trực ban Bảo vệ KTX 24/7',
    value: '024 3868 6016',
    desc: 'Hỗ trợ mở cổng khẩn cấp, nhận bưu phẩm và đảm bảo an ninh khu nội trú',
    icon: ShieldAlert,
    tone: 'text-rose-600 bg-rose-500/[0.12] dark:text-rose-400',
  },
  {
    id: 'c-med',
    title: 'Phòng Y tế Sinh viên',
    value: '024 3868 1155',
    desc: 'Sơ cứu, cấp thuốc cơ bản miễn phí · Tầng 1 Tòa A2 (07:00 – 22:00)',
    icon: Stethoscope,
    tone: 'text-emerald-600 bg-emerald-500/[0.12] dark:text-emerald-400',
  },
  {
    id: 'c-wifi',
    title: 'Wifi 6 KTX Tòa A1 (Miễn phí)',
    value: 'KTX_TT601_K16_2026',
    desc: 'Băng thông 500 Mbps · Tên mạng: KTX-SmartHub-A1-5G',
    icon: Wifi,
    tone: 'text-blue-600 bg-blue-500/[0.12] dark:text-blue-400',
  },
  {
    id: 'c-canteen',
    title: 'Căn-tin & Bếp ăn Sinh viên',
    value: '06:30 – 21:30',
    desc: 'Suất cơm sinh viên 25.000đ – 35.000đ · Hỗ trợ đặt trước qua thẻ KTX',
    icon: Utensils,
    tone: 'text-amber-600 bg-amber-500/[0.12] dark:text-amber-400',
  },
];

export const StudentCampusPage: React.FC = () => {
  const {
    currentStudent,
    getRoomById,
    addToast,
    laundryMachines: machines,
    facilityBookings: slots,
    marketPosts,
    toggleLaundryMachine,
    toggleFacilityBooking,
    toggleMarketPostLike,
    createMarketPost,
  } = useDorm();
  const myRoom = currentStudent?.roomId ? getRoomById(currentStudent.roomId) : undefined;

  const [activeTab, setActiveTab] = useState<CampusTab>('laundry');
  const [confettiKey, setConfettiKey] = useState(0);
  const [confettiLabel, setConfettiLabel] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const [marketCategory, setMarketCategory] = useState<string>('all');
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);
  const [postError, setPostError] = useState<string>('');
  const [postForm, setPostForm] = useState({
    title: '',
    price: 50000,
    category: 'Học tập' as MarketPost['category'],
    condition: 'Còn mới 95%',
  });

  const freeMachinesCount = machines.filter((m) => m.status === 'free').length;
  const myBookedMachines = machines.filter((m) => m.status === 'booked_by_me').length;
  const myBookedSlots = slots.filter((s) => s.booked).length;

  const filteredMarket = useMemo(() => {
    if (marketCategory === 'all') return marketPosts;
    return marketPosts.filter((p) => p.category === marketCategory);
  }, [marketPosts, marketCategory]);

  const handleToggleMachine = (machineId: string) => {
    const updated = toggleLaundryMachine(machineId, currentStudent?.id, myRoom?.code);
    if (!updated) return;
    if (updated.status === 'booked_by_me') {
      setConfettiLabel(`Đã đặt ${updated.name} (chu trình 45 phút)!`);
      setConfettiKey((k) => k + 1);
      addToast({
        type: 'success',
        title: `Đã khởi động ${updated.name}`,
        message: 'Lịch đặt máy giặt của bạn đã được xác nhận.',
      });
    } else {
      addToast({
        type: 'info',
        title: `Đã hủy đặt ${updated.name}`,
        message: 'Máy đã chuyển về trạng thái sẵn sàng cho sinh viên khác.',
      });
    }
  };

  const handleToggleSlot = (slotId: string) => {
    const updated = toggleFacilityBooking(slotId, currentStudent?.id);
    if (!updated) return;
    if (updated.booked) {
      setConfettiLabel(`Đã giữ chỗ ${updated.facility} (${updated.time})!`);
      setConfettiKey((k) => k + 1);
      addToast({
        type: 'success',
        title: `Đặt chỗ thành công: ${updated.facility}`,
        message: `Khung giờ ${updated.time} · ${updated.location}`,
      });
    } else {
      addToast({
        type: 'info',
        title: `Đã hủy lịch ${updated.facility}`,
      });
    }
  };

  const handleToggleLike = (postId: string) => {
    toggleMarketPostLike(postId);
  };

  const handleCreatePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!postForm.title.trim()) {
      setPostError('Vui lòng nhập tên món đồ hoặc giáo trình.');
      return;
    }
    const rawPrice = Number(postForm.price);
    const safePrice =
      postForm.category === 'Tặng miễn phí'
        ? 0
        : Number.isFinite(rawPrice)
          ? Math.max(0, Math.round(rawPrice))
          : 0;
    const newPost = createMarketPost({
      title: postForm.title.trim(),
      price: safePrice,
      category: postForm.category,
      roomCode: myRoom?.code ?? 'A1-101',
      sellerName: currentStudent?.fullName ?? 'Trần Minh Khang',
      phone: currentStudent?.phone ?? '0912345601',
      condition: postForm.condition.trim() || 'Còn mới',
    });
    setPostError('');
    setIsPostModalOpen(false);
    setPostForm({ title: '', price: 50000, category: 'Học tập', condition: 'Còn mới 95%' });
    setConfettiLabel('Đã đăng tin lên Chợ chia sẻ nội trú KTX!');
    setConfettiKey((k) => k + 1);
    addToast({
      type: 'success',
      title: 'Đăng tin chia sẻ thành công',
      message: newPost.title,
    });
  };

  const handleCopyText = (id: string, value: string, label: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(value).catch(() => {});
    }
    setCopiedId(id);
    addToast({
      type: 'info',
      title: `Đã sao chép ${label}`,
      message: value,
    });
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="space-y-6 pb-4">
      <ConfettiBurst burstKey={confettiKey} label={confettiLabel} />

      {/* Living WebGL Liquid Chrome Page Header (from @designcodeio/threeui) */}
      <StudentPageBanner
        theme="sapphire"
        shader="rays"
        badge="Hệ sinh thái Tiện ích Sinh viên Thông minh"
        title="Tiện ích & Cộng đồng KTX"
        subtitle="Theo dõi máy giặt IoT theo thời gian thực, đặt phòng tự học & sân thể thao, trao đổi đồ nội trú và tra cứu nhanh danh bạ KTX"
        stats={[
          { label: 'Máy giặt trống', value: `${freeMachinesCount}/${machines.length} máy` },
          { label: 'Lịch đã đặt', value: `${myBookedMachines + myBookedSlots} lịch` },
          { label: 'Tin chia sẻ SV', value: `${marketPosts.length} tin` },
        ]}
        rightSlot={
          <ThreeUIButton
            variant="lumen"
            icon={<Plus className="h-4 w-4" strokeWidth={1.8} />}
            onClick={() => {
              setActiveTab('market');
              setIsPostModalOpen(true);
            }}
          >
            Đăng tin chia sẻ đồ
          </ThreeUIButton>
        }
      />

      {/* Animated Sliding Tabs */}
      <SlidingTabs
        layoutId="student-campus-tab"
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          {
            id: 'laundry',
            label: 'Giặt sấy IoT',
            icon: <RefreshCw className="h-3.5 w-3.5" />,
            badge: (
              <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                {freeMachinesCount} trống
              </span>
            ),
          },
          {
            id: 'booking',
            label: 'Phòng tự học & Thể thao',
            icon: <Dumbbell className="h-3.5 w-3.5" />,
          },
          {
            id: 'market',
            label: 'Chợ chia sẻ SV',
            icon: <ShoppingBag className="h-3.5 w-3.5" />,
            badge: (
              <span className="rounded-full bg-blue-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-blue-700 dark:text-blue-300">
                {marketPosts.length}
              </span>
            ),
          },
          {
            id: 'directory',
            label: 'Wifi, Y tế & 24/7',
            icon: <Wifi className="h-3.5 w-3.5" />,
          },
        ]}
      />

      <AnimatePresence mode="wait">
        {/* ==================== TAB 1: SMART IOT LAUNDRY ==================== */}
        {activeTab === 'laundry' && (
          <motion.div
            key="tab-laundry"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={TRANSITION_MENU}
            className="space-y-4"
          >
            <StaggerGroup className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {machines.map((m) => {
                const isFree = m.status === 'free';
                const isMine = m.status === 'booked_by_me';
                const isSpinning = m.status === 'running' || isMine;

                const cardContent = (
                  <SpotlightTile
                    disableLift={isMine}
                    tilt3d={!isMine}
                    roundedClassName={isMine ? 'rounded-[14.5px]' : 'rounded-xl'}
                    topAccentClass={
                      !isMine
                        ? isFree
                          ? 'from-emerald-500 via-sky-400 to-transparent'
                          : 'from-amber-500 via-orange-400 to-transparent'
                        : undefined
                    }
                    className={cn(
                      'p-5 h-full',
                      isMine && 'border-0 shadow-none bg-gradient-to-br from-emerald-50/75 via-white to-white dark:from-emerald-950/30 dark:via-[#11141c] dark:to-[#11141c]'
                    )}
                    spotlightColor={
                      isFree
                        ? 'rgba(16, 185, 129, 0.16)'
                        : isMine
                          ? 'rgba(37, 99, 235, 0.16)'
                          : 'rgba(245, 158, 11, 0.12)'
                    }
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        {/* Animated Washing Drum Visual with Rising Bubbles */}
                        <div
                          className={cn(
                            'relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2',
                            isMine
                              ? 'border-emerald-400 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                              : isFree
                                ? 'border-sky-300 bg-sky-500/10 text-blue-600 dark:border-sky-500/40 dark:text-sky-300'
                                : 'border-amber-300 bg-amber-500/10 text-amber-600 dark:border-amber-500/40 dark:text-amber-300'
                          )}
                        >
                          {isSpinning &&
                            [0, 1, 2].map((b) => (
                              <motion.span
                                key={b}
                                aria-hidden="true"
                                animate={{
                                  y: [16, -18],
                                  opacity: [0, 0.85, 0],
                                  scale: [0.6, 1.15, 0.7],
                                }}
                                transition={{
                                  duration: 1.6 + b * 0.35,
                                  delay: b * 0.4,
                                  repeat: Infinity,
                                  ease: 'easeOut',
                                }}
                                style={{ left: `${22 + b * 24}%` }}
                                className="pointer-events-none absolute bottom-1 h-1.5 w-1.5 rounded-full bg-current"
                              />
                            ))}
                          <motion.div
                            animate={isSpinning ? { rotate: 360 } : { rotate: 0 }}
                            transition={
                              isSpinning
                                ? { duration: 2.2, repeat: Infinity, ease: 'linear' }
                                : undefined
                            }
                            className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-dashed border-current"
                          >
                            <RefreshCw className="h-4 w-4" />
                          </motion.div>
                        </div>

                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-semibold text-[#111827] dark:text-[#eef0f5]">
                              {m.name}
                            </h3>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              {m.capacityKg}kg
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-[#6b7487] dark:text-[#7a8296]">
                            {m.zone}
                          </p>
                        </div>
                      </div>

                      <Badge
                        variant={isFree ? 'success' : isMine ? 'indigo' : 'warning'}
                        dot
                      >
                        {isFree ? 'Đang trống' : isMine ? 'Của bạn' : 'Đang giặt'}
                      </Badge>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[#111827]/[0.06] pt-3.5 dark:border-[#eef0f5]/[0.08]">
                      <div className="text-xs">
                        {isSpinning ? (
                          <div className="space-y-0.5">
                            <p className="inline-flex items-center gap-1 font-mono font-semibold text-[#111827] dark:text-white">
                              <Timer className="h-3.5 w-3.5 text-amber-500" />
                              Còn <AnimatedNumber value={m.remainingMin} /> phút
                            </p>
                            <p className="text-[11px] text-[#6b7487] dark:text-[#7a8296]">
                              {m.mode}
                            </p>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                            <RadarPulseBadge active tone="emerald" />
                            <span className="font-medium">Sẵn sàng 10.000đ / lượt</span>
                          </div>
                        )}
                      </div>

                      {isFree ? (
                        <ThreeUIButton
                          variant="meridian"
                          onClick={() => handleToggleMachine(m.id)}
                          className="h-9 px-3.5 text-xs"
                        >
                          Đặt máy ngay
                        </ThreeUIButton>
                      ) : isMine ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleToggleMachine(m.id)}
                        >
                          Hủy đặt
                        </Button>
                      ) : (
                        <span className="text-[11px] font-medium text-slate-400">
                          Đang bận
                        </span>
                      )}
                    </div>
                  </SpotlightTile>
                );

                return (
                  <StaggerItem key={m.id}>
                    {isMine ? (
                      <AnimatedBorderCard tone="emerald" className="h-full" innerClassName="p-0">
                        {cardContent}
                      </AnimatedBorderCard>
                    ) : (
                      cardContent
                    )}
                  </StaggerItem>
                );
              })}
            </StaggerGroup>
          </motion.div>
        )}

        {/* ==================== TAB 2: STUDY ROOM & SPORTS BOOKING ==================== */}
        {activeTab === 'booking' && (
          <motion.div
            key="tab-booking"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={TRANSITION_MENU}
          >
            <StaggerGroup className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {slots.map((slot) => (
                <StaggerItem key={slot.id}>
                  <SpotlightTile
                    className="p-5"
                    spotlightColor={
                      slot.booked
                        ? 'rgba(16, 185, 129, 0.16)'
                        : 'rgba(37, 99, 235, 0.14)'
                    }
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div
                          className={cn(
                            'flex h-11 w-11 items-center justify-center rounded-xl',
                            slot.category === 'Tự học'
                              ? 'bg-indigo-500/[0.12] text-indigo-600 dark:text-indigo-400'
                              : 'bg-emerald-500/[0.12] text-emerald-600 dark:text-emerald-400'
                          )}
                        >
                          {slot.category === 'Tự học' ? (
                            <BookOpen className="h-5 w-5" />
                          ) : (
                            <Dumbbell className="h-5 w-5" />
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-semibold text-[#111827] dark:text-[#eef0f5]">
                              {slot.facility}
                            </h3>
                            <Badge variant={slot.category === 'Tự học' ? 'indigo' : 'success'}>
                              {slot.category}
                            </Badge>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#6b7487] dark:text-[#7a8296]">
                            <span className="inline-flex items-center gap-1 font-mono">
                              <Clock className="h-3.5 w-3.5" />
                              {slot.time}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5" />
                              {slot.location}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[#111827]/[0.06] pt-3.5 dark:border-[#eef0f5]/[0.08]">
                      <span className="text-xs text-[#4b5565] dark:text-[#a3a9b8]">
                        Còn{' '}
                        <strong className="font-mono text-[#111827] dark:text-white">
                          {slot.slotsLeft}
                        </strong>{' '}
                        suất trống hôm nay
                      </span>

                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.03 }}
                        whileTap={{ scale: 0.96 }}
                        onClick={() => handleToggleSlot(slot.id)}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-medium transition-colors',
                          slot.booked
                            ? 'bg-emerald-600 text-white shadow-sm'
                            : 'bg-[#1d4ed8] text-white shadow-sm hover:bg-[#1e40af]'
                        )}
                      >
                        {slot.booked ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Đã đặt chỗ (Hủy)</span>
                          </>
                        ) : (
                          <>
                            <Calendar className="h-3.5 w-3.5" />
                            <span>Đặt suất miễn phí</span>
                          </>
                        )}
                      </motion.button>
                    </div>
                  </SpotlightTile>
                </StaggerItem>
              ))}
            </StaggerGroup>
          </motion.div>
        )}

        {/* ==================== TAB 3: STUDENT EXCHANGE MARKET ==================== */}
        {activeTab === 'market' && (
          <motion.div
            key="tab-market"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={TRANSITION_MENU}
            className="space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SlidingTabs
                layoutId="student-market-cat"
                activeTab={marketCategory}
                onChange={setMarketCategory}
                tabs={[
                  { id: 'all', label: `Tất cả (${marketPosts.length})` },
                  { id: 'Học tập', label: 'Học tập' },
                  { id: 'Đồ phòng', label: 'Đồ phòng' },
                  { id: 'Điện tử', label: 'Điện tử' },
                  { id: 'Tặng miễn phí', label: 'Tặng miễn phí' },
                ]}
              />

              <Button
                variant="primary"
                size="sm"
                icon={<Plus className="h-4 w-4" />}
                onClick={() => setIsPostModalOpen(true)}
              >
                Đăng đồ chia sẻ
              </Button>
            </div>

            <StaggerGroup className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredMarket.map((post) => (
                <StaggerItem key={post.id}>
                  <SpotlightTile
                    className="p-5"
                    spotlightColor="rgba(99, 102, 241, 0.14)"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            variant={
                              post.price === 0 ? 'success' : 'indigo'
                            }
                          >
                            <span className="inline-flex items-center gap-1">
                              <Tag className="h-3 w-3" />
                              {post.category}
                            </span>
                          </Badge>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            Phòng {post.roomCode}
                          </span>
                          <span className="text-[11px] text-[#6b7487]">
                            {post.createdAt}
                          </span>
                        </div>

                        <h3 className="text-sm font-semibold text-[#111827] dark:text-[#eef0f5]">
                          {post.title}
                        </h3>
                        <p className="text-xs text-[#6b7487] dark:text-[#7a8296]">
                          Tình trạng: {post.condition} · Đăng bởi{' '}
                          <strong className="text-[#111827] dark:text-[#eef0f5]">
                            {post.sellerName}
                          </strong>
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        <p
                          className={cn(
                            'font-mono text-base font-bold',
                            post.price === 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-[#1d4ed8] dark:text-[#7da3ff]'
                          )}
                        >
                          {post.price === 0 ? 'Miễn phí' : formatCurrency(post.price)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[#111827]/[0.06] pt-3 dark:border-[#eef0f5]/[0.08]">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.9 }}
                        onClick={() => handleToggleLike(post.id)}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors',
                          post.liked
                            ? 'bg-rose-500/[0.12] text-rose-600 dark:text-rose-400'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                        )}
                      >
                        <Heart
                          className={cn('h-3.5 w-3.5', post.liked && 'fill-current')}
                        />
                        <span className="font-mono">{post.likes}</span>
                      </motion.button>

                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText(post.id, post.phone, `SĐT ${post.sellerName}`)
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#1d4ed8]/25 bg-[#1d4ed8]/[0.06] px-3 py-1.5 text-xs font-medium text-[#1d4ed8] transition-colors hover:bg-[#1d4ed8]/15 dark:border-[#4f7cff]/30 dark:bg-[#4f7cff]/15 dark:text-[#93b4ff]"
                      >
                        {copiedId === post.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                            <span>Đã chép SĐT</span>
                          </>
                        ) : (
                          <>
                            <Phone className="h-3.5 w-3.5" />
                            <span className="font-mono">{post.phone}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </SpotlightTile>
                </StaggerItem>
              ))}
            </StaggerGroup>
          </motion.div>
        )}

        {/* ==================== TAB 4: WIFI, HEALTHCARE & 24/7 DIRECTORY ==================== */}
        {activeTab === 'directory' && (
          <motion.div
            key="tab-directory"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={TRANSITION_MENU}
            className="space-y-4"
          >
            <StaggerGroup className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {CAMPUS_CONTACTS.map((item) => {
                const Icon = item.icon;
                return (
                  <StaggerItem key={item.id}>
                    <SpotlightTile className="p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <div
                            className={cn(
                              'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl',
                              item.tone
                            )}
                          >
                            <Icon className="h-5 w-5" />
                          </div>
                          <div>
                            <h3 className="text-sm font-semibold text-[#111827] dark:text-[#eef0f5]">
                              {item.title}
                            </h3>
                            <p className="mt-1 font-mono text-sm font-semibold text-[#1d4ed8] dark:text-[#7da3ff]">
                              {item.value}
                            </p>
                            <p className="mt-1 text-xs leading-relaxed text-[#6b7487] dark:text-[#7a8296]">
                              {item.desc}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleCopyText(item.id, item.value, item.title)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#111827]/[0.10] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111827] hover:bg-slate-50 dark:border-[#eef0f5]/[0.12] dark:bg-[#1a1e28] dark:text-[#eef0f5]"
                        >
                          {copiedId === item.id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          <span>{copiedId === item.id ? 'Đã chép' : 'Chép'}</span>
                        </button>
                      </div>
                    </SpotlightTile>
                  </StaggerItem>
                );
              })}
            </StaggerGroup>

            {/* Daily Canteen Special Strip */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: EASE_UNSLOP }}
              className="rounded-2xl border border-amber-400/25 bg-gradient-to-r from-amber-50/80 via-white to-blue-50/70 p-5 dark:border-amber-400/20 dark:from-amber-950/20 dark:via-[#11141c] dark:to-blue-950/20"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
                    <Coffee className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#111827] dark:text-white">
                      <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                      Thực đơn Căn-tin KTX hôm nay
                    </p>
                    <p className="mt-0.5 text-xs text-[#4b5565] dark:text-[#a3a9b8]">
                      Cơm sườn nướng mật ong (30k) · Bún bò Huế (32k) · Cơm gà xối mỡ (30k) · Trà đào cam sả (18k)
                    </p>
                  </div>
                </div>
                <Badge variant="success" dot>
                  Đang mở cửa
                </Badge>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal: Create Student Exchange Post */}
      <Modal
        isOpen={isPostModalOpen}
        onClose={() => {
          setIsPostModalOpen(false);
          setPostError('');
        }}
        title="Đăng tin chia sẻ / thanh lý đồ nội trú"
        subtitle="Hiển thị ngay cho toàn bộ sinh viên trong Khu Ký túc xá"
        size="md"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setIsPostModalOpen(false);
                setPostError('');
              }}
            >
              Hủy
            </Button>
            <Button type="submit" form="campus-post-form" variant="primary">
              Đăng tin ngay
            </Button>
          </div>
        }
      >
        <form id="campus-post-form" onSubmit={handleCreatePost} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Tên món đồ / giáo trình *
            </label>
            <input
              type="text"
              required
              value={postForm.title}
              onChange={(e) => {
                setPostForm((p) => ({ ...p, title: e.target.value }));
                if (postError) setPostError('');
              }}
              placeholder="VD: Quạt mini tích điện, Giáo trình Java nâng cao..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            {postError && (
              <p role="alert" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {postError}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Danh mục
              </label>
              <select
                value={postForm.category}
                onChange={(e) =>
                  setPostForm((p) => ({
                    ...p,
                    category: e.target.value as MarketPost['category'],
                  }))
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="Học tập">Học tập</option>
                <option value="Đồ phòng">Đồ phòng</option>
                <option value="Điện tử">Điện tử</option>
                <option value="Tặng miễn phí">Tặng miễn phí</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Giá pass (VNĐ)
              </label>
              <input
                type="number"
                min={0}
                step={5000}
                disabled={postForm.category === 'Tặng miễn phí'}
                value={postForm.category === 'Tặng miễn phí' ? 0 : postForm.price}
                onChange={(e) =>
                  setPostForm((p) => ({ ...p, price: Number(e.target.value) }))
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Tình trạng &amp; ghi chú ngắn
            </label>
            <input
              type="text"
              value={postForm.condition}
              onChange={(e) => setPostForm((p) => ({ ...p, condition: e.target.value }))}
              placeholder="VD: Mới 95%, giao tại sảnh Tòa A1"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
