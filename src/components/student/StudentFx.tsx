import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useSpring,
} from 'framer-motion';
import { Megaphone, Sparkles } from 'lucide-react';
import { cn } from '../../utils/format';
import { ThreeUIHeroShader, type ThreeUIShaderVariant } from './ThreeUIShowcaseKit';

function isTouchOrCompactScreen(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 768 || !window.matchMedia('(pointer: fine)').matches;
}

/* ======================== AURORA LIVING HERO STAGE ======================== */

export const AuroraHeroStage: React.FC<{
  children: React.ReactNode;
  shaderVariant?: ThreeUIShaderVariant;
  allowMobileWebGL?: boolean;
  className?: string;
}> = ({ children, shaderVariant = 'rays', allowMobileWebGL = false, className }) => {
  const shaderHue =
    shaderVariant === 'aurora'
      ? 0
      : shaderVariant === 'stream'
        ? 18
        : shaderVariant === 'horizon'
          ? 40
          : shaderVariant === 'liquid'
            ? 0
            : -10;

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        'relative overflow-hidden rounded-2xl sm:rounded-3xl border border-sky-300/30 bg-gradient-to-br from-[#060d24] via-[#0c1a44] to-[#050a1c] p-4 sm:p-7 text-white shadow-[0_24px_56px_-18px_rgba(3,12,38,0.68),inset_0_1px_0_rgba(255,255,255,0.20)]',
        className
      )}
    >
      {/* Silky 60fps CSS Aurora on mobile by default; full GPU WebGL on desktop or user tap */}
      <ThreeUIHeroShader
        key={`${shaderVariant}-${allowMobileWebGL ? 'gl' : 'auto'}`}
        variant={shaderVariant}
        hue={shaderHue}
        allowMobileWebGL={allowMobileWebGL}
        opacity={
          shaderVariant === 'aurora'
            ? 0.96
            : shaderVariant === 'rays'
              ? 0.92
              : shaderVariant === 'liquid'
                ? 0.64
                : 0.78
        }
      />

      {/* Soft targeted text-readability scrim so typography pops without muddying aurora colors */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#050c22]/60 via-[#071230]/[0.28] to-transparent"
      />

      {/* Ultra-subtle atmospheric dot-mesh texture */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            'radial-gradient(rgba(186,230,253,0.7) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
          maskImage: 'radial-gradient(ellipse 85% 80% at 50% 35%, #000 35%, transparent 100%)',
        }}
      />

      {/* Static top highlight hairline (0% CPU) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-10 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-sky-300/70 to-transparent"
      />

      <div className="relative z-10">{children}</div>
    </motion.section>
  );
};

/* ======================== MOUSE-FOLLOWING SPOTLIGHT TILE ======================== */

interface SpotlightTileProps {
  children: React.ReactNode;
  className?: string;
  spotlightColor?: string;
  topAccentClass?: string;
  roundedClassName?: string;
  disableLift?: boolean;
  tilt3d?: boolean;
  onClick?: () => void;
  asButton?: boolean;
}

export const SpotlightTile: React.FC<SpotlightTileProps> = ({
  children,
  className,
  spotlightColor = 'rgba(37, 99, 235, 0.14)',
  topAccentClass,
  roundedClassName = 'rounded-xl',
  disableLift = false,
  tilt3d = false,
  onClick,
  asButton = false,
}) => {
  const isTouch = isTouchOrCompactScreen();
  const mouseX = useMotionValue(-300);
  const mouseY = useMotionValue(-300);
  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rotateX = useSpring(rawRotateX, { stiffness: 280, damping: 22, mass: 0.5 });
  const rotateY = useSpring(rawRotateY, { stiffness: 280, damping: 22, mass: 0.5 });
  const [hovered, setHovered] = useState(false);

  const background = useMotionTemplate`radial-gradient(240px circle at ${mouseX}px ${mouseY}px, ${spotlightColor}, transparent 76%)`;

  const sharedClasses = cn(
    'relative overflow-hidden border border-[#111827]/[0.08] bg-white shadow-card transition-colors duration-200 hover:border-[#2563eb]/35 dark:border-[#eef0f5]/[0.09] dark:bg-[#11141c] dark:shadow-none dark:hover:border-[#60a5fa]/40',
    roundedClassName,
    className
  );

  // Zero-overhead touch path: skip desktop pointer spotlight, 3D tilt springs, and JS loops on phones
  if (isTouch) {
    const mobileAccent = topAccentClass ? (
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-x-0 top-0 z-20 h-[3px] bg-gradient-to-r',
          topAccentClass
        )}
      />
    ) : null;

    if (asButton) {
      return (
        <button
          type="button"
          onClick={onClick}
          className={cn(
            sharedClasses,
            'w-full text-left transition-transform duration-150 active:scale-[0.985]'
          )}
        >
          {mobileAccent}
          <div className="relative z-10 h-full">{children}</div>
        </button>
      );
    }

    return (
      <div onClick={onClick} className={sharedClasses}>
        {mobileAccent}
        <div className="relative z-10 h-full">{children}</div>
      </div>
    );
  }

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    mouseX.set(x);
    mouseY.set(y);
    if (tilt3d) {
      const px = x / rect.width;
      const py = y / rect.height;
      rawRotateY.set((px - 0.5) * 8);
      rawRotateX.set((0.5 - py) * 7);
    }
  };

  const handleMouseLeave = () => {
    setHovered(false);
    if (tilt3d) {
      rawRotateX.set(0);
      rawRotateY.set(0);
    }
  };

  const topAccentElement = topAccentClass ? (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-x-0 top-0 z-20 h-[3px] overflow-hidden bg-gradient-to-r',
        topAccentClass
      )}
    />
  ) : null;

  const tiltStyle = tilt3d
    ? {
        rotateX,
        rotateY,
        transformPerspective: 900,
        transformStyle: 'preserve-3d' as const,
      }
    : undefined;

  if (asButton) {
    return (
      <motion.button
        type="button"
        onClick={onClick}
        onMouseMove={handleMouseMove}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={handleMouseLeave}
        style={tiltStyle}
        whileHover={disableLift ? undefined : { y: -4, scale: 1.012 }}
        whileTap={disableLift ? { scale: 0.99 } : { scale: 0.975 }}
        transition={{ type: 'spring', stiffness: 360, damping: 24 }}
        className={cn(sharedClasses, 'w-full text-left')}
      >
        {topAccentElement}
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-200"
          style={{ background, opacity: hovered ? 1 : 0 }}
        />
        <div className="relative z-10 h-full">{children}</div>
      </motion.button>
    );
  }

  return (
    <motion.div
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={handleMouseLeave}
      style={tiltStyle}
      whileHover={disableLift ? undefined : { y: -3 }}
      transition={{ type: 'spring', stiffness: 320, damping: 26 }}
      className={sharedClasses}
    >
      {topAccentElement}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-200"
        style={{ background, opacity: hovered ? 1 : 0 }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </motion.div>
  );
};

/* ======================== SCROLL-REVEAL SECTION ======================== */

export const ScrollRevealSection: React.FC<{
  children: React.ReactNode;
  className?: string;
  delay?: number;
}> = ({ children, className, delay = 0 }) => {
  if (isTouchOrCompactScreen()) {
    return <div className={cn('cv-auto', className)}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.44, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

/* ======================== LIVE ANNOUNCEMENT MARQUEE TICKER ======================== */

export interface TickerItem {
  id: string;
  category: string;
  title: string;
  pinned?: boolean;
}

export const LiveAnnouncementTicker: React.FC<{
  items: TickerItem[];
  onItemClick?: () => void;
}> = ({ items, onItemClick }) => {
  if (items.length === 0) return null;
  const isTouch = isTouchOrCompactScreen();
  const topItem = items[0];

  // Zero-GPU idle mobile announcement bar (no continuous 60fps marquee waking WebView!)
  if (isTouch) {
    return (
      <button
        type="button"
        onClick={onItemClick}
        className="flex w-full items-center gap-2.5 rounded-xl border border-[#1d4ed8]/20 bg-white px-2.5 py-2 text-left shadow-sm active:scale-[0.99] transition-transform dark:border-[#4f7cff]/25 dark:bg-[#0f172a]"
      >
        <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#1d4ed8] px-2 py-1 text-[10px] font-semibold text-white">
          <Megaphone className="h-3 w-3" strokeWidth={1.8} />
          <span>Tin KTX</span>
        </span>
        <span className="min-w-0 flex-1 truncate text-xs font-medium text-[#1e293b] dark:text-[#e2e8f0]">
          {topItem.title}
        </span>
        {items.length > 1 && (
          <span className="shrink-0 rounded-full bg-[#1d4ed8]/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#1d4ed8] dark:bg-[#38bdf8]/15 dark:text-[#7dd3fc]">
            +{items.length - 1}
          </span>
        )}
      </button>
    );
  }

  const doubled = [...items, ...items];

  return (
    <div className="student-ticker-wrap relative flex items-center overflow-hidden rounded-xl border border-[#1d4ed8]/20 bg-gradient-to-r from-[#eff6ff] via-white to-[#eff6ff] py-2 pl-2.5 pr-2 shadow-sm dark:border-[#4f7cff]/25 dark:from-[#0f172a] dark:via-[#111827] dark:to-[#0f172a]">
      <div className="relative z-10 mr-2.5 flex shrink-0 items-center gap-1.5 rounded-lg bg-[#1d4ed8] px-2.5 py-1 text-[11px] font-medium text-white shadow-sm">
        <span className="h-1.5 w-1.5 rounded-full bg-sky-200" />
        <Megaphone className="h-3 w-3" strokeWidth={1.75} />
        <span className="hidden xs:inline sm:inline">Bản tin KTX</span>
      </div>

      <div className="relative flex-1 overflow-hidden">
        <div
          className="student-ticker-track flex w-max items-center gap-8 whitespace-nowrap"
          style={{ animationDuration: `${Math.max(24, items.length * 9)}s` }}
        >
          {doubled.map((item, idx) => (
            <button
              key={`${item.id}-${idx}`}
              type="button"
              onClick={onItemClick}
              className="group inline-flex items-center gap-2 text-xs text-[#1e293b] transition-colors hover:text-[#1d4ed8] dark:text-[#cbd5e1] dark:hover:text-[#7da3ff]"
            >
              <span className="rounded bg-[#1d4ed8]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#1d4ed8] dark:bg-[#4f7cff]/20 dark:text-[#93b4ff]">
                {item.category}
              </span>
              <span className="font-medium">{item.title}</span>
              <span className="text-[#94a3b8] dark:text-[#475569]">•</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ======================== SONAR RADAR PULSE RING ======================== */

export const RadarPulseBadge: React.FC<{
  active?: boolean;
  tone?: 'emerald' | 'amber' | 'blue';
  className?: string;
}> = ({ active = true, tone = 'emerald', className }) => {
  const palette =
    tone === 'amber'
      ? { ring: 'border-amber-400', dot: 'bg-amber-400' }
      : tone === 'blue'
        ? { ring: 'border-sky-400', dot: 'bg-sky-400' }
        : { ring: 'border-emerald-400', dot: 'bg-emerald-400' };

  const isTouch = isTouchOrCompactScreen();
  return (
    <span className={cn('relative inline-flex h-3 w-3 items-center justify-center', className)}>
      {active && !isTouch && (
        <span
          className={cn(
            'absolute inline-flex h-2.5 w-2.5 animate-ping rounded-full opacity-60',
            palette.dot
          )}
        />
      )}
      <span className={cn('relative h-2 w-2 rounded-full', palette.dot)} />
    </span>
  );
};

/* ======================== SHIMMER CTA BUTTON ======================== */

export const ShimmerButton: React.FC<{
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
}> = ({ children, onClick, className }) => (
  <motion.button
    type="button"
    onClick={onClick}
    whileHover={{ y: -2, scale: 1.02 }}
    whileTap={{ scale: 0.97 }}
    transition={{ type: 'spring', stiffness: 380, damping: 22 }}
    className={cn(
      'relative inline-flex h-10 items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-[#2563eb] via-[#1d4ed8] to-[#3b82f6] px-4 text-sm font-medium text-white shadow-[0_10px_24px_-6px_rgba(37,99,235,0.65)] transition-shadow hover:shadow-[0_14px_32px_-6px_rgba(59,130,246,0.85)]',
      className
    )}
  >
    <motion.span
      aria-hidden="true"
      initial={{ x: '-140%' }}
      animate={{ x: '240%' }}
      transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 2.4, ease: 'easeInOut' }}
      className="pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/30 to-transparent"
    />
    <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
  </motion.button>
);

/* ======================== FULL-VIEWPORT CONFETTI CELEBRATION ======================== */

const CONFETTI_COLORS = [
  '#2563eb',
  '#38bdf8',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#8b5cf6',
  '#facc15',
];

export const ConfettiBurst: React.FC<{
  burstKey: number;
  label?: string;
}> = ({ burstKey, label }) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (burstKey <= 0) return;
    setVisible(true);
    const timer = window.setTimeout(() => setVisible(false), 2300);
    return () => window.clearTimeout(timer);
  }, [burstKey]);

  const pieces = useMemo(
    () =>
      Array.from({ length: 44 }, (_, idx) => {
        const angle = (idx / 44) * Math.PI * 2 + (idx % 3) * 0.14;
        const speed = 150 + ((idx * 53) % 280);
        return {
          id: idx,
          dx: Math.cos(angle) * speed,
          dy: Math.sin(angle) * speed - 110,
          rotate: (idx % 2 === 0 ? 1 : -1) * (220 + ((idx * 47) % 420)),
          color: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
          w: idx % 3 === 0 ? 10 : 7,
          h: idx % 3 === 0 ? 6 : 11,
          round: idx % 4 === 0,
        };
      }),
    []
  );

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {visible && (
        <div
          key={`confetti-${burstKey}`}
          className="pointer-events-none fixed inset-0 z-[90] overflow-hidden"
          aria-hidden="true"
        >
          <div className="absolute left-1/2 top-[28%] -translate-x-1/2 -translate-y-1/2">
            {pieces.map((p) => (
              <motion.span
                key={p.id}
                initial={{ x: 0, y: 0, scale: 0, opacity: 1, rotate: 0 }}
                animate={{
                  x: p.dx,
                  y: [0, p.dy, p.dy + 320],
                  scale: [0.4, 1.15, 0.85],
                  opacity: [1, 1, 0],
                  rotate: p.rotate,
                }}
                transition={{
                  duration: 1.95,
                  ease: [0.16, 1, 0.3, 1],
                }}
                style={{
                  width: p.w,
                  height: p.h,
                  backgroundColor: p.color,
                  borderRadius: p.round ? '9999px' : '2px',
                }}
                className="absolute block shadow-sm"
              />
            ))}

            {label && (
              <motion.div
                initial={{ opacity: 0, scale: 0.75, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: -12 }}
                exit={{ opacity: 0, scale: 0.9, y: -28 }}
                transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-emerald-400/40 bg-[#0b1533]/95 px-4 py-2 text-sm font-medium text-white shadow-2xl backdrop-blur-md"
              >
                <Sparkles className="h-4 w-4 text-amber-300" />
                <span>{label}</span>
              </motion.div>
            )}
          </div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};

/* ======================== ROTATING PRISM BORDER CARD ======================== */

export const AnimatedBorderCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
  tone?: 'blue' | 'emerald' | 'amber' | 'violet';
}> = ({ children, className, innerClassName, tone = 'blue' }) => {
  const isTouch = isTouchOrCompactScreen();

  if (isTouch) {
    const mobileRim =
      tone === 'emerald'
        ? 'bg-gradient-to-br from-emerald-400/60 via-sky-400/35 to-teal-500/45'
        : tone === 'amber'
          ? 'bg-gradient-to-br from-amber-400/65 via-orange-400/35 to-rose-500/45'
          : tone === 'violet'
            ? 'bg-gradient-to-br from-indigo-400/65 via-sky-400/35 to-violet-500/45'
            : 'bg-gradient-to-br from-sky-400/65 via-blue-500/35 to-indigo-500/45';

    return (
      <div
        className={cn(
          'relative overflow-hidden rounded-2xl p-[1.5px] shadow-[0_12px_28px_-14px_rgba(3,12,38,0.45)]',
          mobileRim,
          className
        )}
      >
        <div
          className={cn(
            'relative z-10 h-full w-full rounded-[14.5px] bg-white/95 dark:bg-[#11141c]/95',
            innerClassName
          )}
        >
          {children}
        </div>
      </div>
    );
  }

  const conic =
    tone === 'emerald'
      ? 'conic-gradient(from 0deg, transparent 0deg, rgba(16,185,129,0.75) 65deg, rgba(56,189,248,0.85) 120deg, transparent 190deg, transparent 360deg)'
      : tone === 'amber'
        ? 'conic-gradient(from 0deg, transparent 0deg, rgba(245,158,11,0.85) 65deg, rgba(239,68,68,0.75) 125deg, transparent 195deg, transparent 360deg)'
        : tone === 'violet'
          ? 'conic-gradient(from 0deg, transparent 0deg, rgba(99,102,241,0.85) 65deg, rgba(56,189,248,0.85) 125deg, transparent 195deg, transparent 360deg)'
          : 'conic-gradient(from 0deg, transparent 0deg, rgba(37,99,235,0.85) 65deg, rgba(56,189,248,0.9) 125deg, transparent 195deg, transparent 360deg)';

  return (
    <motion.div
      whileHover={{ y: -2 }}
      transition={{ type: 'spring', stiffness: 320, damping: 24 }}
      className={cn(
        'group relative overflow-hidden rounded-2xl p-[1.5px] shadow-[0_14px_34px_-16px_rgba(37,99,235,0.28)] dark:shadow-[0_16px_38px_-16px_rgba(0,0,0,0.65)]',
        className
      )}
    >
      <div
        aria-hidden="true"
        className="student-border-beam pointer-events-none absolute left-1/2 top-1/2 h-[220%] w-[220%]"
        style={{ background: conic }}
      />
      <div
        className={cn(
          'relative z-10 h-full w-full rounded-[14.5px] bg-white/95 dark:bg-[#11141c]/95',
          innerClassName
        )}
      >
        {children}
      </div>
    </motion.div>
  );
};

/* ======================== ANIMATED MINI SPARKLINE SVG ======================== */

export const MiniSparkline: React.FC<{
  points?: number[];
  color?: string;
  className?: string;
}> = ({ points = [26, 40, 32, 54, 48, 66, 78], color = '#2563eb', className }) => {
  const width = 92;
  const height = 30;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = Math.max(1, max - min);

  const coords = points.map((val, idx) => ({
    x: (idx / Math.max(1, points.length - 1)) * (width - 8) + 4,
    y: height - 5 - ((val - min) / range) * (height - 10),
  }));

  const linePath = coords
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const last = coords[coords.length - 1];

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={cn('h-7 w-[88px] overflow-visible', className)}
      aria-hidden="true"
    >
      <motion.path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0, opacity: 0.2 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
      />
      {last && (
        <>
          <circle cx={last.x} cy={last.y} r="5.5" fill={color} opacity="0.25" />
          <circle cx={last.x} cy={last.y} r="2.8" fill={color} />
        </>
      )}
    </svg>
  );
};

/* ======================== STUDENT SUB-PAGE AURORA BANNER ======================== */

export const StudentPageBanner: React.FC<{
  badge: string;
  title: string;
  subtitle: string;
  theme?: 'sapphire' | 'emerald' | 'violet' | 'amber';
  shader?: ThreeUIShaderVariant;
  rightSlot?: React.ReactNode;
  stats?: Array<{ label: string; value: string }>;
}> = ({ badge, title, subtitle, theme = 'sapphire', shader = 'horizon', rightSlot, stats }) => {
  const shaderHue =
    theme === 'emerald'
      ? 0
      : theme === 'violet'
        ? 85
        : theme === 'amber'
          ? -115
          : 42;
  const palette =
    theme === 'emerald'
      ? {
          bg: 'from-[#062825] via-[#0b3d38] to-[#081f2c]',
          orb1: 'bg-emerald-500/40',
          orb2: 'bg-sky-400/35',
          badge: 'border-emerald-300/30 bg-emerald-400/15 text-emerald-200',
          border: 'border-emerald-400/25',
        }
      : theme === 'violet'
        ? {
            bg: 'from-[#18123b] via-[#221c56] to-[#0f1738]',
            orb1: 'bg-indigo-500/45',
            orb2: 'bg-sky-400/35',
            badge: 'border-indigo-300/30 bg-indigo-400/15 text-indigo-200',
            border: 'border-indigo-400/25',
          }
        : theme === 'amber'
          ? {
              bg: 'from-[#1c1a3a] via-[#1b2750] to-[#0e172f]',
              orb1: 'bg-amber-400/30',
              orb2: 'bg-blue-500/40',
              badge: 'border-amber-300/30 bg-amber-400/15 text-amber-200',
              border: 'border-sky-400/25',
            }
          : {
              bg: 'from-[#0b183a] via-[#112557] to-[#09132b]',
              orb1: 'bg-blue-500/45',
              orb2: 'bg-cyan-400/35',
              badge: 'border-sky-300/30 bg-sky-400/15 text-sky-200',
              border: 'border-sky-400/25',
            };

  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        'relative overflow-hidden rounded-2xl border bg-gradient-to-br p-5 sm:p-6 text-white shadow-[0_18px_42px_-16px_rgba(15,23,42,0.5),inset_0_1px_0_rgba(255,255,255,0.16)]',
        palette.bg,
        palette.border
      )}
    >
      {/* Real GPU WebGL Shader Backdrop from @designcodeio/threeui (no redundant blur orbs) */}
      <ThreeUIHeroShader
        variant={shader}
        hue={shaderHue}
        opacity={shader === 'liquid' ? 0.62 : 0.72}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#060f26]/65 via-[#071330]/30 to-transparent"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-10 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-white/50 to-transparent"
      />

      <div className="relative z-10 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-2">
          <span
            className={cn(
              'inline-flex items-center gap-2 rounded-full border px-3 py-0.5 text-xs font-medium sm:backdrop-blur-sm',
              palette.badge
            )}
          >
            <RadarPulseBadge active tone="emerald" />
            {badge}
          </span>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-white">
            {title}
          </h1>
          <p className="max-w-2xl text-sm text-slate-300">{subtitle}</p>

          {stats && stats.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {stats.map((s) => (
                <div
                  key={s.label}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/[0.12] bg-white/[0.10] px-2.5 py-1 text-xs sm:backdrop-blur-sm"
                >
                  <span className="text-slate-300">{s.label}:</span>
                  <span className="font-mono font-semibold text-white">{s.value}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {rightSlot && <div className="relative z-10 shrink-0">{rightSlot}</div>}
      </div>
    </motion.section>
  );
};
