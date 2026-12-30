import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  Code2,
  Database,
  GraduationCap,
  Palette,
  QrCode,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import {
  AnimatedNumber,
  StaggerGroup,
  StaggerItem,
} from '../components/motion/MotionPrimitives';
import { Badge, Button, Card, ConfirmDialog } from '../components/ui';
import { CtechLogo } from '../components/ui/CtechLogo';
import { RoomKeyTag } from '../components/ui/RoomKeyTag';
import { ALLOW_ADMIN_PORTAL, ALLOW_STUDENT_PORTAL } from '../config/portalConfig';
import { useDorm } from '../context/DormContext';
import { PROJECT_INFO, TEAM_MEMBERS } from '../data/teamInfo';
import { cn, formatCurrency } from '../utils/format';

interface TechHighlight {
  title: string;
  subtitle: string;
  description: string;
  icon: React.ReactNode;
}

const TECH_HIGHLIGHTS: TechHighlight[] = [
  {
    title: 'React 18 và TypeScript',
    subtitle: 'Kiến trúc tách module rõ ràng',
    description:
      'Toàn bộ thực thể nghiệp vụ KTX được định kiểu tĩnh chặt chẽ, tách biệt giữa dữ liệu, trạng thái và các phân hệ giao diện.',
    icon: <Code2 className="h-4 w-4 text-[#6b7487] dark:text-[#7a8296]" strokeWidth={1.5} />,
  },
  {
    title: 'Tailwind CSS và Framer Motion',
    subtitle: 'Giao diện Sáng / Tối & Responsive',
    description:
      'Bảng màu trung tính Ink dịu mắt, hệ lưới 4px thống nhất, một đường cong chuyển động mượt trên máy tính, máy tính bảng và điện thoại.',
    icon: <Palette className="h-4 w-4 text-[#6b7487] dark:text-[#7a8296]" strokeWidth={1.5} />,
  },
  {
    title: 'Recharts trực quan hóa số liệu',
    subtitle: 'Theo dõi tài chính và công suất',
    description:
      'Biểu đồ doanh thu 6 tháng, công suất từng tòa nhà và thống kê trạng thái phòng đồng bộ trực tiếp theo dữ liệu vận hành.',
    icon: <BarChart3 className="h-4 w-4 text-[#6b7487] dark:text-[#7a8296]" strokeWidth={1.5} />,
  },
  {
    title: 'VietQR và in hóa đơn chuẩn A4',
    subtitle: 'Tự động tính điện nước & công nợ',
    description:
      'Ghi chỉ số điện nước theo phòng, tự động lập hóa đơn, sinh mã VietQR chuẩn Napas 247 và xem trước biên lai in sạch.',
    icon: <QrCode className="h-4 w-4 text-[#6b7487] dark:text-[#7a8296]" strokeWidth={1.5} />,
  },
  {
    title: 'Phân quyền Quản trị và Sinh viên',
    subtitle: 'Chuyển vai trò tức thì khi báo cáo',
    description:
      'Tách biệt quyền thao tác giữa Ban quản lý KTX và Cổng Sinh viên cá nhân hóa theo từng hồ sơ nội trú thực tế.',
    icon: <ShieldCheck className="h-4 w-4 text-[#6b7487] dark:text-[#7a8296]" strokeWidth={1.5} />,
  },
  {
    title: 'Supabase PostgreSQL và LocalStorage',
    subtitle: 'Lưu trữ lai Cloud và cục bộ',
    description:
      'Tích hợp sẵn SDK Supabase với 19 bảng chuẩn hóa (supabase/schema.sql), tự động lưu dự phòng trên LocalStorage để luôn chạy ổn định.',
    icon: <Database className="h-4 w-4 text-[#6b7487] dark:text-[#7a8296]" strokeWidth={1.5} />,
  },
];

export const AboutPage: React.FC = () => {
  const {
    user,
    buildings,
    rooms,
    students,
    contracts,
    invoices,
    maintenanceRequests,
    switchRole,
    setActivePage,
    resetDemoData,
    getRoomById,
    dbMode,
    openDatabaseModal,
  } = useDorm();

  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);

  const leader = useMemo(
    () => TEAM_MEMBERS.find((m) => m.isLeader) ?? TEAM_MEMBERS[0],
    []
  );
  const members = useMemo(
    () => TEAM_MEMBERS.filter((m) => m.id !== leader.id),
    [leader]
  );

  const stats = useMemo(() => {
    const activeStudents = students.filter((s) => s.status === 'active').length;
    const assignedStudents = students.filter(
      (s) => s.status === 'active' && Boolean(s.roomId)
    ).length;
    const totalBeds = rooms
      .filter((r) => r.status !== 'maintenance')
      .reduce((sum, r) => sum + r.capacity, 0);
    const activeContracts = contracts.filter((c) => c.status !== 'terminated').length;
    const paidRevenue = invoices
      .filter((inv) => inv.status === 'paid')
      .reduce((sum, inv) => sum + inv.totalAmount, 0);
    const openMaintenance = maintenanceRequests.filter((m) => m.status !== 'resolved').length;
    const occupancyPct = totalBeds > 0 ? Math.round((assignedStudents / totalBeds) * 100) : 0;

    return {
      activeStudents,
      assignedStudents,
      totalBeds,
      activeContracts,
      paidRevenue,
      openMaintenance,
      occupancyPct,
    };
  }, [rooms, students, contracts, invoices, maintenanceRequests]);

  const demoSwitchStudents = useMemo(() => {
    const ids = ['st-01', 'st-08', 'st-14'];
    return ids
      .map((id) => students.find((s) => s.id === id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));
  }, [students]);

  const handleSwitchToAdmin = () => {
    switchRole('admin');
    setActivePage('dashboard');
  };

  const handleSwitchToStudent = (studentId: string) => {
    switchRole('student', studentId);
    setActivePage('dashboard');
  };

  const handleConfirmReset = () => {
    resetDemoData();
    setIsResetDialogOpen(false);
  };

  return (
    <div className="space-y-10 pb-4">
      {/* Quiet Editorial Project Header */}
      <section className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <CtechLogo size="xl" className="h-20 w-20 rounded-2xl p-2 shadow-md" />
          <div className="space-y-2 max-w-3xl">
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              {PROJECT_INFO.schoolName} ({PROJECT_INFO.schoolShortName})
            </p>
            <p className="font-mono text-xs text-[#6b7487] dark:text-[#7a8296]">
              Đề tài số {PROJECT_INFO.topicNumber} · Lớp {PROJECT_INFO.className} · {PROJECT_INFO.groupName} · {PROJECT_INFO.academicYear}
            </p>
            <h1 className="text-3xl font-medium tracking-[-0.02em] leading-[1.15] text-[#111827] sm:text-4xl dark:text-[#eef0f5]">
              {PROJECT_INFO.systemName} — {PROJECT_INFO.topicName}
            </h1>
            <p className="text-sm leading-relaxed text-[#4b5565] dark:text-[#a3a9b8]">
              Hệ thống quản trị toàn diện chu trình nội trú: tiếp nhận hồ sơ, phân bổ phòng ở
              theo tòa và tầng, hợp đồng lưu trú, tính điện nước VietQR, theo dõi sự cố cơ sở vật
              chất và đồng bộ cơ sở dữ liệu Supabase PostgreSQL.
            </p>
          </div>
        </div>

        {/* 4 Pure-Number Live Telemetry Strip */}
        <StaggerGroup className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StaggerItem>
            <Card>
              <p className="text-sm text-[#4b5565] dark:text-[#a3a9b8]">Hạ tầng ký túc xá</p>
              <p className="mt-3 text-2xl font-medium leading-none tabular-nums text-[#111827] dark:text-[#eef0f5]">
                <AnimatedNumber value={buildings.length} /> tòa · <AnimatedNumber value={rooms.length} /> phòng
              </p>
              <p className="mt-2.5 text-xs tabular-nums text-[#6b7487] dark:text-[#7a8296]">
                {stats.totalBeds} giường ({stats.occupancyPct}% đang ở)
              </p>
            </Card>
          </StaggerItem>

          <StaggerItem>
            <Card>
              <p className="text-sm text-[#4b5565] dark:text-[#a3a9b8]">Sinh viên nội trú</p>
              <p className="mt-3 text-2xl font-medium leading-none tabular-nums text-[#111827] dark:text-[#eef0f5]">
                <AnimatedNumber value={stats.assignedStudents} /> / <AnimatedNumber value={students.length} />
              </p>
              <p className="mt-2.5 text-xs tabular-nums text-[#6b7487] dark:text-[#7a8296]">
                {stats.activeContracts} hợp đồng hiệu lực
              </p>
            </Card>
          </StaggerItem>

          <StaggerItem>
            <Card>
              <p className="text-sm text-[#4b5565] dark:text-[#a3a9b8]">Hóa đơn và doanh thu</p>
              <p className="mt-3 text-2xl font-medium leading-none tabular-nums text-[#111827] dark:text-[#eef0f5]">
                <AnimatedNumber value={invoices.length} /> hóa đơn
              </p>
              <p className="mt-2.5 text-xs tabular-nums text-[#6b7487] dark:text-[#7a8296]">
                Đã thu {formatCurrency(stats.paidRevenue)}
              </p>
            </Card>
          </StaggerItem>

          <StaggerItem>
            <Card>
              <p className="text-sm text-[#4b5565] dark:text-[#a3a9b8]">Vận hành CSVC</p>
              <p className="mt-3 text-2xl font-medium leading-none tabular-nums text-[#111827] dark:text-[#eef0f5]">
                <AnimatedNumber value={maintenanceRequests.length} /> phiếu
              </p>
              <p className="mt-2.5 text-xs tabular-nums text-[#6b7487] dark:text-[#7a8296]">
                {stats.openMaintenance} yêu cầu đang mở
              </p>
            </Card>
          </StaggerItem>
        </StaggerGroup>
      </section>

      {/* Team Section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-xl font-medium tracking-[-0.015em] text-[#111827] dark:text-[#eef0f5]">
              Đội ngũ thực hiện · {PROJECT_INFO.groupName} ({PROJECT_INFO.className})
            </h2>
            <p className="mt-1 text-sm text-[#4b5565] dark:text-[#a3a9b8]">
              Phân công rõ vai trò từng thành viên phục vụ báo cáo đồ án
            </p>
          </div>
          <span className="font-mono text-xs text-[#6b7487] dark:text-[#7a8296]">
            {TEAM_MEMBERS.length} thành viên
          </span>
        </div>

        {/* Leader Card */}
        <Card padding="lg" className="border-[#1d4ed8]/25 dark:border-[#60a5fa]/25">
          <div className="flex flex-col gap-5 md:flex-row md:items-start">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#1d4ed8] font-mono text-sm font-medium text-white dark:bg-[#eef0f5] dark:text-[#0b0d14]">
              {leader.initials}
            </div>

            <div className="min-w-0 flex-1 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-medium text-[#111827] dark:text-[#eef0f5]">
                  {leader.name}
                </h3>
                <Badge variant="indigo">Trưởng nhóm</Badge>
                <span className="font-mono text-xs text-[#6b7487] dark:text-[#7a8296]">
                  Lớp {PROJECT_INFO.className}
                </span>
              </div>

              <p className="text-sm text-[#4b5565] dark:text-[#a3a9b8]">
                <span className="font-medium text-[#111827] dark:text-[#eef0f5]">{leader.role}</span>
                {' · '}
                {leader.module}
              </p>

              <ul className="grid grid-cols-1 gap-2 pt-1 lg:grid-cols-3">
                {leader.responsibilities.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 rounded-lg border border-[#111827]/[0.08] bg-[#f5f7fa] p-3 text-xs leading-relaxed text-[#4b5565] dark:border-[#eef0f5]/[0.08] dark:bg-[#0b0d14] dark:text-[#a3a9b8]"
                  >
                    <Check
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1d4ed8] dark:text-[#60a5fa]"
                      strokeWidth={1.5}
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Card>

        {/* 5 Members Grid (uniform neutral monograms, no rainbow gradients) */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {members.map((member, index) => (
            <Card key={member.id} className="flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#111827]/[0.10] bg-[#eceff4] font-mono text-xs font-medium text-[#111827] dark:border-[#eef0f5]/[0.10] dark:bg-[#1a1e28] dark:text-[#eef0f5]">
                    {member.initials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="truncate text-sm font-medium text-[#111827] dark:text-[#eef0f5]">
                        {member.name}
                      </h3>
                      <span className="font-mono text-xs text-[#6b7487] dark:text-[#7a8296]">
                        0{index + 2}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#4b5565] dark:text-[#a3a9b8]">
                      {member.role.replace('Thành viên · ', '')}
                    </p>
                  </div>
                </div>

                <div className="rounded-lg bg-[#f5f7fa] px-3 py-2 dark:bg-[#0b0d14]">
                  <p className="text-xs text-[#6b7487] dark:text-[#7a8296]">Phân hệ phụ trách</p>
                  <p className="mt-0.5 text-xs font-medium text-[#111827] dark:text-[#eef0f5]">
                    {member.module}
                  </p>
                </div>

                <ul className="space-y-1.5">
                  {member.responsibilities.map((resp, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-xs leading-relaxed text-[#4b5565] dark:text-[#a3a9b8]"
                    >
                      <Check
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6b7487] dark:text-[#7a8296]"
                        strokeWidth={1.5}
                      />
                      <span>{resp}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Tech Architecture */}
      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-medium tracking-[-0.015em] text-[#111827] dark:text-[#eef0f5]">
            Kiến trúc kỹ thuật
          </h2>
          <p className="mt-1 text-sm text-[#4b5565] dark:text-[#a3a9b8]">
            Công nghệ cốt lõi vận hành hệ thống và hỗ trợ trình diễn
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {TECH_HIGHLIGHTS.map((tech) => (
            <Card key={tech.title} className="space-y-2.5">
              <div className="flex items-center gap-2.5">
                {tech.icon}
                <h3 className="truncate text-sm font-medium text-[#111827] dark:text-[#eef0f5]">
                  {tech.title}
                </h3>
              </div>
              <p className="text-xs text-[#6b7487] dark:text-[#7a8296]">{tech.subtitle}</p>
              <p className="text-xs leading-relaxed text-[#4b5565] dark:text-[#a3a9b8]">
                {tech.description}
              </p>
            </Card>
          ))}
        </div>
      </section>

      {/* Presentation & Database Controls — Admin / Dual-Mode Only */}
      {user?.role === 'admin' && (
        <Card padding="lg">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="space-y-1 max-w-2xl">
              <h2 className="text-base font-medium text-[#111827] dark:text-[#eef0f5]">
                Công cụ trình diễn và quản trị dữ liệu
              </h2>
              <p className="text-sm text-[#4b5565] dark:text-[#a3a9b8]">
                Quản trị kết nối cơ sở dữ liệu đám mây hoặc khôi phục bộ dữ liệu mẫu ban đầu
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Button
                variant="outline"
                icon={<Database className="h-4 w-4" strokeWidth={1.5} />}
                onClick={openDatabaseModal}
              >
                {dbMode === 'supabase' ? 'CSDL Cloud đang kết nối' : 'Cấu hình CSDL'}
              </Button>
              <Button
                variant="danger"
                icon={<RotateCcw className="h-4 w-4" strokeWidth={1.5} />}
                onClick={() => setIsResetDialogOpen(true)}
              >
                Khôi phục dữ liệu mẫu
              </Button>
            </div>
          </div>

          {ALLOW_ADMIN_PORTAL && ALLOW_STUDENT_PORTAL && (
            <div className="mt-5 grid grid-cols-1 gap-3 border-t border-[#111827]/[0.08] pt-5 sm:grid-cols-2 lg:grid-cols-4 dark:border-[#eef0f5]/[0.08]">
              <button
                type="button"
                onClick={handleSwitchToAdmin}
                className={cn(
                  'flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors duration-150',
                  user?.role === 'admin'
                    ? 'border-[#1d4ed8]/45 bg-[#1d4ed8]/[0.05] dark:border-[#60a5fa]/45 dark:bg-[#60a5fa]/10'
                : 'border-[#111827]/[0.08] bg-[#f5f7fa] hover:bg-[#eceff4] dark:border-[#eef0f5]/[0.08] dark:bg-[#0b0d14] dark:hover:bg-[#1a1e28]'
            )}
          >
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#6b7487] dark:text-[#7a8296]" strokeWidth={1.5} />
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-[#111827] dark:text-[#eef0f5]">
                Ban quản lý KTX
              </p>
              <p className="truncate text-xs text-[#6b7487] dark:text-[#7a8296]">
                Toàn quyền quản trị
              </p>
            </div>
          </button>

          {demoSwitchStudents.map((student) => {
            const room = student.roomId ? getRoomById(student.roomId) : undefined;
            const isActive = user?.role === 'student' && user?.studentId === student.id;

            return (
              <button
                key={student.id}
                type="button"
                onClick={() => handleSwitchToStudent(student.id)}
                className={cn(
                  'flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors duration-150',
                  isActive
                    ? 'border-[#1d4ed8]/45 bg-[#1d4ed8]/[0.05] dark:border-[#60a5fa]/45 dark:bg-[#60a5fa]/10'
                    : 'border-[#111827]/[0.08] bg-[#f5f7fa] hover:bg-[#eceff4] dark:border-[#eef0f5]/[0.08] dark:bg-[#0b0d14] dark:hover:bg-[#1a1e28]'
                )}
              >
                <GraduationCap className="h-4 w-4 shrink-0 text-[#6b7487] dark:text-[#7a8296]" strokeWidth={1.5} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-[#111827] dark:text-[#eef0f5]">
                    {student.fullName}
                  </p>
                  <div className="mt-1 flex items-center gap-1.5">
                    <span className="font-mono text-xs text-[#6b7487] dark:text-[#7a8296]">
                      {student.studentCode}
                    </span>
                    {room && <RoomKeyTag code={room.code} tone="available" />}
                  </div>
                </div>
              </button>
            );
          })}
            </div>
          )}
        </Card>
      )}

      <ConfirmDialog
        isOpen={isResetDialogOpen}
        onClose={() => setIsResetDialogOpen(false)}
        onConfirm={handleConfirmReset}
        title="Khôi phục dữ liệu mẫu mặc định"
        message="Toàn bộ thay đổi hiện tại trong LocalStorage (sinh viên, xếp phòng, hợp đồng, hóa đơn, sự cố và thông báo) sẽ được đặt lại về dữ liệu mẫu ban đầu của Nhóm 3 – TT601-K16."
        confirmText="Khôi phục"
        variant="danger"
      />
    </div>
  );
};

export default AboutPage;
