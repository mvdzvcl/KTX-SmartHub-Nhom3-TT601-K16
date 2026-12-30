import React from 'react';
import { cn } from '../../utils/format';

interface CtechLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP: Record<NonNullable<CtechLogoProps['size']>, string> = {
  xs: 'h-7 w-7 rounded-lg p-0.5',
  sm: 'h-8 w-8 rounded-lg p-0.5',
  md: 'h-10 w-10 rounded-xl p-1',
  lg: 'h-12 w-12 rounded-xl p-1',
  xl: 'h-16 w-16 rounded-2xl p-1.5',
};

export const CtechLogo: React.FC<CtechLogoProps> = ({ size = 'sm', className }) => {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden bg-white ring-1 ring-[#111827]/[0.10] shadow-sm dark:ring-white/20',
        SIZE_MAP[size],
        className
      )}
    >
      <img
        src={`${import.meta.env.BASE_URL}ctech-logo.png`}
        alt="Logo CTECH - Trường Cao đẳng Kỹ thuật - Công nghệ Bách khoa"
        className="h-full w-full object-contain"
        decoding="async"
      />
    </span>
  );
};
