import { todayVN } from '../../utils/calendar';
import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BedDouble,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  CreditCard,
  Edit3,
  FileSignature,
  GraduationCap,
  Mail,
  MapPin,
  Phone,
  Plus,
  Printer,
  Save,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { useDorm } from '../../context/DormContext';
import { PROJECT_INFO, TEAM_MEMBERS } from '../../data/teamInfo';
import type { ContractStatus, RegistrationStatus, Student, StudentStatus } from '../../types';
import { cn, formatCurrency, formatDate } from '../../utils/format';
import {
  AnimatedBar,
  AnimatedNumber,
  EASE_UNSLOP,
  StaggerGroup,
  StaggerItem,
  TRANSITION_FAST,
} from '../motion/MotionPrimitives';
import {
  AnimatedBorderCard,
  RadarPulseBadge,
  SpotlightTile,
  StudentPageBanner,
} from './StudentFx';
import { ThreeUIButton } from './ThreeUIShowcaseKit';
import { Badge, Button, Card, EmptyState, Modal } from '../ui';

interface StudentProfileHubProps {
  isEditingContact: boolean;
  setIsEditingContact: React.Dispatch<React.SetStateAction<boolean>>;
  contactForm: { phone: string; email: string; hometown: string };
  setContactForm: React.Dispatch<
    React.SetStateAction<{ phone: string; email: string; hometown: string }>
  >;
  handleSaveContactInfo: (e: React.FormEvent) => void;
  openNewRegistrationModal: (prefill?: Student) => void;
  getStudentStatusBadge: (status: StudentStatus) => React.ReactNode;
  getContractStatusBadge: (status: ContractStatus) => React.ReactNode;
  getRegistrationStatusBadge: (status: RegistrationStatus) => React.ReactNode;
  registrationModal: React.ReactNode;
}

export const StudentProfileHub: React.FC<StudentProfileHubProps> = ({
  isEditingContact,
  setIsEditingContact,
  contactForm,
  setContactForm,
  handleSaveContactInfo,
  openNewRegistrationModal,
  getStudentStatusBadge,
  getContractStatusBadge,
  getRegistrationStatusBadge,
  registrationModal,
}) => {
  const {
    currentStudent,
    contracts,
    registrations,
    getRoomById,
    getBuildingById,
    addToast,
  } = useDorm();

  const [isContractPrintOpen, setIsContractPrintOpen] = useState(false);
  const [copiedCccd, setCopiedCccd] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const myRoom = currentStudent?.roomId ? getRoomById(currentStudent.roomId) : undefined;
  const myBuilding = myRoom ? getBuildingById(myRoom.buildingId) : undefined;
  const myContracts = currentStudent
    ? contracts
        .filter((c) => c.studentId === currentStudent.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    : [];
  const myPrimaryContract =
    myContracts.find((c) => c.status !== 'terminated') ?? myContracts[0];

  const contractTimeline = (() => {
    if (!myPrimaryContract) return { pct: 0, daysLeft: 0 };
    const start = new Date(myPrimaryContract.startDate).getTime();
    const end = new Date(myPrimaryContract.endDate).getTime();
    const now = new Date(todayVN()).getTime();
    if (Number.isNaN(start) || Number.isNaN(end) || end <= start) {
      return { pct: 60, daysLeft: 180 };
    }
    const total = end - start;
    const elapsed = Math.max(0, Math.min(total, now - start));
    const pct = Math.max(8, Math.min(100, Math.round((elapsed / total) * 100)));
    const daysLeft = Math.max(0, Math.ceil((end - now) / (1000 * 60 * 60 * 24)));
    return { pct, daysLeft };
  })();

  const myRegistrations = currentStudent
    ? registrations
        .filter(
          (r) =>
            r.studentCode.toLowerCase() === currentStudent.studentCode.toLowerCase() ||
            r.email.toLowerCase() === currentStudent.email.toLowerCase()
        )
        .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
    : [];

  const handleCopyCccd = () => {
    if (!currentStudent) return;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(currentStudent.cccd).catch(() => {});
    }
    setCopiedCccd(true);
    const masked =
      currentStudent.cccd.length >= 4
        ? `${'*'.repeat(Math.max(4, currentStudent.cccd.length - 4))}${currentStudent.cccd.slice(-4)}`
        : 'Đã lưu vào bộ nhớ tạm';
    addToast({ type: 'info', title: 'Đã sao chép số CCCD', message: masked });
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopiedCccd(false), 1600);
  };

  return (
    <div className="space-y-6 pb-4">
      <StudentPageBanner
        theme="violet"
        shader="rays"
        badge="Hồ sơ sinh viên điện tử · Xác thực KTX"
        title="Hồ sơ cá nhân & Hợp đồng nội trú"
        subtitle="Quản lý thông tin sinh viên, theo dõi lộ trình 4 mốc hợp đồng, xem/in hợp đồng điện tử có con dấu và gửi đơn gia hạn"
        stats={[
          { label: 'MSSV', value: currentStudent?.studentCode ?? '—' },
          { label: 'Phòng', value: myRoom?.code ?? 'Chưa xếp' },
          {
            label: 'Thời hạn còn',
            value: myPrimaryContract ? `${contractTimeline.daysLeft} ngày` : '—',
          },
        ]}
        rightSlot={
          <div className="flex flex-wrap items-center gap-2.5">
            {myPrimaryContract && (
              <ThreeUIButton
                variant="aster"
                icon={<Printer className="h-4 w-4 text-indigo-200" strokeWidth={1.7} />}
                onClick={() => setIsContractPrintOpen(true)}
              >
                Xem &amp; In Hợp đồng
              </ThreeUIButton>
            )}
            <ThreeUIButton
              variant="meridian"
              icon={<Plus className="h-4 w-4" strokeWidth={1.85} />}
              onClick={() => openNewRegistrationModal(currentStudent ?? undefined)}
            >
              Gửi đơn đăng ký / gia hạn
            </ThreeUIButton>
          </div>
        }
      />

      {currentStudent && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* ================= LEFT (7 COLS): DIGITAL IDENTITY VAULT ================= */}
          <SpotlightTile className="xl:col-span-7 p-6" spotlightColor="rgba(99, 102, 241, 0.12)">
            <div className="flex flex-col justify-between gap-3 border-b border-[#111827]/[0.08] pb-4 sm:flex-row sm:items-center dark:border-[#eef0f5]/[0.08]">
              <div className="flex items-center gap-3.5">
                <motion.div
                  whileHover={{ scale: 1.06, rotate: -3 }}
                  transition={TRANSITION_FAST}
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#1d4ed8] via-[#4f46e5] to-[#0284c7] font-mono text-base font-bold text-white shadow-[0_10px_22px_-8px_rgba(79,70,229,0.65)]"
                >
                  {currentStudent.fullName
                    .split(' ')
                    .slice(-2)
                    .map((w) => w[0])
                    .join('')
                    .toUpperCase()}
                </motion.div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold text-[#111827] dark:text-white">
                      {currentStudent.fullName}
                    </h2>
                    {getStudentStatusBadge(currentStudent.status)}
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/[0.12] px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                      <ShieldCheck className="h-3 w-3" />
                      Đã xác thực
                    </span>
                  </div>
                  <p className="mt-0.5 font-mono text-xs font-medium text-[#1d4ed8] dark:text-[#7da3ff]">
                    MSSV: {currentStudent.studentCode} · Lớp {currentStudent.className}
                  </p>
                </div>
              </div>

              {!isEditingContact && (
                <Button
                  variant="outline"
                  size="sm"
                  icon={<Edit3 className="h-3.5 w-3.5" />}
                  onClick={() => setIsEditingContact(true)}
                >
                  Sửa liên hệ
                </Button>
              )}
            </div>

            <StaggerGroup className="mt-5 grid grid-cols-1 gap-3.5 text-sm sm:grid-cols-2">
              <StaggerItem>
                <div className="rounded-xl border border-[#111827]/[0.06] bg-slate-50/90 p-3.5 dark:border-[#eef0f5]/[0.07] dark:bg-[#161a24]">
                  <p className="flex items-center gap-1.5 text-xs text-[#6b7487] dark:text-[#7a8296]">
                    <GraduationCap className="h-3.5 w-3.5" /> Khoa / Ngành
                  </p>
                  <p className="mt-1 font-medium text-[#111827] dark:text-white">
                    {currentStudent.faculty}
                  </p>
                </div>
              </StaggerItem>
              <StaggerItem>
                <div className="rounded-xl border border-[#111827]/[0.06] bg-slate-50/90 p-3.5 dark:border-[#eef0f5]/[0.07] dark:bg-[#161a24]">
                  <p className="flex items-center gap-1.5 text-xs text-[#6b7487] dark:text-[#7a8296]">
                    <Calendar className="h-3.5 w-3.5" /> Ngày sinh &amp; Giới tính
                  </p>
                  <p className="mt-1 font-medium text-[#111827] dark:text-white">
                    {formatDate(currentStudent.dateOfBirth)} · {currentStudent.gender}
                  </p>
                </div>
              </StaggerItem>
              <StaggerItem>
                <div className="flex items-center justify-between rounded-xl border border-[#111827]/[0.06] bg-slate-50/90 p-3.5 dark:border-[#eef0f5]/[0.07] dark:bg-[#161a24]">
                  <div>
                    <p className="flex items-center gap-1.5 text-xs text-[#6b7487] dark:text-[#7a8296]">
                      <CreditCard className="h-3.5 w-3.5" /> Số CCCD
                    </p>
                    <p className="mt-1 font-mono font-medium text-[#111827] dark:text-white">
                      {currentStudent.cccd}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyCccd}
                    aria-label="Sao chép số CCCD"
                    className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    title="Sao chép CCCD"
                  >
                    {copiedCccd ? (
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </StaggerItem>
              <StaggerItem>
                <div className="rounded-xl border border-[#1d4ed8]/15 bg-[#1d4ed8]/[0.05] p-3.5 dark:border-[#4f7cff]/20 dark:bg-[#4f7cff]/[0.08]">
                  <p className="flex items-center gap-1.5 text-xs text-[#1d4ed8] dark:text-[#7da3ff]">
                    <BedDouble className="h-3.5 w-3.5" /> Phòng lưu trú hiện tại
                  </p>
                  <p className="mt-1 font-semibold text-[#1d4ed8] dark:text-[#93b4ff]">
                    {myRoom && myBuilding
                      ? `Phòng ${myRoom.code} · ${myBuilding.name}`
                      : 'Chưa được xếp phòng'}
                  </p>
                </div>
              </StaggerItem>
            </StaggerGroup>

            {/* Editable Contact Section */}
            <AnimatePresence mode="wait">
              {isEditingContact ? (
                <motion.form
                  key="contact-edit"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.24, ease: EASE_UNSLOP }}
                  onSubmit={handleSaveContactInfo}
                  className="mt-5 space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/20"
                >
                  <p className="text-xs font-semibold text-blue-800 dark:text-indigo-300">
                    Cập nhật thông tin liên hệ cá nhân
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                        Số điện thoại
                      </label>
                      <input
                        type="text"
                        required
                        value={contactForm.phone}
                        onChange={(e) =>
                          setContactForm({ ...contactForm, phone: e.target.value })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                        Email cá nhân
                      </label>
                      <input
                        type="email"
                        required
                        value={contactForm.email}
                        onChange={(e) =>
                          setContactForm({ ...contactForm, email: e.target.value })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                      Quê quán / Địa chỉ thường trú
                    </label>
                    <input
                      type="text"
                      required
                      value={contactForm.hometown}
                      onChange={(e) =>
                        setContactForm({ ...contactForm, hometown: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setIsEditingContact(false)}
                    >
                      Hủy
                    </Button>
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      icon={<Save className="h-3.5 w-3.5" />}
                    >
                      Lưu thay đổi
                    </Button>
                  </div>
                </motion.form>
              ) : (
                <motion.div
                  key="contact-view"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.22, ease: EASE_UNSLOP }}
                  className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-12"
                >
                  <div className="rounded-xl border border-slate-200 p-3 sm:col-span-3 dark:border-slate-800">
                    <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <Phone className="h-3.5 w-3.5 shrink-0" /> Điện thoại
                    </p>
                    <p className="mt-1 font-mono text-xs font-medium text-slate-900 sm:text-sm dark:text-white">
                      {currentStudent.phone}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-3 sm:col-span-5 dark:border-slate-800">
                    <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <Mail className="h-3.5 w-3.5 shrink-0" /> Email
                    </p>
                    <p className="mt-1 break-all text-xs font-medium text-slate-900 sm:text-sm dark:text-white">
                      {currentStudent.email}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-3 sm:col-span-4 dark:border-slate-800">
                    <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <MapPin className="h-3.5 w-3.5 shrink-0" /> Quê quán
                    </p>
                    <p className="mt-1 text-xs font-medium text-slate-900 sm:text-sm dark:text-white">
                      {currentStudent.hometown}
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </SpotlightTile>

          {/* ================= RIGHT (5 COLS): CONTRACT 4-MILESTONE JOURNEY TIMELINE ================= */}
          <AnimatedBorderCard
            tone="violet"
            className="xl:col-span-5"
            innerClassName="flex flex-col justify-between p-6"
          >
            <div>
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/[0.12] text-indigo-600 dark:text-indigo-400">
                    <FileSignature className="h-5 w-5" strokeWidth={1.6} />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-[#111827] dark:text-white">
                      Lộ trình Hợp đồng điện tử
                    </h2>
                    <p className="font-mono text-xs text-[#6b7487] dark:text-[#7a8296]">
                      {myPrimaryContract?.contractCode ?? 'Chưa lập hợp đồng'}
                    </p>
                  </div>
                </div>
                {myPrimaryContract && getContractStatusBadge(myPrimaryContract.status)}
              </div>

              {myPrimaryContract ? (
                <div className="space-y-4">
                  {/* Animated Progress Gauge */}
                  <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] p-3.5">
                    <div className="mb-2 flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#111827] dark:text-white">
                        <RadarPulseBadge active tone="emerald" />
                        Đã qua {contractTimeline.pct}% kỳ hạn
                      </span>
                      <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                        Còn <AnimatedNumber value={contractTimeline.daysLeft} /> ngày
                      </span>
                    </div>
                    <AnimatedBar
                      percent={contractTimeline.pct}
                      className="bg-gradient-to-r from-[#2563eb] via-[#6366f1] to-[#10b981]"
                    />
                  </div>

                  {/* 4-Milestone Journey Steps */}
                  <div className="relative space-y-3 pl-5">
                    <span
                      aria-hidden="true"
                      className="absolute bottom-2 left-[7px] top-2 w-[2px] bg-gradient-to-b from-emerald-500 via-blue-500 to-slate-200 dark:to-slate-700"
                    />
                    {[
                      {
                        date: formatDate(myPrimaryContract.startDate),
                        title: 'Ký hợp đồng & Nhận bàn giao phòng',
                        sub: `Tiền cọc ${formatCurrency(myPrimaryContract.deposit)} · Phòng ${getRoomById(myPrimaryContract.roomId)?.code ?? '—'}`,
                        state: 'done' as const,
                      },
                      {
                        date: 'Hiện tại (24/12/2026)',
                        title: 'Đang lưu trú ổn định',
                        sub: `Giá thuê ${formatCurrency(myPrimaryContract.monthlyRent)} / tháng`,
                        state: 'current' as const,
                      },
                      {
                        date: '31/05/2027',
                        title: 'Mở cổng gia hạn học kỳ tiếp theo',
                        sub: 'Ưu tiên giữ nguyên giường cho sinh viên chấp hành tốt nội quy',
                        state: 'upcoming' as const,
                      },
                      {
                        date: formatDate(myPrimaryContract.endDate),
                        title: 'Kết thúc kỳ hạn hợp đồng',
                        sub: 'Hoàn trả tiền đặt cọc tài sản theo biên bản',
                        state: 'upcoming' as const,
                      },
                    ].map((step) => (
                      <div key={step.title} className="relative text-xs">
                        <span
                          className={cn(
                            'absolute -left-5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full border-2',
                            step.state === 'done'
                              ? 'border-emerald-500 bg-emerald-500 text-white'
                              : step.state === 'current'
                                ? 'border-blue-500 bg-white dark:bg-[#11141c]'
                                : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-[#11141c]'
                          )}
                        >
                          {step.state === 'done' && <Check className="h-2.5 w-2.5" />}
                          {step.state === 'current' && (
                            <span className="h-1.5 w-1.5 rounded-full bg-blue-600 animate-pulse" />
                          )}
                        </span>
                        <p className="font-mono text-[10px] text-[#6b7487] dark:text-[#7a8296]">
                          {step.date}
                        </p>
                        <p className="font-semibold text-[#111827] dark:text-white">
                          {step.title}
                        </p>
                        <p className="text-[#4b5565] dark:text-[#a3a9b8]">{step.sub}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <EmptyState
                  title="Chưa có hợp đồng nội trú"
                  description="Hợp đồng sẽ được lập tự động ngay khi Ban quản lý duyệt đơn đăng ký."
                />
              )}
            </div>

            <div className="mt-5 flex flex-wrap gap-2 border-t border-[#111827]/[0.06] pt-4 dark:border-[#eef0f5]/[0.08]">
              {myPrimaryContract && (
                <Button
                  variant="primary"
                  size="sm"
                  className="flex-1"
                  icon={<Printer className="h-4 w-4" />}
                  onClick={() => setIsContractPrintOpen(true)}
                >
                  Xem / In Hợp đồng
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                className="flex-1"
                icon={<Send className="h-4 w-4" />}
                onClick={() => openNewRegistrationModal(currentStudent)}
              >
                Xin gia hạn
              </Button>
            </div>
          </AnimatedBorderCard>
        </div>
      )}

      {/* ================= REGISTRATION HISTORY ================= */}
      <Card>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#111827] dark:text-white">
              Lịch sử đơn đăng ký &amp; chuyển phòng của bạn
            </h2>
            <p className="text-xs text-[#6b7487] dark:text-[#7a8296]">
              Theo dõi trạng thái xét duyệt từ Ban Quản lý KTX
            </p>
          </div>
          <Badge variant="indigo">{myRegistrations.length} đơn</Badge>
        </div>

        {myRegistrations.length === 0 ? (
          <EmptyState
            icon={<ClipboardList className="h-7 w-7 text-slate-400" />}
            title="Bạn chưa gửi đơn đăng ký mới nào"
            description="Nhấn nút 'Gửi đơn đăng ký / gia hạn' nếu bạn muốn gia hạn học kỳ mới hoặc xin chuyển loại phòng."
            action={
              <Button
                variant="primary"
                size="sm"
                onClick={() => openNewRegistrationModal(currentStudent ?? undefined)}
              >
                Tạo đơn ngay
              </Button>
            }
          />
        ) : (
          <StaggerGroup className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {myRegistrations.map((app) => {
              const prefB = getBuildingById(app.preferredBuildingId);
              const assignedR = app.assignedRoomId ? getRoomById(app.assignedRoomId) : undefined;
              return (
                <StaggerItem key={app.id}>
                  <SpotlightTile className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-[#111827] dark:text-white">
                          Nguyện vọng: {prefB?.name ?? '—'} · Phòng {app.preferredRoomType} người
                        </p>
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-[#6b7487]">
                          <Clock className="h-3 w-3" /> Ngày gửi: {formatDate(app.submittedAt)}
                        </p>
                      </div>
                      {getRegistrationStatusBadge(app.status)}
                    </div>
                    {app.note && (
                      <p className="mt-2.5 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:bg-[#161a24] dark:text-slate-300">
                        Ghi chú: {app.note}
                      </p>
                    )}
                    {assignedR && (
                      <p className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Đã xếp vào phòng: {assignedR.code}
                      </p>
                    )}
                  </SpotlightTile>
                </StaggerItem>
              );
            })}
          </StaggerGroup>
        )}
      </Card>

      {/* ================= MODAL: PRINTABLE ELECTRONIC DORM CONTRACT ================= */}
      <Modal
        isOpen={isContractPrintOpen}
        onClose={() => setIsContractPrintOpen(false)}
        title="Hợp đồng lưu trú Ký túc xá điện tử"
        subtitle={
          myPrimaryContract
            ? `Số hợp đồng: ${myPrimaryContract.contractCode} · Hiệu lực pháp lý tại KTX SmartHub`
            : undefined
        }
        size="xl"
        footer={
          <div className="no-print flex items-center justify-end gap-2.5">
            <Button variant="outline" onClick={() => setIsContractPrintOpen(false)}>
              Đóng
            </Button>
            <Button
              variant="primary"
              icon={<Printer className="h-4 w-4" />}
              onClick={() => window.print()}
            >
              In / Lưu PDF hợp đồng
            </Button>
          </div>
        }
      >
        {currentStudent && myPrimaryContract && (
          <div className="print-invoice-area rounded-xl border border-slate-200 bg-white p-6 text-slate-900 sm:p-8">
            <div className="text-center border-b-2 border-blue-700 pb-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Cộng hòa Xã hội Chủ nghĩa Việt Nam · Độc lập – Tự do – Hạnh phúc
              </p>
              <h2 className="mt-2 text-xl font-bold text-blue-900">
                HỢP ĐỒNG THUÊ CHỖ Ở NỘI TRÚ KÝ TÚC XÁ
              </h2>
              <p className="mt-1 font-mono text-xs text-slate-600">
                Số: {myPrimaryContract.contractCode} · {PROJECT_INFO.systemName} ({PROJECT_INFO.className})
              </p>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 rounded-xl bg-slate-50 p-4 text-xs sm:grid-cols-2">
              <div className="space-y-1">
                <p className="font-semibold text-blue-800">BÊN A: BAN QUẢN LÝ KÝ TÚC XÁ</p>
                <p>Đơn vị: Ban Quản lý {PROJECT_INFO.systemName} – {PROJECT_INFO.groupName}</p>
                <p>Đại diện: {TEAM_MEMBERS.find((m) => m.isLeader)?.name ?? 'Đinh Minh Vũ'} (Trưởng Ban quản lý)</p>
                <p>Hotline trực ban: 024 3868 6016</p>
              </div>
              <div className="space-y-1">
                <p className="font-semibold text-blue-800">BÊN B: SINH VIÊN NỘI TRÚ</p>
                <p>Họ và tên: <strong>{currentStudent.fullName}</strong></p>
                <p>MSSV: <span className="font-mono">{currentStudent.studentCode}</span> · Lớp {currentStudent.className}</p>
                <p>CCCD: <span className="font-mono">{currentStudent.cccd}</span> · SĐT: {currentStudent.phone}</p>
              </div>
            </div>

            <div className="mt-5 space-y-2.5 text-xs leading-relaxed text-slate-700">
              <p>
                <strong>Điều 1. Đối tượng &amp; vị trí lưu trú:</strong> Bên A bố trí cho Bên B lưu trú tại{' '}
                <strong>Phòng {myRoom?.code ?? '—'}</strong> ({myBuilding?.name ?? '—'}), loại phòng{' '}
                {myRoom?.type ?? 4} giường trang bị đầy đủ tiện nghi theo biên bản bàn giao.
              </p>
              <p>
                <strong>Điều 2. Thời hạn &amp; chi phí:</strong> Hợp đồng có hiệu lực từ ngày{' '}
                <strong>{formatDate(myPrimaryContract.startDate)}</strong> đến ngày{' '}
                <strong>{formatDate(myPrimaryContract.endDate)}</strong>. Phí thuê phòng:{' '}
                <strong>{formatCurrency(myPrimaryContract.monthlyRent)}/tháng</strong>; tiền đặt cọc bảo đảm tài sản:{' '}
                <strong>{formatCurrency(myPrimaryContract.deposit)}</strong> (hoàn trả khi thanh lý).
              </p>
              <p>
                <strong>Điều 3. Nội quy &amp; thanh toán:</strong> Bên B cam kết chấp hành giờ giới nghiêm 23:00,
                không tự ý đun nấu hoặc đưa người ngoài vào phòng trái phép, thanh toán tiền phòng &amp; điện nước đúng hạn qua cổng VietQR.
              </p>
            </div>

            <div className="mt-7 grid grid-cols-2 gap-6 text-center text-xs">
              <div>
                <p className="font-semibold uppercase">Đại diện Sinh viên (Bên B)</p>
                <p className="italic text-slate-500">(Đã xác thực điện tử)</p>
                <div className="my-4 inline-block rounded-lg border-2 border-blue-600 px-3 py-1 font-mono text-[11px] font-bold text-blue-700">
                  ĐÃ KÝ ĐIỆN TỬ · {currentStudent.studentCode}
                </div>
                <p className="font-semibold">{currentStudent.fullName}</p>
              </div>
              <div>
                <p className="font-semibold uppercase">Ban Quản lý KTX (Bên A)</p>
                <p className="italic text-slate-500">(Xác thực số KTX SmartHub)</p>
                <div className="my-4 inline-block -rotate-3 rounded-lg border-2 border-emerald-600 px-3 py-1 font-mono text-[11px] font-bold text-emerald-700">
                  HỢP LỆ · ĐÃ PHÊ DUYỆT
                </div>
                <p className="font-semibold">{TEAM_MEMBERS.find((m) => m.isLeader)?.name ?? 'Đinh Minh Vũ'}</p>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {registrationModal}
    </div>
  );
};
