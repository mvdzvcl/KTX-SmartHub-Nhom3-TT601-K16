import { AuthChallenge } from '../components/ui/AuthChallenge';
import { googleAvailable, resendConfirmation, startGoogle, turnstileKey } from '../lib/authProviders';
import { authProblem } from '../lib/authProblem';
import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Moon,
  Sparkles,
  Sun,
  UserPlus,
  Users,
} from 'lucide-react';
import { TRANSITION_ENTER } from '../components/motion/MotionPrimitives';
import { Button } from '../components/ui';
import { CtechLogo } from '../components/ui/CtechLogo';
import { DormKeycard } from '../components/ui/DormKeycard';
import { RoomKeyTag, type RoomKeyTone } from '../components/ui/RoomKeyTag';
import {
  ACTIVE_PORTAL_MODE,
  ALLOW_ADMIN_PORTAL,
  ALLOW_STUDENT_PORTAL,
  DEFAULT_PORTAL_ROLE,
  IS_PORTAL_BUILD_LOCKED,
  PORTAL_BRAND,
} from '../config/portalConfig';
import { useDorm } from '../context/DormContext';
import { PROJECT_INFO, TEAM_MEMBERS } from '../data/teamInfo';
import type { RoomStatus, UserRole } from '../types';
import { cn, formatCurrency } from '../utils/format';

const PREFERRED_DEMO_STUDENT_IDS = ['st-01', 'st-08', 'st-14'];

function roomStatusToTone(status: RoomStatus): RoomKeyTone {
  switch (status) {
    case 'available':
      return 'available';
    case 'almost_full':
      return 'warning';
    case 'full':
    case 'maintenance':
      return 'danger';
  }
}

function roomStatusLabel(status: RoomStatus): string {
  switch (status) {
    case 'available':
      return 'Còn chỗ';
    case 'almost_full':
      return 'Sắp đầy';
    case 'full':
      return 'Đã đầy';
    case 'maintenance':
      return 'Bảo trì';
  }
}

export interface LoginPageProps {
  initialRole?: UserRole;
  onBackToLanding?: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  initialRole,
  onBackToLanding,
}) => {
  const {
    theme,
    toggleTheme,
    isPasswordRecovery,
    clearPasswordRecovery,
    loginUnified,
    registerAccount,
    requestPasswordReset,
    updateUserPassword,
    loginAsStudent, dbSource,
    buildings,
    rooms,
    students,
    getRoomById,
    getBuildingById,
    getRoomOccupants,
    getRoomEffectiveStatus,
  } = useDorm();

  const demoStudents = useMemo(() => {
    const preferred = PREFERRED_DEMO_STUDENT_IDS.map((id) =>
      students.find((s) => s.id === id)
    ).filter((s): s is NonNullable<typeof s> => Boolean(s));

    if (preferred.length >= 3) return preferred.slice(0, 3);

    const activeWithRoom = students.filter(
      (s) => s.status === 'active' && s.roomId && !preferred.some((p) => p.id === s.id)
    );
    return [...preferred, ...activeWithRoom].slice(0, 3);
  }, [students]);

  const resolvedInitialRole: UserRole =
    initialRole &&
    ((initialRole === 'admin' && ALLOW_ADMIN_PORTAL) ||
      (initialRole === 'student' && ALLOW_STUDENT_PORTAL))
      ? initialRole
      : DEFAULT_PORTAL_ROLE;

  type AuthMode = 'login' | 'register' | 'forgot' | 'recovery';
  const [authMode, setAuthMode] = useState<AuthMode>(() =>
    isPasswordRecovery ? 'recovery' : 'login'
  );
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    demoStudents[0]?.id ?? 'st-01'
  );
  const [identifier, setIdentifier] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [regFullName, setRegFullName] = useState<string>('');
  const [regStudentCode, setRegStudentCode] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [google, setGoogle] = useState(false);
  const [captcha, setCaptcha] = useState('');
  const [attempt, setAttempt] = useState(0);
  const challenge = !!turnstileKey && dbSource !== 'none' && authMode !== 'recovery';
  const mailMode = authMode === 'forgot' || authMode === 'register';
  const waitKey = 'ktx-mail-wait';
  const [deadline, setDeadline] = useState(() => {
    try { return Math.min(Number(localStorage.getItem(waitKey)) || 0, Date.now() + 60000); }
    catch { return 0; }
  });
  const [now, setNow] = useState(Date.now);
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000));
  const busy = isSubmitting || (challenge && !captcha);
  function pauseMail() {
    const time = Date.now();
    setNow(time);
    setDeadline(time + 60000);
    try { localStorage.setItem(waitKey, String(time + 60000)); } catch { /* private browsing */ }
  }
  function finishRequest() {
    setIsSubmitting(false);
    setCaptcha('');
    setAttempt(n => n + 1);
  }
  useEffect(() => {
    if (!deadline) return;
    const timer = window.setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= deadline) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [deadline]);
  useEffect(() => {
    setGoogle(false);
    if (dbSource === 'none' || ACTIVE_PORTAL_MODE !== 'all') return;
    const controller = new AbortController();
    googleAvailable(controller.signal).then(enabled => {
      if (!controller.signal.aborted) setGoogle(enabled);
    }).catch(() => {});
    return () => controller.abort();
  }, [dbSource]);
  async function resendEmail() {
    if (busy || seconds) return;
    setIsSubmitting(true);
    setSuccessMessage('');
    setError('');
    try {
      const problem = await resendConfirmation(identifier, captcha);
      if (problem) {
        if (problem.status === 429 || problem.code?.includes('rate_limit')) pauseMail();
        setError(authProblem(problem) ?? 'Không thể gửi lại thư. Hãy kiểm tra địa chỉ email.');
      } else {
        pauseMail();
        setSuccessMessage('Nếu tài khoản cần xác nhận, hãy kiểm tra hộp thư và mục thư rác.');
      }
    } catch { setError('Không kết nối được máy chủ gửi thư.'); }
    finally { finishRequest(); }
  }
  const [successMessage, setSuccessMessage] = useState<string>('');

  // Unified Student-styled look; locked standalone Admin APK still uses Admin header accent
  const isStudentMode = ACTIVE_PORTAL_MODE !== 'admin' && resolvedInitialRole !== 'admin' ? true : ALLOW_STUDENT_PORTAL;

  useEffect(() => {
    if (isPasswordRecovery) {
      setAuthMode('recovery');
      setError('');
      setSuccessMessage('');
      setPassword('');
      setConfirmPassword('');
    }
  }, [isPasswordRecovery]);

  const leader = useMemo(
    () => TEAM_MEMBERS.find((member) => member.isLeader) ?? TEAM_MEMBERS[0],
    []
  );
  const otherMembers = useMemo(
    () => TEAM_MEMBERS.filter((member) => member.id !== leader.id),
    [leader]
  );

  const activeDemoStudent = useMemo(
    () =>
      demoStudents.find((s) => s.id === selectedStudentId) ??
      demoStudents[0] ??
      students[0],
    [demoStudents, selectedStudentId, students]
  );

  const previewStudent = activeDemoStudent ?? students[0];
  const previewRoom = previewStudent?.roomId ? getRoomById(previewStudent.roomId) : rooms[0];
  const previewBuilding = previewRoom ? getBuildingById(previewRoom.buildingId) : undefined;
  const sampleRooms = useMemo(() => rooms.slice(0, 4), [rooms]);
  const activeStudentsCount = useMemo(
    () => students.filter((s) => s.status === 'active').length,
    [students]
  );

  const switchAuthMode = (nextMode: AuthMode) => {
    setAuthMode(nextMode);
    setError('');
    setSuccessMessage('');
    if (nextMode !== 'recovery' && isPasswordRecovery) {
      clearPasswordRecovery();
    }
    if (nextMode === 'login') {
      setPassword('');
      setShowPassword(false);
      setConfirmPassword('');
    } else if (nextMode === 'register' || nextMode === 'recovery') {
      setPassword('');
      setConfirmPassword('');
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy || (mailMode && seconds)) return;
    setError('');
    setSuccessMessage('');

    if (authMode === 'forgot') {
      const trimmedEmail = identifier.trim();
      if (!trimmedEmail || !trimmedEmail.includes('@')) {
        setError('Vui lòng nhập địa chỉ email đã đăng ký.');
        return;
      }
      setIsSubmitting(true);
      try {
        const res = await requestPasswordReset(trimmedEmail, captcha);
        if (res.ok || /giới hạn|quá nhiều|quá nhanh/i.test(res.error ?? '')) pauseMail();
        if (!res.ok) {
          setError(res.error ?? 'Không thể gửi email đặt lại mật khẩu.');
        } else {
          setSuccessMessage(
            'Đã gửi liên kết đặt lại mật khẩu tới email của bạn. Vui lòng kiểm tra hộp thư (kể cả mục Thư rác/Spam).'
          );
        }
      } finally {
        finishRequest();
      }
      return;
    }

    if (authMode === 'recovery') {
      if (password.length < 6) {
        setError('Mật khẩu mới cần tối thiểu 6 ký tự.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Mật khẩu xác nhận không khớp.');
        return;
      }
      setIsSubmitting(true);
      try {
        const res = await updateUserPassword(password);
        if (!res.ok) {
          setError(res.error ?? 'Không thể cập nhật mật khẩu.');
        } else {
          setSuccessMessage('Đã đổi mật khẩu thành công. Bạn có thể đăng nhập ngay.');
          setAuthMode('login');
          setPassword('');
          setConfirmPassword('');
        }
      } finally {
        finishRequest();
      }
      return;
    }

    if (authMode === 'register') {
      const trimmedName = regFullName.trim();
      const trimmedEmail = identifier.trim();
      if (!trimmedName) {
        setError('Vui lòng nhập họ và tên.');
        return;
      }
      if (!trimmedEmail || !trimmedEmail.includes('@')) {
        setError('Vui lòng nhập địa chỉ email hợp lệ.');
        return;
      }
      if (password.length < 6) {
        setError('Mật khẩu cần tối thiểu 6 ký tự.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Mật khẩu xác nhận không khớp.');
        return;
      }
      setIsSubmitting(true);
      try {
        const res = await registerAccount({
          captchaToken: captcha,
          fullName: trimmedName,
          studentCode: regStudentCode.trim() || undefined,
          email: trimmedEmail,
          password,
        });
        if (!res.ok) {
          if (/giới hạn|quá nhiều|quá nhanh/i.test(res.error ?? '')) pauseMail();
          setError(res.error ?? 'Không thể tạo tài khoản.');
        } else if (res.needsEmailConfirm) {
          pauseMail();
          setSuccessMessage(
            'Đã tạo tài khoản! Vui lòng mở email để xác nhận trước khi đăng nhập.'
          );
          setAuthMode('login');
          setPassword('');
          setConfirmPassword('');
        }
      } finally {
        finishRequest();
      }
      return;
    }

    // Unified Login: supports BOTH registered/Admin email accounts AND demo student codes
    const trimmedId = identifier.trim();
    if (!trimmedId) {
      setError('Vui lòng nhập email hoặc mã sinh viên.');
      return;
    }
    if (!password) {
      setError('Vui lòng nhập mật khẩu.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await loginUnified(trimmedId, password, captcha);
      if (!res.ok) {
        setError(res.error ?? 'Email/mã sinh viên hoặc mật khẩu không chính xác.');
      }
    } finally {
      finishRequest();
    }
  };

  const handleInstantStudentDemo = (studentId: string) => {
    if (!ALLOW_STUDENT_PORTAL) return;
    setError('');
    setSuccessMessage('');
    setSelectedStudentId(studentId);
    loginAsStudent(studentId);
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#f3f6fc] text-[#111827] dark:bg-[#080c17] dark:text-[#eef0f5]">
      {/* ================= MOBILE APP-NATIVE HERO HEADER (< lg) ================= */}
      <div
        className={cn(
          'relative overflow-hidden px-5 pb-12 pt-5 text-white lg:hidden',
          isStudentMode
            ? 'bg-gradient-to-br from-[#071538] via-[#133380] to-[#0284c7]'
            : 'bg-gradient-to-br from-[#0f102b] via-[#1e1b4b] to-[#1d4ed8]'
        )}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage: isStudentMode
              ? 'radial-gradient(280px circle at 92% 14%, rgba(56,189,248,0.42), transparent 62%), radial-gradient(220px circle at 10% 90%, rgba(16,185,129,0.24), transparent 60%)'
              : 'radial-gradient(280px circle at 90% 15%, rgba(99,102,241,0.42), transparent 62%), radial-gradient(220px circle at 12% 88%, rgba(16,185,129,0.22), transparent 60%)',
          }}
        />

        {/* Mobile top utility bar */}
        <div className="relative flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <CtechLogo size="sm" className="h-9 w-9 rounded-xl shadow-lg" />
            <div>
              <p className="text-sm font-semibold leading-tight text-white">
                {PORTAL_BRAND.name}
              </p>
              <p className="text-[11px] text-sky-200/90">
                {PROJECT_INFO.schoolShortName} · {isStudentMode ? 'Sinh viên Nội trú' : 'Điều hành BQL'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {!IS_PORTAL_BUILD_LOCKED &&
              (onBackToLanding ? (
                <button
                  type="button"
                  onClick={onBackToLanding}
                  className="inline-flex h-8 items-center gap-1 rounded-full border border-white/25 bg-white/10 px-2.5 text-[11px] font-medium text-white backdrop-blur-md active:scale-95"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Trang chủ</span>
                </button>
              ) : (
                <a
                  href={import.meta.env.BASE_URL}
                  className="inline-flex h-8 items-center gap-1 rounded-full border border-white/25 bg-white/10 px-2.5 text-[11px] font-medium text-white backdrop-blur-md active:scale-95"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Trang chủ</span>
                </a>
              ))}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Chuyển chế độ sáng tối"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur-md active:scale-95"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" strokeWidth={1.7} />
              ) : (
                <Moon className="h-4 w-4" strokeWidth={1.7} />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Hero Title + Live Stats Chips */}
        <div className="relative mt-5 space-y-2.5">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-sky-100 backdrop-blur-md">
            <Sparkles className="h-3 w-3 text-sky-300" />
            <span>
              {ACTIVE_PORTAL_MODE === 'admin'
                ? 'Cổng Quản trị Độc lập · TT601-K16'
                : ACTIVE_PORTAL_MODE === 'student'
                  ? 'Cổng Sinh viên Độc lập · TT601-K16'
                  : `Đề tài số ${PROJECT_INFO.topicNumber} · ${PROJECT_INFO.groupName}`}
            </span>
          </div>

          <h1 className="text-2xl font-semibold leading-snug tracking-[-0.02em] text-white">
            {isStudentMode
              ? 'Không gian nội trú thông minh ngay trên điện thoại'
              : 'Trung tâm điều hành KTX thời gian thực'}
          </h1>

          <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-sky-100/90">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.12] px-2.5 py-1 font-mono">
              <Building2 className="h-3 w-3 text-sky-300" />
              {buildings.length} tòa · {rooms.length} phòng
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.12] px-2.5 py-1 font-mono">
              <Users className="h-3 w-3 text-emerald-300" />
              {dbSource === 'none' ? `${activeStudentsCount} sinh viên` : 'Cổng sinh viên'}
            </span>
          </div>
        </div>
      </div>

      {/* ================= DESKTOP LEFT EDITORIAL COLUMN (lg+) ================= */}
      <section className="hidden lg:col-span-7 lg:flex flex-col justify-between border-r border-[#111827]/[0.08] bg-[#eef1f5] p-12 dark:border-[#eef0f5]/[0.08] dark:bg-[#07080d]">
        {/* Top brand bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <CtechLogo size="md" />
            <div>
              <span className="block text-base font-semibold leading-none text-[#111827] dark:text-[#eef0f5]">
                {PORTAL_BRAND.name}
              </span>
              <span className="mt-1 block text-xs font-medium text-emerald-700 dark:text-emerald-400">
                {PROJECT_INFO.schoolShortName} · {PROJECT_INFO.schoolName}
              </span>
            </div>
          </div>
          <span className="font-mono text-xs text-[#6b7487] dark:text-[#7a8296]">
            Đề tài số {PROJECT_INFO.topicNumber} · Lớp {PROJECT_INFO.className} ·{' '}
            {PROJECT_INFO.academicYear}
          </span>
        </div>

        {/* Center Headline + Real Product Moment */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={TRANSITION_ENTER}
          className="my-10 space-y-8"
        >
          <div className="max-w-xl space-y-3">
            <h1 className="text-4xl font-medium tracking-[-0.02em] leading-[1.12] text-[#111827] dark:text-[#eef0f5]">
              {ACTIVE_PORTAL_MODE === 'admin' && !ALLOW_STUDENT_PORTAL
                ? 'Cổng Quản trị tập trung cho Ban Quản lý KTX'
                : 'Cổng Sinh viên nội trú KTX SmartHub'}
            </h1>
            <p className="text-sm leading-relaxed text-[#4b5565] dark:text-[#a3a9b8]">
              {ACTIVE_PORTAL_MODE === 'admin' && !ALLOW_STUDENT_PORTAL
                ? 'Điều phối sơ đồ phòng, duyệt hồ sơ nội trú, ghi điện nước, thu công nợ và xuất đủ 5 nhóm báo cáo quản trị trên hệ thống tập trung.'
                : 'Quét cổng điểm danh NFC/QR, thanh toán VietQR, theo dõi công nợ chia phòng, đặt máy giặt và khám phá mô hình KTX 3D trực tiếp.'}
            </p>
          </div>

          {/* Product Moment: Crafted Resident Keycard + Live Room Ledger */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <div className="xl:col-span-6">
              <DormKeycard
                studentName={previewStudent?.fullName ?? 'Trần Minh Khang'}
                studentCode={previewStudent?.studentCode ?? 'TT601001'}
                classNameLabel={previewStudent?.className ?? 'TT601-K16'}
                dateOfBirth={previewStudent?.dateOfBirth}
                faculty={previewStudent?.faculty}
                roomCode={previewRoom?.code ?? 'A1-101'}
                buildingName={previewBuilding?.name ?? 'Tòa A1 - Khu Nam'}
                statusTone="available"
                statusLabel="Đang lưu trú"
                className="h-full"
              />
            </div>

            <div className="xl:col-span-6 flex flex-col justify-between rounded-2xl border border-[#111827]/[0.08] bg-white p-5 shadow-card dark:border-[#eef0f5]/[0.08] dark:bg-[#11141c] dark:shadow-none">
              <div className="flex items-center justify-between border-b border-[#111827]/[0.08] pb-3 dark:border-[#eef0f5]/[0.08]">
                <span className="text-sm font-medium text-[#111827] dark:text-[#eef0f5]">
                  Sơ đồ phòng trực tiếp
                </span>
                <span className="font-mono text-xs tabular-nums text-[#6b7487] dark:text-[#7a8296]">
                  {rooms.length} phòng
                </span>
              </div>

              <div className="mt-2 divide-y divide-[#111827]/[0.06] dark:divide-[#eef0f5]/[0.06]">
                {sampleRooms.map((r) => {
                  const occ = getRoomOccupants(r.id).length;
                  const st = getRoomEffectiveStatus(r);
                  return (
                    <div
                      key={r.id}
                      className="flex h-10 items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <RoomKeyTag code={r.code} tone={roomStatusToTone(st)} />
                        <span className="truncate text-[#4b5565] dark:text-[#a3a9b8]">
                          {roomStatusLabel(st)}
                        </span>
                      </div>
                      <div className="flex items-center gap-4 shrink-0 font-mono tabular-nums">
                        <span className="text-[#4b5565] dark:text-[#a3a9b8]">
                          {occ}/{r.capacity}
                        </span>
                        <span className="w-24 text-right text-[#111827] dark:text-[#eef0f5]">
                          {formatCurrency(r.pricePerMonth)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </motion.div>

        {/* Bottom Quiet Academic Roster (Nhóm 3 – Lớp TT601-K16) */}
        <div className="border-t border-[#111827]/[0.08] pt-6 dark:border-[#eef0f5]/[0.08]">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3">
            <p className="text-sm font-medium text-[#111827] dark:text-[#eef0f5]">
              {PROJECT_INFO.groupName} · Lớp {PROJECT_INFO.className}
            </p>
            <p className="text-xs text-[#6b7487] dark:text-[#7a8296]">
              Trưởng nhóm:{' '}
              <span className="font-medium text-[#111827] dark:text-[#eef0f5]">
                {leader.name}
              </span>
            </p>
          </div>

          <div className="grid grid-cols-1 gap-x-8 gap-y-2 sm:grid-cols-2">
            {[leader, ...otherMembers].map((member) => (
              <div
                key={member.id}
                className="flex items-center justify-between gap-2 text-xs py-1"
              >
                <span className="truncate font-medium text-[#111827] dark:text-[#eef0f5]">
                  {member.name}
                </span>
                <span className="shrink-0 text-[#6b7487] dark:text-[#7a8296]">
                  {member.isLeader
                    ? 'Trưởng nhóm'
                    : member.role.replace('Thành viên · ', '')}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================= RIGHT / MOBILE AUTHENTICATION COLUMN ================= */}
      <section className="lg:col-span-5 flex flex-col justify-between px-4 pb-8 -mt-7 lg:mt-0 sm:px-8 lg:p-12">
        {/* Desktop top utility row */}
        <div className="hidden lg:flex items-center justify-between gap-3">
          {!IS_PORTAL_BUILD_LOCKED ? (
            onBackToLanding ? (
              <button
                type="button"
                onClick={onBackToLanding}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#111827]/[0.10] bg-white px-3 text-xs font-medium text-[#4b5565] transition-colors duration-150 hover:bg-[#eceff4] hover:text-[#111827] dark:border-[#eef0f5]/[0.10] dark:bg-[#1a1e28] dark:text-[#a3a9b8] dark:hover:bg-[#232836] dark:hover:text-[#eef0f5]"
              >
                <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.7} />
                <span>Về Trang chủ</span>
              </button>
            ) : (
              <a
                href={import.meta.env.BASE_URL}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#111827]/[0.10] bg-white px-3 text-xs font-medium text-[#4b5565] transition-colors duration-150 hover:bg-[#eceff4] hover:text-[#111827] dark:border-[#eef0f5]/[0.10] dark:bg-[#1a1e28] dark:text-[#a3a9b8] dark:hover:bg-[#232836] dark:hover:text-[#eef0f5]"
              >
                <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.7} />
                <span>Về Trang chủ</span>
              </a>
            )
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Chuyển chế độ sáng tối"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#111827]/[0.10] bg-white text-[#4b5565] transition-colors duration-150 hover:bg-[#eceff4] hover:text-[#111827] dark:border-[#eef0f5]/[0.10] dark:bg-[#1a1e28] dark:text-[#a3a9b8] dark:hover:bg-[#232836] dark:hover:text-[#eef0f5]"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" strokeWidth={1.5} />
            ) : (
              <Moon className="h-4 w-4" strokeWidth={1.5} />
            )}
          </button>
        </div>

        {/* Center Floating Sign-In Card */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 mx-auto w-full max-w-md lg:my-8"
        >
          <div className="rounded-3xl lg:rounded-2xl border border-[#111827]/[0.08] bg-white p-5 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.22)] sm:p-7 dark:border-[#eef0f5]/[0.10] dark:bg-[#111625] dark:shadow-[0_24px_56px_-20px_rgba(0,0,0,0.65)]">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <h2 className="text-xl sm:text-2xl font-semibold tracking-[-0.015em] text-[#111827] dark:text-[#eef0f5]">
                  {authMode === 'register'
                    ? 'Tạo tài khoản'
                    : authMode === 'forgot'
                      ? 'Quên mật khẩu'
                      : authMode === 'recovery'
                        ? 'Đặt lại mật khẩu mới'
                        : ACTIVE_PORTAL_MODE === 'admin' && !ALLOW_STUDENT_PORTAL
                          ? 'Đăng nhập Ban Quản lý'
                          : ACTIVE_PORTAL_MODE === 'all' ? 'Đăng nhập KTX SmartHub' : 'Đăng nhập Sinh viên'}
                </h2>
                <p className="text-xs sm:text-sm text-[#4b5565] dark:text-[#a3a9b8]">
                  {authMode === 'register'
                    ? 'Đăng ký tài khoản mới để sử dụng KTX SmartHub'
                    : authMode === 'forgot'
                      ? 'Nhập email để nhận liên kết đặt lại mật khẩu'
                      : authMode === 'recovery'
                        ? 'Nhập mật khẩu mới tối thiểu 6 ký tự'
                        : ACTIVE_PORTAL_MODE === 'admin' && !ALLOW_STUDENT_PORTAL
                          ? 'Xác thực tài khoản quản trị KTX'
                          : dbSource === 'none' ? 'Nhập mã sinh viên mẫu để tiếp tục' : 'Nhập email để vào đúng cổng theo quyền tài khoản'}
                </p>
              </div>
              <span
                className={cn(
                  'shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold',
                  ACTIVE_PORTAL_MODE === 'admin' && !ALLOW_STUDENT_PORTAL
                    ? 'bg-indigo-500/[0.12] text-indigo-700 dark:bg-indigo-400/20 dark:text-indigo-200'
                    : 'bg-sky-500/[0.12] text-sky-700 dark:bg-sky-400/20 dark:text-sky-200'
                )}
              >
                {PORTAL_BRAND.shortBadge}
              </span>
            </div>

            {/* Quick Demo Student Picker (Login mode only, when Student portal enabled) */}
            {authMode === 'login' && dbSource === 'none' && ALLOW_STUDENT_PORTAL && demoStudents.length > 0 && (
              <div className="mt-4 space-y-1.5 rounded-2xl border border-[#111827]/[0.08] bg-[#f4f7fd] p-2.5 dark:border-[#eef0f5]/[0.08] dark:bg-[#0b1020]">
                <p className="px-1.5 text-[11px] font-medium text-[#64748b] dark:text-[#8fa0bd]">
                  Chạm để vào nhanh tài khoản sinh viên mẫu
                </p>
                {demoStudents.map((student) => {
                  const room = student.roomId ? getRoomById(student.roomId) : undefined;
                  const isSelected = student.id === activeDemoStudent?.id;

                  return (
                    <div
                      key={student.id}
                      className={cn(
                        'flex items-center justify-between gap-2 rounded-xl border px-3 py-2 transition-all duration-150',
                        isSelected
                          ? 'border-[#2563eb]/45 bg-white shadow-sm dark:border-[#38bdf8]/45 dark:bg-[#15203b]'
                          : 'border-transparent hover:bg-white/80 dark:hover:bg-[#15203b]/60'
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedStudentId(student.id)}
                        className="flex-1 text-left min-w-0"
                      >
                        <div className="flex items-center gap-2">
                          <span className="truncate text-xs font-semibold text-[#111827] dark:text-[#eef0f5]">
                            {student.fullName}
                          </span>
                          <span className="font-mono text-[11px] text-[#6b7487] dark:text-[#7a8296]">
                            {student.studentCode}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-[11px] text-[#6b7487] dark:text-[#7a8296]">
                          <span>{student.className}</span>
                          {room && <RoomKeyTag code={room.code} tone="available" />}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleInstantStudentDemo(student.id)}
                        className="shrink-0 rounded-lg bg-[#1d4ed8]/10 px-2.5 py-1.5 text-xs font-semibold text-[#1d4ed8] transition-transform active:scale-95 hover:bg-[#1d4ed8]/15 dark:bg-[#38bdf8]/15 dark:text-[#7dd3fc]"
                      >
                        Vào ngay
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Unified Auth Form (Login / Register / Forgot / Recovery) */}
            <AnimatePresence mode="wait" initial={false}>
              <motion.form
                key={authMode}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                onSubmit={handleSubmit}
                className="mt-5 space-y-3.5"
              >
                {authMode === 'register' && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5 sm:col-span-2">
                      <label
                        htmlFor="reg-fullname"
                        className="block text-xs font-medium text-[#4b5565] dark:text-[#a3a9b8]"
                      >
                        Họ và tên
                      </label>
                      <input
                        id="reg-fullname"
                        type="text"
                        value={regFullName}
                        onChange={(e) => {
                          setRegFullName(e.target.value);
                          if (error) setError('');
                        }}
                        placeholder="Nguyễn Văn An"
                        className="h-11 w-full rounded-xl border border-[#111827]/[0.12] bg-[#f8fafc] px-3.5 text-sm text-[#111827] placeholder:text-[#6b7487] transition-colors duration-150 focus:border-[#1d4ed8] focus:bg-white focus:outline-none dark:border-[#eef0f5]/[0.12] dark:bg-[#0b1020] dark:text-[#eef0f5] dark:focus:border-[#60a5fa]"
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <label
                        htmlFor="reg-student-code"
                        className="block text-xs font-medium text-[#4b5565] dark:text-[#a3a9b8]"
                      >
                        Mã sinh viên <span className="font-normal text-[#6b7487]">(tùy chọn)</span>
                      </label>
                      <input
                        id="reg-student-code"
                        type="text"
                        value={regStudentCode}
                        onChange={(e) => setRegStudentCode(e.target.value)}
                        placeholder="TT601025"
                        className="h-11 w-full rounded-xl border border-[#111827]/[0.12] bg-[#f8fafc] px-3.5 text-sm text-[#111827] placeholder:text-[#6b7487] transition-colors duration-150 focus:border-[#1d4ed8] focus:bg-white focus:outline-none dark:border-[#eef0f5]/[0.12] dark:bg-[#0b1020] dark:text-[#eef0f5] dark:focus:border-[#60a5fa]"
                      />
                    </div>
                  </div>
                )}

                {authMode !== 'recovery' && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="login-identifier"
                      className="block text-xs font-medium text-[#4b5565] dark:text-[#a3a9b8]"
                    >
                      {authMode === 'login'
                        ? ALLOW_STUDENT_PORTAL
                          ? 'Email hoặc mã sinh viên'
                          : 'Email Ban quản lý'
                        : 'Email'}
                    </label>
                    <input
                      id="login-identifier"
                      type={authMode === 'login' ? 'text' : 'email'}
                      value={identifier}
                      onChange={(e) => {
                        setIdentifier(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder={
                        authMode === 'login' && ALLOW_STUDENT_PORTAL
                          ? 'email@example.com hoặc TT601001'
                          : 'email@example.com'
                      }
                      autoComplete={authMode === 'login' ? 'username' : 'email'}
                      className="h-11 w-full rounded-xl border border-[#111827]/[0.12] bg-[#f8fafc] px-3.5 text-sm text-[#111827] placeholder:text-[#6b7487] transition-colors duration-150 focus:border-[#1d4ed8] focus:bg-white focus:outline-none dark:border-[#eef0f5]/[0.12] dark:bg-[#0b1020] dark:text-[#eef0f5] dark:focus:border-[#60a5fa]"
                    />
                  </div>
                )}

                {authMode !== 'forgot' && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="login-password"
                        className="block text-xs font-medium text-[#4b5565] dark:text-[#a3a9b8]"
                      >
                        {authMode === 'recovery' ? 'Mật khẩu mới' : 'Mật khẩu'}
                      </label>
                      {authMode === 'login' && (
                        <button
                          type="button"
                          onClick={() => switchAuthMode('forgot')}
                          className="text-[11px] font-medium text-[#1d4ed8] hover:underline dark:text-[#7dd3fc]"
                        >
                          Quên mật khẩu?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (error) setError('');
                        }}
                        placeholder={
                          authMode === 'register' || authMode === 'recovery'
                            ? 'Tối thiểu 6 ký tự'
                            : 'Nhập mật khẩu'
                        }
                        autoComplete={
                          authMode === 'login' ? 'current-password' : 'new-password'
                        }
                        className="h-11 w-full rounded-xl border border-[#111827]/[0.12] bg-[#f8fafc] pl-3.5 pr-10 text-sm text-[#111827] placeholder:text-[#6b7487] transition-colors duration-150 focus:border-[#1d4ed8] focus:bg-white focus:outline-none dark:border-[#eef0f5]/[0.12] dark:bg-[#0b1020] dark:text-[#eef0f5] dark:focus:border-[#60a5fa]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6b7487] hover:text-[#111827] dark:text-[#7a8296] dark:hover:text-[#eef0f5]"
                        aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" strokeWidth={1.5} />
                        ) : (
                          <Eye className="h-4 w-4" strokeWidth={1.5} />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {(authMode === 'register' || authMode === 'recovery') && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="login-confirm-password"
                      className="block text-xs font-medium text-[#4b5565] dark:text-[#a3a9b8]"
                    >
                      Xác nhận mật khẩu
                    </label>
                    <input
                      id="login-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder="Nhập lại mật khẩu"
                      autoComplete="new-password"
                      className="h-11 w-full rounded-xl border border-[#111827]/[0.12] bg-[#f8fafc] px-3.5 text-sm text-[#111827] placeholder:text-[#6b7487] transition-colors duration-150 focus:border-[#1d4ed8] focus:bg-white focus:outline-none dark:border-[#eef0f5]/[0.12] dark:bg-[#0b1020] dark:text-[#eef0f5] dark:focus:border-[#60a5fa]"
                    />
                  </div>
                )}

                {challenge && <AuthChallenge key={authMode + attempt} onToken={setCaptcha} />}
                {seconds > 0 && (mailMode || authMode === 'login') && (
                  <p role="status" className="text-sm text-slate-600">Chờ {seconds}s để gửi thư tiếp. Hạn mức máy chủ có thể kéo dài hơn.</p>
                )}
                {error && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[#dc2626]/20 bg-[#dc2626]/[0.06] px-3 py-2 text-xs text-[#b91c1c] dark:border-[#e5484d]/30 dark:bg-[#e5484d]/10 dark:text-[#e5484d]"
                  >
                    {error}
                  </div>
                )}

                {successMessage && (
                  <div
                    role="status"
                    className="flex items-start gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.08] px-3 py-2.5 text-xs text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-200"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>{successMessage}</span>
                  </div>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  disabled={busy || (mailMode && seconds > 0)}
                  className={cn(
                    'w-full justify-center rounded-xl py-3 text-sm font-semibold shadow-md active:scale-[0.98] disabled:opacity-60',
                    ACTIVE_PORTAL_MODE === 'admin' && !ALLOW_STUDENT_PORTAL
                      ? 'bg-gradient-to-r from-[#1e1b4b] via-[#312e81] to-[#1d4ed8] hover:opacity-95'
                      : 'bg-gradient-to-r from-[#2563eb] via-[#1d4ed8] to-[#0284c7] hover:opacity-95'
                  )}
                  icon={
                    authMode === 'register' ? (
                      <UserPlus className="h-4 w-4" strokeWidth={1.8} />
                    ) : authMode === 'forgot' || authMode === 'recovery' ? (
                      <KeyRound className="h-4 w-4" strokeWidth={1.8} />
                    ) : (
                      <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
                    )
                  }
                >
                  {isSubmitting
                    ? 'Đang xử lý...'
                    : authMode === 'register'
                      ? 'Tạo tài khoản'
                      : authMode === 'forgot'
                        ? 'Gửi liên kết đặt lại mật khẩu'
                        : authMode === 'recovery'
                          ? 'Cập nhật mật khẩu'
                          : 'Đăng nhập'}
                </Button>
                {authMode === 'login' && dbSource !== 'none' && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(identifier.trim()) && (
                  <button type="button" disabled={busy || seconds > 0} onClick={resendEmail}
                    className="w-full text-sm font-medium text-blue-700 disabled:opacity-50">Gửi lại email xác nhận</button>
                )}
                {google && (authMode === 'login' || authMode === 'register') && (
                  <button type="button" disabled={isSubmitting} className="w-full rounded-xl border border-slate-300 bg-white py-3 font-semibold text-slate-800 hover:bg-slate-50"
                    onClick={async () => {
                      setIsSubmitting(true);
                      try { await startGoogle(); }
                      catch { setError('Không thể mở đăng nhập Google. Vui lòng thử lại.'); }
                      finally { setIsSubmitting(false); }
                    }}>Tiếp tục với Google</button>
                )}
              </motion.form>
            </AnimatePresence>

            {/* Footer Auth Actions (Create Account / Back to Login) */}
            <div className="mt-4 flex items-center justify-center gap-1.5 border-t border-[#111827]/[0.07] pt-3.5 text-xs dark:border-[#eef0f5]/[0.08]">
              {authMode === 'login' ? (
                ALLOW_STUDENT_PORTAL ? (
                  <>
                    <span className="text-[#6b7487] dark:text-[#7a8296]">
                      Chưa có tài khoản?
                    </span>
                    <button
                      type="button"
                      onClick={() => switchAuthMode('register')}
                      className="inline-flex items-center gap-1 font-semibold text-[#1d4ed8] hover:underline dark:text-[#7dd3fc]"
                    >
                      <UserPlus className="h-3.5 w-3.5" strokeWidth={1.8} />
                      <span>Tạo tài khoản</span>
                    </button>
                  </>
                ) : (
                  <span className="text-[#6b7487] dark:text-[#7a8296]">
                    Đăng nhập bảo mật bằng tài khoản được cấp
                  </span>
                )
              ) : (
                <button
                  type="button"
                  onClick={() => switchAuthMode('login')}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#1d4ed8] hover:underline dark:text-[#7dd3fc]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.8} />
                  <span>Quay lại đăng nhập</span>
                </button>
              )}
            </div>
          </div>

          {/* Compact Mobile Academic Credit Card (< lg) */}
          <div className="mt-4 rounded-2xl border border-[#111827]/[0.07] bg-white/85 px-4 py-3 text-center backdrop-blur-sm lg:hidden dark:border-[#eef0f5]/[0.08] dark:bg-[#111625]/85">
            <p className="text-xs font-semibold text-[#111827] dark:text-[#eef0f5]">
              {PROJECT_INFO.groupName} · Lớp {PROJECT_INFO.className} · Trưởng nhóm: {leader.name}
            </p>
            <p className="mt-0.5 text-[11px] text-[#6b7487] dark:text-[#7a8296]">
              {otherMembers.map((m) => m.name).join(' · ')}
            </p>
          </div>
        </motion.div>

        {/* Bottom Copyright */}
        <footer className="mt-5 text-center text-xs text-[#6b7487] lg:mt-0 dark:text-[#7a8296]">
          {PROJECT_INFO.fullTitle} · {PROJECT_INFO.groupName}
        </footer>
      </section>
    </div>
  );
};

export default LoginPage;
