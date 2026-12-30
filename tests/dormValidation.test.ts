import { describe, expect, it } from 'vitest';
import {
  addMonthsClamped,
  canApproveRegistration,
  canMarkInvoicePaid,
  canRenewContract,
  canResizeRoomCapacity,
  canToggleFacilityBooking,
  canToggleLaundryMachine,
  clampRoomIotState,
  computeRoomStatus,
  generateUniqueCode,
  getDaysInMonth,
  getDueDateForMonth,
  hasActiveContractForStudent,
  hasDuplicateInvoiceForRoomMonth,
  isValidCccd,
  isValidEmail,
  isValidIsoDate,
  isValidVietnamPhone,
  isValidYearMonth,
  safeFiniteNumber,
  safePercent,
  sanitizeUserRole,
  validateBuildingInput,
  validateRoomAssignment,
  validateRoomInput,
  validateStudentInput,
  validateUtilityReadingInput,
  validateViolationInput,
  calculateInvoiceBreakdown,
} from '../src/utils/dormValidation';
import type {
  Building,
  Contract,
  FacilityBooking,
  Invoice,
  LaundryMachine,
  RegistrationApplication,
  Room,
  Student,
  UtilityReading,
} from '../src/types';

const b1: Building = {
  id: 'b-1',
  code: 'B1',
  name: 'Tòa B1',
  gender: 'Nam',
  floors: 4,
  description: 'Khu CLC',
  managerName: 'QL 1',
};

const rOpen: Room = {
  id: 'r-open',
  buildingId: 'b-1',
  code: 'B1-101',
  floor: 1,
  type: 4,
  capacity: 4,
  pricePerMonth: 1200000,
  status: 'available',
  amenities: ['Điều hòa'],
};

const rFull: Room = {
  id: 'r-full',
  buildingId: 'b-1',
  code: 'B1-102',
  floor: 1,
  type: 4,
  capacity: 2,
  pricePerMonth: 1000000,
  status: 'full',
  amenities: [],
};

const rMaint: Room = {
  id: 'r-maint',
  buildingId: 'b-1',
  code: 'B1-103',
  floor: 1,
  type: 4,
  capacity: 4,
  pricePerMonth: 1000000,
  status: 'maintenance',
  amenities: [],
};

function makeStudent(overrides: Partial<Student> = {}): Student {
  return {
    id: 's-1',
    studentCode: 'TT601001',
    fullName: 'Nguyễn Văn An',
    gender: 'Nam',
    dateOfBirth: '2006-03-14',
    className: 'TT601-K16',
    faculty: 'CNTT',
    cccd: '001206000001',
    phone: '0912345678',
    email: 'an@example.edu.vn',
    hometown: 'Hà Nội',
    roomId: 'r-open',
    status: 'active',
    createdAt: '2026-09-01',
    ...overrides,
  };
}

describe('dormValidation', () => {
  describe('Account & RBAC sanitization', () => {
    const validStudent = {
      role: 'student',
      name: 'Nguyễn Văn An',
      email: 'an@example.edu.vn',
      title: 'Sinh viên nội trú',
      studentId: 's-1',
      avatarInitials: 'VA',
    };

    it('strips spoofed admin and unknown roles from localStorage state', () => {
      expect(sanitizeUserRole({ ...validStudent, role: 'admin' }, 'all')).toBeNull();
      expect(sanitizeUserRole({ ...validStudent, role: 'admin' }, 'student')).toBeNull();
      expect(sanitizeUserRole({ ...validStudent, role: 'superadmin' }, 'all')).toBeNull();
      expect(sanitizeUserRole({ ...validStudent, role: 'staff' }, 'student')).toBeNull();
      expect(sanitizeUserRole(null, 'all')).toBeNull();
      expect(sanitizeUserRole('admin', 'all')).toBeNull();
      expect(sanitizeUserRole([], 'student')).toBeNull();
    });

    it('refuses restoring even student sessions in admin portal mode', () => {
      expect(sanitizeUserRole(validStudent, 'admin')).toBeNull();
    });

    it('restores valid student sessions cleanly in all/student portal modes', () => {
      expect(sanitizeUserRole(validStudent, 'student')).toEqual(validStudent);
      expect(sanitizeUserRole(validStudent, 'all')).toEqual(validStudent);
    });

    it('rejects malformed student objects missing required string fields', () => {
      expect(sanitizeUserRole({ ...validStudent, email: '   ' }, 'student')).toBeNull();
      expect(sanitizeUserRole({ ...validStudent, name: 123 }, 'student')).toBeNull();
      expect(sanitizeUserRole({ ...validStudent, studentId: 999 }, 'student')).toBeNull();
    });
  });

  describe('math, date clamping, and code generation', () => {
    it('handles NaN, Infinity, and zero-denominator percentages safely', () => {
      expect(safeFiniteNumber(Number.NaN, 7)).toBe(7);
      expect(safeFiniteNumber(Number.POSITIVE_INFINITY, 0)).toBe(0);
      expect(safePercent(5, 0)).toBe(0);
      expect(safePercent(Number.NaN, 10)).toBe(0);
      expect(safePercent(3, 4, 1)).toBe(75);
      expect(safePercent(1, 3, 2)).toBe(33.33);
    });

    it('validates ISO dates, leap years, and YYYY-MM months', () => {
      expect(getDaysInMonth(2024, 2)).toBe(29);
      expect(getDaysInMonth(2026, 2)).toBe(28);
      expect(isValidIsoDate('2024-02-29')).toBe(true);
      expect(isValidIsoDate('2026-02-29')).toBe(false);
      expect(isValidIsoDate('2026-13-01')).toBe(false);
      expect(isValidYearMonth('2026-12')).toBe(true);
      expect(isValidYearMonth('2026-00')).toBe(false);
      expect(isValidYearMonth('2026-13')).toBe(false);
      expect(isValidYearMonth('2026-1')).toBe(false);
    });

    it('clamps end-of-month dates when renewing contracts (no Mar 3 overflow)', () => {
      expect(addMonthsClamped('2026-01-31', 1)).toBe('2026-02-28');
      expect(addMonthsClamped('2024-01-31', 1)).toBe('2024-02-29');
      expect(addMonthsClamped('2026-08-31', 6)).toBe('2027-02-28');
      expect(addMonthsClamped('2026-03-31', 1)).toBe('2026-04-30');
      expect(addMonthsClamped('2026-12-15', 1)).toBe('2027-01-15');
    });

    it('rolls due date year cleanly from December to January', () => {
      expect(getDueDateForMonth('2026-12')).toBe('2027-01-10');
      expect(getDueDateForMonth('2026-01', 31)).toBe('2026-02-28');
    });

    it('validates email, Vietnam phone, and CCCD formats', () => {
      expect(isValidEmail('sv@ctech.edu.vn')).toBe(true);
      expect(isValidEmail('bad-email')).toBe(false);
      expect(isValidEmail('a@b')).toBe(false);
      expect(isValidVietnamPhone('0912345678')).toBe(true);
      expect(isValidVietnamPhone('+84912345678')).toBe(true);
      expect(isValidVietnamPhone('0912 345 678')).toBe(true);
      expect(isValidVietnamPhone('12345')).toBe(false);
      expect(isValidCccd('001206000001')).toBe(true);
      expect(isValidCccd('123456789')).toBe(true);
      expect(isValidCccd('12345')).toBe(false);
      expect(isValidCccd('00120600000A')).toBe(false);
    });

    it('generates collision-free codes even after deletions', () => {
      expect(generateUniqueCode('HD-', ['HD-001', 'HD-005', 'HD-003'])).toBe('HD-006');
      expect(generateUniqueCode('BT-', [])).toBe('BT-001');
    });
  });

  describe('Student CRUD validation', () => {
    const existing = [makeStudent()];

    it('rejects empty required fields', () => {
      expect(validateStudentInput({ ...makeStudent({ id: 's-2' }), fullName: '  ' }, existing).ok).toBe(false);
      expect(validateStudentInput({ ...makeStudent({ id: 's-2' }), studentCode: '' }, existing).ok).toBe(false);
      expect(validateStudentInput({ ...makeStudent({ id: 's-2' }), cccd: '' }, existing).ok).toBe(false);
      expect(validateStudentInput({ ...makeStudent({ id: 's-2' }), phone: '' }, existing).ok).toBe(false);
      expect(validateStudentInput({ ...makeStudent({ id: 's-2' }), email: '' }, existing).ok).toBe(false);
    });

    it('rejects duplicate studentCode (case-insensitive) and duplicate cccd', () => {
      const dupCode = validateStudentInput(
        makeStudent({ id: 's-2', studentCode: 'tt601001', cccd: '001206000099' }),
        existing
      );
      expect(dupCode.ok).toBe(false);

      const dupCccd = validateStudentInput(
        makeStudent({ id: 's-2', studentCode: 'TT601099', cccd: '001206000001' }),
        existing
      );
      expect(dupCccd.ok).toBe(false);
    });

    it('rejects invalid email, phone, CCCD, and DOB formats', () => {
      const base = makeStudent({ id: 's-2', studentCode: 'TT601002', cccd: '001206000002' });
      expect(validateStudentInput({ ...base, email: 'invalid' }, existing).ok).toBe(false);
      expect(validateStudentInput({ ...base, phone: 'abc123' }, existing).ok).toBe(false);
      expect(validateStudentInput({ ...base, cccd: '1234' }, existing).ok).toBe(false);
      expect(validateStudentInput({ ...base, dateOfBirth: '2026-02-30' }, existing).ok).toBe(false);
    });

    it('allows updating the same student without self-duplicate conflict', () => {
      expect(
        validateStudentInput(
          { studentCode: 'TT601001', cccd: '001206000001', fullName: 'Nguyễn Văn An (Updated)' },
          existing,
          { isUpdate: true, excludeId: 's-1' }
        ).ok
      ).toBe(true);
    });

    it('blocks assigning a student to maintenance or full rooms during CRUD', () => {
      const s2 = makeStudent({ id: 's-2', studentCode: 'TT601002', cccd: '001206000002', roomId: 'r-full' });
      const s3 = makeStudent({ id: 's-3', studentCode: 'TT601003', cccd: '001206000003', roomId: 'r-full' });
      expect(
        validateStudentInput(
          makeStudent({ id: 's-4', studentCode: 'TT601004', cccd: '001206000004', roomId: 'r-maint' }),
          [s2, s3],
          { rooms: [rOpen, rFull, rMaint] }
        ).ok
      ).toBe(false);
      expect(
        validateStudentInput(
          makeStudent({ id: 's-4', studentCode: 'TT601004', cccd: '001206000004', roomId: 'r-full' }),
          [s2, s3],
          { rooms: [rOpen, rFull, rMaint] }
        ).ok
      ).toBe(false);
    });
  });

  describe('Building, Room & Bed capacity guards', () => {
    it('computes available / almost_full / full / maintenance accurately', () => {
      expect(computeRoomStatus({ status: 'maintenance', capacity: 4 }, 0)).toBe('maintenance');
      expect(computeRoomStatus({ status: 'available', capacity: 4 }, 0)).toBe('available');
      expect(computeRoomStatus({ status: 'available', capacity: 4 }, 2)).toBe('available');
      expect(computeRoomStatus({ status: 'available', capacity: 4 }, 3)).toBe('almost_full');
      expect(computeRoomStatus({ status: 'available', capacity: 4 }, 4)).toBe('full');
      expect(computeRoomStatus({ status: 'available', capacity: 4 }, 5)).toBe('full');
      expect(computeRoomStatus({ status: 'available', capacity: 0 }, 0)).toBe('full');
    });

    it('rejects duplicate building/room codes, invalid floor/type/capacity/price', () => {
      expect(validateBuildingInput({ code: 'b1', name: 'Dup', floors: 4 }, [b1]).ok).toBe(false);
      expect(validateBuildingInput({ code: 'B2', name: 'Tòa B2', floors: 0 }, [b1]).ok).toBe(false);
      expect(validateBuildingInput({ code: 'B2', name: 'Tòa B2', floors: 5, gender: 'Nữ' }, [b1]).ok).toBe(true);

      expect(
        validateRoomInput(
          { buildingId: 'b-1', code: 'b1-101', floor: 1, type: 4, capacity: 4, pricePerMonth: 1000000 },
          [rOpen],
          [b1]
        ).ok
      ).toBe(false);
      expect(
        validateRoomInput(
          { buildingId: 'b-1', code: 'B1-501', floor: 5, type: 4, capacity: 4, pricePerMonth: 1000000 },
          [rOpen],
          [b1]
        ).ok
      ).toBe(false);
      expect(
        validateRoomInput(
          { buildingId: 'b-1', code: 'B1-201', floor: 2, type: 5, capacity: 5, pricePerMonth: 1000000 },
          [rOpen],
          [b1]
        ).ok
      ).toBe(false);
      expect(
        validateRoomInput(
          { buildingId: 'b-1', code: 'B1-201', floor: 2, type: 4, capacity: 4, pricePerMonth: -1 },
          [rOpen],
          [b1]
        ).ok
      ).toBe(false);
    });

    it('prevents shrinking room capacity below current occupants', () => {
      expect(canResizeRoomCapacity(2, 3).ok).toBe(false);
      expect(canResizeRoomCapacity(0, 0).ok).toBe(false);
      expect(canResizeRoomCapacity(4, 3).ok).toBe(true);
    });
  });

  describe('Registration, Transfer, Check-in & Contracts', () => {
    const s1 = makeStudent({ id: 's-1', roomId: 'r-full' });
    const s2 = makeStudent({ id: 's-2', studentCode: 'TT601002', cccd: '001206000002', roomId: 'r-full' });
    const s3 = makeStudent({ id: 's-3', studentCode: 'TT601003', cccd: '001206000003', roomId: null, status: 'pending' });
    const pendingApp: RegistrationApplication = {
      id: 'reg-1',
      studentCode: 'TT601010',
      fullName: 'Trần Minh',
      gender: 'Nam',
      className: 'TT601-K16',
      faculty: 'CNTT',
      cccd: '001206000010',
      phone: '0911111111',
      email: 'minh@example.edu.vn',
      hometown: 'Nam Định',
      preferredBuildingId: 'b-1',
      preferredRoomType: 4,
      submittedAt: '2026-12-01',
      status: 'pending',
    };

    it('guards room assignment against maintenance, over-capacity, and same-room transfer', () => {
      expect(validateRoomAssignment(s3, rMaint, [s1, s2, s3]).ok).toBe(false);
      expect(validateRoomAssignment(s3, rFull, [s1, s2, s3]).ok).toBe(false);
      expect(
        validateRoomAssignment(s1, rFull, [s1, s2], { requireDifferentRoom: true }).ok
      ).toBe(false);
      expect(
        validateRoomAssignment(s1, rOpen, [s1, s2], { requireDifferentRoom: true }).ok
      ).toBe(true);
    });

    it('enforces registration approval idempotency, month bounds, and room guards', () => {
      expect(canApproveRegistration({ ...pendingApp, status: 'approved' }, rOpen, [s1, s2]).ok).toBe(false);
      expect(canApproveRegistration({ ...pendingApp, status: 'rejected' }, rOpen, [s1, s2]).ok).toBe(false);
      expect(canApproveRegistration(pendingApp, rMaint, [s1, s2], 6).ok).toBe(false);
      expect(canApproveRegistration(pendingApp, rFull, [s1, s2], 6).ok).toBe(false);
      expect(canApproveRegistration(pendingApp, rOpen, [s1, s2], 0).ok).toBe(false);
      expect(canApproveRegistration(pendingApp, rOpen, [s1, s2], 61).ok).toBe(false);
      expect(canApproveRegistration(pendingApp, rOpen, [s1, s2], 6).ok).toBe(true);
    });

    it('prevents duplicate active contracts and renewing terminated contracts', () => {
      const activeContract: Contract = {
        id: 'c-1',
        contractCode: 'HDK-001',
        studentId: 's-1',
        roomId: 'r-open',
        startDate: '2026-09-01',
        endDate: '2027-01-31',
        monthlyRent: 1200000,
        deposit: 1200000,
        status: 'active',
        createdAt: '2026-09-01',
      };
      const terminatedContract: Contract = { ...activeContract, id: 'c-2', status: 'terminated' };

      expect(hasActiveContractForStudent([activeContract], 's-1')).toBe(true);
      expect(hasActiveContractForStudent([activeContract], 's-1', 'c-1')).toBe(false);
      expect(hasActiveContractForStudent([terminatedContract], 's-1')).toBe(false);

      expect(canRenewContract(terminatedContract, 6).ok).toBe(false);
      expect(canRenewContract(activeContract, 0).ok).toBe(false);
      expect(canRenewContract(activeContract, -3).ok).toBe(false);
      expect(canRenewContract(activeContract, 1.5).ok).toBe(false);
      expect(canRenewContract(activeContract, 61).ok).toBe(false);
      expect(canRenewContract(activeContract, 6).ok).toBe(true);
    });
  });

  describe('Utility readings, Invoices & Double-payment prevention', () => {
    const validReading = {
      roomId: 'r-open',
      month: '2026-12',
      prevElectricity: 100,
      currElectricity: 155,
      electricityRate: 3000,
      prevWater: 20,
      currWater: 26,
      waterRate: 12000,
      serviceFee: 100000,
    };

    it('rejects curr < prev, negative numbers, NaN, Infinity, invalid month, and billed overwrite', () => {
      expect(validateUtilityReadingInput(validReading, [rOpen]).ok).toBe(true);
      expect(validateUtilityReadingInput({ ...validReading, currElectricity: 99 }, [rOpen]).ok).toBe(false);
      expect(validateUtilityReadingInput({ ...validReading, currWater: 19 }, [rOpen]).ok).toBe(false);
      expect(validateUtilityReadingInput({ ...validReading, prevElectricity: -1 }, [rOpen]).ok).toBe(false);
      expect(validateUtilityReadingInput({ ...validReading, serviceFee: Number.NaN }, [rOpen]).ok).toBe(false);
      expect(
        validateUtilityReadingInput({ ...validReading, electricityRate: Number.POSITIVE_INFINITY }, [rOpen]).ok
      ).toBe(false);
      expect(validateUtilityReadingInput({ ...validReading, month: '2026-13' }, [rOpen]).ok).toBe(false);
      expect(validateUtilityReadingInput({ ...validReading, roomId: 'missing' }, [rOpen]).ok).toBe(false);

      const billed: UtilityReading = {
        ...validReading,
        id: 'u-1',
        recordedAt: '2026-12-25',
        billed: true,
      };
      expect(validateUtilityReadingInput(validReading, [rOpen], billed).ok).toBe(false);
    });

    it('calculates exact invoice breakdown and detects duplicate room+month invoices', () => {
      const calc = calculateInvoiceBreakdown(validReading, 1200000);
      expect(calc.ok).toBe(true);
      if (calc.ok) {
        expect(calc.breakdown).toEqual({
          roomFee: 1200000,
          electricityUsage: 55,
          electricityFee: 165000,
          waterUsage: 6,
          waterFee: 72000,
          serviceFee: 100000,
          totalAmount: 1537000,
        });
      }

      expect(calculateInvoiceBreakdown(validReading, Number.NaN).ok).toBe(false);
      expect(calculateInvoiceBreakdown({ ...validReading, currElectricity: 50 }, 1200000).ok).toBe(false);

      const existingInv: Invoice = {
        id: 'inv-1',
        invoiceCode: 'HD-001',
        roomId: 'r-open',
        month: '2026-12',
        roomFee: 1200000,
        electricityUsage: 55,
        electricityFee: 165000,
        waterUsage: 6,
        waterFee: 72000,
        serviceFee: 100000,
        totalAmount: 1537000,
        dueDate: '2027-01-10',
        status: 'unpaid',
      };
      expect(hasDuplicateInvoiceForRoomMonth([existingInv], 'r-open', '2026-12')).toBe(true);
      expect(hasDuplicateInvoiceForRoomMonth([existingInv], 'r-open', '2026-11')).toBe(false);
    });

    it('prevents double-payment on already-paid invoices', () => {
      const unpaid: Invoice = {
        id: 'inv-u',
        invoiceCode: 'HD-U',
        roomId: 'r-open',
        month: '2026-12',
        roomFee: 1000000,
        electricityUsage: 0,
        electricityFee: 0,
        waterUsage: 0,
        waterFee: 0,
        serviceFee: 0,
        totalAmount: 1000000,
        dueDate: '2027-01-10',
        status: 'unpaid',
      };
      expect(canMarkInvoicePaid(undefined).ok).toBe(false);
      expect(canMarkInvoicePaid(unpaid).ok).toBe(true);
      expect(canMarkInvoicePaid({ ...unpaid, status: 'overdue' }).ok).toBe(true);
      expect(canMarkInvoicePaid({ ...unpaid, status: 'paid' }).ok).toBe(false);
    });
  });

  describe('Operations & Campus ownership/slot guards', () => {
    it('validates violation fine amounts and student/room references', () => {
      const s = makeStudent();
      expect(validateViolationInput({ studentId: s.id, roomId: rOpen.id, type: 'Gây ồn', fineAmount: 50000 }, [s], [rOpen]).ok).toBe(true);
      expect(validateViolationInput({ studentId: s.id, roomId: rOpen.id, type: '', fineAmount: 50000 }, [s], [rOpen]).ok).toBe(false);
      expect(validateViolationInput({ studentId: s.id, roomId: rOpen.id, type: 'Gây ồn', fineAmount: -100 }, [s], [rOpen]).ok).toBe(false);
      expect(validateViolationInput({ studentId: s.id, roomId: rOpen.id, type: 'Gây ồn', fineAmount: Number.NaN }, [s], [rOpen]).ok).toBe(false);
    });

    it('prevents hijacking other students laundry bookings or overbooking facility slots', () => {
      const running: LaundryMachine = {
        id: 'l-1',
        name: 'Máy 1',
        zone: 'Tầng 1',
        capacityKg: 9,
        status: 'running',
        remainingMin: 20,
      };
      const bookedByA: LaundryMachine = {
        ...running,
        status: 'booked_by_me',
        remainingMin: 0,
        bookedByStudentId: 's-a',
      };
      expect(canToggleLaundryMachine(running, 's-a').ok).toBe(false);
      expect(canToggleLaundryMachine(bookedByA, 's-b').ok).toBe(false);
      expect(canToggleLaundryMachine(bookedByA, 's-a').ok).toBe(true);

      const emptySlot: FacilityBooking = {
        id: 'f-1',
        facility: 'Sân cầu lông',
        category: 'Thể thao',
        time: '18:00',
        location: 'Sân A',
        slotsLeft: 0,
        booked: false,
      };
      const bookedSlot: FacilityBooking = {
        ...emptySlot,
        booked: true,
        bookedByStudentId: 's-a',
      };
      expect(canToggleFacilityBooking(emptySlot, 's-a').ok).toBe(false);
      expect(canToggleFacilityBooking(bookedSlot, 's-b').ok).toBe(false);
      expect(canToggleFacilityBooking(bookedSlot, 's-a').ok).toBe(true);
    });

    it('clamps IoT room state temperatures and counters safely', () => {
      const clamped = clampRoomIotState({ acTemp: 99, pomodoroSessions: -5, acOn: true });
      expect(clamped.acOn).toBe(true);
      expect(clamped.acTemp).toBeLessThanOrEqual(32);
      expect(clamped.pomodoroSessions).toBeGreaterThanOrEqual(0);
    });
  });
});
