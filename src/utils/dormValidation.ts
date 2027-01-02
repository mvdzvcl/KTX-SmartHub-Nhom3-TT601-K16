import type {
  AuthUser,
  Building,
  Contract,
  FacilityBooking,
  Invoice,
  LaundryMachine,
  RegistrationApplication,
  Room,
  RoomIotState,
  RoomStatus,
  Student,
  UtilityReading,
} from '../types';

export interface ValidationResult {
  ok: boolean;
  error?: string;
}

export interface InvoiceBreakdown {
  roomFee: number;
  electricityUsage: number;
  electricityFee: number;
  waterUsage: number;
  waterFee: number;
  serviceFee: number;
  totalAmount: number;
}

export type PortalMode = 'all' | 'student' | 'admin';

/* ======================== BASIC SANITIZATION & FORMATS ======================== */

export function safeFiniteNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function safePercent(
  numerator: number,
  denominator: number,
  decimals = 1
): number {
  if (
    !Number.isFinite(numerator) ||
    !Number.isFinite(denominator) ||
    denominator <= 0
  ) {
    return 0;
  }
  const factor = Math.pow(10, Math.max(0, Math.min(6, Math.trunc(decimals))));
  return Math.round((numerator / denominator) * 100 * factor) / factor;
}

export function getDaysInMonth(year: number, month1Based: number): number {
  if (!Number.isInteger(year) || !Number.isInteger(month1Based)) return 30;
  if (month1Based < 1 || month1Based > 12) return 30;
  return new Date(Date.UTC(year, month1Based, 0)).getUTCDate();
}

export function isValidIsoDate(dateStr: string): boolean {
  if (typeof dateStr !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || year > 2100 || month < 1 || month > 12) return false;
  const maxDay = getDaysInMonth(year, month);
  return day >= 1 && day <= maxDay;
}

export function isValidYearMonth(monthStr: string): boolean {
  if (typeof monthStr !== 'string') return false;
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(monthStr.trim());
  if (!match) return false;
  const year = Number(match[1]);
  return year >= 1900 && year <= 2100;
}

export function formatIsoDateLocal(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Adds integer months to a YYYY-MM-DD date string while clamping the day
 * to the target month's last valid day (prevents Jan 31 + 1 -> Mar 3 overflow).
 */
export function addMonthsClamped(dateStr: string, months: number): string {
  const safeMonths = Number.isFinite(months) ? Math.trunc(months) : 0;
  const trimmed = typeof dateStr === 'string' ? dateStr.trim().slice(0, 10) : '';
  const baseDateStr = isValidIsoDate(trimmed) ? trimmed : formatIsoDateLocal();
  const [yStr, mStr, dStr] = baseDateStr.split('-');
  const baseYear = Number(yStr);
  const baseMonthIndex = Number(mStr) - 1;
  const baseDay = Number(dStr);

  const totalMonthIndex = baseYear * 12 + baseMonthIndex + safeMonths;
  const targetYear = Math.floor(totalMonthIndex / 12);
  const targetMonthIndex = ((totalMonthIndex % 12) + 12) % 12;
  const targetMonth1Based = targetMonthIndex + 1;
  const clampedDay = Math.min(baseDay, getDaysInMonth(targetYear, targetMonth1Based));

  return `${targetYear}-${String(targetMonth1Based).padStart(2, '0')}-${String(
    clampedDay
  ).padStart(2, '0')}`;
}

export function getDueDateForMonth(monthStr: string, dueDay = 10): string {
  const trimmed = typeof monthStr === 'string' ? monthStr.trim() : '';
  const match = /^(\d{4})-(\d{1,2})$/.exec(trimmed);
  if (!match) return addMonthsClamped(formatIsoDateLocal(), 1);
  let year = Number(match[1]);
  let month = Number(match[2]);
  if (month < 1 || month > 12) {
    return addMonthsClamped(formatIsoDateLocal(), 1);
  }
  month += 1;
  if (month > 12) {
    month = 1;
    year += 1;
  }
  const safeDay = Math.max(
    1,
    Math.min(Math.trunc(safeFiniteNumber(dueDay, 10)), getDaysInMonth(year, month))
  );
  return `${year}-${String(month).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
}

export function isValidEmail(email: string): boolean {
  if (typeof email !== 'string') return false;
  const trimmed = email.trim();
  if (!trimmed || trimmed.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

export function isValidVietnamPhone(phone: string): boolean {
  if (typeof phone !== 'string') return false;
  const cleaned = phone.replace(/[\s.-]/g, '');
  return /^(?:0|\+84)\d{8,10}$/.test(cleaned);
}

export function isValidCccd(cccd: string): boolean {
  if (typeof cccd !== 'string') return false;
  const cleaned = cccd.trim();
  return /^(?:\d{9}|\d{12})$/.test(cleaned);
}

/**
 * Generates a collision-free sequential code matching `${prefix}${paddedNumber}`.
 * Inspects existing codes so deletions or gaps never cause UNIQUE constraint collisions.
 */
export function generateUniqueCode(
  prefix: string,
  existingCodes: Iterable<string>,
  padLength = 3,
  startNumber = 1
): string {
  const used = new Set<string>();
  let maxNum = startNumber - 1;
  const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const matcher = new RegExp(`^${escapedPrefix}(\\d+)$`, 'i');

  for (const code of existingCodes) {
    if (typeof code !== 'string') continue;
    const upper = code.trim().toUpperCase();
    used.add(upper);
    const hit = matcher.exec(code.trim());
    if (hit) {
      const n = Number(hit[1]);
      if (Number.isSafeInteger(n) && n > maxNum) {
        maxNum = n;
      }
    }
  }

  let candidateNum = Math.max(startNumber, maxNum + 1);
  let candidate = `${prefix}${String(candidateNum).padStart(padLength, '0')}`;
  while (used.has(candidate.toUpperCase())) {
    candidateNum += 1;
    candidate = `${prefix}${String(candidateNum).padStart(padLength, '0')}`;
  }
  return candidate;
}

/* ======================== AUTH / SESSION SANITIZATION ======================== */

/**
 * Never trust a cached localStorage Admin role or malformed/spoofed role string.
 * Only restores a well-formed 'student' session when Student portal is allowed.
 */
export function sanitizeUserRole(
  rawUser: unknown,
  portalMode: PortalMode
): AuthUser | null {
  if (portalMode === 'admin') return null;
  if (!rawUser || typeof rawUser !== 'object' || Array.isArray(rawUser)) {
    return null;
  }

  const candidate = rawUser as Record<string, unknown>;
  if (candidate.role !== 'student') return null;
  if (
    typeof candidate.name !== 'string' ||
    !candidate.name.trim() ||
    typeof candidate.email !== 'string' ||
    !candidate.email.trim() ||
    typeof candidate.title !== 'string' ||
    typeof candidate.avatarInitials !== 'string'
  ) {
    return null;
  }
  if (
    candidate.studentId !== undefined &&
    typeof candidate.studentId !== 'string'
  ) {
    return null;
  }

  return {
    role: 'student',
    name: candidate.name.trim(),
    email: candidate.email.trim(),
    title: candidate.title,
    studentId: candidate.studentId,
    avatarInitials: candidate.avatarInitials,
  };
}

/* ======================== BUILDING / ROOM / CAPACITY ======================== */

export function computeRoomStatus(
  room: Pick<Room, 'status' | 'capacity'>,
  occupantCount: number
): RoomStatus {
  if (room.status === 'maintenance') return 'maintenance';
  const safeCap = Math.max(0, safeFiniteNumber(room.capacity, 0));
  const safeOcc = Math.max(0, safeFiniteNumber(occupantCount, 0));
  if (safeCap <= 0 || safeOcc >= safeCap) return 'full';
  if (
    safeOcc > 0 &&
    (safeOcc >= safeCap - 1 || safeOcc / safeCap >= 0.75)
  ) {
    return 'almost_full';
  }
  return 'available';
}

export function validateBuildingInput(
  input: { code: string; name: string; floors: number; gender?: string },
  existingBuildings: Building[],
  excludeId?: string
): ValidationResult {
  const code = typeof input.code === 'string' ? input.code.trim().toUpperCase() : '';
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (!code) {
    return { ok: false, error: 'Mã tòa nhà không được để trống.' };
  }
  if (!name) {
    return { ok: false, error: 'Tên tòa nhà không được để trống.' };
  }
  if (!Number.isInteger(input.floors) || input.floors < 1) {
    return { ok: false, error: 'Số tầng phải là số nguyên lớn hơn hoặc bằng 1.' };
  }
  if (
    input.gender !== undefined &&
    input.gender !== 'Nam' &&
    input.gender !== 'Nữ' &&
    input.gender !== 'Hỗn hợp'
  ) {
    return { ok: false, error: 'Phân khu giới tính tòa nhà không hợp lệ.' };
  }
  const duplicate = existingBuildings.some(
    (b) => b.id !== excludeId && b.code.trim().toUpperCase() === code
  );
  if (duplicate) {
    return { ok: false, error: `Mã tòa nhà "${code}" đã tồn tại.` };
  }
  return { ok: true };
}

export function validateRoomInput(
  input: {
    buildingId: string;
    code: string;
    floor: number;
    type: number;
    capacity: number;
    pricePerMonth: number;
  },
  existingRooms: Room[],
  existingBuildings: Building[],
  excludeId?: string
): ValidationResult {
  const code = typeof input.code === 'string' ? input.code.trim().toUpperCase() : '';
  if (!input.buildingId) {
    return { ok: false, error: 'Vui lòng chọn tòa nhà cho phòng.' };
  }
  const building = existingBuildings.find((b) => b.id === input.buildingId);
  if (!building) {
    return { ok: false, error: 'Tòa nhà đã chọn không tồn tại.' };
  }
  if (!code) {
    return { ok: false, error: 'Mã phòng không được để trống.' };
  }
  const duplicate = existingRooms.some(
    (r) => r.id !== excludeId && r.code.trim().toUpperCase() === code
  );
  if (duplicate) {
    return { ok: false, error: `Mã phòng "${code}" đã tồn tại.` };
  }
  if (!Number.isInteger(input.floor) || input.floor < 1) {
    return { ok: false, error: 'Số tầng của phòng phải là số nguyên >= 1.' };
  }
  if (input.floor > building.floors) {
    return {
      ok: false,
      error: `Số tầng (${input.floor}) vượt quá số tầng của ${building.name} (${building.floors}).`,
    };
  }
  if (input.type !== 4 && input.type !== 6 && input.type !== 8 && input.type !== 10) {
    return { ok: false, error: 'Loại phòng chỉ hỗ trợ 4, 6, 8 hoặc 10 người.' };
  }
  if (!Number.isInteger(input.capacity) || input.capacity < 1) {
    return { ok: false, error: 'Sức chứa phòng phải là số nguyên >= 1.' };
  }
  if (!Number.isFinite(input.pricePerMonth) || input.pricePerMonth < 0) {
    return { ok: false, error: 'Đơn giá thuê phòng phải là số hợp lệ >= 0.' };
  }
  return { ok: true };
}

export function canResizeRoomCapacity(
  nextCapacity: number,
  occupantCount: number
): ValidationResult {
  if (!Number.isInteger(nextCapacity) || nextCapacity < 1) {
    return { ok: false, error: 'Sức chứa phòng phải là số nguyên >= 1.' };
  }
  const safeOcc = Math.max(0, Math.trunc(safeFiniteNumber(occupantCount, 0)));
  if (nextCapacity < safeOcc) {
    return {
      ok: false,
      error: `Không thể giảm sức chứa xuống ${nextCapacity} vì đang có ${safeOcc} sinh viên lưu trú.`,
    };
  }
  return { ok: true };
}

/* ======================== STUDENT & ASSIGNMENT ======================== */

export function validateStudentInput(
  input: Partial<Student>,
  existingStudents: Student[],
  options?: { isUpdate?: boolean; excludeId?: string; rooms?: Room[] }
): ValidationResult {
  const isUpdate = options?.isUpdate ?? false;
  const excludeId = options?.excludeId;

  if (!isUpdate || input.studentCode !== undefined) {
    const code =
      typeof input.studentCode === 'string'
        ? input.studentCode.trim().toUpperCase()
        : '';
    if (!code) {
      return { ok: false, error: 'Mã số sinh viên không được để trống.' };
    }
    const dupCode = existingStudents.some(
      (s) => s.id !== excludeId && s.studentCode.trim().toUpperCase() === code
    );
    if (dupCode) {
      return { ok: false, error: `Mã sinh viên "${code}" đã tồn tại.` };
    }
  }

  if (!isUpdate || input.fullName !== undefined) {
    const name = typeof input.fullName === 'string' ? input.fullName.trim() : '';
    if (!name) {
      return { ok: false, error: 'Họ và tên sinh viên không được để trống.' };
    }
  }

  if (!isUpdate || input.cccd !== undefined) {
    const cccd = typeof input.cccd === 'string' ? input.cccd.trim() : '';
    if (!cccd) {
      return { ok: false, error: 'Số CCCD/CMND không được để trống.' };
    }
    if (!isValidCccd(cccd)) {
      return { ok: false, error: 'Số CCCD/CMND phải gồm đúng 9 hoặc 12 chữ số.' };
    }
    const dupCccd = existingStudents.some(
      (s) => s.id !== excludeId && s.cccd.trim() === cccd
    );
    if (dupCccd) {
      return { ok: false, error: `Số CCCD "${cccd}" đã tồn tại trong hệ thống.` };
    }
  }

  if (!isUpdate || input.phone !== undefined) {
    const phone = typeof input.phone === 'string' ? input.phone.trim() : '';
    if (!phone) {
      return { ok: false, error: 'Số điện thoại không được để trống.' };
    }
    if (!isValidVietnamPhone(phone)) {
      return { ok: false, error: 'Số điện thoại không đúng định dạng Việt Nam.' };
    }
  }

  if (!isUpdate || input.email !== undefined) {
    const email = typeof input.email === 'string' ? input.email.trim() : '';
    if (!email) {
      return { ok: false, error: 'Email sinh viên không được để trống.' };
    }
    if (!isValidEmail(email)) {
      return { ok: false, error: 'Địa chỉ email không hợp lệ.' };
    }
  }

  if (!isUpdate || input.dateOfBirth !== undefined) {
    const dob = typeof input.dateOfBirth === 'string' ? input.dateOfBirth.trim() : '';
    if (!dob || !isValidIsoDate(dob)) {
      return { ok: false, error: 'Ngày sinh không hợp lệ (định dạng YYYY-MM-DD).' };
    }
  }

  if (
    input.roomId !== undefined &&
    input.roomId !== null &&
    input.status !== 'checked_out' &&
    options?.rooms
  ) {
    const room = options.rooms.find((r) => r.id === input.roomId);
    if (!room) {
      return { ok: false, error: 'Phòng được chọn không tồn tại.' };
    }
    if (room.status === 'maintenance') {
      return { ok: false, error: `Phòng ${room.code} đang bảo trì, không thể xếp ở.` };
    }
    const occupants = existingStudents.filter(
      (s) =>
        s.id !== excludeId && s.roomId === room.id && s.status !== 'checked_out'
    );
    if (occupants.length >= room.capacity) {
      return {
        ok: false,
        error: `Phòng ${room.code} đã đạt sức chứa tối đa (${room.capacity}/${room.capacity}).`,
      };
    }
  }

  return { ok: true };
}

export function validateRoomAssignment(
  student: Student | undefined,
  room: Room | undefined,
  allStudents: Student[],
  options?: { requireDifferentRoom?: boolean }
): ValidationResult {
  if (!student || !room) {
    return { ok: false, error: 'Thông tin sinh viên hoặc phòng không tồn tại.' };
  }
  if (options?.requireDifferentRoom && student.roomId === room.id) {
    return {
      ok: false,
      error: `${student.fullName} hiện đang ở phòng ${room.code}.`,
    };
  }
  if (room.status === 'maintenance') {
    return {
      ok: false,
      error: `Phòng ${room.code} đang bảo trì, không thể xếp sinh viên.`,
    };
  }
  if (!Number.isInteger(room.capacity) || room.capacity < 1) {
    return {
      ok: false,
      error: `Phòng ${room.code} có cấu hình sức chứa không hợp lệ.`,
    };
  }
  const occupants = allStudents.filter(
    (s) => s.roomId === room.id && s.status !== 'checked_out' && s.id !== student.id
  );
  if (occupants.length >= room.capacity) {
    return {
      ok: false,
      error: `Phòng ${room.code} đã đạt sức chứa tối đa ${room.capacity}/${room.capacity} giường.`,
    };
  }
  return { ok: true };
}

/* ======================== REGISTRATIONS & CONTRACTS ======================== */

export function canApproveRegistration(
  app: RegistrationApplication | undefined,
  room: Room | undefined,
  allStudents: Student[],
  months = 6
): ValidationResult {
  if (!app || !room) {
    return { ok: false, error: 'Đơn đăng ký hoặc phòng được chọn không tồn tại.' };
  }
  if (app.status !== 'pending') {
    return {
      ok: false,
      error:
        app.status === 'approved'
          ? 'Đơn đăng ký này đã được phê duyệt trước đó.'
          : 'Đơn đăng ký này đã bị từ chối và không thể duyệt lại.',
    };
  }
  if (!Number.isInteger(months) || months < 1 || months > 60) {
    return { ok: false, error: 'Thời hạn hợp đồng phải là số nguyên từ 1 đến 60 tháng.' };
  }
  if (room.status === 'maintenance') {
    return { ok: false, error: `Phòng ${room.code} đang bảo trì.` };
  }
  const existingStudent = allStudents.find(
    (s) =>
      s.studentCode.trim().toLowerCase() === app.studentCode.trim().toLowerCase() ||
      s.email.trim().toLowerCase() === app.email.trim().toLowerCase()
  );
  const occupants = allStudents.filter(
    (s) =>
      s.roomId === room.id &&
      s.status !== 'checked_out' &&
      s.id !== existingStudent?.id
  );
  if (occupants.length >= room.capacity) {
    return { ok: false, error: `Phòng ${room.code} đã hết chỗ.` };
  }
  return { ok: true };
}

export function canRenewContract(
  contract: Contract | undefined,
  additionalMonths: number
): ValidationResult {
  if (!contract) {
    return { ok: false, error: 'Không tìm thấy hợp đồng cần gia hạn.' };
  }
  if (contract.status === 'terminated') {
    return {
      ok: false,
      error: 'Không thể gia hạn hợp đồng đã thanh lý.',
    };
  }
  if (
    !Number.isInteger(additionalMonths) ||
    additionalMonths < 1 ||
    additionalMonths > 60
  ) {
    return {
      ok: false,
      error: 'Số tháng gia hạn phải là số nguyên từ 1 đến 60 tháng.',
    };
  }
  return { ok: true };
}

export function hasActiveContractForStudent(
  contracts: Contract[],
  studentId: string,
  excludeContractId?: string
): boolean {
  return contracts.some(
    (c) =>
      c.id !== excludeContractId &&
      c.studentId === studentId &&
      c.status !== 'terminated'
  );
}

/* ======================== UTILITIES & BILLING ======================== */

export function validateUtilityReadingInput(
  input: {
    roomId: string;
    month: string;
    prevElectricity: number;
    currElectricity: number;
    electricityRate: number;
    prevWater: number;
    currWater: number;
    waterRate: number;
    serviceFee: number;
  },
  rooms?: Room[],
  existingReading?: UtilityReading
): ValidationResult {
  if (!input.roomId || typeof input.roomId !== 'string') {
    return { ok: false, error: 'Vui lòng chọn phòng ghi chỉ số.' };
  }
  if (rooms && !rooms.some((r) => r.id === input.roomId)) {
    return { ok: false, error: 'Phòng được chọn không tồn tại.' };
  }
  if (!isValidYearMonth(input.month)) {
    return { ok: false, error: 'Kỳ ghi chỉ số phải có định dạng YYYY-MM hợp lệ.' };
  }
  if (existingReading?.billed) {
    return {
      ok: false,
      error: 'Chỉ số điện nước kỳ này đã lập hóa đơn, không thể ghi đè.',
    };
  }

  const numericChecks: Array<[string, number]> = [
    ['Chỉ số điện cũ', input.prevElectricity],
    ['Chỉ số điện mới', input.currElectricity],
    ['Đơn giá điện', input.electricityRate],
    ['Chỉ số nước cũ', input.prevWater],
    ['Chỉ số nước mới', input.currWater],
    ['Đơn giá nước', input.waterRate],
    ['Phí dịch vụ', input.serviceFee],
  ];
  for (const [label, value] of numericChecks) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      return { ok: false, error: `${label} phải là số hợp lệ >= 0.` };
    }
  }

  if (input.currElectricity < input.prevElectricity) {
    return {
      ok: false,
      error: 'Chỉ số điện mới không được nhỏ hơn chỉ số điện cũ.',
    };
  }
  if (input.currWater < input.prevWater) {
    return {
      ok: false,
      error: 'Chỉ số nước mới không được nhỏ hơn chỉ số nước cũ.',
    };
  }
  return { ok: true };
}

export function calculateInvoiceBreakdown(
  reading: Pick<
    UtilityReading,
    | 'prevElectricity'
    | 'currElectricity'
    | 'electricityRate'
    | 'prevWater'
    | 'currWater'
    | 'waterRate'
    | 'serviceFee'
  >,
  roomPricePerMonth: number
): { ok: true; breakdown: InvoiceBreakdown } | { ok: false; error: string } {
  if (
    typeof roomPricePerMonth !== 'number' ||
    !Number.isFinite(roomPricePerMonth) ||
    roomPricePerMonth < 0
  ) {
    return { ok: false, error: 'Giá thuê phòng không hợp lệ.' };
  }

  const check = validateUtilityReadingInput({
    roomId: 'calc',
    month: '2026-01',
    prevElectricity: reading.prevElectricity,
    currElectricity: reading.currElectricity,
    electricityRate: reading.electricityRate,
    prevWater: reading.prevWater,
    currWater: reading.currWater,
    waterRate: reading.waterRate,
    serviceFee: reading.serviceFee,
  });
  if (!check.ok) {
    return { ok: false, error: check.error ?? 'Dữ liệu chỉ số không hợp lệ.' };
  }

  const roomFee = Math.round(roomPricePerMonth);
  const electricityUsage =
    Math.round((reading.currElectricity - reading.prevElectricity) * 1000) / 1000;
  const electricityFee = Math.round(electricityUsage * reading.electricityRate);
  const waterUsage =
    Math.round((reading.currWater - reading.prevWater) * 1000) / 1000;
  const waterFee = Math.round(waterUsage * reading.waterRate);
  const serviceFee = Math.round(reading.serviceFee);
  const totalAmount = roomFee + electricityFee + waterFee + serviceFee;

  return {
    ok: true,
    breakdown: {
      roomFee,
      electricityUsage,
      electricityFee,
      waterUsage,
      waterFee,
      serviceFee,
      totalAmount,
    },
  };
}

export function hasDuplicateInvoiceForRoomMonth(
  invoices: Invoice[],
  roomId: string,
  month: string
): boolean {
  return invoices.some((inv) => inv.roomId === roomId && inv.month === month);
}

export function canMarkInvoicePaid(invoice: Invoice | undefined): ValidationResult {
  if (!invoice) {
    return { ok: false, error: 'Không tìm thấy hóa đơn.' };
  }
  if (invoice.status === 'paid') {
    return { ok: false, error: 'Hóa đơn này đã được thanh toán trước đó.' };
  }
  return { ok: true };
}

/* ======================== OPERATIONS & CAMPUS ======================== */

export function validateViolationInput(
  input: { studentId: string; roomId: string; type: string; fineAmount: number },
  students?: Student[],
  rooms?: Room[]
): ValidationResult {
  if (!input.studentId || (students && !students.some((s) => s.id === input.studentId))) {
    return { ok: false, error: 'Không tìm thấy sinh viên lập biên bản.' };
  }
  if (!input.roomId || (rooms && !rooms.some((r) => r.id === input.roomId))) {
    return { ok: false, error: 'Không tìm thấy phòng tương ứng.' };
  }
  if (typeof input.type !== 'string' || !input.type.trim()) {
    return { ok: false, error: 'Loại vi phạm không được để trống.' };
  }
  if (
    typeof input.fineAmount !== 'number' ||
    !Number.isFinite(input.fineAmount) ||
    input.fineAmount < 0
  ) {
    return { ok: false, error: 'Mức phạt phải là số hợp lệ >= 0.' };
  }
  return { ok: true };
}

export function canToggleLaundryMachine(
  machine: LaundryMachine | undefined,
  studentId?: string
): ValidationResult {
  if (!machine) {
    return { ok: false, error: 'Không tìm thấy máy giặt.' };
  }
  if (machine.status === 'running') {
    return { ok: false, error: 'Máy giặt đang chạy, không thể thao tác.' };
  }
  if (
    machine.status === 'booked_by_me' &&
    machine.bookedByStudentId &&
    studentId &&
    machine.bookedByStudentId !== studentId
  ) {
    return {
      ok: false,
      error: 'Máy giặt này đã được sinh viên khác đặt trước.',
    };
  }
  return { ok: true };
}

export function canToggleFacilityBooking(
  slot: FacilityBooking | undefined,
  studentId?: string
): ValidationResult {
  if (!slot) {
    return { ok: false, error: 'Không tìm thấy khung giờ tiện ích.' };
  }
  if (!slot.booked) {
    const slotsLeft = safeFiniteNumber(slot.slotsLeft, 0);
    if (slotsLeft <= 0) {
      return { ok: false, error: 'Khung giờ này đã hết chỗ.' };
    }
    return { ok: true };
  }
  if (
    slot.bookedByStudentId &&
    studentId &&
    slot.bookedByStudentId !== studentId
  ) {
    return {
      ok: false,
      error: 'Khung giờ này đã được sinh viên khác giữ chỗ.',
    };
  }
  return { ok: true };
}

export function clampRoomIotState(
  updates: Partial<Omit<RoomIotState, 'roomId' | 'updatedAt'>>
): Partial<Omit<RoomIotState, 'roomId' | 'updatedAt'>> {
  const next: Partial<Omit<RoomIotState, 'roomId' | 'updatedAt'>> = {};
  if (typeof updates.acOn === 'boolean') next.acOn = updates.acOn;
  if (typeof updates.deskLampOn === 'boolean') next.deskLampOn = updates.deskLampOn;
  if (typeof updates.heaterOn === 'boolean') next.heaterOn = updates.heaterOn;
  if (typeof updates.choreDoneToday === 'boolean') {
    next.choreDoneToday = updates.choreDoneToday;
  }
  if (typeof updates.acTemp === 'number' && Number.isFinite(updates.acTemp)) {
    next.acTemp = Math.max(16, Math.min(30, Math.round(updates.acTemp)));
  }
  if (
    typeof updates.pomodoroSessions === 'number' &&
    Number.isFinite(updates.pomodoroSessions)
  ) {
    next.pomodoroSessions = Math.max(0, Math.trunc(updates.pomodoroSessions));
  }
  return next;
}
