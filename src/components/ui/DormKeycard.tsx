import React, { useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useSpring,
} from 'framer-motion';
import { CheckCircle2, RotateCw, ScanLine } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { cn, formatDate } from '../../utils/format';
import { RoomKeyTag } from './RoomKeyTag';

interface DormKeycardProps {
  studentName: string;
  studentCode: string;
  classNameLabel: string;
  dateOfBirth?: string;
  faculty?: string;
  academicTerm?: string;
  trainingSystem?: string;
  roomCode: string;
  buildingName: string;
  validUntil?: string;
  statusTone?: 'available' | 'warning' | 'danger';
  statusLabel?: string;
  interactive?: boolean;
  onQuickScan?: () => void;
  className?: string;
}

function getPortraitInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[parts.length - 2][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatDobDisplay(raw?: string): string {
  if (!raw) return '08/04/2007';
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw.trim())) return raw.trim();
  return formatDate(raw);
}

/**
 * Official CTECH Student ID Card (Thẻ Sinh viên — Trường Cao đẳng Kỹ thuật - Công nghệ Bách khoa).
 * Modeled faithfully after the real physical front & back card layout.
 * In `interactive` mode (Student Portal), supports smooth 3D pointer tilt on desktop,
 * tap-to-flip to inspect the official back regulations, and 1-tap KTX gate check-in.
 */
export const DormKeycard: React.FC<DormKeycardProps> = ({
  studentName,
  studentCode,
  classNameLabel,
  dateOfBirth,
  faculty = 'Công Nghệ Thông Tin',
  academicTerm = '2025-2028',
  trainingSystem = 'Cao Đẳng Chính Quy',
  roomCode,
  buildingName,
  validUntil = '30/09/2028',
  statusTone = 'available',
  interactive = false,
  onQuickScan,
  className,
}) => {
  const [flipped, setFlipped] = useState(false);
  const [scanVerified, setScanVerified] = useState(false);
  const scanTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (scanTimerRef.current !== null) {
        window.clearTimeout(scanTimerRef.current);
      }
    };
  }, []);
  const isTouchDevice =
    typeof window !== 'undefined' &&
    (window.innerWidth < 768 || !window.matchMedia('(pointer: fine)').matches);

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const glareX = useMotionValue(50);
  const glareY = useMotionValue(50);

  const rotateX = useSpring(rawRotateX, { stiffness: 260, damping: 22, mass: 0.55 });
  const rotateY = useSpring(rawRotateY, { stiffness: 260, damping: 22, mass: 0.55 });

  const glareBackground = useMotionTemplate`radial-gradient(280px circle at ${glareX}% ${glareY}%, rgba(16, 185, 129, 0.16), rgba(255, 255, 255, 0.24) 36%, transparent 72%)`;

  const triggerQuickScan = (e: React.MouseEvent) => {
    e.stopPropagation();
    setScanVerified(true);
    onQuickScan?.();
    if (scanTimerRef.current !== null) window.clearTimeout(scanTimerRef.current);
    scanTimerRef.current = window.setTimeout(() => setScanVerified(false), 1800);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!interactive || isTouchDevice) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;

    rawRotateY.set((px - 0.5) * 12);
    rawRotateX.set((0.5 - py) * 10);
    glareX.set(px * 100);
    glareY.set(py * 100);
  };

  const handleMouseLeave = () => {
    if (!interactive || isTouchDevice) return;
    rawRotateX.set(0);
    rawRotateY.set(0);
    glareX.set(50);
    glareY.set(50);
  };

  const gateQrValue = `CTECH-SV|${studentCode}|${studentName}|${classNameLabel}|${roomCode}`;
  const displayDob = formatDobDisplay(dateOfBirth);
  const initials = getPortraitInitials(studentName);

  const frontFaceContent = (
    <div className="relative flex h-full min-h-[256px] flex-col justify-between overflow-hidden rounded-2xl border border-[#066a3c]/25 bg-white text-[#0f172a] shadow-[0_20px_44px_-16px_rgba(3,7,18,0.45)]">
      {/* Subtle glossy card glare on desktop hover */}
      {interactive && !isTouchDevice && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20"
          style={{ background: glareBackground }}
        />
      )}

      {/* 1. Top Official CTECH Header Strip */}
      <div className="relative z-10 flex items-center justify-between gap-2 px-3.5 pb-1.5 pt-2.5 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <img
            src={`${import.meta.env.BASE_URL}ctech-logo.png`}
            alt="Logo CTECH"
            className="h-9 w-9 shrink-0 object-contain sm:h-10 sm:w-10"
          />
          <div className="min-w-0 leading-tight">
            <p className="truncate text-[10px] font-extrabold uppercase tracking-tight text-[#046a38] sm:text-[11px]">
              TRƯỜNG CAO ĐẲNG
            </p>
            <p className="truncate text-[10px] font-extrabold uppercase tracking-tight text-[#046a38] sm:text-[11.5px]">
              KỸ THUẬT - CÔNG NGHỆ BÁCH KHOA
            </p>
          </div>
        </div>
        <div className="shrink-0">
          <RoomKeyTag code={roomCode} tone={statusTone} />
        </div>
      </div>

      {/* 2. Signature Emerald Faceted "THẺ SINH VIÊN" Ribbon */}
      <div className="relative z-10 flex h-8 items-center overflow-hidden bg-gradient-to-r from-[#077640] via-[#139c57] to-[#086c3b] pl-[104px] pr-4 sm:h-9 sm:pl-[116px]">
        {/* Authentic geometric dark-green diagonal facets */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-[22%] w-24 -skew-x-[28deg] bg-[#045c30]/45"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-[10%] w-20 skew-x-[24deg] bg-[#034a26]/40"
        />
        <span className="relative z-10 text-sm font-extrabold uppercase tracking-[0.06em] text-white drop-shadow-sm sm:text-[15px]">
          THẺ SINH VIÊN
        </span>
      </div>

      {/* 3. Main Body: Blue 3x4 Portrait + QR (Left) & Dashed 6-Cell Info Table (Right) */}
      <div className="relative z-10 flex flex-1 items-start gap-3 px-3.5 pb-2.5 pt-2 sm:gap-3.5 sm:px-4">
        {/* Left Column: Blue 3x4 ID Portrait overlapping ribbon + QR Code */}
        <div className="flex w-[84px] shrink-0 flex-col items-center sm:w-[92px]">
          {/* Classic Blue 3x4 Student ID Photo Box */}
          <div className="-mt-7 flex h-[84px] w-[72px] flex-col items-center justify-end overflow-hidden rounded-md border-[2.5px] border-white bg-gradient-to-b from-[#1e6cd9] via-[#277be8] to-[#1959b8] shadow-md sm:-mt-8 sm:h-[92px] sm:w-[78px]">
            {/* Stylized crisp student portrait silhouette */}
            <svg viewBox="0 0 80 96" className="h-full w-full" aria-hidden="true">
              <circle cx="40" cy="34" r="15" fill="#e2e8f0" opacity="0.92" />
              <path
                d="M14 96 C14 68, 25 56, 40 56 C55 56, 66 68, 66 96 Z"
                fill="#ffffff"
                opacity="0.96"
              />
              <path d="M32 57 L40 70 L48 57 Z" fill="#cbd5e1" />
              <text
                x="40"
                y="38"
                textAnchor="middle"
                fill="#1e3a8a"
                fontSize="12"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                {initials}
              </text>
            </svg>
          </div>

          {/* Authentic Bottom-Left QR Code */}
          <div className="mt-1.5 flex flex-col items-center">
            <div className="relative rounded border border-slate-200 bg-white p-0.5">
              <QRCodeSVG
                value={gateQrValue}
                size={46}
                level="L"
                bgColor="#ffffff"
                fgColor="#0f172a"
              />
              <AnimatePresence>
                {scanVerified && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.7 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    className="absolute inset-0 flex items-center justify-center rounded bg-emerald-600/95 text-white"
                  >
                    <CheckCircle2 className="h-5 w-5" />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <span className="mt-0.5 text-[9px] font-medium leading-none text-slate-500">
              Qr code
            </span>
          </div>
        </div>

        {/* Right Column: Bold Uppercase Name + Authentic 2x3 Dashed Info Table */}
        <div className="min-w-0 flex-1">
          <p className="truncate text-center text-sm font-extrabold uppercase tracking-tight text-[#0f172a] sm:text-[15px]">
            {studentName}
          </p>

          <div className="mt-2 grid grid-cols-[1.06fr_1.24fr_0.7fr] border-t border-dashed border-slate-300/90 pt-1.5 text-[10px] leading-tight">
            <div className="border-r border-dashed border-slate-300/90 pr-1">
              <p className="font-semibold text-slate-500">Mã số HSSV</p>
              <p className="mt-0.5 truncate font-mono text-[10px] font-bold text-[#0f172a]">
                {studentCode}
              </p>
            </div>
            <div className="border-r border-dashed border-slate-300/90 px-1">
              <p className="font-semibold text-slate-500">Ngày sinh</p>
              <p className="mt-0.5 whitespace-nowrap font-mono text-[9.5px] sm:text-[10px] font-semibold tracking-tighter text-[#0f172a]">
                {displayDob}
              </p>
            </div>
            <div className="pl-1">
              <p className="font-semibold text-slate-500">Lớp</p>
              <p className="mt-0.5 truncate font-mono text-[10px] font-bold text-[#046a38]">
                {classNameLabel}
              </p>
            </div>
          </div>

          <div className="mt-1.5 grid grid-cols-[1.06fr_1.24fr_0.7fr] border-t border-dashed border-slate-300/90 pt-1.5 text-[10px] leading-tight">
            <div className="border-r border-dashed border-slate-300/90 pr-1">
              <p className="font-semibold text-slate-500">Khoa</p>
              <p className="mt-0.5 line-clamp-2 font-semibold text-[#0f172a]">{faculty}</p>
            </div>
            <div className="border-r border-dashed border-slate-300/90 px-1">
              <p className="font-semibold text-slate-500">Niên khóa</p>
              <p className="mt-0.5 whitespace-nowrap font-mono text-[9.5px] sm:text-[10px] font-semibold tracking-tighter text-[#0f172a]">
                {academicTerm}
              </p>
            </div>
            <div className="pl-1">
              <p className="font-semibold text-slate-500">Hệ Đào tạo</p>
              <p className="mt-0.5 line-clamp-2 font-semibold text-[#0f172a]">
                {trainingSystem}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Subtle Footer Strip (Building + Interactive Flip Hint) */}
      <div className="relative z-10 flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/90 px-3.5 py-1.5 text-[10.5px] text-slate-600 sm:px-4">
        <span className="truncate font-medium">
          KTX: <strong className="text-[#0f172a]">{buildingName}</strong>
        </span>
        {interactive ? (
          <div className="flex shrink-0 items-center gap-1.5">
            {onQuickScan && (
              <button
                type="button"
                onClick={triggerQuickScan}
                className="inline-flex items-center gap-1 rounded-md bg-[#046a38] px-2 py-0.5 text-[10px] font-semibold text-white transition-transform active:scale-95 hover:bg-[#05582e]"
              >
                <ScanLine className="h-3 w-3" />
                <span>{scanVerified ? 'Đã quét!' : 'Quét cổng'}</span>
              </button>
            )}
            <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-[#046a38]">
              <RotateCw className="h-2.5 w-2.5" />
              Mặt sau
            </span>
          </div>
        ) : (
          <span className="shrink-0 font-mono text-[10px] text-slate-500">
            HSD {validUntil}
          </span>
        )}
      </div>
    </div>
  );

  // Static card (e.g. Login page preview)
  if (!interactive) {
    return <div className={cn('relative select-none', className)}>{frontFaceContent}</div>;
  }

  // Interactive 3D tilt (desktop) + tap-to-flip Student ID Card (Front <-> Authentic CTECH Back)
  return (
    <div
      style={{ perspective: 1100 }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={cn('relative min-h-[256px] select-none', className)}
    >
      <motion.div
        style={
          !isTouchDevice
            ? {
                rotateX,
                rotateY,
                transformStyle: 'preserve-3d',
              }
            : undefined
        }
        className="h-full w-full"
      >
        <motion.div
          animate={{ rotateY: flipped ? 180 : 0 }}
          transition={{ duration: 0.56, ease: [0.22, 1, 0.36, 1] }}
          style={{ transformStyle: 'preserve-3d' }}
          onClick={() => setFlipped((prev) => !prev)}
          role="button"
          tabIndex={0}
          aria-label={
            flipped
              ? 'Lật xem mặt trước Thẻ sinh viên CTECH'
              : 'Lật xem mặt sau Quy định sử dụng Thẻ sinh viên CTECH'
          }
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setFlipped((prev) => !prev);
            }
          }}
          className="relative h-full w-full cursor-pointer rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#046a38]"
        >
          {/* ================= FRONT FACE (THẺ SINH VIÊN CTECH) ================= */}
          <div style={{ backfaceVisibility: 'hidden' }} className="h-full w-full">
            {frontFaceContent}
          </div>

          {/* ================= BACK FACE (AUTHENTIC CTECH BACK REGULATIONS) ================= */}
          <div
            style={{
              backfaceVisibility: 'hidden',
              transform: 'rotateY(180deg)',
            }}
            className="absolute inset-0 flex flex-col justify-between overflow-hidden rounded-2xl border border-[#066a3c]/30 bg-white text-[#0f172a] shadow-[0_20px_44px_-16px_rgba(3,7,18,0.45)]"
          >
            {/* Top Dark-Green Bar */}
            <div className="bg-[#066a3c] px-3 py-1.5 text-center text-[9.5px] font-bold uppercase tracking-[0.06em] text-white sm:text-[10px]">
              TRƯỜNG CAO ĐẲNG KỸ THUẬT - CÔNG NGHỆ BÁCH KHOA
            </div>

            {/* White Regulations Body with Centered CTECH Watermark */}
            <div className="relative flex flex-1 flex-col justify-between px-4 py-2.5 text-[10px] leading-[1.42] sm:px-5">
              {/* Centered Subtle CTECH Logo Watermark */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center"
              >
                <img
                  src={`${import.meta.env.BASE_URL}ctech-logo.png`}
                  alt=""
                  className="h-28 w-28 object-contain opacity-[0.12]"
                />
              </div>

              <div className="relative z-10 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1 text-[10px]">
                  <span className="font-semibold text-[#0f172a]">
                    Thời hạn sử dụng thẻ: <span className="font-mono">Đến ngày {validUntil}</span>
                  </span>
                  <span className="italic text-slate-600">Hà Nội, ngày 05 tháng 09 năm 2025</span>
                </div>

                <p className="pt-0.5 text-[10.5px] font-extrabold uppercase text-[#0f172a]">
                  QUI ĐỊNH SỬ DỤNG THẺ:
                </p>
                <ol className="space-y-1 text-[9.8px] text-slate-800 sm:text-[10px]">
                  <li>
                    1. Thẻ SV có giá trị trong thời gian học tập tại trường. Hết thời hạn ghi trên
                    thẻ, thẻ không còn giá trị.
                  </li>
                  <li>
                    2. Thẻ SV đồng thời là thẻ dự thi, thẻ thư viện, <strong>thẻ ra vào ký túc xá</strong>{' '}
                    (đối với sinh viên nội trú) và các giao dịch xã hội khác trong thời gian học
                    tập tại trường.
                  </li>
                  <li>
                    3. Khi mất thẻ sinh viên phải báo ngay với giáo viên chủ nhiệm lớp để làm thủ
                    tục cấp lại thẻ.
                  </li>
                </ol>
              </div>

              {/* Bottom Signature + Flip Back */}
              <div className="relative z-10 mt-1.5 flex items-end justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {onQuickScan && (
                    <button
                      type="button"
                      onClick={triggerQuickScan}
                      className="inline-flex items-center gap-1 rounded-md bg-[#046a38] px-2.5 py-1 text-[10px] font-semibold text-white transition-transform active:scale-95 hover:bg-[#05582e]"
                    >
                      <ScanLine className="h-3 w-3" />
                      <span>{scanVerified ? 'Đã điểm danh!' : 'Quét thẻ cổng KTX'}</span>
                    </button>
                  )}
                  <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white/90 px-2 py-1 text-[10px] font-semibold text-[#046a38]">
                    <RotateCw className="h-2.5 w-2.5" />
                    Mặt trước
                  </span>
                </div>

                <p className="pr-2 text-right text-[11px] font-extrabold uppercase tracking-wide text-[#0f172a]">
                  HIỆU TRƯỞNG
                </p>
              </div>
            </div>

            {/* Bottom Dark-Green Bar */}
            <div className="bg-[#066a3c] px-3 py-1.5 text-center text-[9.5px] font-bold uppercase tracking-[0.06em] text-white sm:text-[10px]">
              TRƯỜNG CAO ĐẲNG KỸ THUẬT - CÔNG NGHỆ BÁCH KHOA
            </div>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
};
