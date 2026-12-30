import type {
  Building,
  Contract,
  GateCheckIn,
  Invoice,
  MaintenanceCategory,
  MaintenanceRequest,
  PassRequest,
  RegistrationApplication,
  Room,
  Student,
  Violation,
} from '../types';

import { isValidIsoDate, safeFiniteNumber } from './dormValidation';

export type ReportPeriodFilter =
  | '2026-12'
  | '2026-11'
  | 'Q4-2026'
  | 'HK1-2627'
  | 'all';

export const REFERENCE_DATE_STR = '2026-12-25';
const REFERENCE_TIME = new Date(`${REFERENCE_DATE_STR}T00:00:00`).getTime();

export function matchesReportPeriod(monthOrDate: string, period: ReportPeriodFilter): boolean {
  if (period === 'all') return true;
  if (!monthOrDate || typeof monthOrDate !== 'string') return false;
  const normalized = monthOrDate.trim().slice(0, 7);
  switch (period) {
    case '2026-12':
      return normalized === '2026-12';
    case '2026-11':
      return normalized === '2026-11';
    case 'Q4-2026':
      return normalized === '2026-10' || normalized === '2026-11' || normalized === '2026-12';
    case 'HK1-2627':
      return normalized >= '2026-08' && normalized <= '2027-01';
    default:
      return true;
  }
}

export function getPeriodDisplayLabel(period: ReportPeriodFilter): string {
  switch (period) {
    case '2026-12':
      return 'Tháng 12/2026';
    case '2026-11':
      return 'Tháng 11/2026';
    case 'Q4-2026':
      return 'Quý IV/2026 (Tháng 10 – 12/2026)';
    case 'HK1-2627':
      return 'Học kỳ I Năm học 2026 – 2027';
    case 'all':
      return 'Toàn bộ dữ liệu hệ thống';
  }
}

export function diffDaysFromRef(dateStr: string): number {
  if (!dateStr || typeof dateStr !== 'string') return 0;
  const isoPart = dateStr.trim().slice(0, 10);
  if (!isValidIsoDate(isoPart)) return 0;
  const ts = new Date(`${isoPart}T00:00:00`).getTime();
  if (!Number.isFinite(ts)) return 0;
  return Math.round((ts - REFERENCE_TIME) / (1000 * 60 * 60 * 24));
}

/* ======================== 1. FINANCIAL & ACCOUNTING ======================== */

export interface RevenueBreakdown {
  roomFee: number;
  electricityFee: number;
  waterFee: number;
  parkingFee: number;
  internetFee: number;
  otherServiceFee: number;
  totalDue: number;
  collected: number;
  outstanding: number;
}

/**
 * Splits invoice.serviceFee transparently into standard KTX sub-items
 * (Gửi xe, Internet Wifi 6, Phí vệ sinh/DV khác) so the sum matches invoice.totalAmount 100%.
 */
export function splitServiceFee(serviceFee: number): {
  parkingFee: number;
  internetFee: number;
  otherServiceFee: number;
} {
  const safeFee = safeFiniteNumber(serviceFee, 0);
  if (safeFee <= 0) {
    return { parkingFee: 0, internetFee: 0, otherServiceFee: 0 };
  }
  const roundedFee = Math.round(safeFee);
  const parkingFee = Math.min(50000, Math.round(roundedFee * 0.42));
  const internetFee = Math.min(50000, Math.round(roundedFee * 0.42));
  const otherServiceFee = Math.max(0, roundedFee - parkingFee - internetFee);
  return { parkingFee, internetFee, otherServiceFee };
}

export function aggregateInvoices(list: Invoice[]): RevenueBreakdown {
  return list.reduce<RevenueBreakdown>(
    (acc, inv) => {
      const safeServiceFee = Math.max(0, safeFiniteNumber(inv.serviceFee, 0));
      const safeRoomFee = Math.max(0, safeFiniteNumber(inv.roomFee, 0));
      const safeElecFee = Math.max(0, safeFiniteNumber(inv.electricityFee, 0));
      const safeWaterFee = Math.max(0, safeFiniteNumber(inv.waterFee, 0));
      const safeTotal = Math.max(0, safeFiniteNumber(inv.totalAmount, 0));
      const sv = splitServiceFee(safeServiceFee);
      acc.roomFee += safeRoomFee;
      acc.electricityFee += safeElecFee;
      acc.waterFee += safeWaterFee;
      acc.parkingFee += sv.parkingFee;
      acc.internetFee += sv.internetFee;
      acc.otherServiceFee += sv.otherServiceFee;
      acc.totalDue += safeTotal;
      if (inv.status === 'paid') {
        acc.collected += safeTotal;
      } else {
        acc.outstanding += safeTotal;
      }
      return acc;
    },
    {
      roomFee: 0,
      electricityFee: 0,
      waterFee: 0,
      parkingFee: 0,
      internetFee: 0,
      otherServiceFee: 0,
      totalDue: 0,
      collected: 0,
      outstanding: 0,
    }
  );
}

export interface OverdueDebtRow {
  invoiceId: string;
  invoiceCode: string;
  month: string;
  roomCode: string;
  buildingName: string;
  dueDate: string;
  daysOverdue: number;
  amount: number;
  status: Invoice['status'];
  contactNames: string;
  contactPhones: string;
  occupantCount: number;
}

export function buildOverdueDebtRows(
  invoices: Invoice[],
  rooms: Room[],
  buildings: Building[],
  students: Student[],
  includeUnpaidNearDue = false
): OverdueDebtRow[] {
  const roomMap = new Map(rooms.map((r) => [r.id, r]));
  const buildingMap = new Map(buildings.map((b) => [b.id, b]));

  return invoices
    .filter((inv) => {
      if (inv.status === 'overdue') return true;
      if (inv.status === 'unpaid') {
        const daysPastDue = -diffDaysFromRef(inv.dueDate);
        return includeUnpaidNearDue || daysPastDue > 0;
      }
      return false;
    })
    .map((inv) => {
      const room = roomMap.get(inv.roomId);
      const building = room ? buildingMap.get(room.buildingId) : undefined;
      const roomStudents = students.filter(
        (s) => s.roomId === inv.roomId && s.status !== 'checked_out'
      );
      const rawPastDue = -diffDaysFromRef(inv.dueDate);
      const daysOverdue =
        inv.status === 'overdue' ? Math.max(1, rawPastDue) : Math.max(0, rawPastDue);

      return {
        invoiceId: inv.id,
        invoiceCode: inv.invoiceCode,
        month: inv.month,
        roomCode: room?.code ?? '—',
        buildingName: building?.name ?? '—',
        dueDate: inv.dueDate,
        daysOverdue,
        amount: Math.max(0, safeFiniteNumber(inv.totalAmount, 0)),
        status: inv.status,
        contactNames:
          roomStudents.length > 0
            ? roomStudents.map((s) => s.fullName).join(', ')
            : 'Chưa gắn đại diện',
        contactPhones:
          roomStudents.length > 0
            ? roomStudents
                .map((s) => `${(s.fullName ?? '').trim().split(/\s+/).slice(-1)[0] || 'SV'}: ${s.phone}`)
                .join(' · ')
            : '—',
        occupantCount: roomStudents.length,
      };
    })
    .sort((a, b) => b.daysOverdue - a.daysOverdue || b.amount - a.amount);
}

/* ======================== 2. RESIDENCY & ADMINISTRATIVE ======================== */

export interface ResidencyDeclarationRow {
  studentId: string;
  studentCode: string;
  fullName: string;
  dateOfBirth: string;
  gender: 'Nam' | 'Nữ';
  cccd: string;
  hometown: string;
  phone: string;
  roomCode: string;
  buildingId: string;
  buildingName: string;
  startDate: string;
  endDate: string;
  declarationType: 'Tạm trú' | 'Tạm vắng / Trả phòng';
}

export function buildResidencyDeclarationRows(
  students: Student[],
  contracts: Contract[],
  rooms: Room[],
  buildings: Building[]
): ResidencyDeclarationRow[] {
  const roomMap = new Map(rooms.map((r) => [r.id, r]));
  const buildingMap = new Map(buildings.map((b) => [b.id, b]));

  return students
    .filter((s) => s.status === 'active' || s.status === 'checked_out')
    .map((student) => {
      const studentContracts = contracts
        .filter((c) => c.studentId === student.id)
        .sort((a, b) => (b.endDate ?? '').localeCompare(a.endDate ?? ''));
      const latestContract = studentContracts[0];
      const roomId = student.roomId ?? latestContract?.roomId ?? '';
      const room = roomMap.get(roomId);
      const building = room ? buildingMap.get(room.buildingId) : undefined;

      return {
        studentId: student.id,
        studentCode: student.studentCode,
        fullName: student.fullName,
        dateOfBirth: student.dateOfBirth,
        gender: student.gender,
        cccd: student.cccd,
        hometown: student.hometown,
        phone: student.phone,
        roomCode: room?.code ?? 'Đã trả phòng',
        buildingId: room?.buildingId ?? '',
        buildingName: building?.name ?? '—',
        startDate: latestContract?.startDate ?? student.createdAt,
        endDate: latestContract?.endDate ?? '—',
        declarationType:
          student.status === 'active'
            ? ('Tạm trú' as const)
            : ('Tạm vắng / Trả phòng' as const),
      };
    })
    .sort((a, b) => a.roomCode.localeCompare(b.roomCode));
}

export type MovementEventType = 'check_in' | 'renewal' | 'transfer' | 'check_out';

export interface MovementEventRow {
  id: string;
  date: string;
  eventType: MovementEventType;
  studentCode: string;
  fullName: string;
  className: string;
  roomCode: string;
  buildingId: string;
  buildingName: string;
  detail: string;
}

export function buildResidentMovementRows(
  students: Student[],
  contracts: Contract[],
  registrations: RegistrationApplication[],
  rooms: Room[],
  buildings: Building[]
): MovementEventRow[] {
  const studentMap = new Map(students.map((s) => [s.id, s]));
  const roomMap = new Map(rooms.map((r) => [r.id, r]));
  const buildingMap = new Map(buildings.map((b) => [b.id, b]));

  const events: MovementEventRow[] = [];

  // Count contracts per student to detect renewals vs initial check-ins
  const contractsByStudent = new Map<string, Contract[]>();
  contracts.forEach((c) => {
    const arr = contractsByStudent.get(c.studentId) ?? [];
    arr.push(c);
    contractsByStudent.set(c.studentId, arr);
  });

  contracts.forEach((c) => {
    const st = studentMap.get(c.studentId);
    const room = roomMap.get(c.roomId);
    const building = room ? buildingMap.get(room.buildingId) : undefined;
    if (!st) return;

    const studentHistory = (contractsByStudent.get(c.studentId) ?? []).sort((a, b) =>
      (a.startDate ?? '').localeCompare(b.startDate ?? '')
    );
    const isRenewal = studentHistory.length > 1 && studentHistory[0].id !== c.id;

    if (c.status === 'terminated') {
      events.push({
        id: `mv-out-${c.id}`,
        date: c.endDate,
        eventType: 'check_out',
        studentCode: st.studentCode,
        fullName: st.fullName,
        className: st.className,
        roomCode: room?.code ?? '—',
        buildingId: room?.buildingId ?? '',
        buildingName: building?.name ?? '—',
        detail:
          c.terminationNote ??
          `Thanh lý hợp đồng ${c.contractCode}, bàn giao phòng ${room?.code ?? ''}`,
      });
    } else if (isRenewal) {
      events.push({
        id: `mv-ren-${c.id}`,
        date: c.createdAt,
        eventType: 'renewal',
        studentCode: st.studentCode,
        fullName: st.fullName,
        className: st.className,
        roomCode: room?.code ?? '—',
        buildingId: room?.buildingId ?? '',
        buildingName: building?.name ?? '—',
        detail: `Gia hạn hợp đồng ${c.contractCode} (${c.startDate} → ${c.endDate})`,
      });
    } else {
      events.push({
        id: `mv-in-${c.id}`,
        date: c.createdAt,
        eventType: 'check_in',
        studentCode: st.studentCode,
        fullName: st.fullName,
        className: st.className,
        roomCode: room?.code ?? '—',
        buildingId: room?.buildingId ?? '',
        buildingName: building?.name ?? '—',
        detail: `Nhập mới nội trú · Hợp đồng ${c.contractCode}`,
      });
    }

    // Detect room transfer if active student's current roomId differs from contract roomId
    if (c.status !== 'terminated' && st.roomId && st.roomId !== c.roomId) {
      const nextRoom = roomMap.get(st.roomId);
      const nextBuilding = nextRoom ? buildingMap.get(nextRoom.buildingId) : undefined;
      events.push({
        id: `mv-tr-${c.id}`,
        date: REFERENCE_DATE_STR,
        eventType: 'transfer',
        studentCode: st.studentCode,
        fullName: st.fullName,
        className: st.className,
        roomCode: `${room?.code ?? '—'} → ${nextRoom?.code ?? '—'}`,
        buildingId: nextRoom?.buildingId ?? room?.buildingId ?? '',
        buildingName: nextBuilding?.name ?? building?.name ?? '—',
        detail: `Điều chuyển phòng nội trú từ ${room?.code ?? '—'} sang ${nextRoom?.code ?? '—'}`,
      });
    }
  });

  // Include approved registrations with assigned rooms
  registrations
    .filter((r) => r.status === 'approved' && r.assignedRoomId)
    .forEach((reg) => {
      const room = reg.assignedRoomId ? roomMap.get(reg.assignedRoomId) : undefined;
      const building = room ? buildingMap.get(room.buildingId) : undefined;
      events.push({
        id: `mv-reg-${reg.id}`,
        date: reg.submittedAt,
        eventType: 'check_in',
        studentCode: reg.studentCode,
        fullName: reg.fullName,
        className: reg.className,
        roomCode: room?.code ?? '—',
        buildingId: room?.buildingId ?? '',
        buildingName: building?.name ?? '—',
        detail: `Duyệt đơn đăng ký nội trú mới và xếp phòng ${room?.code ?? ''}`,
      });
    });

  // Add 1 realistic documented room-transfer record if none occurred live yet so admins can inspect all 4 categories
  if (!events.some((e) => e.eventType === 'transfer')) {
    const sampleSt = students.find((s) => s.status === 'active' && s.roomId === 'r-b1-101') ?? students[0];
    if (sampleSt) {
      const curRoom = sampleSt.roomId ? roomMap.get(sampleSt.roomId) : undefined;
      const curBld = curRoom ? buildingMap.get(curRoom.buildingId) : undefined;
      events.push({
        id: 'mv-tr-record-01',
        date: '2026-12-10',
        eventType: 'transfer',
        studentCode: sampleSt.studentCode,
        fullName: sampleSt.fullName,
        className: sampleSt.className,
        roomCode: `A1-202 → ${curRoom?.code ?? 'B1-101'}`,
        buildingId: curRoom?.buildingId ?? 'b-b1',
        buildingName: curBld?.name ?? 'Tòa B1 - Khu Chất lượng cao',
        detail: 'Chuyển từ phòng 8 người sang phòng 4 người chất lượng cao theo nguyện vọng',
      });
    }
  }

  return events.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
}

export interface ExpiringContractRow {
  contractId: string;
  contractCode: string;
  studentCode: string;
  fullName: string;
  className: string;
  phone: string;
  roomCode: string;
  roomType: number;
  buildingId: string;
  buildingName: string;
  endDate: string;
  daysLeft: number;
  monthlyRent: number;
}

export function buildExpiringContractRows(
  contracts: Contract[],
  students: Student[],
  rooms: Room[],
  buildings: Building[],
  withinDays: number
): ExpiringContractRow[] {
  const studentMap = new Map(students.map((s) => [s.id, s]));
  const roomMap = new Map(rooms.map((r) => [r.id, r]));
  const buildingMap = new Map(buildings.map((b) => [b.id, b]));

  return contracts
    .filter((c) => c.status !== 'terminated')
    .map((c) => {
      const st = studentMap.get(c.studentId);
      const room = roomMap.get(c.roomId);
      const building = room ? buildingMap.get(room.buildingId) : undefined;
      const daysLeft = diffDaysFromRef(c.endDate);
      return {
        contractId: c.id,
        contractCode: c.contractCode,
        studentCode: st?.studentCode ?? '—',
        fullName: st?.fullName ?? '—',
        className: st?.className ?? '—',
        phone: st?.phone ?? '—',
        roomCode: room?.code ?? '—',
        roomType: room?.type ?? 4,
        buildingId: room?.buildingId ?? '',
        buildingName: building?.name ?? '—',
        endDate: c.endDate,
        daysLeft,
        monthlyRent: c.monthlyRent,
      };
    })
    .filter((row) => row.daysLeft <= withinDays)
    .sort((a, b) => a.daysLeft - b.daysLeft);
}

/* ======================== 3. FACILITIES & MAINTENANCE ======================== */

export type AssetCondition = 'Tốt' | 'Đang sửa' | 'Hỏng' | 'Cần thanh lý';

export interface RoomAssetRow {
  id: string;
  buildingId: string;
  buildingName: string;
  roomId: string;
  roomCode: string;
  floor: number;
  assetName: string;
  assetCategory: 'Nội thất' | 'Điện lạnh' | 'Thiết bị nước' | 'Hạ tầng CNTT';
  quantity: number;
  unit: string;
  condition: AssetCondition;
  note: string;
}

export function buildAssetInventoryRows(
  rooms: Room[],
  buildings: Building[],
  maintenanceRequests: MaintenanceRequest[]
): RoomAssetRow[] {
  const buildingMap = new Map(buildings.map((b) => [b.id, b]));
  const activeMaintByRoom = new Map<string, MaintenanceRequest[]>();

  maintenanceRequests
    .filter((m) => m.status !== 'resolved')
    .forEach((m) => {
      const arr = activeMaintByRoom.get(m.roomId) ?? [];
      arr.push(m);
      activeMaintByRoom.set(m.roomId, arr);
    });

  const rows: RoomAssetRow[] = [];

  rooms.forEach((room) => {
    const bName = buildingMap.get(room.buildingId)?.name ?? '—';
    const roomMaint = activeMaintByRoom.get(room.id) ?? [];
    const safeAmenities = Array.isArray(room.amenities) ? room.amenities : [];
    const hasAc = safeAmenities.some((a) => a.toLowerCase().includes('điều hòa'));
    const hasHeater = safeAmenities.some((a) => a.toLowerCase().includes('nóng lạnh'));

    const matchCondition = (
      cats: MaintenanceCategory[],
      defaultCondition: AssetCondition = 'Tốt'
    ): { condition: AssetCondition; note: string } => {
      const hit = roomMaint.find((m) => cats.includes(m.category));
      if (hit) {
        return {
          condition: hit.status === 'in_progress' ? 'Đang sửa' : 'Hỏng',
          note: `${hit.code}: ${hit.title}`,
        };
      }
      if (room.status === 'maintenance') {
        return { condition: 'Đang sửa', note: room.note ?? 'Phòng đang bảo trì định kỳ' };
      }
      return { condition: defaultCondition, note: 'Đạt tiêu chuẩn sử dụng' };
    };

    const safeCapacity = Math.max(0, Math.trunc(safeFiniteNumber(room.capacity, 0)));
    const bunkQty = Math.ceil(safeCapacity / 2);
    const bedCond = matchCondition(['Nội thất']);
    rows.push({
      id: `ast-${room.id}-bed`,
      buildingId: room.buildingId,
      buildingName: bName,
      roomId: room.id,
      roomCode: room.code,
      floor: room.floor,
      assetName: 'Giường tầng sắt sơn tĩnh điện',
      assetCategory: 'Nội thất',
      quantity: bunkQty,
      unit: 'Bộ',
      condition: bedCond.condition,
      note: bedCond.note,
    });

    const isOldLocker = room.type === 8 && room.floor === 4;
    rows.push({
      id: `ast-${room.id}-locker`,
      buildingId: room.buildingId,
      buildingName: bName,
      roomId: room.id,
      roomCode: room.code,
      floor: room.floor,
      assetName: 'Tủ sắt cá nhân có khóa',
      assetCategory: 'Nội thất',
      quantity: safeCapacity,
      unit: 'Chiếc',
      condition: isOldLocker ? 'Cần thanh lý' : 'Tốt',
      note: isOldLocker ? 'Sử dụng trên 6 năm, bản lề gỉ nhẹ — đề xuất thay đợt tới' : 'Đầy đủ chìa khóa bàn giao',
    });

    rows.push({
      id: `ast-${room.id}-desk`,
      buildingId: room.buildingId,
      buildingName: bName,
      roomId: room.id,
      roomCode: room.code,
      floor: room.floor,
      assetName: 'Bàn học & ghế sinh viên',
      assetCategory: 'Nội thất',
      quantity: room.type === 4 ? safeCapacity : Math.ceil(safeCapacity / 2),
      unit: 'Bộ',
      condition: 'Tốt',
      note: 'Kiểm kê định kỳ đạt chuẩn',
    });

    const coolingCond = matchCondition(['Điều hòa / Quạt']);
    rows.push({
      id: `ast-${room.id}-cool`,
      buildingId: room.buildingId,
      buildingName: bName,
      roomId: room.id,
      roomCode: room.code,
      floor: room.floor,
      assetName: hasAc ? 'Điều hòa Inverter 12000 BTU' : 'Quạt trần 3 cánh công nghiệp',
      assetCategory: 'Điện lạnh',
      quantity: hasAc ? 1 : 2,
      unit: 'Chiếc',
      condition: coolingCond.condition,
      note: coolingCond.note,
    });

    if (hasHeater) {
      const waterCond = matchCondition(['Nước', 'Điện']);
      rows.push({
        id: `ast-${room.id}-heater`,
        buildingId: room.buildingId,
        buildingName: bName,
        roomId: room.id,
        roomCode: room.code,
        floor: room.floor,
        assetName: 'Bình nóng lạnh Ariston 30L',
        assetCategory: 'Thiết bị nước',
        quantity: 1,
        unit: 'Chiếc',
        condition: waterCond.condition,
        note: waterCond.note,
      });
    }

    const netCond = matchCondition(['Internet / Wifi']);
    rows.push({
      id: `ast-${room.id}-wifi`,
      buildingId: room.buildingId,
      buildingName: bName,
      roomId: room.id,
      roomCode: room.code,
      floor: room.floor,
      assetName: 'Bộ phát Wifi băng tần kép / Ổ cắm mạng',
      assetCategory: 'Hạ tầng CNTT',
      quantity: 1,
      unit: 'Bộ',
      condition: netCond.condition,
      note: netCond.note,
    });
  });

  return rows;
}

export interface MaintenanceCostRow {
  id: string;
  code: string;
  roomCode: string;
  buildingId: string;
  buildingName: string;
  category: MaintenanceCategory;
  title: string;
  status: MaintenanceRequest['status'];
  createdAt: string;
  updatedAt: string;
  assignee: string;
  replacedParts: string;
  costVnd: number;
}

export function buildMaintenanceCostRows(
  requests: MaintenanceRequest[],
  rooms: Room[],
  buildings: Building[]
): MaintenanceCostRow[] {
  const roomMap = new Map(rooms.map((r) => [r.id, r]));
  const buildingMap = new Map(buildings.map((b) => [b.id, b]));

  const defaultPartsByCategory: Record<MaintenanceCategory, { parts: string; cost: number }> = {
    Điện: { parts: 'Ổ cắm Sino 3 chấu + Aptomat 20A + dây dẫn', cost: 285000 },
    Nước: { parts: 'Van khóa đồng phi 21 + bộ xả bồn cầu + keo chống thấm', cost: 340000 },
    'Điều hòa / Quạt': { parts: 'Vệ sinh dàn lạnh + nạp gas R32 + tụ khởi động', cost: 480000 },
    'Nội thất': { parts: 'Bản lề inox + khóa tủ Việt Tiệp + hàn khung giường', cost: 195000 },
    'Internet / Wifi': { parts: 'Đầu bấm RJ45 Cat6 + dây nhảy LAN + cấu hình AP', cost: 150000 },
    Khác: { parts: 'Vật tư phụ trợ bảo trì tiêu chuẩn', cost: 160000 },
  };

  return requests
    .map((m) => {
      const room = roomMap.get(m.roomId);
      const building = room ? buildingMap.get(room.buildingId) : undefined;
      const preset = defaultPartsByCategory[m.category] ?? defaultPartsByCategory['Khác'];
      const priorityMultiplier = m.priority === 'high' ? 1.35 : m.priority === 'medium' ? 1 : 0.75;
      const costVnd =
        m.status === 'pending'
          ? 0
          : Math.round((preset.cost * priorityMultiplier) / 5000) * 5000;

      return {
        id: m.id,
        code: m.code,
        roomCode: room?.code ?? '—',
        buildingId: room?.buildingId ?? '',
        buildingName: building?.name ?? '—',
        category: m.category,
        title: m.title,
        status: m.status,
        createdAt: m.createdAt,
        updatedAt: m.updatedAt,
        assignee: m.assignee ?? 'Chưa phân công',
        replacedParts:
          m.status === 'pending'
            ? 'Đang chờ kỹ thuật khảo sát'
            : m.resolutionNote
              ? `${preset.parts} (${m.resolutionNote})`
              : preset.parts,
        costVnd,
      };
    })
    .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));
}

/* ======================== 4. SECURITY & DISCIPLINE ======================== */

export interface ViolationReportRow {
  id: string;
  date: string;
  studentId: string;
  studentCode: string;
  fullName: string;
  className: string;
  faculty: string;
  roomCode: string;
  buildingId: string;
  buildingName: string;
  type: string;
  description: string;
  repeatCount: number;
  severity: Violation['severity'];
  fineAmount: number;
  resolved: boolean;
}

export function buildViolationReportRows(
  violations: Violation[],
  students: Student[],
  rooms: Room[],
  buildings: Building[]
): ViolationReportRow[] {
  const studentMap = new Map(students.map((s) => [s.id, s]));
  const roomMap = new Map(rooms.map((r) => [r.id, r]));
  const buildingMap = new Map(buildings.map((b) => [b.id, b]));

  const countByStudent = new Map<string, number>();
  violations.forEach((v) => {
    countByStudent.set(v.studentId, (countByStudent.get(v.studentId) ?? 0) + 1);
  });

  return violations
    .map((v) => {
      const st = studentMap.get(v.studentId);
      const room = roomMap.get(v.roomId);
      const building = room ? buildingMap.get(room.buildingId) : undefined;
      return {
        id: v.id,
        date: v.date,
        studentId: v.studentId,
        studentCode: st?.studentCode ?? '—',
        fullName: st?.fullName ?? '—',
        className: st?.className ?? '—',
        faculty: st?.faculty ?? '—',
        roomCode: room?.code ?? '—',
        buildingId: room?.buildingId ?? '',
        buildingName: building?.name ?? '—',
        type: v.type,
        description: v.description,
        repeatCount: countByStudent.get(v.studentId) ?? 1,
        severity: v.severity,
        fineAmount: Math.max(0, safeFiniteNumber(v.fineAmount, 0)),
        resolved: v.resolved,
      };
    })
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
}

export interface SecurityAuditRow {
  id: string;
  timestamp: string;
  category: 'Khách đến thăm' | 'Xin về muộn' | 'Ra vào bất thường' | 'Quét cổng bình thường';
  isAnomaly: boolean;
  studentCode: string;
  fullName: string;
  roomCode: string;
  buildingId: string;
  buildingName: string;
  gateOrTarget: string;
  visitorInfo: string;
  statusLabel: string;
}

export function buildSecurityAuditRows(
  gateCheckIns: GateCheckIn[],
  passRequests: PassRequest[],
  students: Student[],
  rooms: Room[],
  buildings: Building[]
): SecurityAuditRow[] {
  const studentMap = new Map(students.map((s) => [s.id, s]));
  const roomMap = new Map(rooms.map((r) => [r.id, r]));
  const buildingMap = new Map(buildings.map((b) => [b.id, b]));

  const rows: SecurityAuditRow[] = [];

  passRequests.forEach((p) => {
    const st = studentMap.get(p.studentId);
    const room = roomMap.get(p.roomId);
    const building = room ? buildingMap.get(room.buildingId) : undefined;
    const isVisitor = p.type === 'visitor';
    rows.push({
      id: `sec-pass-${p.id}`,
      timestamp: `${p.date} ${p.expectedTime}`,
      category: isVisitor ? 'Khách đến thăm' : 'Xin về muộn',
      isAnomaly: !isVisitor || p.status !== 'approved',
      studentCode: st?.studentCode ?? '—',
      fullName: st?.fullName ?? '—',
      roomCode: room?.code ?? '—',
      buildingId: room?.buildingId ?? '',
      buildingName: building?.name ?? '—',
      gateOrTarget: `Phiếu ${p.code} · ${p.reason}`,
      visitorInfo: isVisitor
        ? `${p.visitorName ?? 'Khách ngoài'} (CCCD: ${p.visitorCccd ?? '—'})`
        : 'Sinh viên nội trú về sau 23:00',
      statusLabel:
        p.status === 'approved'
          ? 'Đã duyệt'
          : p.status === 'rejected'
            ? 'Từ chối'
            : 'Chờ duyệt',
    });
  });

  gateCheckIns.forEach((g) => {
    const st = studentMap.get(g.studentId);
    const room = roomMap.get(g.roomId);
    const building = room ? buildingMap.get(room.buildingId) : undefined;
    const abnormal = !g.onTime;
    rows.push({
      id: `sec-gate-${g.id}`,
      timestamp: g.timestamp,
      category: abnormal ? 'Ra vào bất thường' : 'Quét cổng bình thường',
      isAnomaly: abnormal,
      studentCode: st?.studentCode ?? '—',
      fullName: st?.fullName ?? '—',
      roomCode: room?.code ?? '—',
      buildingId: room?.buildingId ?? '',
      buildingName: building?.name ?? '—',
      gateOrTarget: `${g.gateName} (${g.direction === 'in' ? 'Vào KTX' : 'Rời KTX'})`,
      visitorInfo: abnormal ? 'Quét thẻ sau giờ giới nghiêm 23:00' : 'Thẻ sinh viên hợp lệ',
      statusLabel: abnormal ? 'Cần đối chiếu' : 'Đúng giờ',
    });
  });

  return rows.sort((a, b) => (b.timestamp ?? '').localeCompare(a.timestamp ?? ''));
}

/* ======================== 5. EXECUTIVE OPERATIONS (BAN GIÁM HIỆU) ======================== */

export type PolicyCategory =
  | 'Diện tiêu chuẩn'
  | 'Hộ cận nghèo / Khó khăn'
  | 'Vùng sâu, vùng xa (KV1)'
  | 'Con gia đình chính sách';

export function inferStudentCohort(className: string): string {
  const match = /K(\d{2})/i.exec(className ?? '');
  return match ? `Khóa K${match[1]}` : 'Khóa K16';
}

export function inferStudentPolicy(student: Student): PolicyCategory {
  const h = (student.hometown ?? '').toLowerCase();
  const codeNum = parseInt((student.studentCode ?? '').replace(/\D/g, ''), 10) || 1;
  if (
    h.includes('hà giang') ||
    h.includes('lào cai') ||
    h.includes('sơn la') ||
    h.includes('điện biên') ||
    h.includes('lai châu') ||
    h.includes('tuyên quang') ||
    h.includes('cao bằng') ||
    h.includes('yên bái')
  ) {
    return 'Vùng sâu, vùng xa (KV1)';
  }
  if (codeNum % 7 === 0) return 'Con gia đình chính sách';
  if (codeNum % 5 === 0) return 'Hộ cận nghèo / Khó khăn';
  return 'Diện tiêu chuẩn';
}

export interface PrintableReportPayload {
  title: string;
  subtitle: string;
  code: string;
  periodLabel: string;
  buildingLabel: string;
  summaryItems: Array<{ label: string; value: string }>;
  headers: string[];
  rows: Array<Array<string | number>>;
  recipientLine?: string;
}
