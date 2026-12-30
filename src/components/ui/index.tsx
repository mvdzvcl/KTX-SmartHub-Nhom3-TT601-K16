import React, { useEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Info,
  X,
  XCircle,
} from 'lucide-react';
import { useDorm } from '../../context/DormContext';
import { cn } from '../../utils/format';
import { TRANSITION_MENU } from '../motion/MotionPrimitives';

/* ======================== CARD ======================== */
export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const cardPaddingMap: Record<NonNullable<CardProps['padding']>, string> = {
  none: '',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
};

export const Card: React.FC<CardProps> = ({
  children,
  className,
  padding = 'md',
  ...rest
}) => {
  return (
    <div
      className={cn(
        'rounded-xl border border-[#111827]/[0.08] bg-white shadow-card dark:border-[#eef0f5]/[0.08] dark:bg-[#11141c] dark:shadow-none',
        cardPaddingMap[padding],
        className
      )}
      {...rest}
    >
      {children}
    </div>
  );
};

/* ======================== BADGE ======================== */
export type BadgeVariant =
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'neutral'
  | 'indigo';

export interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  dot?: boolean;
  className?: string;
}

const badgeVariantMap: Record<BadgeVariant, string> = {
  success:
    'bg-[#16a34a]/[0.08] text-[#15803d] ring-[#16a34a]/20 dark:bg-[#4cc38a]/[0.10] dark:text-[#4cc38a] dark:ring-[#4cc38a]/20',
  warning:
    'bg-[#d97706]/[0.08] text-[#b45309] ring-[#d97706]/20 dark:bg-[#eab308]/[0.10] dark:text-[#eab308] dark:ring-[#eab308]/20',
  danger:
    'bg-[#dc2626]/[0.08] text-[#b91c1c] ring-[#dc2626]/20 dark:bg-[#e5484d]/[0.10] dark:text-[#e5484d] dark:ring-[#e5484d]/20',
  info:
    'bg-[#1d4ed8]/[0.08] text-[#1d4ed8] ring-[#1d4ed8]/20 dark:bg-[#60a5fa]/[0.10] dark:text-[#93c5fd] dark:ring-[#60a5fa]/20',
  neutral:
    'bg-[#eceff4] text-[#4b5565] ring-[#111827]/[0.08] dark:bg-[#1a1e28] dark:text-[#a3a9b8] dark:ring-[#eef0f5]/[0.08]',
  indigo:
    'bg-[#1d4ed8]/[0.08] text-[#1d4ed8] ring-[#1d4ed8]/20 dark:bg-[#60a5fa]/[0.10] dark:text-[#93c5fd] dark:ring-[#60a5fa]/20',
};

const badgeDotMap: Record<BadgeVariant, string> = {
  success: 'bg-[#16a34a] dark:bg-[#4cc38a]',
  warning: 'bg-[#d97706] dark:bg-[#eab308]',
  danger: 'bg-[#dc2626] dark:bg-[#e5484d]',
  info: 'bg-[#1d4ed8] dark:bg-[#60a5fa]',
  neutral: 'bg-[#6b7487] dark:bg-[#7a8296]',
  indigo: 'bg-[#1d4ed8] dark:bg-[#60a5fa]',
};

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'neutral',
  dot = false,
  className,
}) => {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-[6px] px-2 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap',
        badgeVariantMap[variant],
        className
      )}
    >
      {dot && <span className={cn('h-1.5 w-1.5 rounded-full', badgeDotMap[variant])} />}
      {children}
    </span>
  );
};

/* ======================== BUTTON ======================== */
export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'danger'
  | 'success';

export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: React.ReactNode;
  children?: React.ReactNode;
}

const buttonVariantMap: Record<ButtonVariant, string> = {
  primary:
    'bg-[#1d4ed8] text-white hover:bg-[#1e40af] dark:bg-[#eef0f5] dark:text-[#0b0d14] dark:hover:bg-white focus-visible:ring-[#1d4ed8]/50',
  secondary:
    'bg-[#eceff4] text-[#111827] hover:bg-[#e2e7ef] dark:bg-[#1a1e28] dark:text-[#eef0f5] dark:hover:bg-[#232836] focus-visible:ring-[#1d4ed8]/40',
  outline:
    'border border-[#111827]/[0.12] bg-white text-[#111827] hover:bg-[#f5f7fa] dark:border-[#eef0f5]/[0.12] dark:bg-[#1a1e28] dark:text-[#eef0f5] dark:hover:bg-[#232836] focus-visible:ring-[#1d4ed8]/40',
  ghost:
    'text-[#4b5565] hover:bg-[#111827]/[0.05] hover:text-[#111827] dark:text-[#a3a9b8] dark:hover:bg-[#eef0f5]/[0.06] dark:hover:text-[#eef0f5] focus-visible:ring-[#1d4ed8]/40',
  danger:
    'bg-[#dc2626] text-white hover:bg-[#b91c1c] dark:bg-[#e5484d] dark:text-white dark:hover:bg-[#dc2626] focus-visible:ring-[#dc2626]/40',
  success:
    'bg-[#16a34a] text-white hover:bg-[#15803d] dark:bg-[#4cc38a] dark:text-[#07080d] dark:hover:bg-[#3cb37a] focus-visible:ring-[#16a34a]/40',
};

const buttonSizeMap: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-lg',
  md: 'h-9 px-4 text-sm gap-2 rounded-lg',
  lg: 'h-11 px-5 text-sm gap-2 rounded-[10px]',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  icon,
  children,
  className,
  type = 'button',
  disabled,
  ...rest
}) => {
  return (
    <button
      type={type}
      disabled={disabled}
      className={cn(
        'inline-flex items-center justify-center font-medium transition-[background-color,border-color,color,transform] duration-150 ease-unslop active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 dark:focus-visible:ring-offset-[#0b0d14] whitespace-nowrap',
        buttonVariantMap[variant],
        buttonSizeMap[size],
        className
      )}
      {...rest}
    >
      {icon && <span className="inline-flex shrink-0 items-center">{icon}</span>}
      {children}
    </button>
  );
};

/* ======================== MODAL ======================== */
export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  children: React.ReactNode;
  footer?: React.ReactNode;
}

const modalSizeMap: Record<NonNullable<ModalProps['size']>, string> = {
  sm: 'max-w-md',
  md: 'max-w-xl',
  lg: 'max-w-3xl',
  xl: 'max-w-5xl',
};

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  size = 'md',
  children,
  footer,
}) => {
  const titleId = useId();
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const modalTree = (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="no-print fixed inset-0 bg-[#07080d]/55 backdrop-blur-[2px]"
            onClick={onClose}
          />

          {/* Dialog panel */}
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={TRANSITION_MENU}
            className={cn(
              'relative z-10 flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl border border-[#111827]/[0.10] bg-white shadow-float dark:border-[#eef0f5]/[0.10] dark:bg-[#11141c] dark:shadow-dark-float',
              modalSizeMap[size]
            )}
          >
            {/* Header */}
            <div className="no-print flex items-start justify-between gap-4 border-b border-[#111827]/[0.08] px-6 py-4 dark:border-[#eef0f5]/[0.08]">
              <div className="min-w-0">
                <h3
                  id={titleId}
                  className="text-base font-medium text-[#111827] dark:text-[#eef0f5]"
                >
                  {title}
                </h3>
                {subtitle && (
                  <p className="mt-1 text-sm text-[#4b5565] dark:text-[#a3a9b8]">{subtitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng hộp thoại"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#6b7487] transition-colors duration-150 hover:bg-[#eceff4] hover:text-[#111827] dark:text-[#7a8296] dark:hover:bg-[#1a1e28] dark:hover:text-[#eef0f5]"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>

            {/* Footer */}
            {footer && (
              <div className="no-print flex flex-wrap items-center justify-end gap-2 border-t border-[#111827]/[0.08] bg-[#f5f7fa] px-6 py-4 dark:border-[#eef0f5]/[0.08] dark:bg-[#0b0d14]">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );

  if (typeof document === 'undefined') return modalTree;
  return createPortal(modalTree, document.body);
};

/* ======================== PAGINATION ======================== */
export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}

export const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
}) => {
  if (totalItems === 0) return null;

  const safeTotalPages = Math.max(1, totalPages);
  const safePage = Math.min(Math.max(1, currentPage), safeTotalPages);
  const startItem = (safePage - 1) * pageSize + 1;
  const endItem = Math.min(safePage * pageSize, totalItems);

  const getPageNumbers = (): Array<number | 'ellipsis'> => {
    if (safeTotalPages <= 5) {
      return Array.from({ length: safeTotalPages }, (_, i) => i + 1);
    }
    const pages: Array<number | 'ellipsis'> = [1];
    if (safePage > 3) pages.push('ellipsis');
    const start = Math.max(2, safePage - 1);
    const end = Math.min(safeTotalPages - 1, safePage + 1);
    for (let i = start; i <= end; i += 1) {
      pages.push(i);
    }
    if (safePage < safeTotalPages - 2) pages.push('ellipsis');
    pages.push(safeTotalPages);
    return pages;
  };

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-[#111827]/[0.08] pt-4 text-sm sm:flex-row dark:border-[#eef0f5]/[0.08]">
      <p className="text-xs text-[#6b7487] tabular-nums dark:text-[#7a8296]">
        Hiển thị{' '}
        <span className="font-medium text-[#111827] dark:text-[#eef0f5]">
          {startItem}–{endItem}
        </span>{' '}
        trên{' '}
        <span className="font-medium text-[#111827] dark:text-[#eef0f5]">{totalItems}</span> kết quả
      </p>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          disabled={safePage <= 1}
          aria-label="Trang trước"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#111827]/[0.10] bg-white text-[#4b5565] transition-colors duration-150 hover:bg-[#f5f7fa] disabled:pointer-events-none disabled:opacity-40 dark:border-[#eef0f5]/[0.10] dark:bg-[#1a1e28] dark:text-[#a3a9b8] dark:hover:bg-[#232836]"
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
        </button>

        {getPageNumbers().map((item, idx) =>
          item === 'ellipsis' ? (
            <span
              key={`el-${idx}`}
              className="px-2 text-xs text-[#6b7487] dark:text-[#7a8296]"
            >
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              className={cn(
                'inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 font-mono text-xs font-medium tabular-nums transition-colors duration-150',
                item === safePage
                  ? 'bg-[#1d4ed8] text-white dark:bg-[#eef0f5] dark:text-[#0b0d14]'
                  : 'border border-[#111827]/[0.10] bg-white text-[#4b5565] hover:bg-[#f5f7fa] dark:border-[#eef0f5]/[0.10] dark:bg-[#1a1e28] dark:text-[#a3a9b8] dark:hover:bg-[#232836]'
              )}
            >
              {item}
            </button>
          )
        )}

        <button
          type="button"
          onClick={() => onPageChange(Math.min(safeTotalPages, safePage + 1))}
          disabled={safePage >= safeTotalPages}
          aria-label="Trang sau"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#111827]/[0.10] bg-white text-[#4b5565] transition-colors duration-150 hover:bg-[#f5f7fa] disabled:pointer-events-none disabled:opacity-40 dark:border-[#eef0f5]/[0.10] dark:bg-[#1a1e28] dark:text-[#a3a9b8] dark:hover:bg-[#232836]"
        >
          <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );
};

/* ======================== EMPTY STATE ======================== */
export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
}) => {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#111827]/[0.12] bg-[#f5f7fa] px-6 py-12 text-center dark:border-[#eef0f5]/[0.12] dark:bg-[#0b0d14]">
      {icon && (
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-[#111827]/[0.08] bg-white text-[#6b7487] dark:border-[#eef0f5]/[0.08] dark:bg-[#1a1e28] dark:text-[#7a8296]">
          {icon}
        </div>
      )}
      <h4 className="text-sm font-medium text-[#111827] dark:text-[#eef0f5]">{title}</h4>
      {description && (
        <p className="mt-1 max-w-md text-xs leading-relaxed text-[#4b5565] dark:text-[#a3a9b8]">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
};

/* ======================== CONFIRM DIALOG ======================== */
export interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'primary';
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Xác nhận',
  cancelText = 'Hủy bỏ',
  variant = 'danger',
}) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="outline" size="md" onClick={onClose}>
            {cancelText}
          </Button>
          <Button
            variant={variant}
            size="md"
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmText}
          </Button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        <div
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
            variant === 'danger'
              ? 'bg-[#dc2626]/10 text-[#dc2626] dark:bg-[#e5484d]/15 dark:text-[#e5484d]'
              : 'bg-[#1d4ed8]/10 text-[#1d4ed8] dark:bg-[#60a5fa]/15 dark:text-[#93c5fd]'
          )}
        >
          <AlertTriangle className="h-4 w-4" strokeWidth={1.5} />
        </div>
        <p className="text-sm leading-relaxed text-[#4b5565] dark:text-[#a3a9b8]">{message}</p>
      </div>
    </Modal>
  );
};

/* ======================== TOAST CONTAINER ======================== */
export const ToastContainer: React.FC = () => {
  const { toasts, removeToast } = useDorm();

  const iconMap = {
    success: <CheckCircle2 className="h-4 w-4 text-[#16a34a] dark:text-[#4cc38a]" strokeWidth={1.5} />,
    error: <XCircle className="h-4 w-4 text-[#dc2626] dark:text-[#e5484d]" strokeWidth={1.5} />,
    warning: <AlertTriangle className="h-4 w-4 text-[#d97706] dark:text-[#eab308]" strokeWidth={1.5} />,
    info: <Info className="h-4 w-4 text-[#1d4ed8] dark:text-[#60a5fa]" strokeWidth={1.5} />,
  };

  return (
    <div
      className="no-print pointer-events-none fixed bottom-24 right-4 z-[70] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0 md:bottom-6 md:right-6"
      aria-live="polite"
    >
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={TRANSITION_MENU}
            className="pointer-events-auto flex items-start gap-3 rounded-xl border border-[#111827]/[0.10] bg-white p-4 shadow-float dark:border-[#eef0f5]/[0.10] dark:bg-[#1a1e28] dark:shadow-dark-float"
          >
            <div className="mt-0.5 shrink-0">{iconMap[toast.type]}</div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[#111827] dark:text-[#eef0f5]">
                {toast.title}
              </p>
              {toast.message && (
                <p className="mt-0.5 text-xs leading-relaxed text-[#4b5565] dark:text-[#a3a9b8]">
                  {toast.message}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              aria-label="Đóng thông báo"
              className="shrink-0 rounded-md p-1 text-[#6b7487] transition-colors duration-150 hover:bg-[#eceff4] hover:text-[#111827] dark:text-[#7a8296] dark:hover:bg-[#232836] dark:hover:text-[#eef0f5]"
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};
