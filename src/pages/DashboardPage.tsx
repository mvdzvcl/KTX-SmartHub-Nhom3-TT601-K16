import { currentMonth } from '../utils/calendar';
import React, { lazy, Suspense, useMemo } from 'react';
import {
  BedDouble,
  Pin,
  Zap,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  AnimatedBar,
  AnimatedNumber,
  StaggerGroup,
  StaggerItem,
} from '../components/motion/MotionPrimitives';
import { ServerHealth } from '../components/admin/ServerHealth';
import { AdminMobileCockpit } from '../components/admin/AdminMobileCockpit';

const LazyStudentDashboardView =
  import.meta.env.VITE_APP_PORTAL === 'admin'
    ? null
    : lazy(() =>
        import('../components/student/StudentDashboardView').then((m) => ({
          default: m.StudentDashboardView,
        }))
      );
import { useDorm } from '../context/DormContext';
import { Card, Badge, Button, EmptyState } from '../components/ui';
import { RoomKeyTag, type RoomKeyTone } from '../components/ui/RoomKeyTag';
import { formatCurrency, formatDate, formatMonthLabel, cn } from '../utils/format';
import type { RoomStatus, MaintenancePriority, MaintenanceStatus } from '../types';

const ROOM_STATUS_META: Record<RoomStatus, { label: string; dotClass: string }> = {
  available: { label: 'Còn chỗ', dotClass: 'bg-[#16a34a] dark:bg-[#4cc38a]' },
  almost_full: { label: 'Sắp đầy', dotClass: 'bg-[#d97706] dark:bg-[#eab308]' },
  full: { label: 'Đã đầy', dotClass: 'bg-[#1d4ed8] dark:bg-[#60a5fa]' },
  maintenance: { label: 'Bảo trì', dotClass: 'bg-[#dc2626] dark:bg-[#e5484d]' },
};

function getPriorityBadge(priority: MaintenancePriority) {
  switch (priority) {
    case 'high':
      return <Badge variant="danger">Khẩn cấp</Badge>;
    case 'medium':
      return <Badge variant="warning">Trung bình</Badge>;
    case 'low':
      return <Badge variant="neutral">Thấp</Badge>;
  }
}

function getMaintenanceStatusLabel(status: MaintenanceStatus): { label: string; tone: RoomKeyTone } {
  switch (status) {
    case 'resolved':
      return { label: 'Hoàn thành', tone: 'available' };
    case 'in_progress':
      return { label: 'Đang xử lý', tone: 'warning' };
    case 'pending':
      return { label: 'Chờ tiếp nhận', tone: 'danger' };
  }
}

function formatShortVnd(value: number): string {
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)}tỷ`;
  if (value >= 1_000_000) return `${Math.round(value / 1_000_000)}tr`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}k`;
  return String(value);
}

function parseMonthYearParts(monthKey: string): { monthText: string; yearText: string } {
  const match = /^(\d{4})-(\d{1,2})$/.exec(monthKey.trim());
  if (!match) return { monthText: formatMonthLabel(monthKey), yearText: '' };
  return {
    monthText: `Tháng ${Number(match[2])}`,
    yearText: match[1],
  };
}

export const DashboardPage: React.FC = () => {
  const {
    user,
    theme,
    setActivePage,
    buildings,
    rooms,
    students,
    registrations,
    invoices,
    maintenanceRequests,
    announcements,
    revenueHistory,
    getRoomOccupants,
    getRoomEffectiveStatus,
    getBuildingById,
    getRoomById,
  } = useDorm();

  const isDark = theme === 'dark';

  const chartTheme = useMemo(
    () => ({
      grid: isDark ? 'rgba(238, 240, 245, 0.06)' : 'rgba(17, 24, 39, 0.07)',
      axis: isDark ? '#7a8296' : '#6b7487',
      accent: isDark ? '#60a5fa' : '#1d4ed8',
      secondary: isDark ? '#555d70' : '#94a3b8',
      tooltipBg: isDark ? '#1a1e28' : '#ffffff',
      tooltipBorder: isDark ? 'rgba(238, 240, 245, 0.12)' : 'rgba(17, 24, 39, 0.10)',
      tooltipText: isDark ? '#eef0f5' : '#111827',
    }),
    [isDark]
  );

  const currentMonthKey = useMemo(() => {
    const months = invoices.map((inv) => inv.month).filter(Boolean).sort();
    return months.length > 0 ? months[months.length - 1] : currentMonth();
  }, [invoices]);

  const { monthText, yearText } = useMemo(
    () => parseMonthYearParts(currentMonthKey),
    [currentMonthKey]
  );

  const adminMetrics = useMemo(() => {
    const totalFloors = buildings.reduce((sum, b) => sum + b.floors, 0);

    let totalCapacity = 0;
    let totalOccupied = 0;
    let availableRoomsCount = 0;

    const statusCounts: Record<RoomStatus, number> = {
      available: 0,
      almost_full: 0,
      full: 0,
      maintenance: 0,
    };

    rooms.forEach((room) => {
      const effStatus = getRoomEffectiveStatus(room);
      statusCounts[effStatus] += 1;
      if (effStatus !== 'maintenance') {
        const occ = getRoomOccupants(room.id).length;
        totalCapacity += room.capacity;
        totalOccupied += occ;
        if (occ < room.capacity) {
          availableRoomsCount += 1;
        }
      }
    });

    const occupancyRate =
      totalCapacity > 0 ? Math.round((totalOccupied / totalCapacity) * 100) : 0;

    const activeStudentsCount = students.filter((s) => s.status === 'active').length;
    const pendingRegistrations = registrations.filter((r) => r.status === 'pending');

    const currentMonthInvoices = invoices.filter((inv) => inv.month === currentMonthKey);
    const paidThisMonthCount = currentMonthInvoices.filter((inv) => inv.status === 'paid').length;
    const monthlyRevenue = currentMonthInvoices
      .filter((inv) => inv.status === 'paid')
      .reduce((sum, inv) => sum + inv.totalAmount, 0);

    const allUnpaidInvoices = invoices.filter(
      (inv) => inv.status === 'unpaid' || inv.status === 'overdue'
    );
    const totalUnpaidAmount = allUnpaidInvoices.reduce((sum, inv) => sum + inv.totalAmount, 0);
    const overdueCount = allUnpaidInvoices.filter((inv) => inv.status === 'overdue').length;

    const liveRevenueData = revenueHistory.map((item, idx) =>
      idx === revenueHistory.length - 1 ? { ...item, occupancyRate } : item
    );

    const latestHistory = liveRevenueData[liveRevenueData.length - 1];
    const prevHistory = liveRevenueData[liveRevenueData.length - 2];
    const revenueDeltaPct =
      latestHistory && prevHistory && prevHistory.revenue > 0
        ? (((latestHistory.revenue - prevHistory.revenue) / prevHistory.revenue) * 100).toFixed(1)
        : null;

    const buildingRows = buildings.map((b) => {
      const bRooms = rooms.filter((r) => r.buildingId === b.id);
      let cap = 0;
      let occ = 0;
      bRooms.forEach((r) => {
        if (getRoomEffectiveStatus(r) !== 'maintenance') {
          cap += r.capacity;
          occ += getRoomOccupants(r.id).length;
        }
      });
      const rate = cap > 0 ? Math.round((occ / cap) * 100) : 0;
      return {
        id: b.id,
        code: b.code,
        name: b.name,
        occupied: occ,
        capacity: cap,
        rate,
      };
    });

    const roomStatusRows = (Object.keys(ROOM_STATUS_META) as RoomStatus[]).map((status) => ({
      status,
      label: ROOM_STATUS_META[status].label,
      dotClass: ROOM_STATUS_META[status].dotClass,
      count: statusCounts[status],
      pct: rooms.length > 0 ? Math.round((statusCounts[status] / rooms.length) * 100) : 0,
    }));

    return {
      totalFloors,
      totalCapacity,
      totalOccupied,
      availableRoomsCount,
      occupancyRate,
      activeStudentsCount,
      pendingRegistrations,
      paidThisMonthCount,
      currentMonthInvoiceCount: currentMonthInvoices.length,
      monthlyRevenue,
      allUnpaidInvoices,
      totalUnpaidAmount,
      overdueCount,
      liveRevenueData,
      latestHistoryRevenue: latestHistory?.revenue ?? monthlyRevenue,
      revenueDeltaPct,
      buildingRows,
      roomStatusRows,
    };
  }, [
    buildings,
    rooms,
    students,
    registrations,
    invoices,
    revenueHistory,
    currentMonthKey,
    getRoomEffectiveStatus,
    getRoomOccupants,
  ]);

  const recentMaintenance = useMemo(() => {
    return [...maintenanceRequests]
      .sort((a, b) => {
        if (a.status === 'resolved' && b.status !== 'resolved') return 1;
        if (a.status !== 'resolved' && b.status === 'resolved') return -1;
        return b.createdAt.localeCompare(a.createdAt);
      })
      .slice(0, 4);
  }, [maintenanceRequests]);

  const highlightedAnnouncements = useMemo(() => {
    return [...announcements]
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.createdAt.localeCompare(a.createdAt);
      })
      .slice(0, 4);
  }, [announcements]);

  // =========================================================================
  // STUDENT DASHBOARD VIEW (ENHANCED KINETIC EXPERIENCE)
  // =========================================================================
  if (user?.role === 'student' && LazyStudentDashboardView) {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-[45vh] items-center justify-center">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#1d4ed8] border-t-transparent" />
          </div>
        }
      >
        <LazyStudentDashboardView monthText={monthText} yearText={yearText} />
      </Suspense>
    );
  }

  // =========================================================================
  // ADMIN DASHBOARD VIEW (MOBILE EXECUTIVE COCKPIT + CLEAN DESKTOP SAAS)
  // =========================================================================
  return (
    <>
      {user?.role === 'admin' && <ServerHealth />}
      <AdminMobileCockpit
        monthText={monthText}
        yearText={yearText}
        buildingsCount={buildings.length}
        roomsCount={rooms.length}
        monthlyRevenue={adminMetrics.monthlyRevenue}
        latestHistoryRevenue={adminMetrics.latestHistoryRevenue}
        revenueDeltaPct={adminMetrics.revenueDeltaPct}
        paidThisMonthCount={adminMetrics.paidThisMonthCount}
        currentMonthInvoiceCount={adminMetrics.currentMonthInvoiceCount}
        unpaidCount={adminMetrics.allUnpaidInvoices.length}
        overdueCount={adminMetrics.overdueCount}
        totalUnpaidAmount={adminMetrics.totalUnpaidAmount}
        occupancyRate={adminMetrics.occupancyRate}
        totalOccupied={adminMetrics.totalOccupied}
        totalCapacity={adminMetrics.totalCapacity}
        availableRoomsCount={adminMetrics.availableRoomsCount}
        activeStudentsCount={adminMetrics.activeStudentsCount}
        pendingRegistrations={adminMetrics.pendingRegistrations}
        recentMaintenance={recentMaintenance}
        openMaintenanceCount={
          maintenanceRequests.filter((m) => m.status !== 'resolved').length
        }
        highlightedAnnouncements={highlightedAnnouncements}
        liveRevenueData={adminMetrics.liveRevenueData}
        buildingRows={adminMetrics.buildingRows}
        roomStatusRows={adminMetrics.roomStatusRows}
        getBuildingById={getBuildingById}
        getRoomById={getRoomById}
        onNavigate={setActivePage}
      />

      <div className="hidden md:block space-y-8">
      {/* Period Title + Primary/Secondary Action (max 2 actions) */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-medium tracking-[-0.02em] leading-[1.15] text-[#111827] sm:text-4xl dark:text-[#eef0f5]">
            {monthText}{' '}
            <span className="font-normal text-[#6b7487] dark:text-[#7a8296]">{yearText}</span>
          </h1>
          <p className="mt-1.5 text-sm text-[#4b5565] dark:text-[#a3a9b8] tabular-nums">
            {buildings.length} tòa nhà · {rooms.length} phòng · {adminMetrics.activeStudentsCount} sinh viên đang lưu trú
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            icon={<Zap className="h-4 w-4" strokeWidth={1.5} />}
            onClick={() => setActivePage('billing')}
          >
            Ghi điện nước
          </Button>
          <Button
            variant="primary"
            icon={<BedDouble className="h-4 w-4" strokeWidth={1.5} />}
            onClick={() => setActivePage('rooms')}
          >
            Xếp phòng
          </Button>
        </div>
      </div>

      {/* Row 1: 4 Pure-Number Stat Cards (no icons, no mini bars, sentence case) */}
      <StaggerGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StaggerItem>
          <Card className="h-full">
            <p className="text-sm text-[#4b5565] dark:text-[#a3a9b8]">
              Doanh thu {monthText.toLowerCase()}
            </p>
            <p className="mt-3 text-[28px] font-medium leading-none tabular-nums text-[#111827] dark:text-[#eef0f5]">
              <AnimatedNumber value={adminMetrics.monthlyRevenue} formatter={formatCurrency} />
            </p>
            <p className="mt-3 text-xs tabular-nums text-[#4b5565] dark:text-[#a3a9b8]">
              <span className="text-[#16a34a] dark:text-[#4cc38a]">
                Đã thu {adminMetrics.paidThisMonthCount}/{adminMetrics.currentMonthInvoiceCount} hóa đơn
              </span>{' '}
              trong kỳ
            </p>
          </Card>
        </StaggerItem>

        <StaggerItem>
          <Card className="h-full">
            <p className="text-sm text-[#4b5565] dark:text-[#a3a9b8]">Hóa đơn chưa thu</p>
            <p className="mt-3 text-[28px] font-medium leading-none tabular-nums text-[#111827] dark:text-[#eef0f5]">
              <AnimatedNumber value={adminMetrics.allUnpaidInvoices.length} />
            </p>
            <p className="mt-3 text-xs tabular-nums text-[#4b5565] dark:text-[#a3a9b8]">
              <span
                className={
                  adminMetrics.overdueCount > 0
                    ? 'text-[#dc2626] dark:text-[#e5484d]'
                    : 'text-[#4b5565] dark:text-[#a3a9b8]'
                }
              >
                {adminMetrics.overdueCount} quá hạn
              </span>{' '}
              · {formatCurrency(adminMetrics.totalUnpaidAmount)}
            </p>
          </Card>
        </StaggerItem>

        <StaggerItem>
          <Card className="h-full">
            <p className="text-sm text-[#4b5565] dark:text-[#a3a9b8]">Tỷ lệ lấp đầy</p>
            <p className="mt-3 text-[28px] font-medium leading-none tabular-nums text-[#111827] dark:text-[#eef0f5]">
              <AnimatedNumber value={adminMetrics.occupancyRate} formatter={(n) => `${Math.round(n)}%`} />
            </p>
            <p className="mt-3 text-xs tabular-nums text-[#4b5565] dark:text-[#a3a9b8]">
              {adminMetrics.totalOccupied}/{adminMetrics.totalCapacity} giường ·{' '}
              <span className="text-[#16a34a] dark:text-[#4cc38a]">
                {adminMetrics.availableRoomsCount} phòng còn chỗ
              </span>
            </p>
          </Card>
        </StaggerItem>

        <StaggerItem>
          <Card className="h-full">
            <p className="text-sm text-[#4b5565] dark:text-[#a3a9b8]">Sinh viên nội trú</p>
            <p className="mt-3 text-[28px] font-medium leading-none tabular-nums text-[#111827] dark:text-[#eef0f5]">
              <AnimatedNumber value={adminMetrics.activeStudentsCount} />
            </p>
            <p className="mt-3 text-xs tabular-nums text-[#4b5565] dark:text-[#a3a9b8]">
              {adminMetrics.pendingRegistrations.length > 0 ? (
                <span className="text-[#d97706] dark:text-[#eab308]">
                  {adminMetrics.pendingRegistrations.length} đơn đăng ký chờ duyệt
                </span>
              ) : (
                'Không có đơn chờ duyệt'
              )}
            </p>
          </Card>
        </StaggerItem>
      </StaggerGroup>

      {/* Row 2: One Dominant Chart (8 cols) + Narrower Capacity & Status Ledger (4 cols) */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <Card className="xl:col-span-8" padding="lg">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between mb-6">
            <div>
              <p className="text-sm text-[#4b5565] dark:text-[#a3a9b8]">
                Doanh thu 6 tháng gần nhất
              </p>
              <div className="mt-2 flex flex-wrap items-baseline gap-3">
                <p className="text-3xl font-medium leading-none tabular-nums text-[#111827] dark:text-[#eef0f5]">
                  {formatCurrency(adminMetrics.latestHistoryRevenue)}
                </p>
                {adminMetrics.revenueDeltaPct && (
                  <span
                    className={cn(
                      'font-mono text-xs tabular-nums',
                      Number(adminMetrics.revenueDeltaPct) >= 0
                        ? 'text-[#16a34a] dark:text-[#4cc38a]'
                        : 'text-[#dc2626] dark:text-[#e5484d]'
                    )}
                  >
                    {Number(adminMetrics.revenueDeltaPct) >= 0 ? '+' : ''}
                    {adminMetrics.revenueDeltaPct}% so với tháng trước
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-4 text-xs text-[#6b7487] dark:text-[#7a8296]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#1d4ed8] dark:bg-[#60a5fa]" />
                Đã thu
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#94a3b8] dark:bg-[#555d70]" />
                Công nợ chưa thu
              </span>
            </div>
          </div>

          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={adminMetrics.liveRevenueData}
                margin={{ top: 8, right: 24, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="unslopRevenueFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={chartTheme.accent} stopOpacity={0.14} />
                    <stop offset="100%" stopColor={chartTheme.accent} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="2 4"
                  stroke={chartTheme.grid}
                  vertical={false}
                />
                <XAxis
                  dataKey="month"
                  stroke={chartTheme.axis}
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  style={{ fontFamily: 'JetBrains Mono, monospace' }}
                />
                <YAxis
                  stroke={chartTheme.axis}
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  width={48}
                  tickFormatter={(v) => formatShortVnd(Number(v))}
                  style={{ fontFamily: 'JetBrains Mono, monospace' }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: chartTheme.tooltipBg,
                    borderColor: chartTheme.tooltipBorder,
                    borderRadius: '8px',
                    color: chartTheme.tooltipText,
                    fontSize: '12px',
                    boxShadow: '0 8px 24px rgba(0,0,0,0.08)',
                  }}
                  labelStyle={{
                    color: chartTheme.tooltipText,
                    fontWeight: 500,
                    fontFamily: 'JetBrains Mono, monospace',
                    marginBottom: 4,
                  }}
                  formatter={(value, name) => [
                    formatCurrency(Number(value ?? 0)),
                    name === 'revenue' ? 'Doanh thu đã thu' : 'Công nợ chưa thu',
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke={chartTheme.accent}
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#unslopRevenueFill)"
                  activeDot={{ r: 4, fill: chartTheme.accent, strokeWidth: 0 }}
                />
                <Area
                  type="monotone"
                  dataKey="unpaid"
                  stroke={chartTheme.secondary}
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  fill="none"
                  activeDot={{ r: 3.5, fill: chartTheme.secondary, strokeWidth: 0 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Ranked Building Capacity & Room Status Ledger (not a second chart) */}
        <Card className="xl:col-span-4 flex flex-col justify-between" padding="lg">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium text-[#111827] dark:text-[#eef0f5]">
                Công suất theo tòa nhà
              </h2>
              <button
                type="button"
                onClick={() => setActivePage('rooms')}
                className="text-xs font-medium text-[#1d4ed8] hover:underline dark:text-[#93c5fd]"
              >
                Sơ đồ phòng
              </button>
            </div>

            <div className="mt-5 space-y-4">
              {adminMetrics.buildingRows.map((b) => (
                <div key={b.id} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="truncate font-medium text-[#111827] dark:text-[#eef0f5]">
                      {b.name}
                    </span>
                    <span className="shrink-0 font-mono text-xs tabular-nums text-[#6b7487] dark:text-[#7a8296]">
                      {b.occupied}/{b.capacity} · {b.rate}%
                    </span>
                  </div>
                  <AnimatedBar
                    percent={b.rate}
                    className="bg-[#1d4ed8] dark:bg-[#60a5fa]"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 border-t border-[#111827]/[0.08] pt-5 dark:border-[#eef0f5]/[0.08]">
            <div className="flex items-center justify-between pb-3">
              <h3 className="text-sm font-medium text-[#111827] dark:text-[#eef0f5]">
                Trạng thái {rooms.length} phòng
              </h3>
              <span className="font-mono text-xs text-[#6b7487] dark:text-[#7a8296]">
                {adminMetrics.totalFloors} tầng
              </span>
            </div>

            <div className="space-y-2">
              {adminMetrics.roomStatusRows.map((row) => (
                <div
                  key={row.status}
                  className="flex items-center justify-between text-xs"
                >
                  <span className="inline-flex items-center gap-2 text-[#4b5565] dark:text-[#a3a9b8]">
                    <span className={cn('h-1.5 w-1.5 rounded-full', row.dotClass)} />
                    {row.label}
                  </span>
                  <span className="font-mono tabular-nums text-[#111827] dark:text-[#eef0f5]">
                    {row.count}{' '}
                    <span className="text-[#6b7487] dark:text-[#7a8296]">({row.pct}%)</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* Row 3: Operational Queues (quiet ledgers using RoomKeyTag Signature) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Queue 1: Pending Registrations */}
        <Card className="flex flex-col">
          <div className="flex items-center justify-between pb-4 border-b border-[#111827]/[0.08] dark:border-[#eef0f5]/[0.08]">
            <div>
              <h2 className="text-sm font-medium text-[#111827] dark:text-[#eef0f5]">
                Đơn đăng ký chờ duyệt
              </h2>
              <p className="mt-0.5 font-mono text-xs tabular-nums text-[#6b7487] dark:text-[#7a8296]">
                {adminMetrics.pendingRegistrations.length} hồ sơ đang chờ
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('students')}
              className="text-xs font-medium text-[#4b5565] transition-colors duration-150 hover:text-[#111827] dark:text-[#a3a9b8] dark:hover:text-[#eef0f5]"
            >
              Xử lý
            </button>
          </div>

          <div className="flex-1 divide-y divide-[#111827]/[0.06] dark:divide-[#eef0f5]/[0.06]">
            {adminMetrics.pendingRegistrations.length === 0 ? (
              <div className="pt-4">
                <EmptyState
                  title="Đã duyệt hết đơn mới"
                  description="Không còn đơn đăng ký nội trú nào đang chờ xử lý."
                />
              </div>
            ) : (
              adminMetrics.pendingRegistrations.slice(0, 4).map((app) => {
                const prefB = getBuildingById(app.preferredBuildingId);
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => setActivePage('students')}
                    className="block w-full py-3 text-left transition-colors duration-150 hover:bg-[#f5f7fa] -mx-2 px-2 rounded-lg dark:hover:bg-[#1a1e28]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-medium text-[#111827] dark:text-[#eef0f5]">
                        {app.fullName}
                      </p>
                      <span className="font-mono text-xs text-[#6b7487] dark:text-[#7a8296]">
                        {formatDate(app.submittedAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#4b5565] dark:text-[#a3a9b8]">
                      <span className="font-mono">{app.studentCode}</span> · {prefB?.code ?? '—'} · Phòng {app.preferredRoomType} người
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </Card>

        {/* Queue 2: Maintenance Requests */}
        <Card className="flex flex-col">
          <div className="flex items-center justify-between pb-4 border-b border-[#111827]/[0.08] dark:border-[#eef0f5]/[0.08]">
            <div>
              <h2 className="text-sm font-medium text-[#111827] dark:text-[#eef0f5]">
                Sự cố cơ sở vật chất
              </h2>
              <p className="mt-0.5 font-mono text-xs tabular-nums text-[#6b7487] dark:text-[#7a8296]">
                {maintenanceRequests.filter((m) => m.status !== 'resolved').length} yêu cầu đang mở
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('operations')}
              className="text-xs font-medium text-[#4b5565] transition-colors duration-150 hover:text-[#111827] dark:text-[#a3a9b8] dark:hover:text-[#eef0f5]"
            >
              Xem tất cả
            </button>
          </div>

          <div className="flex-1 divide-y divide-[#111827]/[0.06] dark:divide-[#eef0f5]/[0.06]">
            {recentMaintenance.length === 0 ? (
              <div className="pt-4">
                <EmptyState
                  title="Không có sự cố"
                  description="Cơ sở vật chất KTX đang hoạt động ổn định."
                />
              </div>
            ) : (
              recentMaintenance.map((req) => {
                const r = getRoomById(req.roomId);
                const st = getMaintenanceStatusLabel(req.status);
                return (
                  <button
                    key={req.id}
                    type="button"
                    onClick={() => setActivePage('operations')}
                    className="block w-full py-3 text-left transition-colors duration-150 hover:bg-[#f5f7fa] -mx-2 px-2 rounded-lg dark:hover:bg-[#1a1e28]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-medium text-[#111827] dark:text-[#eef0f5]">
                        {req.title}
                      </p>
                      {getPriorityBadge(req.priority)}
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <RoomKeyTag code={r?.code ?? '—'} tone={st.tone} />
                        <span className="text-xs text-[#6b7487] dark:text-[#7a8296]">
                          {req.category}
                        </span>
                      </div>
                      <span className="text-xs text-[#4b5565] dark:text-[#a3a9b8]">
                        {st.label}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </Card>

        {/* Queue 3: Announcements */}
        <Card className="flex flex-col">
          <div className="flex items-center justify-between pb-4 border-b border-[#111827]/[0.08] dark:border-[#eef0f5]/[0.08]">
            <div>
              <h2 className="text-sm font-medium text-[#111827] dark:text-[#eef0f5]">
                Thông báo chung
              </h2>
              <p className="mt-0.5 font-mono text-xs tabular-nums text-[#6b7487] dark:text-[#7a8296]">
                {announcements.length} bản tin đã đăng
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('operations')}
              className="text-xs font-medium text-[#4b5565] transition-colors duration-150 hover:text-[#111827] dark:text-[#a3a9b8] dark:hover:text-[#eef0f5]"
            >
              Quản lý
            </button>
          </div>

          <div className="flex-1 divide-y divide-[#111827]/[0.06] dark:divide-[#eef0f5]/[0.06]">
            {highlightedAnnouncements.length === 0 ? (
              <div className="pt-4">
                <EmptyState
                  title="Chưa có thông báo"
                  description="Tạo thông báo mới tại mục Sự cố & thông báo."
                />
              </div>
            ) : (
              highlightedAnnouncements.map((ann) => (
                <button
                  key={ann.id}
                  type="button"
                  onClick={() => setActivePage('operations')}
                  className="block w-full py-3 text-left transition-colors duration-150 hover:bg-[#f5f7fa] -mx-2 px-2 rounded-lg dark:hover:bg-[#1a1e28]"
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-[#6b7487] dark:text-[#7a8296]">
                    <span className="inline-flex items-center gap-1.5">
                      {ann.pinned && (
                        <Pin className="h-3.5 w-3.5 text-[#1d4ed8] dark:text-[#60a5fa]" strokeWidth={1.5} />
                      )}
                      <span>{ann.category}</span>
                    </span>
                    <span className="font-mono tabular-nums">{formatDate(ann.createdAt)}</span>
                  </div>
                  <p className="mt-1 truncate text-sm font-medium text-[#111827] dark:text-[#eef0f5]">
                    {ann.title}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-[#4b5565] dark:text-[#a3a9b8]">
                    {ann.content}
                  </p>
                </button>
              ))
            )}
          </div>
        </Card>
      </div>
      </div>
    </>
  );
};

export default DashboardPage;
