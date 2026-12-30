import React, { useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  type MotionValue,
} from 'framer-motion';
import {
  Building2,
  LayoutDashboard,
  Receipt,
  Sparkles,
  Users,
  Wrench,
} from 'lucide-react';
import { useDorm } from '../../context/DormContext';
import type { PageId } from '../../types';
import { cn } from '../../utils/format';

interface DockItemDef {
  id: PageId;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number | string }>;
  gradient: string;
  glow: string;
  badge?: number;
}

const DockOrb: React.FC<{
  item: DockItemDef;
  active: boolean;
  mouseX: MotionValue<number>;
  onSelect: () => void;
}> = ({ item, active, mouseX, onSelect }) => {
  const ref = useRef<HTMLButtonElement>(null);
  const [hovered, setHovered] = useState(false);

  const distance = useTransform(mouseX, (val) => {
    const bounds = ref.current?.getBoundingClientRect();
    if (!bounds) return 220;
    return val - (bounds.x + bounds.width / 2);
  });

  const rawSize = useTransform(distance, [-135, 0, 135], [44, 62, 44]);
  const size = useSpring(rawSize, { mass: 0.14, stiffness: 260, damping: 18 });

  const rawLift = useTransform(distance, [-135, 0, 135], [0, -10, 0]);
  const y = useSpring(rawLift, { mass: 0.14, stiffness: 260, damping: 18 });

  const Icon = item.icon;

  return (
    <div className="relative flex flex-col items-center">
      <AnimatePresence>
        {hovered && (
          <motion.span
            initial={{ opacity: 0, y: 6, scale: 0.92 }}
            animate={{ opacity: 1, y: -6, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.94 }}
            transition={{ duration: 0.16 }}
            className="pointer-events-none absolute -top-11 whitespace-nowrap rounded-lg border border-sky-300/35 bg-[#061029]/95 px-2.5 py-1 text-[11px] font-semibold text-white shadow-xl backdrop-blur-md"
          >
            {item.label}
          </motion.span>
        )}
      </AnimatePresence>

      <motion.button
        ref={ref}
        type="button"
        onClick={onSelect}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        whileTap={{ scale: 0.9 }}
        style={{ width: size, height: size, y }}
        aria-label={item.label}
        className={cn(
          'relative flex items-center justify-center rounded-2xl bg-gradient-to-br text-white transition-shadow',
          item.gradient,
          active
            ? 'ring-2 ring-white/85 shadow-[0_10px_28px_-4px_rgba(56,189,248,0.8)]'
            : 'ring-1 ring-white/25 hover:ring-white/60'
        )}
      >
        {/* Top glass specular highlight */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-1 top-1 h-[42%] rounded-t-xl bg-gradient-to-b from-white/40 to-transparent"
        />

        <Icon className="relative z-10 h-5 w-5 drop-shadow-sm" strokeWidth={1.9} />

        {item.badge !== undefined && item.badge > 0 && (
          <span className="absolute -right-1 -top-1 z-20 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 font-mono text-[9px] font-bold text-white ring-2 ring-[#07122b]">
            {item.badge}
          </span>
        )}
      </motion.button>

      {/* Active glowing indicator dot */}
      <span
        aria-hidden="true"
        className={cn(
          'mt-1 h-1.5 w-1.5 rounded-full transition-all duration-200',
          active
            ? 'scale-100 bg-sky-300 shadow-[0_0_10px_rgba(56,189,248,0.95)]'
            : 'scale-0 bg-transparent'
        )}
      />
    </div>
  );
};

export const StudentFloatingDock: React.FC = () => {
  const {
    user,
    currentStudent,
    activePage,
    setActivePage,
    invoices,
    maintenanceRequests,
  } = useDorm();

  const mouseX = useMotionValue(Infinity);

  if (user?.role !== 'student') return null;

  const unpaidCount = invoices.filter(
    (inv) =>
      inv.status !== 'paid' &&
      currentStudent &&
      (inv.roomId === currentStudent.roomId || inv.studentId === currentStudent.id)
  ).length;

  const openMaintCount = maintenanceRequests.filter(
    (m) =>
      m.status !== 'resolved' &&
      currentStudent &&
      (m.studentId === currentStudent.id ||
        (currentStudent.roomId && m.roomId === currentStudent.roomId))
  ).length;

  const items: DockItemDef[] = [
    {
      id: 'dashboard',
      label: 'Tổng quan 3D',
      icon: LayoutDashboard,
      gradient: 'from-sky-400 via-blue-500 to-indigo-600',
      glow: 'rgba(56,189,248,0.65)',
    },
    {
      id: 'rooms',
      label: 'Phòng 2D & 3D',
      icon: Building2,
      gradient: 'from-emerald-400 via-teal-500 to-cyan-600',
      glow: 'rgba(16,185,129,0.65)',
    },
    {
      id: 'students',
      label: 'Hồ sơ & Hợp đồng',
      icon: Users,
      gradient: 'from-indigo-400 via-violet-500 to-purple-600',
      glow: 'rgba(139,92,246,0.65)',
    },
    {
      id: 'billing',
      label: 'Hóa đơn VietQR',
      icon: Receipt,
      gradient: 'from-amber-400 via-orange-500 to-rose-500',
      glow: 'rgba(245,158,11,0.65)',
      badge: unpaidCount,
    },
    {
      id: 'operations',
      label: 'Báo hỏng & Phiếu cổng',
      icon: Wrench,
      gradient: 'from-rose-400 via-pink-500 to-fuchsia-600',
      glow: 'rgba(244,63,94,0.65)',
      badge: openMaintCount,
    },
    {
      id: 'campus',
      label: 'Tiện ích & Giặt sấy IoT',
      icon: Sparkles,
      gradient: 'from-cyan-400 via-sky-500 to-blue-600',
      glow: 'rgba(6,182,212,0.65)',
    },
  ];

  return (
    <motion.nav
      aria-label="Thanh điều hướng nhanh 3D Sinh viên"
      initial={{ opacity: 0, y: 28 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
      onMouseMove={(e) => mouseX.set(e.pageX)}
      onMouseLeave={() => mouseX.set(Infinity)}
      className="fixed bottom-4 left-1/2 z-30 hidden -translate-x-1/2 items-end gap-2.5 rounded-[24px] border border-sky-300/30 bg-[#07112b]/[0.82] px-3.5 pb-2 pt-2.5 shadow-[0_22px_50px_-10px_rgba(3,10,30,0.85),inset_0_1px_0_rgba(255,255,255,0.28)] backdrop-blur-2xl md:flex"
    >
      {/* Top optical prism hairline */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-6 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-sky-300/80 to-transparent"
      />
      {items.map((item) => (
        <DockOrb
          key={item.id}
          item={item}
          active={activePage === item.id}
          mouseX={mouseX}
          onSelect={() => setActivePage(item.id)}
        />
      ))}
    </motion.nav>
  );
};
