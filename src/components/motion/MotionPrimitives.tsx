import React, { useEffect, useRef, useState } from 'react';
import { animate, motion, type HTMLMotionProps, type Variants } from 'framer-motion';
import { cn } from '../../utils/format';

/**
 * Single easing curve across the entire interface (unslop Motion pass).
 */
export const EASE_UNSLOP: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const TRANSITION_FAST = {
  duration: 0.16,
  ease: EASE_UNSLOP,
};

export const TRANSITION_MENU = {
  duration: 0.2,
  ease: EASE_UNSLOP,
};

export const TRANSITION_ENTER = {
  duration: 0.32,
  ease: EASE_UNSLOP,
};

export const staggerContainerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.045,
      delayChildren: 0.02,
    },
  },
};

export const staggerItemVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.32,
      ease: EASE_UNSLOP,
    },
  },
};

function isCompactMobile(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 768 || !window.matchMedia('(pointer: fine)').matches;
}

/* ======================== PAGE TRANSITION ======================== */
export const PageReveal: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className }) => {
  if (isCompactMobile()) {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={TRANSITION_ENTER}
      className={className}
    >
      {children}
    </motion.div>
  );
};

/* ======================== STAGGER GROUP / ITEM ======================== */
export const StaggerGroup: React.FC<HTMLMotionProps<'div'>> = ({
  children,
  className,
  ...rest
}) => {
  if (isCompactMobile()) {
    return <div className={className}>{children as React.ReactNode}</div>;
  }
  return (
    <motion.div
      variants={staggerContainerVariants}
      initial="hidden"
      animate="visible"
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
};

export const StaggerItem: React.FC<HTMLMotionProps<'div'>> = ({
  children,
  className,
  ...rest
}) => {
  if (isCompactMobile()) {
    return <div className={className}>{children as React.ReactNode}</div>;
  }
  return (
    <motion.div variants={staggerItemVariants} className={className} {...rest}>
      {children}
    </motion.div>
  );
};

/* ======================== ANIMATED NUMBER ======================== */
interface AnimatedNumberProps {
  value: number;
  formatter?: (n: number) => string;
  duration?: number;
  className?: string;
}

export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  formatter = (n) => Math.round(n).toLocaleString('vi-VN'),
  duration = 0.45,
  className,
}) => {
  const [display, setDisplay] = useState<string>(() => formatter(value));
  const prevValueRef = useRef<number>(value);

  useEffect(() => {
    const from = prevValueRef.current;
    prevValueRef.current = value;
    if (from === value || isCompactMobile()) {
      setDisplay(formatter(value));
      return;
    }

    const controls = animate(from, value, {
      duration,
      ease: EASE_UNSLOP,
      onUpdate: (latest) => setDisplay(formatter(latest)),
      onComplete: () => setDisplay(formatter(value)),
    });

    return () => controls.stop();
  }, [value, duration, formatter]);

  return <span className={cn('tabular-nums', className)}>{display}</span>;
};

/* ======================== BAR FILL (TRANSFORM ONLY) ======================== */
export const AnimatedBar: React.FC<{
  percent: number;
  className?: string;
  trackClassName?: string;
}> = ({ percent, className, trackClassName }) => {
  const scale = Math.max(0, Math.min(1, percent / 100));
  return (
    <div
      className={cn(
        'h-1.5 w-full overflow-hidden rounded-full bg-[#111827]/[0.08] dark:bg-[#eef0f5]/[0.08]',
        trackClassName
      )}
    >
      <motion.div
        initial={{ scaleX: 0 }}
        animate={{ scaleX: scale }}
        transition={{ duration: 0.45, ease: EASE_UNSLOP }}
        style={{ transformOrigin: '0% 50%' }}
        className={cn('h-full w-full rounded-full', className)}
      />
    </div>
  );
};

/* ======================== SLIDING SEGMENTED TABS ======================== */
export interface SlidingTabOption<T extends string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
}

export function SlidingTabs<T extends string>({
  tabs,
  activeTab,
  onChange,
  layoutId,
  className,
  noWrap = false,
}: {
  tabs: SlidingTabOption<T>[];
  activeTab: T;
  onChange: (id: T) => void;
  layoutId: string;
  className?: string;
  noWrap?: boolean;
}) {
  return (
    <div
      className={cn(
        'inline-flex items-center gap-1 rounded-[10px] border border-[#111827]/[0.08] bg-[#eceff4] p-1 dark:border-[#eef0f5]/[0.08] dark:bg-[#11141c]',
        noWrap ? 'flex-nowrap shrink-0' : 'flex-wrap',
        className
      )}
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={cn(
              'relative inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[6px] px-2.5 text-xs sm:text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/40',
              isActive
                ? 'text-[#111827] dark:text-[#eef0f5]'
                : 'text-[#4b5565] hover:text-[#111827] dark:text-[#a3a9b8] dark:hover:text-[#eef0f5]'
            )}
          >
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={TRANSITION_MENU}
                className="absolute inset-0 rounded-[6px] bg-white shadow-sm ring-1 ring-[#111827]/[0.06] dark:bg-[#1a1e28] dark:ring-[#eef0f5]/[0.10] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-2">
              {tab.icon}
              <span>{tab.label}</span>
              {tab.badge}
            </span>
          </button>
        );
      })}
    </div>
  );
}
