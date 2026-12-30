import React from 'react';
import { cn } from '../../utils/format';

export type RoomKeyTone = 'available' | 'warning' | 'danger' | 'neutral' | 'accent';

const dotColorMap: Record<RoomKeyTone, string> = {
  available: 'bg-[#16a34a] dark:bg-[#4cc38a]',
  warning: 'bg-[#d97706] dark:bg-[#eab308]',
  danger: 'bg-[#dc2626] dark:bg-[#e5484d]',
  accent: 'bg-[#1d4ed8] dark:bg-[#60a5fa]',
  neutral: 'bg-[#6b7487] dark:bg-[#7a8296]',
};

const darkDotColorMap: Record<RoomKeyTone, string> = {
  available: 'bg-[#4cc38a]',
  warning: 'bg-[#eab308]',
  danger: 'bg-[#e5484d]',
  accent: 'bg-[#60a5fa]',
  neutral: 'bg-[#7a8296]',
};

/**
 * Signature detail for KTX SmartHub:
 * A monochrome physical room-key tag with a flat 6px semantic status dot.
 */
export const RoomKeyTag: React.FC<{
  code: string;
  tone?: RoomKeyTone;
  size?: 'sm' | 'md';
  surface?: 'auto' | 'dark';
  className?: string;
}> = ({ code, tone = 'neutral', size = 'sm', surface = 'auto', className }) => {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[6px] border font-mono font-medium tabular-nums',
        surface === 'dark'
          ? 'border-[#eef0f5]/[0.16] bg-[#0b0d14]/80 text-[#eef0f5]'
          : 'border-[#111827]/[0.10] bg-[#eceff4] text-[#111827] dark:border-[#eef0f5]/[0.10] dark:bg-[#1a1e28] dark:text-[#eef0f5]',
        size === 'sm' ? 'h-6 px-2 text-xs' : 'h-7 px-2.5 text-sm',
        className
      )}
    >
      <span
        className={cn(
          'h-1.5 w-1.5 shrink-0 rounded-full',
          surface === 'dark' ? darkDotColorMap[tone] : dotColorMap[tone]
        )}
      />
      <span>{code}</span>
    </span>
  );
};
