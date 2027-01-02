import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BellRing,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  Package,
  Printer,
  Search,
  ShieldAlert,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
  Wrench,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AnimatedBar,
  AnimatedNumber,
  SlidingTabs,
  StaggerGroup,
  StaggerItem,
} from '../components/motion/MotionPrimitives';
import { Badge, Button, Card, EmptyState, Modal } from '../components/ui';
import { CtechLogo } from '../components/ui/CtechLogo';
import { RoomKeyTag } from '../components/ui/RoomKeyTag';
import { useDorm } from '../context/DormContext';
import {
  aggregateInvoices,
  buildAssetInventoryRows,
  buildExpiringContractRows,
  buildMaintenanceCostRows,
  buildOverdueDebtRows,
  buildResidencyDeclarationRows,
  buildResidentMovementRows,
  buildSecurityAuditRows,
  buildViolationReportRows,
  getPeriodDisplayLabel,
  inferStudentCohort,
  inferStudentPolicy,
  matchesReportPeriod,
  REFERENCE_DATE_STR,
  type AssetCondition,
  type MovementEventType,
  type PrintableReportPayload,
  type ReportPeriodFilter,
} from '../utils/adminReports';
import { exportToCsv } from '../utils/exportCsv';
import { cn, formatCurrency, formatDate, formatMonthLabel } from '../utils/format';

type ReportGroupTab =
  | 'finance'
  | 'residency'
  | 'facilities'
  | 'security'
  | 'executive';

type DemographicDimension = 'faculty' | 'cohort' | 'hometown' | 'policy';

const PIE_COLORS = ['#1d4ed8', '#0284c7', '#10b981', '#f59e0b', '#6366f1', '#ec4899', '#14b8a6'];

function formatShortVnd(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}tr`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}k`;
  return String(value);
}

interface ReportTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right' | 'center';
  render: (row: T) => React.ReactNode;
}

function Table<T>({
  columns,
  data,
  rowKey,
  emptyState,
}: {
  columns: ReportTableColumn<T>[];
  data: T[];
  rowKey: (row: T) => string;
  emptyState?: React.ReactNode;
}) {
  if (data.length === 0) {
    return (
      <>
        {emptyState ?? (
          <EmptyState
            title="Không có dữ liệu phù hợp"
            description="Thử thay đổi bộ lọc kỳ báo cáo hoặc tòa nhà."
          />
        )}
      </>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-[#111827]/[0.08] dark:border-[#eef0f5]/[0.08]">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-[#111827]/[0.08] bg-[#f8fafc] text-[11px] font-semibold uppercase tracking-wider text-[#6b7487] dark:border-[#eef0f5]/[0.08] dark:bg-[#161a24] dark:text-[#94a3b8]">
            {columns.map((col) => (
              <th
                key={col.key}
                className={cn(
                  'whitespace-nowrap px-3.5 py-2.5',
                  col.align === 'right' && 'text-right',
                  col.align === 'center' && 'text-center'
                )}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#111827]/[0.06] bg-white text-sm dark:divide-[#eef0f5]/[0.06] dark:bg-[#11141c]">
          {data.map((row) => (
            <tr
              key={rowKey(row)}
              className="transition-colors hover:bg-[#f8fafc]/90 dark:hover:bg-[#161a24]/80"
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={cn(
                    'px-3.5 py-2.5 align-middle',
                    col.align === 'right' && 'text-right',
                    col.align === 'center' && 'text-center'
                  )}
                >
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const ReportsPage: React.FC = () => {
  const {
    theme,
    buildings,
    rooms,
    students,
    registrations,
    contracts,
    invoices,
    maintenanceRequests,
    violations,
    gateCheckIns,
    passRequests,
    getRoomOccupants,
    addToast,
  } = useDorm();

  const isDark = theme === 'dark';

  // Global Report Controls
  const [activeGroup, setActiveGroup] = useState<ReportGroupTab>('finance');
  const [period, setPeriod] = useState<ReportPeriodFilter>('all');
  const [buildingFilter, setBuildingFilter] = useState<string>('all');
  const [printPreview, setPrintPreview] = useState<PrintableReportPayload | null>(null);

  // Group 1 (Finance) controls
  const [financeGranularity, setFinanceGranularity] = useState<'building' | 'room'>('building');
  const [includeUnpaidNearDue, setIncludeUnpaidNearDue] = useState<boolean>(true);

  // Group 2 (Residency) controls
  const [residencyFilter, setResidencyFilter] = useState<'all' | 'active' | 'out'>('all');
  const [residencySearch, setResidencySearch] = useState<string>('');
  const [movementFrom, setMovementFrom] = useState<string>(REFERENCE_DATE_STR.slice(0, 4) + '-01-01');
  const [movementTo, setMovementTo] = useState<string>(REFERENCE_DATE_STR.slice(0, 4) + '-12-31');
  const [movementTypeFilter, setMovementTypeFilter] = useState<'all' | MovementEventType>('all');
  const [expiryWindowDays, setExpiryWindowDays] = useState<number>(30);

  // Group 3 (Facilities) controls
  const [assetConditionFilter, setAssetConditionFilter] = useState<'all' | AssetCondition>('all');
  const [assetSearch, setAssetSearch] = useState<string>('');

  // Group 4 (Security & Discipline) controls
  const [violationFacultyFilter, setViolationFacultyFilter] = useState<string>('all');
  const [securityLogFilter, setSecurityLogFilter] = useState<'all' | 'anomaly' | 'visitor'>('all');

  // Group 5 (Executive) controls
  const [demoDimension, setDemoDimension] = useState<DemographicDimension>('faculty');

  const buildingLabel =
    buildingFilter === 'all'
      ? 'Tất cả tòa nhà (A1, A2, B1)'
      : buildings.find((b) => b.id === buildingFilter)?.name ?? 'Tòa nhà';

  const periodLabel = getPeriodDisplayLabel(period);

  const filteredRooms = useMemo(
    () =>
      buildingFilter === 'all'
        ? rooms
        : rooms.filter((r) => r.buildingId === buildingFilter),
    [rooms, buildingFilter]
  );

  const filteredRoomIds = useMemo(
    () => new Set(filteredRooms.map((r) => r.id)),
    [filteredRooms]
  );

  /* ======================== GROUP 1 COMPUTATIONS ======================== */
  const filteredInvoices = useMemo(
    () =>
      invoices.filter(
        (inv) =>
          filteredRoomIds.has(inv.roomId) && matchesReportPeriod(inv.month, period)
      ),
    [invoices, filteredRoomIds, period]
  );

  const financeSummary = useMemo(
    () => aggregateInvoices(filteredInvoices),
    [filteredInvoices]
  );

  const collectionRate =
    financeSummary.totalDue > 0
      ? Math.round((financeSummary.collected / financeSummary.totalDue) * 100)
      : 100;

  const financeByBuilding = useMemo(() => {
    const scopeBuildings =
      buildingFilter === 'all'
        ? buildings
        : buildings.filter((b) => b.id === buildingFilter);

    return scopeBuildings.map((b) => {
      const bRoomIds = new Set(rooms.filter((r) => r.buildingId === b.id).map((r) => r.id));
      const bInvoices = filteredInvoices.filter((inv) => bRoomIds.has(inv.roomId));
      const agg = aggregateInvoices(bInvoices);
      const rate = agg.totalDue > 0 ? Math.round((agg.collected / agg.totalDue) * 100) : 100;
      return {
        id: b.id,
        label: b.name,
        code: b.code,
        invoiceCount: bInvoices.length,
        ...agg,
        rate,
      };
    });
  }, [buildings, buildingFilter, rooms, filteredInvoices]);

  const financeByRoom = useMemo(() => {
    const map = new Map<string, typeof filteredInvoices>();
    filteredInvoices.forEach((inv) => {
      const arr = map.get(inv.roomId) ?? [];
      arr.push(inv);
      map.set(inv.roomId, arr);
    });
    const roomMap = new Map(rooms.map((r) => [r.id, r]));
    const buildingMap = new Map(buildings.map((b) => [b.id, b]));
    return Array.from(map.entries())
      .map(([roomId, list]) => {
        const room = roomMap.get(roomId);
        const bld = room ? buildingMap.get(room.buildingId) : undefined;
        const agg = aggregateInvoices(list);
        const rate = agg.totalDue > 0 ? Math.round((agg.collected / agg.totalDue) * 100) : 100;
        return {
          id: roomId,
          label: room?.code ?? roomId,
          code: bld?.code ?? '—',
          invoiceCount: list.length,
          ...agg,
          rate,
        };
      })
      .sort((a, b) => b.outstanding - a.outstanding || a.label.localeCompare(b.label));
  }, [filteredInvoices, rooms, buildings]);

  const financeChartData = useMemo(
    () => [
      { name: 'Tiền phòng', value: financeSummary.roomFee, color: '#1d4ed8' },
      { name: 'Tiền điện', value: financeSummary.electricityFee, color: '#f59e0b' },
      { name: 'Tiền nước', value: financeSummary.waterFee, color: '#0284c7' },
      { name: 'Gửi xe', value: financeSummary.parkingFee, color: '#6366f1' },
      { name: 'Internet', value: financeSummary.internetFee, color: '#10b981' },
      { name: 'DV khác', value: financeSummary.otherServiceFee, color: '#64748b' },
    ],
    [financeSummary]
  );

  const overdueRows = useMemo(
    () =>
      buildOverdueDebtRows(
        filteredInvoices,
        rooms,
        buildings,
        students,
        includeUnpaidNearDue
      ),
    [filteredInvoices, rooms, buildings, students, includeUnpaidNearDue]
  );

  /* ======================== GROUP 2 COMPUTATIONS ======================== */
  const residencyRows = useMemo(() => {
    const all = buildResidencyDeclarationRows(students, contracts, rooms, buildings);
    const q = residencySearch.trim().toLowerCase();
    return all.filter((row) => {
      if (buildingFilter !== 'all' && row.buildingId && row.buildingId !== buildingFilter) {
        return false;
      }
      if (residencyFilter === 'active' && row.declarationType !== 'Tạm trú') return false;
      if (residencyFilter === 'out' && row.declarationType === 'Tạm trú') return false;
      if (q) {
        return (
          row.fullName.toLowerCase().includes(q) ||
          row.cccd.toLowerCase().includes(q) ||
          row.roomCode.toLowerCase().includes(q) ||
          row.hometown.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [students, contracts, rooms, buildings, buildingFilter, residencyFilter, residencySearch]);

  const movementRows = useMemo(() => {
    const all = buildResidentMovementRows(
      students,
      contracts,
      registrations,
      rooms,
      buildings
    );
    return all.filter((e) => {
      if (buildingFilter !== 'all' && e.buildingId && e.buildingId !== buildingFilter) {
        return false;
      }
      if (movementTypeFilter !== 'all' && e.eventType !== movementTypeFilter) return false;
      if (movementFrom && e.date < movementFrom) return false;
      if (movementTo && e.date > movementTo) return false;
      return true;
    });
  }, [
    students,
    contracts,
    registrations,
    rooms,
    buildings,
    buildingFilter,
    movementTypeFilter,
    movementFrom,
    movementTo,
  ]);

  const movementCounts = useMemo(
    () => ({
      check_in: movementRows.filter((r) => r.eventType === 'check_in').length,
      renewal: movementRows.filter((r) => r.eventType === 'renewal').length,
      transfer: movementRows.filter((r) => r.eventType === 'transfer').length,
      check_out: movementRows.filter((r) => r.eventType === 'check_out').length,
    }),
    [movementRows]
  );

  const expiringRows = useMemo(() => {
    const all = buildExpiringContractRows(
      contracts,
      students,
      rooms,
      buildings,
      expiryWindowDays
    );
    return buildingFilter === 'all'
      ? all
      : all.filter((r) => r.buildingId === buildingFilter);
  }, [contracts, students, rooms, buildings, expiryWindowDays, buildingFilter]);

  /* ======================== GROUP 3 COMPUTATIONS ======================== */
  const allAssetRows = useMemo(
    () => buildAssetInventoryRows(filteredRooms, buildings, maintenanceRequests),
    [filteredRooms, buildings, maintenanceRequests]
  );

  const filteredAssetRows = useMemo(() => {
    const q = assetSearch.trim().toLowerCase();
    return allAssetRows.filter((a) => {
      if (assetConditionFilter !== 'all' && a.condition !== assetConditionFilter) return false;
      if (q) {
        return (
          a.roomCode.toLowerCase().includes(q) ||
          a.assetName.toLowerCase().includes(q) ||
          a.note.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allAssetRows, assetConditionFilter, assetSearch]);

  const assetConditionSummary = useMemo(() => {
    return allAssetRows.reduce(
      (acc, r) => {
        acc.totalUnits += r.quantity;
        if (r.condition === 'Tốt') acc.good += r.quantity;
        else if (r.condition === 'Đang sửa') acc.repairing += r.quantity;
        else if (r.condition === 'Hỏng') acc.broken += r.quantity;
        else acc.liquidate += r.quantity;
        return acc;
      },
      { totalUnits: 0, good: 0, repairing: 0, broken: 0, liquidate: 0 }
    );
  }, [allAssetRows]);

  const maintenanceCostRows = useMemo(() => {
    const all = buildMaintenanceCostRows(maintenanceRequests, rooms, buildings);
    return all.filter((m) => {
      if (buildingFilter !== 'all' && m.buildingId !== buildingFilter) return false;
      return matchesReportPeriod(m.updatedAt, period);
    });
  }, [maintenanceRequests, rooms, buildings, buildingFilter, period]);

  const maintenanceByCategory = useMemo(() => {
    const map = new Map<string, { category: string; count: number; cost: number }>();
    maintenanceCostRows.forEach((m) => {
      const cur = map.get(m.category) ?? { category: m.category, count: 0, cost: 0 };
      cur.count += 1;
      cur.cost += m.costVnd;
      map.set(m.category, cur);
    });
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [maintenanceCostRows]);

  const totalMaintenanceCost = maintenanceCostRows.reduce((s, m) => s + m.costVnd, 0);

  /* ======================== GROUP 4 COMPUTATIONS ======================== */
  const violationRows = useMemo(() => {
    const all = buildViolationReportRows(violations, students, rooms, buildings);
    return all.filter((v) => {
      if (buildingFilter !== 'all' && v.buildingId !== buildingFilter) return false;
      if (!matchesReportPeriod(v.date, period)) return false;
      if (violationFacultyFilter !== 'all' && v.faculty !== violationFacultyFilter) return false;
      return true;
    });
  }, [violations, students, rooms, buildings, buildingFilter, period, violationFacultyFilter]);

  const facultiesList = useMemo(
    () => Array.from(new Set(students.map((s) => s.faculty))).sort(),
    [students]
  );

  const securityAuditRows = useMemo(() => {
    const all = buildSecurityAuditRows(
      gateCheckIns,
      passRequests,
      students,
      rooms,
      buildings
    );
    return all.filter((s) => {
      if (buildingFilter !== 'all' && s.buildingId !== buildingFilter) return false;
      if (securityLogFilter === 'anomaly' && !s.isAnomaly) return false;
      if (securityLogFilter === 'visitor' && s.category !== 'Khách đến thăm') return false;
      return true;
    });
  }, [gateCheckIns, passRequests, students, rooms, buildings, buildingFilter, securityLogFilter]);

  /* ======================== GROUP 5 COMPUTATIONS ======================== */
  const capacityByBuilding = useMemo(() => {
    const scopeBuildings =
      buildingFilter === 'all'
        ? buildings
        : buildings.filter((b) => b.id === buildingFilter);

    return scopeBuildings.map((b) => {
      const bRooms = rooms.filter((r) => r.buildingId === b.id);
      let designed = 0;
      let used = 0;
      let empty = 0;
      let maint = 0;

      bRooms.forEach((r) => {
        designed += r.capacity;
        const occ = getRoomOccupants(r.id).length;
        if (r.status === 'maintenance') {
          maint += r.capacity;
        } else {
          used += occ;
          empty += Math.max(0, r.capacity - occ);
        }
      });

      const usable = Math.max(1, designed - maint);
      const rate = Math.round((used / usable) * 100);
      return {
        id: b.id,
        code: b.code,
        name: b.name,
        gender: b.gender,
        totalRooms: bRooms.length,
        designed,
        used,
        empty,
        maint,
        rate,
      };
    });
  }, [buildings, buildingFilter, rooms, getRoomOccupants]);

  const capacityByRoomType = useMemo(() => {
    const types = [4, 6, 8, 10] as const;
    return types.map((type) => {
      const tRooms = filteredRooms.filter((r) => r.type === type);
      let designed = 0;
      let used = 0;
      let empty = 0;
      let maint = 0;
      tRooms.forEach((r) => {
        designed += r.capacity;
        const occ = getRoomOccupants(r.id).length;
        if (r.status === 'maintenance') {
          maint += r.capacity;
        } else {
          used += occ;
          empty += Math.max(0, r.capacity - occ);
        }
      });
      const usable = Math.max(1, designed - maint);
      return {
        type,
        label: `Phòng ${type} giường`,
        roomCount: tRooms.length,
        designed,
        used,
        empty,
        maint,
        rate: designed > 0 ? Math.round((used / usable) * 100) : 0,
      };
    });
  }, [filteredRooms, getRoomOccupants]);

  const capacityTotals = useMemo(
    () =>
      capacityByBuilding.reduce(
        (acc, b) => {
          acc.designed += b.designed;
          acc.used += b.used;
          acc.empty += b.empty;
          acc.maint += b.maint;
          return acc;
        },
        { designed: 0, used: 0, empty: 0, maint: 0 }
      ),
    [capacityByBuilding]
  );

  const activeStudentsInScope = useMemo(
    () =>
      students.filter(
        (s) =>
          s.status === 'active' &&
          (buildingFilter === 'all' || (s.roomId != null && filteredRoomIds.has(s.roomId)))
      ),
    [students, buildingFilter, filteredRoomIds]
  );

  const demographicData = useMemo(() => {
    const map = new Map<string, { name: string; count: number; male: number; female: number }>();
    activeStudentsInScope.forEach((s) => {
      const key =
        demoDimension === 'faculty'
          ? s.faculty
          : demoDimension === 'cohort'
            ? inferStudentCohort(s.className)
            : demoDimension === 'hometown'
              ? s.hometown
              : inferStudentPolicy(s);
      const cur = map.get(key) ?? { name: key, count: 0, male: 0, female: 0 };
      cur.count += 1;
      if (s.gender === 'Nam') cur.male += 1;
      else cur.female += 1;
      map.set(key, cur);
    });
    const total = Math.max(1, activeStudentsInScope.length);
    return Array.from(map.values())
      .map((item) => ({
        ...item,
        pct: Math.round((item.count / total) * 1000) / 10,
      }))
      .sort((a, b) => b.count - a.count);
  }, [activeStudentsInScope, demoDimension]);

  /* ======================== EXPORT & PRINT HANDLERS ======================== */

  const handleExportCurrentGroup = () => {
    if (activeGroup === 'finance') {
      const source = financeGranularity === 'building' ? financeByBuilding : financeByRoom;
      exportToCsv(
        `bao-cao-doanh-thu-cong-no-${period}.csv`,
        [
          financeGranularity === 'building' ? 'Tòa nhà' : 'Phòng',
          'Số hóa đơn',
          'Tiền phòng (VNĐ)',
          'Tiền điện (VNĐ)',
          'Tiền nước (VNĐ)',
          'Gửi xe (VNĐ)',
          'Internet (VNĐ)',
          'DV khác (VNĐ)',
          'Tổng phải thu (VNĐ)',
          'Đã thu (VNĐ)',
          'Còn nợ (VNĐ)',
          'Tỷ lệ thu (%)',
        ],
        source.map((r) => [
          r.label,
          r.invoiceCount,
          r.roomFee,
          r.electricityFee,
          r.waterFee,
          r.parkingFee,
          r.internetFee,
          r.otherServiceFee,
          r.totalDue,
          r.collected,
          r.outstanding,
          `${r.rate}%`,
        ])
      );
      addToast({ type: 'success', title: 'Đã xuất Báo cáo Doanh thu & Công nợ (.csv)' });
      return;
    }

    if (activeGroup === 'residency') {
      exportToCsv(
        `khai-bao-tam-tru-cong-an-phuong-${REFERENCE_DATE_STR}.csv`,
        [
          'STT',
          'Mã SV',
          'Họ và tên',
          'Ngày sinh',
          'Giới tính',
          'Số CCCD/CMND',
          'Quê quán / Địa chỉ thường trú',
          'Số phòng',
          'Tòa nhà',
          'Ngày bắt đầu ở',
          'Ngày hết hạn',
          'Diện khai báo',
        ],
        residencyRows.map((r, idx) => [
          idx + 1,
          r.studentCode,
          r.fullName,
          formatDate(r.dateOfBirth),
          r.gender,
          r.cccd,
          r.hometown,
          r.roomCode,
          r.buildingName,
          formatDate(r.startDate),
          r.endDate === '—' ? '—' : formatDate(r.endDate),
          r.declarationType,
        ])
      );
      addToast({ type: 'success', title: 'Đã xuất Danh sách khai báo tạm trú nộp Công an phường (.csv)' });
      return;
    }

    if (activeGroup === 'facilities') {
      exportToCsv(
        `bao-cao-kiem-ke-tai-san-ktx-${REFERENCE_DATE_STR}.csv`,
        ['Tòa nhà', 'Phòng', 'Tầng', 'Tên tài sản', 'Nhóm', 'Số lượng', 'ĐVT', 'Tình trạng', 'Ghi chú'],
        filteredAssetRows.map((a) => [
          a.buildingName,
          a.roomCode,
          a.floor,
          a.assetName,
          a.assetCategory,
          a.quantity,
          a.unit,
          a.condition,
          a.note,
        ])
      );
      addToast({ type: 'success', title: 'Đã xuất Báo cáo Kiểm kê Tài sản KTX (.csv)' });
      return;
    }

    if (activeGroup === 'security') {
      exportToCsv(
        `bao-cao-vi-pham-noi-quy-ctsv-${period}.csv`,
        [
          'Ngày ghi nhận',
          'Mã SV',
          'Họ và tên',
          'Lớp',
          'Khoa',
          'Phòng',
          'Hành vi vi phạm',
          'Số lần tái phạm',
          'Hình thức xử lý',
          'Tiền phạt (VNĐ)',
          'Trạng thái',
        ],
        violationRows.map((v) => [
          formatDate(v.date),
          v.studentCode,
          v.fullName,
          v.className,
          v.faculty,
          v.roomCode,
          v.type,
          v.repeatCount,
          v.severity === 'disciplinary'
            ? 'Kỷ luật'
            : v.severity === 'warning'
              ? 'Cảnh cáo'
              : 'Nhắc nhở',
          v.fineAmount,
          v.resolved ? 'Đã xử lý' : 'Đang theo dõi',
        ])
      );
      addToast({ type: 'success', title: 'Đã xuất Báo cáo Vi phạm gửi Phòng CTSV (.csv)' });
      return;
    }

    exportToCsv(
      `bao-cao-cong-suat-lap-day-bgh-${REFERENCE_DATE_STR}.csv`,
      [
        'Tòa nhà',
        'Phân khu giới tính',
        'Số phòng',
        'Tổng giường thiết kế',
        'Đang sử dụng',
        'Giường trống',
        'Đang bảo trì',
        'Tỷ lệ lấp đầy (%)',
      ],
      capacityByBuilding.map((b) => [
        b.name,
        b.gender,
        b.totalRooms,
        b.designed,
        b.used,
        b.empty,
        b.maint,
        `${b.rate}%`,
      ])
    );
    addToast({ type: 'success', title: 'Đã xuất Báo cáo Vận hành trình Ban Giám hiệu (.csv)' });
  };

  const openPrintForCurrentGroup = () => {
    if (activeGroup === 'finance') {
      const source = financeGranularity === 'building' ? financeByBuilding : financeByRoom;
      setPrintPreview({
        title: 'BÁO CÁO TỔNG HỢP DOANH THU & CÔNG NỢ KÝ TÚC XÁ',
        subtitle: 'Tách nguồn thu tiền phòng, điện, nước, gửi xe, internet và dịch vụ khác',
        code: 'BM-TC-01/KTX',
        periodLabel,
        buildingLabel,
        recipientLine: 'Kính gửi: Phòng Kế hoạch - Tài chính & Ban Giám hiệu Nhà trường',
        summaryItems: [
          { label: 'Tổng phải thu', value: formatCurrency(financeSummary.totalDue) },
          { label: 'Đã thu thực tế', value: formatCurrency(financeSummary.collected) },
          { label: 'Còn nợ chưa thu', value: formatCurrency(financeSummary.outstanding) },
          { label: 'Tỷ lệ thu hồi', value: `${collectionRate}%` },
        ],
        headers: ['Đơn vị', 'Tiền phòng', 'Điện & Nước', 'Xe/Net/DV', 'Phải thu', 'Đã thu', 'Còn nợ'],
        rows: source.map((r) => [
          r.label,
          formatCurrency(r.roomFee),
          formatCurrency(r.electricityFee + r.waterFee),
          formatCurrency(r.parkingFee + r.internetFee + r.otherServiceFee),
          formatCurrency(r.totalDue),
          formatCurrency(r.collected),
          formatCurrency(r.outstanding),
        ]),
      });
      return;
    }

    if (activeGroup === 'residency') {
      setPrintPreview({
        title: 'DANH SÁCH KHAI BÁO TẠM TRÚ / TẠM VẮNG SINH VIÊN NỘI TRÚ',
        subtitle: 'Biểu mẫu hành chính trích xuất theo quy định Luật Cư trú nộp Công an Phường/Xã',
        code: 'MẪU CT01-KTX',
        periodLabel: `Chốt số liệu ngày ${formatDate(REFERENCE_DATE_STR)}`,
        buildingLabel,
        recipientLine: 'Kính gửi: Công an Phường / Xã sở tại (Tổ Cảnh sát khu vực)',
        summaryItems: [
          { label: 'Tổng hồ sơ', value: `${residencyRows.length} sinh viên` },
          {
            label: 'Đang tạm trú',
            value: `${residencyRows.filter((r) => r.declarationType === 'Tạm trú').length} SV`,
          },
          {
            label: 'Tạm vắng / Trả phòng',
            value: `${residencyRows.filter((r) => r.declarationType !== 'Tạm trú').length} SV`,
          },
          { label: 'HĐ sắp hết hạn (30 ngày)', value: `${expiringRows.length} HĐ` },
        ],
        headers: ['STT', 'Họ và tên', 'Ngày sinh', 'CCCD/CMND', 'Quê quán', 'Phòng', 'Từ ngày', 'Đến ngày'],
        rows: residencyRows.slice(0, 25).map((r, idx) => [
          idx + 1,
          r.fullName,
          formatDate(r.dateOfBirth),
          r.cccd,
          r.hometown,
          r.roomCode,
          formatDate(r.startDate),
          r.endDate === '—' ? '—' : formatDate(r.endDate),
        ]),
      });
      return;
    }

    if (activeGroup === 'facilities') {
      setPrintPreview({
        title: 'BIÊN BẢN KIỂM KÊ TÀI SẢN & CHI PHÍ BẢO TRÌ CƠ SỞ VẬT CHẤT',
        subtitle: 'Phục vụ kiểm kê cuối kỳ và kế hoạch mua sắm, thanh lý thiết bị KTX',
        code: 'BM-CSVC-03/KTX',
        periodLabel,
        buildingLabel,
        recipientLine: 'Kính gửi: Phòng Quản trị Thiết bị & Ban Quản lý Ký túc xá',
        summaryItems: [
          { label: 'Tổng tài sản', value: `${assetConditionSummary.totalUnits} hạng mục` },
          { label: 'Đạt chuẩn (Tốt)', value: `${assetConditionSummary.good}` },
          { label: 'Hỏng / Đang sửa', value: `${assetConditionSummary.broken + assetConditionSummary.repairing}` },
          { label: 'Tổng chi phí bảo trì', value: formatCurrency(totalMaintenanceCost) },
        ],
        headers: ['Phòng', 'Tên tài sản', 'SL', 'ĐVT', 'Tình trạng', 'Ghi chú kiểm kê'],
        rows: filteredAssetRows.slice(0, 24).map((a) => [
          a.roomCode,
          a.assetName,
          a.quantity,
          a.unit,
          a.condition,
          a.note,
        ]),
      });
      return;
    }

    if (activeGroup === 'security') {
      setPrintPreview({
        title: 'BÁO CÁO TỔNG HỢP VI PHẠM NỘI QUY & AN NINH TRẬT TỰ KTX',
        subtitle: 'Tổng hợp tái phạm và hình thức xử lý gửi Phòng Công tác Sinh viên / Các Khoa',
        code: 'BM-ANTT-04/KTX',
        periodLabel,
        buildingLabel,
        recipientLine: 'Kính gửi: Phòng Công tác Sinh viên & Ban Chủ nhiệm các Khoa',
        summaryItems: [
          { label: 'Tổng vụ vi phạm', value: `${violationRows.length} vụ` },
          {
            label: 'Mức kỷ luật / cảnh cáo',
            value: `${violationRows.filter((v) => v.severity !== 'reminder').length} vụ`,
          },
          {
            label: 'Tổng tiền phạt nội quy',
            value: formatCurrency(violationRows.reduce((s, v) => s + v.fineAmount, 0)),
          },
          {
            label: 'Bất thường cổng / Khách',
            value: `${securityAuditRows.filter((s) => s.isAnomaly).length} lượt`,
          },
        ],
        headers: ['Ngày', 'MSSV', 'Họ và tên', 'Khoa', 'Phòng', 'Hành vi vi phạm', 'Tái phạm', 'Xử lý'],
        rows: violationRows.map((v) => [
          formatDate(v.date),
          v.studentCode,
          v.fullName,
          v.faculty,
          v.roomCode,
          v.type,
          `${v.repeatCount} lần`,
          v.severity === 'disciplinary'
            ? 'Kỷ luật'
            : v.severity === 'warning'
              ? 'Cảnh cáo'
              : 'Nhắc nhở',
        ]),
      });
      return;
    }

    setPrintPreview({
      title: 'BÁO CÁO VẬN HÀNH TỔNG QUAN & CÔNG SUẤT LẤP ĐẦY KÝ TÚC XÁ',
      subtitle: 'Báo cáo định kỳ trình Ban Giám hiệu về quy mô giường ở và phân bổ sinh viên',
      code: 'BM-BGH-05/KTX',
      periodLabel,
      buildingLabel,
      recipientLine: 'Kính gửi: Ban Giám hiệu Nhà trường',
      summaryItems: [
        { label: 'Giường thiết kế', value: `${capacityTotals.designed} giường` },
        { label: 'Đang sử dụng', value: `${capacityTotals.used} giường` },
        { label: 'Trống / Bảo trì', value: `${capacityTotals.empty} / ${capacityTotals.maint}` },
        {
          label: 'Tỷ lệ lấp đầy',
          value: `${Math.round(
            (capacityTotals.used / Math.max(1, capacityTotals.designed - capacityTotals.maint)) *
              100
          )}%`,
        },
      ],
      headers: ['Tòa nhà', 'Phân khu', 'Số phòng', 'Thiết kế', 'Đang dùng', 'Trống', 'Bảo trì', 'Lấp đầy'],
      rows: capacityByBuilding.map((b) => [
        b.name,
        b.gender,
        b.totalRooms,
        b.designed,
        b.used,
        b.empty,
        b.maint,
        `${b.rate}%`,
      ]),
    });
  };

  return (
    <div className="space-y-6 pb-8">
      {/* ================= PAGE HEADER & GLOBAL CONTROLS ================= */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="indigo">Ban Quản lý KTX · 5 nhóm / 11 báo cáo</Badge>
            <span className="font-mono text-xs text-[#6b7487] dark:text-[#7a8296]">
              Chốt ngày {formatDate(REFERENCE_DATE_STR)}
            </span>
          </div>
          <h1 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-[#111827] dark:text-[#eef0f5]">
            Báo cáo &amp; Thống kê
          </h1>
          <p className="mt-1 text-sm text-[#4b5565] dark:text-[#a3a9b8]">
            Tổng hợp số liệu tài chính, khai báo hành chính Công an phường, kiểm kê tài sản, an ninh trật tự và báo cáo trình Ban Giám hiệu.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Period Select */}
          <div className="flex items-center gap-1.5 rounded-lg border border-[#111827]/[0.10] bg-white px-2.5 py-1.5 text-xs dark:border-[#eef0f5]/[0.12] dark:bg-[#11141c]">
            <Filter className="h-3.5 w-3.5 text-[#6b7487]" />
            <select
              aria-label="Chọn kỳ báo cáo"
              value={period}
              onChange={(e) => setPeriod(e.target.value as ReportPeriodFilter)}
              className="bg-transparent font-medium text-[#111827] outline-none dark:text-[#eef0f5]"
            >
              <option value="all" className="dark:bg-[#11141c]">Tất cả kỳ</option>
              {Array.from(new Set([REFERENCE_DATE_STR.slice(0, 7), ...invoices.map(i => i.month),
                ...maintenanceRequests.map(m => m.createdAt.slice(0, 7))])).sort().reverse().map(month => (
                <option key={month} value={month}>{formatDate(month + '-01').slice(3)}</option>
              ))}
              <option value="Q4-2026" className="dark:bg-[#11141c]">Quý IV/2026</option>
              <option value="HK1-2627" className="dark:bg-[#11141c]">Học kỳ I (2026–2027)</option>
            </select>
          </div>

          {/* Building Select */}
          <div className="flex items-center gap-1.5 rounded-lg border border-[#111827]/[0.10] bg-white px-2.5 py-1.5 text-xs dark:border-[#eef0f5]/[0.12] dark:bg-[#11141c]">
            <Building2 className="h-3.5 w-3.5 text-[#6b7487]" />
            <select
              aria-label="Lọc theo tòa nhà"
              value={buildingFilter}
              onChange={(e) => setBuildingFilter(e.target.value)}
              className="bg-transparent font-medium text-[#111827] outline-none dark:text-[#eef0f5]"
            >
              <option value="all" className="dark:bg-[#11141c]">Tất cả tòa nhà</option>
              {buildings.map((b) => (
                <option key={b.id} value={b.id} className="dark:bg-[#11141c]">
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <Button
            variant="secondary"
            size="sm"
            icon={<FileSpreadsheet className="h-4 w-4" />}
            onClick={handleExportCurrentGroup}
          >
            Xuất Excel (.csv)
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={<Printer className="h-4 w-4" />}
            onClick={openPrintForCurrentGroup}
          >
            Xem &amp; In biểu mẫu
          </Button>
        </div>
      </div>

      {/* ================= 5 REPORT GROUP TABS ================= */}
      <div className="overflow-x-auto pb-1">
        <SlidingTabs
          layoutId="admin-report-groups"
          activeTab={activeGroup}
          onChange={setActiveGroup}
          noWrap
          tabs={[
            {
              id: 'finance',
              label: '1. Tài chính & Kế toán',
              icon: <Wallet className="h-3.5 w-3.5 shrink-0" />,
            },
            {
              id: 'residency',
              label: '2. Cư trú & Hành chính',
              icon: <UserCheck className="h-3.5 w-3.5 shrink-0" />,
            },
            {
              id: 'facilities',
              label: '3. Cơ sở vật chất & Bảo trì',
              icon: <Package className="h-3.5 w-3.5 shrink-0" />,
            },
            {
              id: 'security',
              label: '4. An ninh & Kỷ luật',
              icon: <ShieldAlert className="h-3.5 w-3.5 shrink-0" />,
            },
            {
              id: 'executive',
              label: '5. Vận hành (Ban Giám hiệu)',
              icon: <BarChart3 className="h-3.5 w-3.5 shrink-0" />,
            },
          ]}
        />
      </div>

      {/* ========================================================================
          GROUP 1: TÀI CHÍNH & KẾ TOÁN (2 BÁO CÁO)
         ======================================================================== */}
      {activeGroup === 'finance' && (
        <div className="space-y-6">
          {/* KPI Summary Row */}
          <StaggerGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StaggerItem>
              <Card padding="md">
                <p className="text-xs font-medium text-[#6b7487] dark:text-[#7a8296]">
                  Tổng phải thu ({periodLabel})
                </p>
                <p className="mt-2 font-mono text-2xl font-semibold text-[#111827] dark:text-[#eef0f5]">
                  <AnimatedNumber value={financeSummary.totalDue} formatter={formatCurrency} />
                </p>
                <p className="mt-1 text-xs text-[#6b7487] dark:text-[#7a8296]">
                  {filteredInvoices.length} hóa đơn trong kỳ
                </p>
              </Card>
            </StaggerItem>
            <StaggerItem>
              <Card padding="md">
                <p className="text-xs font-medium text-[#6b7487] dark:text-[#7a8296]">
                  Đã thu thực tế
                </p>
                <p className="mt-2 font-mono text-2xl font-semibold text-[#16a34a] dark:text-[#4cc38a]">
                  <AnimatedNumber value={financeSummary.collected} formatter={formatCurrency} />
                </p>
                <div className="mt-2">
                  <AnimatedBar percent={collectionRate} className="bg-[#16a34a] dark:bg-[#4cc38a]" />
                </div>
              </Card>
            </StaggerItem>
            <StaggerItem>
              <Card padding="md">
                <p className="text-xs font-medium text-[#6b7487] dark:text-[#7a8296]">
                  Còn nợ chưa thu
                </p>
                <p className="mt-2 font-mono text-2xl font-semibold text-[#dc2626] dark:text-[#f87171]">
                  <AnimatedNumber value={financeSummary.outstanding} formatter={formatCurrency} />
                </p>
                <p className="mt-1 text-xs text-[#dc2626] dark:text-[#f87171]">
                  {overdueRows.filter((r) => r.status === 'overdue').length} hóa đơn quá hạn cần đôn đốc
                </p>
              </Card>
            </StaggerItem>
            <StaggerItem>
              <Card padding="md">
                <p className="text-xs font-medium text-[#6b7487] dark:text-[#7a8296]">
                  Tỷ lệ thu hồi công nợ
                </p>
                <p className="mt-2 font-mono text-2xl font-semibold text-[#1d4ed8] dark:text-[#7da3ff]">
                  <AnimatedNumber value={collectionRate} />%
                </p>
                <p className="mt-1 text-xs text-[#6b7487] dark:text-[#7a8296]">
                  Đối chiếu theo 6 khoản mục thu
                </p>
              </Card>
            </StaggerItem>
          </StaggerGroup>

          {/* Report 1.1: Revenue Breakdown Chart + Reconciliation Table */}
          <Card padding="lg">
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-[#111827] dark:text-[#eef0f5]">
                  1.1 Báo cáo tổng hợp doanh thu &amp; công nợ theo nguồn thu
                </h2>
                <p className="mt-0.5 text-xs text-[#6b7487] dark:text-[#7a8296]">
                  Tách riêng tiền phòng, điện, nước, gửi xe, internet, dịch vụ khác và đối chiếu phải thu – đã thu – còn nợ
                </p>
              </div>
              <SlidingTabs
                layoutId="finance-granularity"
                activeTab={financeGranularity}
                onChange={setFinanceGranularity}
                noWrap
                tabs={[
                  { id: 'building', label: 'Theo Tòa nhà' },
                  { id: 'room', label: 'Chi tiết từng Phòng' },
                ]}
              />
            </div>

            {/* 6-Stream Revenue Bar Chart */}
            <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="h-[220px] lg:col-span-7">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={financeChartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                    <CartesianGrid
                      strokeDasharray="2 4"
                      vertical={false}
                      stroke={isDark ? 'rgba(238,240,245,0.06)' : 'rgba(17,24,39,0.07)'}
                    />
                    <XAxis
                      dataKey="name"
                      stroke={isDark ? '#7a8296' : '#6b7487'}
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke={isDark ? '#7a8296' : '#6b7487'}
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => formatShortVnd(Number(v))}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? '#1a1e28' : '#ffffff',
                        borderColor: isDark ? 'rgba(238,240,245,0.12)' : 'rgba(17,24,39,0.1)',
                        borderRadius: '10px',
                        fontSize: '12px',
                      }}
                      formatter={(val) => [formatCurrency(Number(val ?? 0)), 'Doanh thu']}
                    />
                    <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={42}>
                      {financeChartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:col-span-5 lg:grid-cols-2">
                {financeChartData.map((item) => (
                  <div
                    key={item.name}
                    className="rounded-xl border border-[#111827]/[0.07] bg-[#f8fafc] p-3 dark:border-[#eef0f5]/[0.08] dark:bg-[#161a24]"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="text-xs text-[#6b7487] dark:text-[#a3a9b8]">
                        {item.name}
                      </span>
                    </div>
                    <p className="mt-1.5 font-mono text-sm font-semibold text-[#111827] dark:text-[#eef0f5]">
                      {formatCurrency(item.value)}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <Table
              columns={[
                {
                  key: 'unit',
                  header: financeGranularity === 'building' ? 'Tòa nhà' : 'Phòng',
                  render: (r) => (
                    <div>
                      <p className="font-medium text-[#111827] dark:text-[#eef0f5]">{r.label}</p>
                      <p className="text-[11px] text-[#6b7487]">{r.invoiceCount} hóa đơn</p>
                    </div>
                  ),
                },
                {
                  key: 'roomFee',
                  header: 'Tiền phòng',
                  align: 'right',
                  render: (r) => <span className="font-mono text-xs">{formatCurrency(r.roomFee)}</span>,
                },
                {
                  key: 'elec',
                  header: 'Điện',
                  align: 'right',
                  render: (r) => <span className="font-mono text-xs">{formatCurrency(r.electricityFee)}</span>,
                },
                {
                  key: 'water',
                  header: 'Nước',
                  align: 'right',
                  render: (r) => <span className="font-mono text-xs">{formatCurrency(r.waterFee)}</span>,
                },
                {
                  key: 'services',
                  header: 'Gửi xe / Net / DV',
                  align: 'right',
                  render: (r) => (
                    <div className="text-right font-mono text-xs">
                      <p>{formatCurrency(r.parkingFee + r.internetFee + r.otherServiceFee)}</p>
                      <p className="text-[10px] text-[#6b7487]">
                        Xe {formatShortVnd(r.parkingFee)} · Net {formatShortVnd(r.internetFee)}
                      </p>
                    </div>
                  ),
                },
                {
                  key: 'due',
                  header: 'Phải thu',
                  align: 'right',
                  render: (r) => (
                    <span className="font-mono text-xs font-semibold text-[#111827] dark:text-[#eef0f5]">
                      {formatCurrency(r.totalDue)}
                    </span>
                  ),
                },
                {
                  key: 'collected',
                  header: 'Đã thu',
                  align: 'right',
                  render: (r) => (
                    <span className="font-mono text-xs font-medium text-[#16a34a] dark:text-[#4cc38a]">
                      {formatCurrency(r.collected)}
                    </span>
                  ),
                },
                {
                  key: 'outstanding',
                  header: 'Còn nợ',
                  align: 'right',
                  render: (r) => (
                    <span
                      className={cn(
                        'font-mono text-xs font-semibold',
                        r.outstanding > 0
                          ? 'text-[#dc2626] dark:text-[#f87171]'
                          : 'text-[#6b7487]'
                      )}
                    >
                      {formatCurrency(r.outstanding)}
                    </span>
                  ),
                },
                {
                  key: 'rate',
                  header: 'Thu hồi',
                  align: 'right',
                  render: (r) => (
                    <Badge variant={r.rate >= 90 ? 'success' : r.rate >= 65 ? 'warning' : 'danger'}>
                      {r.rate}%
                    </Badge>
                  ),
                },
              ]}
              data={financeGranularity === 'building' ? financeByBuilding : financeByRoom}
              rowKey={(r) => r.id}
              emptyState={
                <EmptyState
                  title="Chưa có hóa đơn trong kỳ chọn"
                  description="Thử chọn kỳ báo cáo khác hoặc bỏ lọc tòa nhà."
                />
              }
            />
          </Card>

          {/* Report 1.2: Overdue Payment Follow-Up List */}
          <Card padding="lg">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-[#dc2626] dark:text-[#f87171]" />
                  <h2 className="text-base font-semibold text-[#111827] dark:text-[#eef0f5]">
                    1.2 Danh sách phòng / sinh viên quá hạn thanh toán
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-[#6b7487] dark:text-[#7a8296]">
                  Theo dõi số ngày quá hạn và số điện thoại sinh viên để bộ phận kế toán đôn đốc thu hồi công nợ
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#111827]/[0.09] px-3 py-1.5 text-xs text-[#4b5565] dark:border-[#eef0f5]/[0.12] dark:text-[#a3a9b8]">
                  <input
                    type="checkbox"
                    checked={includeUnpaidNearDue}
                    onChange={(e) => setIncludeUnpaidNearDue(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Gồm hóa đơn chờ thanh toán
                </label>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Download className="h-3.5 w-3.5" />}
                  onClick={() => {
                    exportToCsv(
                      `danh-sach-no-qua-han-${REFERENCE_DATE_STR}.csv`,
                      ['Mã HĐ', 'Kỳ', 'Phòng', 'Tòa nhà', 'Hạn đóng', 'Số ngày quá hạn', 'Số tiền nợ', 'SĐT sinh viên'],
                      overdueRows.map((r) => [
                        r.invoiceCode,
                        formatMonthLabel(r.month),
                        r.roomCode,
                        r.buildingName,
                        formatDate(r.dueDate),
                        r.daysOverdue,
                        r.amount,
                        r.contactPhones,
                      ])
                    );
                    addToast({ type: 'success', title: 'Đã xuất danh sách nợ quá hạn (.csv)' });
                  }}
                >
                  Xuất DS đôn đốc
                </Button>
              </div>
            </div>

            <Table
              columns={[
                {
                  key: 'code',
                  header: 'Hóa đơn',
                  render: (r) => (
                    <div>
                      <p className="font-mono text-xs font-semibold text-[#111827] dark:text-[#eef0f5]">
                        {r.invoiceCode}
                      </p>
                      <p className="text-[11px] text-[#6b7487]">{formatMonthLabel(r.month)}</p>
                    </div>
                  ),
                },
                {
                  key: 'room',
                  header: 'Phòng / Tòa',
                  render: (r) => (
                    <div className="flex items-center gap-2">
                      <RoomKeyTag
                        code={r.roomCode}
                        tone={r.status === 'overdue' ? 'danger' : 'warning'}
                      />
                      <span className="text-xs text-[#6b7487]">{r.buildingName}</span>
                    </div>
                  ),
                },
                {
                  key: 'contacts',
                  header: 'Sinh viên & SĐT liên hệ',
                  render: (r) => (
                    <div className="max-w-[280px]">
                      <p className="truncate text-xs font-medium text-[#111827] dark:text-[#eef0f5]">
                        {r.contactNames}
                      </p>
                      <p className="truncate font-mono text-[11px] text-[#1d4ed8] dark:text-[#7da3ff]">
                        {r.contactPhones}
                      </p>
                    </div>
                  ),
                },
                {
                  key: 'due',
                  header: 'Quá hạn',
                  render: (r) => (
                    <div>
                      <Badge variant={r.daysOverdue > 0 ? 'danger' : 'warning'} dot>
                        {r.daysOverdue > 0 ? `Quá ${r.daysOverdue} ngày` : 'Sắp đến hạn'}
                      </Badge>
                      <p className="mt-0.5 font-mono text-[11px] text-[#6b7487]">
                        Hạn: {formatDate(r.dueDate)}
                      </p>
                    </div>
                  ),
                },
                {
                  key: 'amount',
                  header: 'Công nợ',
                  align: 'right',
                  render: (r) => (
                    <span className="font-mono text-sm font-semibold text-[#dc2626] dark:text-[#f87171]">
                      {formatCurrency(r.amount)}
                    </span>
                  ),
                },
                {
                  key: 'action',
                  header: 'Đôn đốc',
                  align: 'right',
                  render: (r) => (
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<BellRing className="h-3.5 w-3.5" />}
                      onClick={() =>
                        addToast({
                          type: 'info',
                          title: `Đã gửi thông báo nhắc nợ tới phòng ${r.roomCode}`,
                          message: `Hóa đơn ${r.invoiceCode} (${formatCurrency(r.amount)}) · Liên hệ ${r.contactPhones}`,
                        })
                      }
                    >
                      Nhắc nợ
                    </Button>
                  ),
                },
              ]}
              data={overdueRows}
              rowKey={(r) => r.invoiceId}
              emptyState={
                <EmptyState
                  icon={<CheckCircle2 className="h-6 w-6 text-emerald-500" />}
                  title="Không có phòng nợ quá hạn"
                  description="Tất cả hóa đơn trong phạm vi lọc đã được thanh toán đúng hạn."
                />
              }
            />
          </Card>
        </div>
      )}

      {/* ========================================================================
          GROUP 2: CƯ TRÚ & HÀNH CHÍNH (3 BÁO CÁO)
         ======================================================================== */}
      {activeGroup === 'residency' && (
        <div className="space-y-6">
          {/* Report 2.1: Police Temporary Residence / Absence Declaration */}
          <Card padding="lg">
            <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-[#1d4ed8] dark:text-[#7da3ff]" />
                  <h2 className="text-base font-semibold text-[#111827] dark:text-[#eef0f5]">
                    2.1 Danh sách khai báo tạm trú / tạm vắng (Mẫu nộp Công an phường/xã)
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-[#6b7487] dark:text-[#7a8296]">
                  Chuẩn hóa đủ trường hành chính: Họ tên, ngày sinh, CCCD/CMND, quê quán/thường trú, số phòng, thời hạn lưu trú
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6b7487]" />
                  <input
                    type="text"
                    value={residencySearch}
                    onChange={(e) => setResidencySearch(e.target.value)}
                    placeholder="Tìm tên, CCCD, phòng..."
                    className="h-8 rounded-lg border border-[#111827]/[0.10] bg-white pl-8 pr-3 text-xs outline-none focus:border-[#1d4ed8] dark:border-[#eef0f5]/[0.12] dark:bg-[#161a24]"
                  />
                </div>
                <SlidingTabs
                  layoutId="residency-type-filter"
                  activeTab={residencyFilter}
                  onChange={setResidencyFilter}
                  noWrap
                  tabs={[
                    { id: 'all', label: 'Tất cả' },
                    { id: 'active', label: 'Tạm trú' },
                    { id: 'out', label: 'Tạm vắng' },
                  ]}
                />
              </div>
            </div>

            <Table
              columns={[
                {
                  key: 'name',
                  header: 'Họ và tên / MSSV',
                  render: (r) => (
                    <div>
                      <p className="font-medium text-[#111827] dark:text-[#eef0f5]">{r.fullName}</p>
                      <p className="font-mono text-[11px] text-[#6b7487]">
                        {r.studentCode} · {r.gender}
                      </p>
                    </div>
                  ),
                },
                {
                  key: 'dob',
                  header: 'Ngày sinh',
                  render: (r) => <span className="font-mono text-xs">{formatDate(r.dateOfBirth)}</span>,
                },
                {
                  key: 'cccd',
                  header: 'Số CCCD/CMND',
                  render: (r) => <span className="font-mono text-xs font-medium">{r.cccd}</span>,
                },
                {
                  key: 'hometown',
                  header: 'Quê quán / Thường trú',
                  render: (r) => <span className="text-xs">{r.hometown}</span>,
                },
                {
                  key: 'room',
                  header: 'Số phòng',
                  render: (r) => (
                    <RoomKeyTag
                      code={r.roomCode}
                      tone={r.declarationType === 'Tạm trú' ? 'available' : 'neutral'}
                    />
                  ),
                },
                {
                  key: 'dates',
                  header: 'Thời hạn cư trú',
                  render: (r) => (
                    <span className="font-mono text-xs">
                      {formatDate(r.startDate)} → {r.endDate === '—' ? '—' : formatDate(r.endDate)}
                    </span>
                  ),
                },
                {
                  key: 'status',
                  header: 'Diện khai báo',
                  render: (r) => (
                    <Badge variant={r.declarationType === 'Tạm trú' ? 'success' : 'neutral'} dot>
                      {r.declarationType}
                    </Badge>
                  ),
                },
              ]}
              data={residencyRows}
              rowKey={(r) => r.studentId}
            />
          </Card>

          {/* Report 2.2: Resident Movement Report */}
          <Card padding="lg">
            <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="text-base font-semibold text-[#111827] dark:text-[#eef0f5]">
                  2.2 Báo cáo biến động nhân sự nội trú
                </h2>
                <p className="mt-0.5 text-xs text-[#6b7487] dark:text-[#7a8296]">
                  Thống kê sinh viên nhập mới, gia hạn hợp đồng, chuyển phòng và trả phòng trong khoảng thời gian
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <input
                  type="date"
                  aria-label="Từ ngày"
                  value={movementFrom}
                  onChange={(e) => setMovementFrom(e.target.value)}
                  className="h-8 rounded-lg border border-[#111827]/[0.10] bg-white px-2 font-mono text-xs dark:border-[#eef0f5]/[0.12] dark:bg-[#161a24]"
                />
                <span className="text-[#6b7487]">→</span>
                <input
                  type="date"
                  aria-label="Đến ngày"
                  value={movementTo}
                  onChange={(e) => setMovementTo(e.target.value)}
                  className="h-8 rounded-lg border border-[#111827]/[0.10] bg-white px-2 font-mono text-xs dark:border-[#eef0f5]/[0.12] dark:bg-[#161a24]"
                />
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Download className="h-3.5 w-3.5" />}
                  onClick={() => {
                    exportToCsv(
                      `bien-dong-nhan-su-noi-tru-${movementFrom}-${movementTo}.csv`,
                      ['Ngày', 'Loại biến động', 'MSSV', 'Họ và tên', 'Lớp', 'Phòng', 'Chi tiết'],
                      movementRows.map((m) => [
                        formatDate(m.date),
                        m.eventType === 'check_in'
                          ? 'Nhập mới'
                          : m.eventType === 'renewal'
                            ? 'Gia hạn HĐ'
                            : m.eventType === 'transfer'
                              ? 'Chuyển phòng'
                              : 'Trả phòng',
                        m.studentCode,
                        m.fullName,
                        m.className,
                        m.roomCode,
                        m.detail,
                      ])
                    );
                    addToast({ type: 'success', title: 'Đã xuất Báo cáo Biến động cư trú (.csv)' });
                  }}
                >
                  Xuất CSV
                </Button>
              </div>
            </div>

            <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(
                [
                  { id: 'check_in' as const, label: 'Nhập mới', count: movementCounts.check_in, tone: 'text-emerald-600 dark:text-emerald-400' },
                  { id: 'renewal' as const, label: 'Gia hạn HĐ', count: movementCounts.renewal, tone: 'text-blue-600 dark:text-blue-400' },
                  { id: 'transfer' as const, label: 'Chuyển phòng', count: movementCounts.transfer, tone: 'text-amber-600 dark:text-amber-400' },
                  { id: 'check_out' as const, label: 'Trả phòng', count: movementCounts.check_out, tone: 'text-rose-600 dark:text-rose-400' },
                ]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    setMovementTypeFilter((cur) => (cur === item.id ? 'all' : item.id))
                  }
                  className={cn(
                    'rounded-xl border p-3 text-left transition-colors',
                    movementTypeFilter === item.id
                      ? 'border-[#1d4ed8] bg-[#eff6ff] dark:border-[#60a5fa] dark:bg-[#1a243d]'
                      : 'border-[#111827]/[0.08] bg-[#f8fafc] hover:bg-slate-100/70 dark:border-[#eef0f5]/[0.08] dark:bg-[#161a24]'
                  )}
                >
                  <p className="text-xs text-[#6b7487] dark:text-[#a3a9b8]">{item.label}</p>
                  <p className={cn('mt-1 font-mono text-xl font-semibold', item.tone)}>
                    {item.count}
                  </p>
                </button>
              ))}
            </div>

            <Table
              columns={[
                {
                  key: 'date',
                  header: 'Ngày phát sinh',
                  render: (m) => <span className="font-mono text-xs">{formatDate(m.date)}</span>,
                },
                {
                  key: 'type',
                  header: 'Loại biến động',
                  render: (m) => (
                    <Badge
                      variant={
                        m.eventType === 'check_in'
                          ? 'success'
                          : m.eventType === 'renewal'
                            ? 'indigo'
                            : m.eventType === 'transfer'
                              ? 'warning'
                              : 'danger'
                      }
                    >
                      {m.eventType === 'check_in'
                        ? 'Nhập mới'
                        : m.eventType === 'renewal'
                          ? 'Gia hạn HĐ'
                          : m.eventType === 'transfer'
                            ? 'Chuyển phòng'
                            : 'Trả phòng'}
                    </Badge>
                  ),
                },
                {
                  key: 'st',
                  header: 'Sinh viên',
                  render: (m) => (
                    <div>
                      <p className="text-xs font-medium text-[#111827] dark:text-[#eef0f5]">
                        {m.fullName}
                      </p>
                      <p className="font-mono text-[11px] text-[#6b7487]">
                        {m.studentCode} · {m.className}
                      </p>
                    </div>
                  ),
                },
                {
                  key: 'room',
                  header: 'Phòng',
                  render: (m) => <span className="font-mono text-xs font-medium">{m.roomCode}</span>,
                },
                {
                  key: 'detail',
                  header: 'Diễn giải nghiệp vụ',
                  render: (m) => <span className="text-xs text-[#4b5565] dark:text-[#a3a9b8]">{m.detail}</span>,
                },
              ]}
              data={movementRows.slice(0, 15)}
              rowKey={(m) => m.id}
            />
          </Card>

          {/* Report 2.3: Contracts Expiring Soon (15-30 days) */}
          <Card padding="lg">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 text-[#d97706] dark:text-[#eab308]" />
                  <h2 className="text-base font-semibold text-[#111827] dark:text-[#eef0f5]">
                    2.3 Danh sách sinh viên sắp hết hạn hợp đồng &amp; dự trù giường trống
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-[#6b7487] dark:text-[#7a8296]">
                  Xuất trước 15–30 ngày để lên kế hoạch nhắc gia hạn và dự trù số giường trống đợt tuyển sinh tới
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {([15, 30, 60, 210] as const).map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setExpiryWindowDays(days)}
                    className={cn(
                      'rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors',
                      expiryWindowDays === days
                        ? 'border-[#1d4ed8] bg-[#1d4ed8] text-white'
                        : 'border-[#111827]/[0.10] bg-white text-[#4b5565] hover:bg-slate-50 dark:border-[#eef0f5]/[0.12] dark:bg-[#161a24] dark:text-[#a3a9b8]'
                    )}
                  >
                    {days === 210 ? 'Tất cả (< 7 tháng)' : `≤ ${days} ngày`}
                  </button>
                ))}
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Download className="h-3.5 w-3.5" />}
                  onClick={() => {
                    exportToCsv(
                      `hop-dong-sap-het-han-${expiryWindowDays}-ngay.csv`,
                      ['Mã HĐ', 'MSSV', 'Họ tên', 'SĐT', 'Phòng', 'Loại phòng', 'Ngày hết hạn', 'Số ngày còn lại'],
                      expiringRows.map((r) => [
                        r.contractCode,
                        r.studentCode,
                        r.fullName,
                        r.phone,
                        r.roomCode,
                        `${r.roomType} người`,
                        formatDate(r.endDate),
                        r.daysLeft,
                      ])
                    );
                    addToast({ type: 'success', title: 'Đã xuất DS hợp đồng sắp hết hạn (.csv)' });
                  }}
                >
                  Xuất CSV
                </Button>
              </div>
            </div>

            <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-amber-500/20 bg-amber-50/70 px-4 py-3 text-xs dark:border-amber-400/25 dark:bg-amber-950/20">
              <span className="font-semibold text-amber-800 dark:text-amber-300">
                Dự trù giường trống trong {expiryWindowDays} ngày tới: {expiringRows.length} giường
              </span>
              <span className="text-[#4b5565] dark:text-[#cbd5e1]">
                • Phòng 4 người: <strong>{expiringRows.filter((r) => r.roomType === 4).length}</strong>
              </span>
              <span className="text-[#4b5565] dark:text-[#cbd5e1]">
                • Phòng 6 người: <strong>{expiringRows.filter((r) => r.roomType === 6).length}</strong>
              </span>
              <span className="text-[#4b5565] dark:text-[#cbd5e1]">
                • Phòng 8 người: <strong>{expiringRows.filter((r) => r.roomType === 8).length}</strong>
              </span>
              <span className="text-[#4b5565] dark:text-[#cbd5e1]">
                • Phòng 10 người: <strong>{expiringRows.filter((r) => r.roomType === 10).length}</strong>
              </span>
            </div>

            <Table
              columns={[
                {
                  key: 'code',
                  header: 'Mã hợp đồng',
                  render: (r) => <span className="font-mono text-xs font-medium">{r.contractCode}</span>,
                },
                {
                  key: 'st',
                  header: 'Sinh viên & SĐT',
                  render: (r) => (
                    <div>
                      <p className="text-xs font-medium text-[#111827] dark:text-[#eef0f5]">{r.fullName}</p>
                      <p className="font-mono text-[11px] text-[#6b7487]">
                        {r.studentCode} · {r.phone}
                      </p>
                    </div>
                  ),
                },
                {
                  key: 'room',
                  header: 'Phòng / Loại',
                  render: (r) => (
                    <div className="flex items-center gap-2">
                      <RoomKeyTag code={r.roomCode} tone="warning" />
                      <span className="text-xs text-[#6b7487]">{r.roomType} người</span>
                    </div>
                  ),
                },
                {
                  key: 'end',
                  header: 'Ngày hết hạn',
                  render: (r) => <span className="font-mono text-xs">{formatDate(r.endDate)}</span>,
                },
                {
                  key: 'left',
                  header: 'Còn lại',
                  render: (r) => (
                    <Badge variant={r.daysLeft <= 15 ? 'danger' : r.daysLeft <= 30 ? 'warning' : 'indigo'}>
                      Còn {r.daysLeft} ngày
                    </Badge>
                  ),
                },
                {
                  key: 'act',
                  header: 'Thao tác',
                  align: 'right',
                  render: (r) => (
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<BellRing className="h-3.5 w-3.5" />}
                      onClick={() =>
                        addToast({
                          type: 'success',
                          title: `Đã gửi lời nhắc gia hạn tới ${r.fullName}`,
                          message: `HĐ ${r.contractCode} (Phòng ${r.roomCode}) hết hạn ${formatDate(r.endDate)}`,
                        })
                      }
                    >
                      Nhắc gia hạn
                    </Button>
                  ),
                },
              ]}
              data={expiringRows}
              rowKey={(r) => r.contractId}
              emptyState={
                <EmptyState
                  title={`Không có hợp đồng hết hạn trong ${expiryWindowDays} ngày tới`}
                  description="Thử mở rộng ngưỡng lọc (ví dụ 30 ngày hoặc 60 ngày)."
                />
              }
            />
          </Card>
        </div>
      )}

      {/* ========================================================================
          GROUP 3: CƠ SỞ VẬT CHẤT & BẢO TRÌ (2 BÁO CÁO)
         ======================================================================== */}
      {activeGroup === 'facilities' && (
        <div className="space-y-6">
          <StaggerGroup className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StaggerItem>
              <Card padding="md">
                <p className="text-xs text-[#6b7487]">Tổng tài sản kiểm kê</p>
                <p className="mt-1.5 font-mono text-2xl font-semibold text-[#111827] dark:text-[#eef0f5]">
                  {assetConditionSummary.totalUnits}
                </p>
                <p className="mt-1 text-xs text-emerald-600 dark:text-emerald-400">
                  {assetConditionSummary.good} đạt chuẩn Tốt
                </p>
              </Card>
            </StaggerItem>
            <StaggerItem>
              <Card padding="md">
                <p className="text-xs text-[#6b7487]">Hỏng / Đang sửa chữa</p>
                <p className="mt-1.5 font-mono text-2xl font-semibold text-[#d97706] dark:text-[#eab308]">
                  {assetConditionSummary.broken + assetConditionSummary.repairing}
                </p>
                <p className="mt-1 text-xs text-[#6b7487]">
                  {assetConditionSummary.broken} hỏng · {assetConditionSummary.repairing} đang sửa
                </p>
              </Card>
            </StaggerItem>
            <StaggerItem>
              <Card padding="md">
                <p className="text-xs text-[#6b7487]">Đề xuất thanh lý</p>
                <p className="mt-1.5 font-mono text-2xl font-semibold text-[#dc2626] dark:text-[#f87171]">
                  {assetConditionSummary.liquidate}
                </p>
                <p className="mt-1 text-xs text-[#6b7487]">Tài sản hết khấu hao cuối năm</p>
              </Card>
            </StaggerItem>
            <StaggerItem>
              <Card padding="md">
                <p className="text-xs text-[#6b7487]">Tổng chi phí bảo trì</p>
                <p className="mt-1.5 font-mono text-2xl font-semibold text-[#1d4ed8] dark:text-[#7da3ff]">
                  {formatCurrency(totalMaintenanceCost)}
                </p>
                <p className="mt-1 text-xs text-[#6b7487]">
                  {maintenanceCostRows.length} phiếu sửa chữa ({periodLabel})
                </p>
              </Card>
            </StaggerItem>
          </StaggerGroup>

          {/* Report 3.1: Room / Building Asset Inventory */}
          <Card padding="lg">
            <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <ClipboardCheck className="h-4 w-4 text-[#1d4ed8] dark:text-[#7da3ff]" />
                  <h2 className="text-base font-semibold text-[#111827] dark:text-[#eef0f5]">
                    3.1 Báo cáo kiểm kê tài sản theo phòng / tòa nhà
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-[#6b7487] dark:text-[#7a8296]">
                  Danh mục giường tầng, tủ cá nhân, bàn ghế, điều hòa, bình nóng lạnh và tình trạng phục vụ bàn giao cuối kỳ
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6b7487]" />
                  <input
                    type="text"
                    value={assetSearch}
                    onChange={(e) => setAssetSearch(e.target.value)}
                    placeholder="Tìm phòng, thiết bị..."
                    className="h-8 rounded-lg border border-[#111827]/[0.10] bg-white pl-8 pr-3 text-xs outline-none focus:border-[#1d4ed8] dark:border-[#eef0f5]/[0.12] dark:bg-[#161a24]"
                  />
                </div>
                {(['all', 'Tốt', 'Đang sửa', 'Hỏng', 'Cần thanh lý'] as const).map((cond) => (
                  <button
                    key={cond}
                    type="button"
                    onClick={() => setAssetConditionFilter(cond)}
                    className={cn(
                      'rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors',
                      assetConditionFilter === cond
                        ? 'border-[#1d4ed8] bg-[#1d4ed8] text-white'
                        : 'border-[#111827]/[0.10] bg-white text-[#4b5565] dark:border-[#eef0f5]/[0.12] dark:bg-[#161a24] dark:text-[#a3a9b8]'
                    )}
                  >
                    {cond === 'all' ? 'Tất cả' : cond}
                  </button>
                ))}
              </div>
            </div>

            <Table
              columns={[
                {
                  key: 'room',
                  header: 'Phòng / Tòa',
                  render: (a) => (
                    <div>
                      <RoomKeyTag
                        code={a.roomCode}
                        tone={
                          a.condition === 'Tốt'
                            ? 'available'
                            : a.condition === 'Đang sửa'
                              ? 'warning'
                              : 'danger'
                        }
                      />
                      <p className="mt-0.5 text-[11px] text-[#6b7487]">Tầng {a.floor}</p>
                    </div>
                  ),
                },
                {
                  key: 'asset',
                  header: 'Tên tài sản',
                  render: (a) => (
                    <div>
                      <p className="text-xs font-medium text-[#111827] dark:text-[#eef0f5]">
                        {a.assetName}
                      </p>
                      <p className="text-[11px] text-[#6b7487]">{a.assetCategory}</p>
                    </div>
                  ),
                },
                {
                  key: 'qty',
                  header: 'Số lượng',
                  align: 'right',
                  render: (a) => (
                    <span className="font-mono text-xs font-semibold">
                      {a.quantity} {a.unit}
                    </span>
                  ),
                },
                {
                  key: 'cond',
                  header: 'Tình trạng',
                  render: (a) => (
                    <Badge
                      variant={
                        a.condition === 'Tốt'
                          ? 'success'
                          : a.condition === 'Đang sửa'
                            ? 'warning'
                            : 'danger'
                      }
                      dot
                    >
                      {a.condition}
                    </Badge>
                  ),
                },
                {
                  key: 'note',
                  header: 'Ghi chú kiểm kê',
                  render: (a) => <span className="text-xs text-[#4b5565] dark:text-[#a3a9b8]">{a.note}</span>,
                },
              ]}
              data={filteredAssetRows.slice(0, 20)}
              rowKey={(a) => a.id}
            />
            {filteredAssetRows.length > 20 && (
              <p className="mt-3 text-right text-xs text-[#6b7487]">
                Đang hiển thị 20/{filteredAssetRows.length} dòng kiểm kê — bấm <strong>Xuất Excel (.csv)</strong> để tải toàn bộ danh mục.
              </p>
            )}
          </Card>

          {/* Report 3.2: Maintenance History, Top Failing Equipment & Costs */}
          <Card padding="lg">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <Wrench className="h-4 w-4 text-[#d97706] dark:text-[#eab308]" />
                  <h2 className="text-base font-semibold text-[#111827] dark:text-[#eef0f5]">
                    3.2 Báo cáo lịch sử sửa chữa &amp; chi phí bảo trì
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-[#6b7487] dark:text-[#7a8296]">
                  Xếp hạng thiết bị hay hỏng nhất, thống kê vật tư thay thế, chi phí và nhân viên kỹ thuật phụ trách
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                icon={<Download className="h-3.5 w-3.5" />}
                onClick={() => {
                  exportToCsv(
                    `lich-su-sua-chua-chi-phi-bao-tri-${period}.csv`,
                    ['Mã phiếu', 'Phòng', 'Loại thiết bị', 'Sự cố', 'Vật tư thay thế', 'Chi phí (VNĐ)', 'Kỹ thuật viên', 'Trạng thái'],
                    maintenanceCostRows.map((m) => [
                      m.code,
                      m.roomCode,
                      m.category,
                      m.title,
                      m.replacedParts,
                      m.costVnd,
                      m.assignee,
                      m.status === 'resolved'
                        ? 'Đã xử lý'
                        : m.status === 'in_progress'
                          ? 'Đang xử lý'
                          : 'Chờ tiếp nhận',
                    ])
                  );
                  addToast({ type: 'success', title: 'Đã xuất Báo cáo Chi phí Bảo trì (.csv)' });
                }}
              >
                Xuất báo cáo bảo trì
              </Button>
            </div>

            {maintenanceByCategory.length > 0 && (
              <div className="mb-5 grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="h-[200px] lg:col-span-7">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={maintenanceByCategory}
                      layout="vertical"
                      margin={{ top: 4, right: 20, left: 20, bottom: 4 }}
                    >
                      <CartesianGrid
                        strokeDasharray="2 4"
                        horizontal={false}
                        stroke={isDark ? 'rgba(238,240,245,0.06)' : 'rgba(17,24,39,0.07)'}
                      />
                      <XAxis type="number" allowDecimals={false} fontSize={12} />
                      <YAxis dataKey="category" type="category" width={110} fontSize={12} />
                      <Tooltip
                        formatter={(val, name) => [
                          name === 'count' ? `${val} sự cố` : formatCurrency(Number(val ?? 0)),
                          name === 'count' ? 'Số ca hỏng' : 'Chi phí',
                        ]}
                      />
                      <Bar dataKey="count" fill="#2563eb" radius={[0, 6, 6, 0]} maxBarSize={24} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-2 lg:col-span-5">
                  <p className="text-xs font-semibold text-[#111827] dark:text-[#eef0f5]">
                    Top nhóm thiết bị phát sinh sự cố nhiều nhất
                  </p>
                  {maintenanceByCategory.slice(0, 4).map((c, idx) => (
                    <div
                      key={c.category}
                      className="flex items-center justify-between rounded-xl border border-[#111827]/[0.07] bg-[#f8fafc] px-3 py-2 text-xs dark:border-[#eef0f5]/[0.08] dark:bg-[#161a24]"
                    >
                      <span className="font-medium">
                        #{idx + 1} {c.category}
                      </span>
                      <div className="text-right font-mono">
                        <span className="font-semibold text-[#1d4ed8] dark:text-[#7da3ff]">
                          {c.count} ca
                        </span>{' '}
                        · <span className="text-[#6b7487]">{formatCurrency(c.cost)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <Table
              columns={[
                {
                  key: 'code',
                  header: 'Mã phiếu',
                  render: (m) => (
                    <div>
                      <p className="font-mono text-xs font-semibold">{m.code}</p>
                      <p className="text-[11px] text-[#6b7487]">{formatDate(m.updatedAt)}</p>
                    </div>
                  ),
                },
                {
                  key: 'room',
                  header: 'Phòng / Loại',
                  render: (m) => (
                    <div className="flex items-center gap-2">
                      <RoomKeyTag code={m.roomCode} tone="neutral" />
                      <Badge variant="indigo">{m.category}</Badge>
                    </div>
                  ),
                },
                {
                  key: 'issue',
                  header: 'Sự cố & Vật tư thay thế',
                  render: (m) => (
                    <div className="max-w-[300px]">
                      <p className="text-xs font-medium text-[#111827] dark:text-[#eef0f5]">
                        {m.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#6b7487]">{m.replacedParts}</p>
                    </div>
                  ),
                },
                {
                  key: 'tech',
                  header: 'Kỹ thuật viên',
                  render: (m) => <span className="text-xs">{m.assignee}</span>,
                },
                {
                  key: 'cost',
                  header: 'Chi phí',
                  align: 'right',
                  render: (m) => (
                    <span className="font-mono text-xs font-semibold text-[#111827] dark:text-[#eef0f5]">
                      {m.costVnd > 0 ? formatCurrency(m.costVnd) : 'Chờ báo giá'}
                    </span>
                  ),
                },
                {
                  key: 'st',
                  header: 'Trạng thái',
                  render: (m) => (
                    <Badge
                      variant={
                        m.status === 'resolved'
                          ? 'success'
                          : m.status === 'in_progress'
                            ? 'warning'
                            : 'danger'
                      }
                      dot
                    >
                      {m.status === 'resolved'
                        ? 'Đã xử lý'
                        : m.status === 'in_progress'
                          ? 'Đang xử lý'
                          : 'Chờ tiếp nhận'}
                    </Badge>
                  ),
                },
              ]}
              data={maintenanceCostRows}
              rowKey={(m) => m.id}
            />
          </Card>
        </div>
      )}

      {/* ========================================================================
          GROUP 4: AN NINH TRẬT TỰ & KỶ LUẬT (2 BÁO CÁO)
         ======================================================================== */}
      {activeGroup === 'security' && (
        <div className="space-y-6">
          {/* Report 4.1: Rule Violations Summary for Student Affairs / Faculty */}
          <Card padding="lg">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-[#dc2626] dark:text-[#f87171]" />
                  <h2 className="text-base font-semibold text-[#111827] dark:text-[#eef0f5]">
                    4.1 Báo cáo tổng hợp vi phạm nội quy (Gửi Phòng CTSV / Khoa)
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-[#6b7487] dark:text-[#7a8296]">
                  Theo dõi số lần tái phạm, hình thức xử lý và mức phạt để phối hợp đánh giá điểm rèn luyện
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Lọc theo khoa"
                  value={violationFacultyFilter}
                  onChange={(e) => setViolationFacultyFilter(e.target.value)}
                  className="h-8 rounded-lg border border-[#111827]/[0.10] bg-white px-2.5 text-xs font-medium dark:border-[#eef0f5]/[0.12] dark:bg-[#161a24]"
                >
                  <option value="all">Tất cả Khoa</option>
                  {facultiesList.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Download className="h-3.5 w-3.5" />}
                  onClick={handleExportCurrentGroup}
                >
                  Xuất gửi CTSV
                </Button>
              </div>
            </div>

            <Table
              columns={[
                {
                  key: 'date',
                  header: 'Ngày',
                  render: (v) => <span className="font-mono text-xs">{formatDate(v.date)}</span>,
                },
                {
                  key: 'st',
                  header: 'Sinh viên / Khoa',
                  render: (v) => (
                    <div>
                      <p className="text-xs font-medium text-[#111827] dark:text-[#eef0f5]">
                        {v.fullName} ({v.studentCode})
                      </p>
                      <p className="text-[11px] text-[#6b7487]">
                        {v.className} · {v.faculty}
                      </p>
                    </div>
                  ),
                },
                {
                  key: 'room',
                  header: 'Phòng',
                  render: (v) => <RoomKeyTag code={v.roomCode} tone="danger" />,
                },
                {
                  key: 'type',
                  header: 'Hành vi vi phạm',
                  render: (v) => (
                    <div className="max-w-[260px]">
                      <p className="text-xs font-medium text-[#111827] dark:text-[#eef0f5]">{v.type}</p>
                      <p className="line-clamp-1 text-[11px] text-[#6b7487]">{v.description}</p>
                    </div>
                  ),
                },
                {
                  key: 'repeat',
                  header: 'Tái phạm',
                  align: 'center',
                  render: (v) => (
                    <Badge variant={v.repeatCount > 1 ? 'danger' : 'neutral'}>
                      Lần {v.repeatCount}
                    </Badge>
                  ),
                },
                {
                  key: 'sev',
                  header: 'Hình thức & Phạt',
                  render: (v) => (
                    <div>
                      <Badge
                        variant={
                          v.severity === 'disciplinary'
                            ? 'danger'
                            : v.severity === 'warning'
                              ? 'warning'
                              : 'neutral'
                        }
                      >
                        {v.severity === 'disciplinary'
                          ? 'Kỷ luật'
                          : v.severity === 'warning'
                            ? 'Cảnh cáo'
                            : 'Nhắc nhở'}
                      </Badge>
                      {v.fineAmount > 0 && (
                        <p className="mt-0.5 font-mono text-[11px] text-[#dc2626] dark:text-[#f87171]">
                          Phạt {formatCurrency(v.fineAmount)}
                        </p>
                      )}
                    </div>
                  ),
                },
                {
                  key: 'status',
                  header: 'Trạng thái',
                  render: (v) => (
                    <Badge variant={v.resolved ? 'success' : 'warning'} dot>
                      {v.resolved ? 'Đã khắc phục' : 'Chưa xong'}
                    </Badge>
                  ),
                },
              ]}
              data={violationRows}
              rowKey={(v) => v.id}
            />
          </Card>

          {/* Report 4.2: Visitor & Abnormal Entry/Exit Audit Log */}
          <Card padding="lg">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-[#111827] dark:text-[#eef0f5]">
                  4.2 Nhật ký khách đến thăm &amp; sinh viên ra vào bất thường
                </h2>
                <p className="mt-0.5 text-xs text-[#6b7487] dark:text-[#7a8296]">
                  Trích xuất đối chiếu an ninh, kiểm soát khách ngoài có CCCD và các lượt ra/vào sau giờ giới nghiêm 23:00
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <SlidingTabs
                  layoutId="security-log-filter"
                  activeTab={securityLogFilter}
                  onChange={setSecurityLogFilter}
                  noWrap
                  tabs={[
                    { id: 'all', label: 'Tất cả lượt' },
                    { id: 'anomaly', label: 'Bất thường / Sau 23h' },
                    { id: 'visitor', label: 'Khách đến thăm' },
                  ]}
                />
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Download className="h-3.5 w-3.5" />}
                  onClick={() => {
                    exportToCsv(
                      `nhat-ky-an-ninh-khach-tham-${REFERENCE_DATE_STR}.csv`,
                      ['Thời gian', 'Phân loại', 'MSSV', 'Sinh viên', 'Phòng', 'Chi tiết cổng / Lý do', 'Khách / Cảnh báo', 'Trạng thái'],
                      securityAuditRows.map((s) => [
                        s.timestamp,
                        s.category,
                        s.studentCode,
                        s.fullName,
                        s.roomCode,
                        s.gateOrTarget,
                        s.visitorInfo,
                        s.statusLabel,
                      ])
                    );
                    addToast({ type: 'success', title: 'Đã trích xuất Nhật ký An ninh (.csv)' });
                  }}
                >
                  Trích xuất an ninh
                </Button>
              </div>
            </div>

            <Table
              columns={[
                {
                  key: 'time',
                  header: 'Thời gian',
                  render: (s) => <span className="font-mono text-xs">{s.timestamp}</span>,
                },
                {
                  key: 'cat',
                  header: 'Phân loại',
                  render: (s) => (
                    <Badge
                      variant={
                        s.category === 'Ra vào bất thường'
                          ? 'danger'
                          : s.category === 'Xin về muộn'
                            ? 'warning'
                            : s.category === 'Khách đến thăm'
                              ? 'indigo'
                              : 'success'
                      }
                      dot
                    >
                      {s.category}
                    </Badge>
                  ),
                },
                {
                  key: 'st',
                  header: 'Sinh viên & Phòng',
                  render: (s) => (
                    <div className="flex items-center gap-2">
                      <RoomKeyTag code={s.roomCode} tone={s.isAnomaly ? 'warning' : 'available'} />
                      <div>
                        <p className="text-xs font-medium text-[#111827] dark:text-[#eef0f5]">{s.fullName}</p>
                        <p className="font-mono text-[11px] text-[#6b7487]">{s.studentCode}</p>
                      </div>
                    </div>
                  ),
                },
                {
                  key: 'visitor',
                  header: 'Thông tin khách / Cảnh báo',
                  render: (s) => (
                    <div className="max-w-[260px]">
                      <p className="text-xs font-medium text-[#111827] dark:text-[#eef0f5]">
                        {s.visitorInfo}
                      </p>
                      <p className="line-clamp-1 text-[11px] text-[#6b7487]">{s.gateOrTarget}</p>
                    </div>
                  ),
                },
                {
                  key: 'stLabel',
                  header: 'Đối chiếu',
                  render: (s) => (
                    <Badge variant={s.isAnomaly ? 'warning' : 'success'}>{s.statusLabel}</Badge>
                  ),
                },
              ]}
              data={securityAuditRows}
              rowKey={(s) => s.id}
            />
          </Card>
        </div>
      )}

      {/* ========================================================================
          GROUP 5: VẬN HÀNH TỔNG QUAN (BÁO CÁO BAN GIÁM HIỆU — 2 BÁO CÁO)
         ======================================================================== */}
      {activeGroup === 'executive' && (
        <div className="space-y-6">
          {/* Executive KPI Strip */}
          <StaggerGroup className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StaggerItem>
              <Card padding="md">
                <p className="text-xs text-[#6b7487]">Tổng giường thiết kế</p>
                <p className="mt-1.5 font-mono text-2xl font-semibold text-[#111827] dark:text-[#eef0f5]">
                  {capacityTotals.designed}
                </p>
                <p className="mt-1 text-xs text-[#6b7487]">{filteredRooms.length} phòng nội trú</p>
              </Card>
            </StaggerItem>
            <StaggerItem>
              <Card padding="md">
                <p className="text-xs text-[#6b7487]">Đang sử dụng</p>
                <p className="mt-1.5 font-mono text-2xl font-semibold text-[#1d4ed8] dark:text-[#7da3ff]">
                  {capacityTotals.used}
                </p>
                <p className="mt-1 text-xs text-[#1d4ed8] dark:text-[#7da3ff]">
                  Lấp đầy{' '}
                  {Math.round(
                    (capacityTotals.used /
                      Math.max(1, capacityTotals.designed - capacityTotals.maint)) *
                      100
                  )}
                  % giường khai thác
                </p>
              </Card>
            </StaggerItem>
            <StaggerItem>
              <Card padding="md">
                <p className="text-xs text-[#6b7487]">Giường trống sẵn sàng</p>
                <p className="mt-1.5 font-mono text-2xl font-semibold text-[#16a34a] dark:text-[#4cc38a]">
                  {capacityTotals.empty}
                </p>
                <p className="mt-1 text-xs text-[#6b7487]">Có thể tiếp nhận đợt mới</p>
              </Card>
            </StaggerItem>
            <StaggerItem>
              <Card padding="md">
                <p className="text-xs text-[#6b7487]">Giường đang bảo trì</p>
                <p className="mt-1.5 font-mono text-2xl font-semibold text-[#dc2626] dark:text-[#f87171]">
                  {capacityTotals.maint}
                </p>
                <p className="mt-1 text-xs text-[#6b7487]">Tạm ngưng xếp sinh viên</p>
              </Card>
            </StaggerItem>
          </StaggerGroup>

          {/* Report 5.1: Occupancy & Bed Capacity Matrix */}
          <Card padding="lg">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-[#1d4ed8] dark:text-[#7da3ff]" />
                  <h2 className="text-base font-semibold text-[#111827] dark:text-[#eef0f5]">
                    5.1 Báo cáo công suất &amp; tỷ lệ lấp đầy phòng (Nam/Nữ · Tòa nhà · Loại phòng)
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-[#6b7487] dark:text-[#7a8296]">
                  Đối chiếu tổng giường thiết kế, đang sử dụng, giường trống và giường đang bảo trì
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                icon={<Download className="h-3.5 w-3.5" />}
                onClick={handleExportCurrentGroup}
              >
                Xuất CSV công suất
              </Button>
            </div>

            <div className="mb-6 h-[230px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={capacityByBuilding} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid
                    strokeDasharray="2 4"
                    vertical={false}
                    stroke={isDark ? 'rgba(238,240,245,0.06)' : 'rgba(17,24,39,0.07)'}
                  />
                  <XAxis dataKey="name" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="used" name="Đang sử dụng" stackId="a" fill="#2563eb" radius={[0, 0, 0, 0]} maxBarSize={48} />
                  <Bar dataKey="empty" name="Giường trống" stackId="a" fill="#10b981" maxBarSize={48} />
                  <Bar dataKey="maint" name="Đang bảo trì" stackId="a" fill="#ef4444" radius={[6, 6, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              <div>
                <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[#6b7487]">
                  Theo Tòa nhà &amp; Phân khu Nam/Nữ
                </h3>
                <Table
                  columns={[
                    {
                      key: 'b',
                      header: 'Tòa nhà',
                      render: (b) => (
                        <div>
                          <p className="text-xs font-medium text-[#111827] dark:text-[#eef0f5]">{b.name}</p>
                          <p className="text-[11px] text-[#6b7487]">Khu {b.gender} · {b.totalRooms} phòng</p>
                        </div>
                      ),
                    },
                    { key: 'des', header: 'Thiết kế', align: 'right', render: (b) => <span className="font-mono text-xs">{b.designed}</span> },
                    { key: 'used', header: 'Đang dùng', align: 'right', render: (b) => <span className="font-mono text-xs font-semibold text-[#1d4ed8] dark:text-[#7da3ff]">{b.used}</span> },
                    { key: 'empty', header: 'Trống', align: 'right', render: (b) => <span className="font-mono text-xs text-emerald-600">{b.empty}</span> },
                    { key: 'maint', header: 'Bảo trì', align: 'right', render: (b) => <span className="font-mono text-xs text-rose-600">{b.maint}</span> },
                    {
                      key: 'rate',
                      header: 'Lấp đầy',
                      align: 'right',
                      render: (b) => <Badge variant={b.rate >= 70 ? 'success' : 'indigo'}>{b.rate}%</Badge>,
                    },
                  ]}
                  data={capacityByBuilding}
                  rowKey={(b) => b.id}
                />
              </div>

              <div>
                <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[#6b7487]">
                  Theo Loại phòng (4 / 6 / 8 giường)
                </h3>
                <Table
                  columns={[
                    {
                      key: 'type',
                      header: 'Loại phòng',
                      render: (t) => (
                        <div>
                          <p className="text-xs font-medium text-[#111827] dark:text-[#eef0f5]">{t.label}</p>
                          <p className="text-[11px] text-[#6b7487]">{t.roomCount} phòng</p>
                        </div>
                      ),
                    },
                    { key: 'des', header: 'Thiết kế', align: 'right', render: (t) => <span className="font-mono text-xs">{t.designed}</span> },
                    { key: 'used', header: 'Đang dùng', align: 'right', render: (t) => <span className="font-mono text-xs font-semibold text-[#1d4ed8] dark:text-[#7da3ff]">{t.used}</span> },
                    { key: 'empty', header: 'Trống', align: 'right', render: (t) => <span className="font-mono text-xs text-emerald-600">{t.empty}</span> },
                    { key: 'maint', header: 'Bảo trì', align: 'right', render: (t) => <span className="font-mono text-xs text-rose-600">{t.maint}</span> },
                    {
                      key: 'rate',
                      header: 'Lấp đầy',
                      align: 'right',
                      render: (t) => <Badge variant={t.rate >= 70 ? 'success' : 'indigo'}>{t.rate}%</Badge>,
                    },
                  ]}
                  data={capacityByRoomType}
                  rowKey={(t) => String(t.type)}
                />
              </div>
            </div>
          </Card>

          {/* Report 5.2: Student Distribution by Demographics & Priority Policy */}
          <Card padding="lg">
            <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#1d4ed8] dark:text-[#7da3ff]" />
                  <h2 className="text-base font-semibold text-[#111827] dark:text-[#eef0f5]">
                    5.2 Báo cáo phân bổ sinh viên nội trú theo đối tượng
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-[#6b7487] dark:text-[#7a8296]">
                  Thống kê theo Khoa/Ngành, Khóa học, Tỉnh/Thành phố và Diện chính sách ưu tiên ({activeStudentsInScope.length} sinh viên đang ở)
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <SlidingTabs
                  layoutId="exec-demo-dimension"
                  activeTab={demoDimension}
                  onChange={setDemoDimension}
                  noWrap
                  tabs={[
                    { id: 'faculty', label: 'Khoa / Ngành' },
                    { id: 'cohort', label: 'Khóa học' },
                    { id: 'hometown', label: 'Tỉnh / Thành' },
                    { id: 'policy', label: 'Chính sách ưu tiên' },
                  ]}
                />
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Download className="h-3.5 w-3.5" />}
                  onClick={() => {
                    exportToCsv(
                      `phan-bo-sinh-vien-${demoDimension}-${REFERENCE_DATE_STR}.csv`,
                      ['Đối tượng phân bổ', 'Tổng SV', 'Nam', 'Nữ', 'Tỷ trọng (%)'],
                      demographicData.map((d) => [d.name, d.count, d.male, d.female, `${d.pct}%`])
                    );
                    addToast({ type: 'success', title: 'Đã xuất Báo cáo Phân bổ sinh viên (.csv)' });
                  }}
                >
                  Xuất CSV
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
              <div className="h-[250px] lg:col-span-5">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={demographicData.slice(0, 7)}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={92}
                      paddingAngle={3}
                    >
                      {demographicData.slice(0, 7).map((entry, idx) => (
                        <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => [`${v} sinh viên`, 'Số lượng']} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="lg:col-span-7">
                <Table
                  columns={[
                    {
                      key: 'name',
                      header:
                        demoDimension === 'faculty'
                          ? 'Khoa / Ngành đào tạo'
                          : demoDimension === 'cohort'
                            ? 'Khóa học'
                            : demoDimension === 'hometown'
                              ? 'Tỉnh / Thành phố'
                              : 'Diện chính sách ưu tiên',
                      render: (d) => (
                        <span className="text-xs font-medium text-[#111827] dark:text-[#eef0f5]">
                          {d.name}
                        </span>
                      ),
                    },
                    { key: 'male', header: 'Nam', align: 'right', render: (d) => <span className="font-mono text-xs">{d.male}</span> },
                    { key: 'female', header: 'Nữ', align: 'right', render: (d) => <span className="font-mono text-xs">{d.female}</span> },
                    {
                      key: 'count',
                      header: 'Tổng SV',
                      align: 'right',
                      render: (d) => (
                        <span className="font-mono text-xs font-semibold text-[#1d4ed8] dark:text-[#7da3ff]">
                          {d.count}
                        </span>
                      ),
                    },
                    {
                      key: 'pct',
                      header: 'Tỷ trọng',
                      align: 'right',
                      render: (d) => <Badge variant="indigo">{d.pct}%</Badge>,
                    },
                  ]}
                  data={demographicData}
                  rowKey={(d) => d.name}
                />
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* ================= FORMAL ADMINISTRATIVE A4 PRINT PREVIEW MODAL ================= */}
      <Modal
        isOpen={printPreview !== null}
        onClose={() => setPrintPreview(null)}
        title="Xem trước & In biểu mẫu báo cáo hành chính"
        size="xl"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setPrintPreview(null)}>
              Đóng
            </Button>
            <Button
              variant="primary"
              icon={<Printer className="h-4 w-4" />}
              onClick={() => window.print()}
            >
              In biểu mẫu (A4)
            </Button>
          </div>
        }
      >
        {printPreview && (
          <div className="print-invoice-area rounded-xl border border-slate-200 bg-white p-6 text-slate-900 shadow-inner print:border-0 print:p-0 print:shadow-none">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4 text-center sm:text-left">
              <div className="flex items-center gap-3 text-left">
                <CtechLogo size="lg" />
                <div>
                  <p className="text-xs font-bold uppercase text-slate-800">
                    TRƯỜNG CAO ĐẲNG KỸ THUẬT - CÔNG NGHỆ BÁCH KHOA (CTECH)
                  </p>
                  <p className="text-[11px] font-semibold text-slate-600">
                    BAN QUẢN LÝ KÝ TÚC XÁ · KTX SmartHub (TT601-K16 · Nhóm 3)
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-slate-500">
                    Số hiệu: {printPreview.code}
                  </p>
                </div>
              </div>
              <div className="text-center">
                <p className="text-xs font-bold uppercase">
                  CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
                </p>
                <p className="text-xs font-semibold underline underline-offset-4">
                  Độc lập – Tự do – Hạnh phúc
                </p>
                <p className="mt-1 text-[11px] italic text-slate-500">
                  Hà Nội, ngày {formatDate(REFERENCE_DATE_STR)}
                </p>
              </div>
            </div>

            <div className="my-5 text-center">
              <h3 className="text-lg font-bold text-slate-900">{printPreview.title}</h3>
              <p className="mt-1 text-xs text-slate-600">{printPreview.subtitle}</p>
              <p className="mt-1 text-xs font-medium text-slate-700">
                Kỳ báo cáo: {printPreview.periodLabel} · Phạm vi: {printPreview.buildingLabel}
              </p>
              {printPreview.recipientLine && (
                <p className="mt-1 text-xs italic text-slate-600">{printPreview.recipientLine}</p>
              )}
            </div>

            <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {printPreview.summaryItems.map((s) => (
                <div key={s.label} className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                  <p className="text-[11px] text-slate-500">{s.label}</p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-slate-900">{s.value}</p>
                </div>
              ))}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-y border-slate-300 bg-slate-100">
                    {printPreview.headers.map((h) => (
                      <th key={h} className="px-2.5 py-2 font-semibold text-slate-700">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {printPreview.rows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-2.5 py-1.5 text-slate-800">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-8 grid grid-cols-2 gap-6 text-center text-xs">
              <div>
                <p className="font-bold uppercase">Người lập biểu</p>
                <p className="italic text-slate-500">(Ký, ghi rõ họ tên)</p>
                <p className="mt-12 font-semibold">Cán bộ quản lý KTX</p>
              </div>
              <div>
                <p className="font-bold uppercase">Trưởng Ban Quản lý Ký túc xá</p>
                <p className="italic text-slate-500">(Ký tên, đóng dấu)</p>
                <p className="mt-12 font-semibold">Đinh Minh Vũ</p>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
